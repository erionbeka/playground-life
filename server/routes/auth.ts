import { Router } from "express";
import { z } from "zod";
import { hashPassword, signAccessToken, signMfaChallenge, verifyMfaChallenge, verifyPassword } from "../auth.ts";
import { config, isProduction } from "../config.ts";
import { pool, query, withTransaction } from "../db.ts";
import { requireAuth, requireRole } from "../middleware.ts";
import { mfaLoginLimiter, signInLimiter } from "../rateLimit.ts";
import { writeAudit } from "../audit.ts";
import { decryptMfaSecret, randomToken, sha256, verifyTotpStep } from "../lib/compliance.ts";
import { appUrl, queueEmail } from "../lib/mailer.ts";
import type { UserRole } from "../types.ts";

interface UserRow {
  id: string;
  clinic_id: string;
  role: UserRole;
  name: string;
  password_hash: string;
  credential_status: string;
  can_manage_admins: boolean;
  session_version: number;
  failed_login_attempts: number;
  locked_until: Date | string | null;
  mfa_enabled: boolean;
  mfa_secret: string | null;
  mfa_last_used_step: number | string | null;
  mfa_backup_codes: string[] | null;
}

const router = Router();

async function canManageAdminAccounts(userId: string, clinicId: string) {
  const result = await query<{ can_manage_admins: boolean }>(
    "SELECT can_manage_admins FROM users WHERE id = $1 AND clinic_id = $2 AND role = 'admin' AND credential_status = 'active'",
    [userId, clinicId]
  );
  return result.rows[0]?.can_manage_admins === true;
}


function clearMfaChallengeCookie(res: import("express").Response) {
  const secure = isProduction || config.COOKIE_SECURE;
  res.clearCookie("mfa_challenge", {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    path: "/api/auth/mfa/verify",
  });
}

function setMfaChallengeCookie(res: import("express").Response, token: string) {
  const secure = isProduction || config.COOKIE_SECURE;
  res.cookie("mfa_challenge", token, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    maxAge: 5 * 60 * 1000,
    path: "/api/auth/mfa/verify",
  });
}

const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1).max(128),
});

const createStaffSchema = z.object({
  role: z.enum(["admin", "therapist"]),
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(12).max(128),
});

function setSessionCookie(res: import("express").Response, token: string) {
  const secure = isProduction || config.COOKIE_SECURE;
  res.cookie("access_token", token, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    maxAge: 8 * 60 * 60 * 1000,
  });
}

router.post("/login", signInLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid login payload" });

  const identifier = parsed.data.identifier.trim();
  const normalizedPhone = identifier.replace(/\D/g, "");
  const result = await query<UserRow>(
    `SELECT id, clinic_id, role, name, password_hash, credential_status, can_manage_admins, session_version,
            failed_login_attempts, locked_until, mfa_enabled, mfa_secret, mfa_last_used_step, mfa_backup_codes
     FROM users
     WHERE lower(email) = lower($1)
        OR ($2 <> '' AND regexp_replace(coalesce(phone_number, ''), '\\D', '', 'g') = $2)
     LIMIT 1`,
    [identifier, normalizedPhone]
  );

  const user = result.rows[0];
  const lockedUntilMs = user?.locked_until
    ? (user.locked_until instanceof Date ? user.locked_until.getTime() : Date.parse(user.locked_until))
    : 0;
  if (lockedUntilMs > Date.now()) {
    return res.status(429).json({ error: "Too many failed sign-in attempts. Try again in 15 minutes." });
  }

  const passwordValid = Boolean(
    user &&
    user.credential_status === "active" &&
    (await verifyPassword(user.password_hash, parsed.data.password))
  );
  if (!passwordValid) {
    const failedAttempts = user ? Number(user.failed_login_attempts ?? 0) + 1 : 0;
    if (user) {
      await query(
        `UPDATE users
         SET failed_login_attempts = failed_login_attempts + 1,
             locked_until = CASE
               WHEN failed_login_attempts + 1 >= 5 THEN now() + interval '15 minutes'
               ELSE locked_until
             END,
             updated_at = now()
         WHERE id = $1`,
        [user.id]
      );
    }
    return failedAttempts >= 5
      ? res.status(429).json({ error: "Too many failed sign-in attempts. Try again in 15 minutes." })
      : res.status(401).json({ error: "Invalid credentials" });
  }

  if ((user.role === "admin" || user.role === "superadmin") && user.mfa_enabled) {
    if (!user.mfa_secret) {
      return res.status(503).json({ error: "MFA is enabled but the authenticator secret is unavailable" });
    }
    const secure = isProduction || config.COOKIE_SECURE;
    res.clearCookie("access_token", {
      httpOnly: true,
      sameSite: secure ? "none" : "lax",
      secure,
      path: "/",
    });
    setMfaChallengeCookie(res, signMfaChallenge(user.id, user.session_version));
    return res.json({ mfaRequired: true });
  }

  clearMfaChallengeCookie(res);
  await query(
    `UPDATE users
     SET failed_login_attempts = 0, locked_until = NULL,
         last_signed_in_at = now(), updated_at = now()
     WHERE id = $1`,
    [user.id]
  );

  const sessionUser = { id: user.id, clinicId: user.clinic_id, role: user.role, name: user.name, sessionVersion: user.session_version, canManageAdmins: user.role === "admin" && user.can_manage_admins === true };
  req.user = sessionUser;
  const token = signAccessToken(sessionUser);
  setSessionCookie(res, token);
  try { await writeAudit(req, `${user.role}_sign_in`, "auth", user.id, { method: "password" }); } catch { /* non-fatal */ }

  // The session token lives in an httpOnly cookie and is never returned in
  // the body. A token in a response body ends up in the browser's dev tools,
  // in any JavaScript that happens to read it, and in any proxy log that
  // records response bodies.
  return res.json({ user: sessionUser });
});


const mfaLoginSchema = z.object({ code: z.string().trim().min(6).max(32) });

router.post("/mfa/verify", mfaLoginLimiter, async (req, res) => {
  const parsed = mfaLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid MFA code" });

  const challengeToken = req.cookies?.mfa_challenge;
  if (!challengeToken) return res.status(401).json({ error: "MFA verification is required" });

  let challenge: ReturnType<typeof verifyMfaChallenge>;
  try {
    challenge = verifyMfaChallenge(challengeToken);
  } catch {
    clearMfaChallengeCookie(res);
    return res.status(401).json({ error: "MFA challenge expired. Sign in again." });
  }

  const result = await query<UserRow>(
    `SELECT id, clinic_id, role, name, password_hash, credential_status, can_manage_admins, session_version,
            failed_login_attempts, locked_until, mfa_enabled, mfa_secret, mfa_last_used_step, mfa_backup_codes
     FROM users WHERE id = $1 LIMIT 1`,
    [challenge.userId]
  );
  const user = result.rows[0];
  if (
    !user ||
    user.session_version !== challenge.sessionVersion ||
    user.credential_status !== "active" ||
    !user.mfa_enabled ||
    !user.mfa_secret ||
    (user.role !== "admin" && user.role !== "superadmin")
  ) {
    clearMfaChallengeCookie(res);
    return res.status(401).json({ error: "MFA challenge is no longer valid. Sign in again." });
  }

  const lockedUntilMs = user.locked_until
    ? (user.locked_until instanceof Date ? user.locked_until.getTime() : Date.parse(user.locked_until))
    : 0;
  if (lockedUntilMs > Date.now()) {
    return res.status(429).json({ error: "Too many failed sign-in attempts. Try again in 15 minutes." });
  }

  let secret: string;
  try {
    secret = decryptMfaSecret(user.mfa_secret);
  } catch {
    return res.status(503).json({ error: "MFA verification is temporarily unavailable" });
  }
  const normalizedCode = parsed.data.code.trim().toUpperCase();
  const matchedStep = /^\d{6}$/.test(normalizedCode)
    ? verifyTotpStep(secret, normalizedCode)
    : null;
  const backupCodeHash = matchedStep === null ? sha256(normalizedCode) : null;
  const backupCodeValid = backupCodeHash !== null &&
    Array.isArray(user.mfa_backup_codes) &&
    user.mfa_backup_codes.includes(backupCodeHash);

  if (matchedStep === null && !backupCodeValid) {
    const failedAttempts = Number(user.failed_login_attempts ?? 0) + 1;
    await query(
      `UPDATE users
       SET failed_login_attempts = failed_login_attempts + 1,
           locked_until = CASE
             WHEN failed_login_attempts + 1 >= 5 THEN now() + interval '15 minutes'
             ELSE locked_until
           END,
           updated_at = now()
       WHERE id = $1`,
      [user.id]
    );
    return failedAttempts >= 5
      ? res.status(429).json({ error: "Too many MFA verification attempts. Try again in 15 minutes." })
      : res.status(401).json({ error: "Invalid authenticator code" });
  }

  const accepted = matchedStep !== null
    ? await query<{ id: string }>(
        `UPDATE users
         SET mfa_last_used_step = $1, failed_login_attempts = 0, locked_until = NULL,
             last_signed_in_at = now(), updated_at = now()
         WHERE id = $2 AND session_version = $3 AND mfa_enabled = true
           AND (mfa_last_used_step IS NULL OR mfa_last_used_step < $1)
         RETURNING id`,
        [matchedStep, user.id, challenge.sessionVersion]
      )
    : await query<{ id: string }>(
        `UPDATE users
         SET mfa_backup_codes = mfa_backup_codes - $1,
             failed_login_attempts = 0, locked_until = NULL,
             last_signed_in_at = now(), updated_at = now()
         WHERE id = $2 AND session_version = $3 AND mfa_enabled = true
           AND mfa_backup_codes ? $1
         RETURNING id`,
        [backupCodeHash, user.id, challenge.sessionVersion]
      );
  if (!accepted.rows[0]) {
    return res.status(401).json({ error: "Authenticator code or backup code has already been used" });
  }

  const sessionUser = {
    id: user.id,
    clinicId: user.clinic_id,
    role: user.role,
    name: user.name,
    sessionVersion: user.session_version,
    canManageAdmins: user.role === "admin" && user.can_manage_admins === true,
  };
  req.user = sessionUser;
  setSessionCookie(res, signAccessToken(sessionUser));
  clearMfaChallengeCookie(res);
  try { await writeAudit(req, "admin_sign_in_mfa", "auth", user.id, { method: matchedStep !== null ? "totp" : "backup_code" }); } catch { /* non-fatal */ }
  return res.json({ user: sessionUser });
});

router.post("/logout", requireAuth, async (req, res) => {
  if (!req.user) return res.status(401).json({ error: "Authentication required" });

  await query(
    "UPDATE users SET session_version = session_version + 1, updated_at = now() WHERE id = $1",
    [req.user.id]
  );
  await writeAudit(req, "sign_out", "auth", req.user.id);
  const secure = isProduction || config.COOKIE_SECURE;
  res.clearCookie("access_token", {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    path: "/",
  });
  return res.status(204).send();
});

router.get("/me", requireAuth, async (req, res) => {
  const user = req.user;
  if (!user) return res.status(401).json({ error: "Authentication required" });
  const result = await query<{ can_manage_admins: boolean }>(
    "SELECT can_manage_admins FROM users WHERE id = $1 AND clinic_id = $2 AND role = 'admin'",
    [user.id, user.clinicId]
  );
  return res.json({
    user: {
      ...user,
      canManageAdmins: result.rows[0]?.can_manage_admins === true,
    },
  });
});

const clinicNameSchema = z.object({ name: z.string().min(2).max(80) });

router.get("/clinic", requireAuth, requireRole("admin"), async (req, res) => {
  const rows = await query<{ id: string; name: string }>("SELECT id, name FROM clinics WHERE id = $1 LIMIT 1", [req.user?.clinicId]);
  if (!rows.rows[0]) return res.status(404).json({ error: "Clinic not found" });
  return res.json({ clinic: rows.rows[0] });
});

router.patch("/clinic", requireAuth, requireRole("admin"), async (req, res) => {
  const parsed = clinicNameSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid clinic name" });
  const updated = await query<{ id: string; name: string }>(
    `UPDATE clinics SET name = $1, updated_at = now() WHERE id = $2 RETURNING id, name`,
    [parsed.data.name, req.user?.clinicId]
  );
  if (!updated.rows[0]) return res.status(404).json({ error: "Clinic not found" });
  await writeAudit(req, "clinic_renamed", "clinic", updated.rows[0].id, { name: parsed.data.name });
  return res.json({ clinic: updated.rows[0] });
});

router.post("/staff", requireAuth, requireRole("admin"), async (req, res) => {
  const parsed = createStaffSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid staff payload" });
  if (parsed.data.role === "admin" &&
      !(await canManageAdminAccounts(req.user!.id, req.user!.clinicId))) {
    return res.status(403).json({ error: "Admin-management permission required" });
  }
  const passwordHash = await hashPassword(parsed.data.password);
  const inserted = await query<{ id: string; name: string; email: string; role: UserRole }>(
    `INSERT INTO users (clinic_id, role, name, email, password_hash)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role`,
    [req.user?.clinicId, parsed.data.role, parsed.data.name, parsed.data.email, passwordHash]
  );

  await writeAudit(req, "staff_created", "staff", inserted.rows[0].id, { role: parsed.data.role });
  return res.status(201).json({ user: inserted.rows[0] });
});

/**
 * Clinic staff roster. Without this the admin dashboard can create staff
 * accounts but has no way to read them back, so a newly added therapist never
 * appears in the list. Scoped to the caller's clinic; admins only, because the
 * roster exposes staff email addresses and credential state.
 */
const staffStatusSchema = z.object({ status: z.enum(["active", "suspended"]) });

router.post("/staff/:id/reset-password", requireAuth, requireRole("admin"), async (req, res) => {
  const id = String(req.params.id);

  const target = await query<{ role: string; email: string | null; name: string }>(
    `SELECT role, email, name FROM users
     WHERE id = $1 AND clinic_id = $2`,
    [id, req.user?.clinicId]
  );

  const staff = target.rows[0];

  if (!staff) return res.status(404).json({ error: "Staff member not found" });
  if (staff.role === "superadmin") {
    return res.status(403).json({ error: "Superadmin accounts cannot be reset here" });
  }
  if (!["admin", "therapist"].includes(staff.role)) {
    return res.status(403).json({ error: "This account cannot be reset here" });
  }
  if (staff.role === "admin" &&
      !(await canManageAdminAccounts(req.user!.id, req.user!.clinicId))) {
    return res.status(403).json({ error: "Admin-management permission required" });
  }
  if (!staff.email) {
    return res.status(400).json({ error: "Staff member has no registered email address" });
  }

  const token = randomToken();
  const tokenHash = sha256(token);

  const accountExists = await withTransaction(async (client) => {
    // Serialize reset requests and confirm the account still exists in this clinic.
    const locked = await client.query<{ id: string }>(
      `SELECT id FROM users
       WHERE id = $1 AND clinic_id = $2
       FOR UPDATE`,
      [id, req.user?.clinicId]
    );

    if (!locked.rows[0]) return false;

    // Only the newest outstanding reset link remains valid.
    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = now()
       WHERE user_id = $1 AND used_at IS NULL`,
      [id]
    );

    await client.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '60 minutes')`,
      [id, tokenHash]
    );

    return true;
  });

  if (!accountExists) return res.status(404).json({ error: "Staff member not found" });

  const resetUrl = `${appUrl().replace(/\/+$/, "")}/reset?token=${token}`;

  try {
    await queueEmail({
      to: staff.email,
      kind: "reset",
      subject: "Reset your Playground Life password / Rivendosni fjalëkalimin",
      body:
        `Hello ${staff.name},\n\n` +
        `An administrator requested a password reset for your Playground Life account.\n\n` +
        `Reset your password using this link (valid for 60 minutes):\n${resetUrl}\n\n` +
        `If you did not expect this email, contact your clinic administrator.`,
    });
  } catch (error) {
    // Do not leave a valid token when email queuing itself fails.
    await query(
      `UPDATE password_reset_tokens
       SET used_at = now()
       WHERE user_id = $1 AND token_hash = $2 AND used_at IS NULL`,
      [id, tokenHash]
    );
    throw error;
  }

  await writeAudit(req, "staff_password_reset_requested", "staff", id, {
    method: "email_link",
  });

  return res.json({ userId: id, resetRequested: true, emailQueued: true });
});

router.patch("/staff/:id/status", requireAuth, requireRole("admin"), async (req, res) => {
  const parsed = staffStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid status" });
  const id = String(req.params.id);
  const target = await query<{ role: string }>(
    "SELECT role FROM users WHERE id = $1 AND clinic_id = $2",
    [id, req.user!.clinicId]
  );
  if (!target.rows[0]) return res.status(404).json({ error: "Staff member not found" });
  if (target.rows[0].role === "superadmin") return res.status(403).json({ error: "Legacy superadmin accounts cannot be managed here" });
  if (target.rows[0].role === "admin" &&
      !(await canManageAdminAccounts(req.user!.id, req.user!.clinicId))) {
    return res.status(403).json({ error: "Admin-management permission required" });
  }
  const updated = await query<{ id: string }>(
    `UPDATE users SET credential_status = $1,
       session_version = session_version + 1, updated_at = now()
     WHERE id = $2 AND clinic_id = $3 AND role IN ('admin','therapist')
     RETURNING id`,
    [parsed.data.status, id, req.user?.clinicId]
  );
  if (!updated.rows[0]) return res.status(404).json({ error: "Staff member not found" });
  await writeAudit(req, `staff_${parsed.data.status}`, "staff", id, {});
  return res.json({ userId: id, status: parsed.data.status });
});

router.delete("/staff/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const id = String(req.params.id);
  if (id === req.user?.id) return res.status(400).json({ error: "Cannot delete your own account" });
  const target = await query<{ role: string }>(`SELECT role FROM users WHERE id = $1 AND clinic_id = $2`, [id, req.user?.clinicId]);
  if (!target.rows[0]) return res.status(404).json({ error: "Staff member not found" });
  if (target.rows[0].role === "superadmin") return res.status(403).json({ error: "Legacy superadmin accounts cannot be managed here" });
  if (target.rows[0].role === "admin" &&
      !(await canManageAdminAccounts(req.user!.id, req.user!.clinicId))) {
    return res.status(403).json({ error: "Admin-management permission required" });
  }
  const deleted = await query<{ id: string }>(
    `DELETE FROM users WHERE id = $1 AND clinic_id = $2 AND role IN ('admin','therapist') RETURNING id`,
    [id, req.user?.clinicId]
  );
  if (!deleted.rows[0]) return res.status(404).json({ error: "Staff member not found" });
  await writeAudit(req, "staff_deleted", "staff", id, {});
  return res.json({ ok: true });
});


router.patch("/staff/:id/admin-management-permission", requireAuth, requireRole("admin"), async (req, res) => {
  if (!(await canManageAdminAccounts(req.user!.id, req.user!.clinicId))) {
    return res.status(403).json({ error: "Admin-management permission required" });
  }
  if (typeof req.body?.canManageAdmins !== "boolean") {
    return res.status(400).json({ error: "canManageAdmins must be a boolean" });
  }

  const id = String(req.params.id);
  const client = await pool.connect();
  let updated: { id: string; email: string; can_manage_admins: boolean } | undefined;

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [req.user!.clinicId]);

    // Recheck permission inside the locked transaction to prevent stale authorization.
    const actorPermission = await client.query<{ can_manage_admins: boolean }>(
      "SELECT can_manage_admins FROM users WHERE id = $1 AND clinic_id = $2 AND role = 'admin' AND credential_status = 'active' FOR UPDATE",
      [req.user!.id, req.user!.clinicId]
    );
    if (actorPermission.rows[0]?.can_manage_admins !== true) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Admin-management permission required" });
    }

    const target = await client.query<{ id: string; email: string; role: string; can_manage_admins: boolean }>(
      "SELECT id, email, role, can_manage_admins FROM users WHERE id = $1 AND clinic_id = $2 FOR UPDATE",
      [id, req.user!.clinicId]
    );
    if (!target.rows[0] || target.rows[0].role !== "admin") {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Admin account not found" });
    }

    if (!req.body.canManageAdmins && target.rows[0].can_manage_admins) {
      const count = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM users WHERE clinic_id = $1 AND role = 'admin' AND can_manage_admins = TRUE AND credential_status = 'active'",
        [req.user!.clinicId]
      );
      if (Number(count.rows[0].count) <= 1) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "At least one authorized admin manager must remain" });
      }
    }

    const result = await client.query<{ id: string; email: string; can_manage_admins: boolean }>(
      "UPDATE users SET can_manage_admins = $1, updated_at = now() WHERE id = $2 AND clinic_id = $3 AND role = 'admin' RETURNING id, email, can_manage_admins",
      [req.body.canManageAdmins, id, req.user!.clinicId]
    );
    updated = result.rows[0];
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  await writeAudit(req, updated!.can_manage_admins ? "admin_management_permission_granted" : "admin_management_permission_revoked", "staff", id, {});
  return res.json({ userId: updated!.id, email: updated!.email, canManageAdmins: updated!.can_manage_admins });
});

router.get("/staff", requireAuth, requireRole("admin"), async (req, res) => {
  const rows = await query<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    credential_status: string;
    last_signed_in_at: string | null;
    created_at: string;
    can_manage_admins: boolean;
  }>(
    `SELECT id, name, email, role, credential_status, last_signed_in_at, created_at, can_manage_admins
     FROM users
     WHERE clinic_id = $1 AND role IN ('admin', 'therapist')
     ORDER BY created_at ASC`,
    [req.user?.clinicId]
  );

  return res.json({ staff: rows.rows });
});

export default router;
