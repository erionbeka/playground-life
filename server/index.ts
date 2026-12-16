import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config, databaseTarget } from "./config.ts";
import { closePool } from "./db.ts";
import authRoutes from "./routes/auth.ts";
import childrenRoutes from "./routes/children.ts";
import familiesRoutes from "./routes/families.ts";
import assignmentRoutes from "./routes/assignments.ts";
import auditRoutes from "./routes/audit.ts";
import gameRoutes from "./routes/games.ts";
import goalsRoutes from "./routes/goals.ts";
import sessionsRoutes from "./routes/sessions.ts";
import observationsRoutes from "./routes/observations.ts";
import familySessionRoutes from "./routes/familySession.ts";
import { securityRoutes } from "./routes/security.ts";
import { adminComplianceRoutes } from "./routes/admin-compliance.ts";
import researchRoutes from "./routes/research.ts";
import { childDataRoutes } from "./routes/childData.ts";
import { rewardRoutes } from "./routes/rewards.ts";
import { healthRoutes } from "./routes/health.ts";
import superadminRoutes from "./routes/superadmin.ts";
import { csrfOriginGuard } from "./middleware.ts";
import { requestObservability } from "./observability.ts";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // Read the client address from the proxy header when the API sits behind
  // nginx. Without this every request looks like it comes from the proxy,
  // which makes the rate limiter count all visitors as one caller and puts
  // the proxy's address in the audit log.
  app.set("trust proxy", config.TRUST_PROXY);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'", "https:", "wss:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(requestObservability);
  // Protect every mutating API route before any router can handle it.
  app.use(csrfOriginGuard);
  app.use("/api", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: (req) => req.path === "/health",
  }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/superadmin", superadminRoutes);
  app.use("/api/children", childrenRoutes);
  app.use("/api/families", familiesRoutes);
  app.use("/api/assignments", assignmentRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/games", gameRoutes);
  app.use("/api/goals", goalsRoutes);
  app.use("/api/sessions", sessionsRoutes);
  app.use("/api/observations", observationsRoutes);
  app.use("/api/family", familySessionRoutes);
  app.use("/api/security", securityRoutes);
  app.use("/api/admin/compliance", adminComplianceRoutes);
  app.use("/api/research", researchRoutes);
  app.use("/api", childDataRoutes);
  app.use("/api", rewardRoutes);

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error(error);
    return res.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}

const PROBE_TIMEOUT_MS = 5000;

/**
 * `SELECT 1` bounded by a timeout. A wedged database must not keep the API
 * from opening its port, so the probe gives up instead of waiting forever.
 */
export async function probeDatabase(timeoutMs = PROBE_TIMEOUT_MS) {
  const { query } = await import("./db.ts");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no response within ${timeoutMs}ms`)), timeoutMs);
  });

  try {
    return await Promise.race([query("SELECT 1"), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

if (process.env.NODE_ENV !== "test") {
  try {
    await probeDatabase();
    console.log("Playground Life database connected");
    const { runMigrations } = await import("./migration.ts");
    await runMigrations();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("=".repeat(72));
    console.error("Playground Life API cannot reach the database.");
    console.error("  Database:     " + databaseTarget());
    console.error("  Error:        " + message);
    console.error("=".repeat(72));
    // Production containers must not appear healthy while the database or
    // migrations are unavailable. Compose/Kubernetes will retry the process.
    if (config.NODE_ENV === "production") throw error;
  }

  const server = createApp().listen(config.PORT, config.BIND_HOST, () => {
    console.log("Playground Life API listening on port " + config.PORT);
  });

  const mailerTimer = setInterval(() => {
    import("./lib/mailer.ts")
      .then((m) => m.deliverQueued())
      .catch((e) => console.error("mail delivery error:", e));
  }, 5 * 60 * 1000);
  import("./lib/mailer.ts")
    .then((m) => m.deliverQueued())
    .catch((e) => console.error("mail delivery error:", e));

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("Received " + signal + "; closing Playground Life API");
    const forceExit = setTimeout(() => {
      console.error("Graceful shutdown timed out");
      process.exit(1);
    }, 10_000);
    forceExit.unref();
    clearInterval(mailerTimer);
    server.close(async (error) => {
      if (error) console.error("HTTP server shutdown error:", error);
      try {
        await closePool();
        clearTimeout(forceExit);
        process.exitCode = error ? 1 : 0;
      } catch (closeError) {
        console.error("Database pool shutdown error:", closeError);
        clearTimeout(forceExit);
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
  });
  process.on("uncaughtException", (error) => {
    console.error("Uncaught exception; terminating:", error);
    process.exit(1);
  });
}

export { databaseTarget };
