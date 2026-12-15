/**
 * Copyright (c) 2026 Erion Beka. All rights reserved.
 * SPDX-License-Identifier: LicenseRef-Proprietary
 */
import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { query } from "../db.ts";
import { metricsSnapshot } from "../observability.ts";
import type { Request, Response } from "express";

export const healthRoutes = Router();

/**
 * Liveness + readiness probe. Mounted under /api so the production nginx
 * `location /api/` proxy forwards it (a root-level /health is not reachable
 * from the tunnel). Returns ok:false with 503 when the database is unreachable
 * so uptime monitors and the deploy checklist can tell "process up" apart from
 * "process up but can't serve".
 */
const HEALTH_PROBE_TIMEOUT_MS = 5000;

/**
 * Bounded so a database that accepts the connection but never answers cannot
 * hang the health route — an orchestrator needs a verdict, not a hang.
 */
async function probeDatabase() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no response within ${HEALTH_PROBE_TIMEOUT_MS}ms`)), HEALTH_PROBE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([query("SELECT 1"), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

healthRoutes.get("/health", async (_req: Request, res: Response) => {
  const startedAt = process.uptime();
  let database: "ok" | "error" = "ok";
  try {
    await probeDatabase();
  } catch {
    database = "error";
  }

  const ok = database === "ok";
  return res.status(ok ? 200 : 503).json({
    ok,
    database,
    uptimeSeconds: Math.round(startedAt),
    timestamp: new Date().toISOString(),
  });
});

/** Operational metrics are disabled unless an explicit secret is configured. */
healthRoutes.get("/metrics", async (req: Request, res: Response) => {
  const expected = process.env.METRICS_TOKEN;
  if (!expected) return res.status(503).json({ error: "Metrics endpoint is disabled" });

  const supplied = req.header("x-metrics-token") || "";
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  const matches = expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
  if (!matches) return res.status(403).json({ error: "Forbidden" });

  try {
    const counts = await query<{ users: string; clinics: string; children: string }>(
      `SELECT
         (SELECT count(*)::text FROM users) AS users,
         (SELECT count(*)::text FROM clinics) AS clinics,
         (SELECT count(*)::text FROM children) AS children`
    );
    return res.json({
      ...metricsSnapshot(),
      uptimeSeconds: Math.round(process.uptime()),
      memory: process.memoryUsage(),
      databaseCounts: {
        users: Number(counts.rows[0]?.users || 0),
        clinics: Number(counts.rows[0]?.clinics || 0),
        children: Number(counts.rows[0]?.children || 0),
      },
    });
  } catch {
    return res.status(503).json({ error: "Metrics are temporarily unavailable" });
  }
});
