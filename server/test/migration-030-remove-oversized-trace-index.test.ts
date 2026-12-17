// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(dirname, "..", "sql");
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL_MIGRATION_030;

if (!TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required; run against a disposable PostgreSQL database.");
}

async function readMigration(name: string): Promise<string> {
  return (await readFile(path.join(migrationsDir, name), "utf8")).replace(/^\uFEFF/, "");
}

let pool: Pool;

describe("migration 030 removes oversized trace B-tree index", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DATABASE_URL });
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("removes only the index, preserves result data structures, and is safe to reapply", async () => {
    await pool.query(await readMigration("001_init.sql"));
    await pool.query(await readMigration("002_compliance.sql"));

    const before = await pool.query<{ index_name: string | null }>(
      "SELECT to_regclass('public.results_metrics_traces_idx')::text AS index_name"
    );
    expect(before.rows[0].index_name).toBe("results_metrics_traces_idx");

    const migration = await readMigration("030_remove_oversized_trace_index.sql");
    await pool.query(migration);
    await pool.query(migration);

    const after = await pool.query<{ index_name: string | null }>(
      "SELECT to_regclass('public.results_metrics_traces_idx')::text AS index_name"
    );
    expect(after.rows[0].index_name).toBeNull();

    const table = await pool.query<{ table_name: string | null }>(
      "SELECT to_regclass('public.game_results')::text AS table_name"
    );
    expect(table.rows[0].table_name).toBe("game_results");

    const metricsColumn = await pool.query<{ column_name: string }>(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'game_results'
         AND column_name = 'metrics'`
    );
    expect(metricsColumn.rows).toHaveLength(1);
  });
});
