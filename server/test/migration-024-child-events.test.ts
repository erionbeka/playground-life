// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(dirname, "..", "sql");
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL_MIGRATION_024;

if (!TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required; run against a disposable PostgreSQL database.");
}

async function readMigration(name: string): Promise<string> {
  return (await readFile(path.join(migrationsDir, name), "utf8")).replace(/^\uFEFF/, "");
}

let pool: Pool;

describe("migration 024 child event provenance", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DATABASE_URL });
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("adds nullable provenance columns and indexes without losing legacy events", async () => {
    for (const name of ["001_init.sql", "002_compliance.sql", "003_child_data.sql", "024_child_event_provenance.sql"]) {
      await pool.query(await readMigration(name));
    }

    await pool.query(await readMigration("024_child_event_provenance.sql"));

    const columns = await pool.query<{ column_name: string; is_nullable: string }>(
      `SELECT column_name, is_nullable
       FROM information_schema.columns
       WHERE table_name = 'child_events'
         AND column_name IN ('actor_user_id', 'actor_role', 'assignment_id', 'game_id')`
    );
    expect(columns.rows).toHaveLength(4);
    expect(columns.rows.every((column) => column.is_nullable === "YES")).toBe(true);

    const indexes = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE tablename = 'child_events'
         AND indexname IN ('child_events_assignment_idx', 'child_events_actor_idx')`
    );
    expect(indexes.rows.map((row) => row.indexname).sort()).toEqual([
      "child_events_actor_idx",
      "child_events_assignment_idx",
    ]);
  });
});
