import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

interface PathMetric {
  requests: number;
  errors: number;
  totalDurationMs: number;
}

const pathMetrics = new Map<string, PathMetric>();
let requestCount = 0;
let errorCount = 0;
let totalDurationMs = 0;

function safeMetricPath(path: string): string {
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, "/:id")
    .replace(/\/[0-9a-f]{24}(?=\/|$)/gi, "/:id")
    .replace(/\/\d+(?=\/|$)/g, "/:id")
    .slice(0, 160);
}

/** Attach a bounded request ID, aggregate operational metrics and log completion. */
export function requestObservability(req: Request, res: Response, next: NextFunction) {
  const suppliedId = req.header("x-request-id");
  const requestId = suppliedId && /^[A-Za-z0-9._-]{1,64}$/.test(suppliedId)
    ? suppliedId
    : randomUUID();
  const path = safeMetricPath(req.path);
  const startedAt = process.hrtime.bigint();

  res.setHeader("x-request-id", requestId);
  requestCount += 1;

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const failed = res.statusCode >= 400;
    totalDurationMs += durationMs;
    if (failed) errorCount += 1;

    const metric = pathMetrics.get(path) ?? { requests: 0, errors: 0, totalDurationMs: 0 };
    metric.requests += 1;
    if (failed) metric.errors += 1;
    metric.totalDurationMs += durationMs;
    if (pathMetrics.has(path) || pathMetrics.size < 100) {
      pathMetrics.set(path, metric);
    }

    if (process.env.NODE_ENV === "production") {
      console.info(JSON.stringify({
        level: "info",
        requestId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      }));
    }
  });

  return next();
}

export function metricsSnapshot() {
  return {
    requests: requestCount,
    errors: errorCount,
    averageResponseTimeMs: requestCount === 0 ? 0 : Math.round((totalDurationMs / requestCount) * 100) / 100,
    byPath: Array.from(pathMetrics.entries()).map(([path, metric]) => ({
      path,
      requests: metric.requests,
      errors: metric.errors,
      averageResponseTimeMs: metric.requests === 0
        ? 0
        : Math.round((metric.totalDurationMs / metric.requests) * 100) / 100,
    })).sort((a, b) => b.requests - a.requests),
  };
}
