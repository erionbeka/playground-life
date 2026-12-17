// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(dirname, "..", "sql");
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL_MIGRATION_025;

if (!TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required; run against a disposable PostgreSQL database.");
}

async function readMigration(name: string): Promise<string> {
  return (await readFile(path.join(migrationsDir, name), "utf8")).replace(/^\uFEFF/, "");
}

let pool: Pool;

describe("migration 025 therapy goal evidence", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DATABASE_URL });
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("adds backward-compatible goal definition fields and an idempotent evidence table", async () => {
    await pool.query(await readMigration("001_init.sql"));
    await pool.query(await readMigration("025_therapy_goal_evidence.sql"));
    await pool.query(await readMigration("025_therapy_goal_evidence.sql"));
    await pool.query(await readMigration("026_goal_evidence_result_link.sql"));
    await pool.query(await readMigration("026_goal_evidence_result_link.sql"));

    const columns = await pool.query<{ column_name: string; is_nullable: string }>(
      `SELECT column_name, is_nullable FROM information_schema.columns
       WHERE table_name = 'therapy_goals'
         AND column_name IN ('operational_definition', 'measurement_method', 'baseline_description', 'success_criteria')`
    );
    expect(columns.rows).toHaveLength(4);
    expect(columns.rows.every((column) => column.is_nullable === "YES")).toBe(true);

    const evidenceTable = await pool.query(
      "SELECT to_regclass('public.therapy_goal_evidence') AS table_name"
    );
    expect(evidenceTable.rows[0].table_name).toBe("therapy_goal_evidence");

    const linkedColumns = await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'therapy_goal_evidence'
         AND column_name IN ('assignment_id', 'game_result_id')`
    );
    expect(linkedColumns.rows.map((column) => column.column_name).sort()).toEqual([
      "assignment_id",
      "game_result_id",
    ]);

    const evidenceTypeConstraint = await pool.query<{ definition: string }>(
      `SELECT pg_get_constraintdef(oid) AS definition
       FROM pg_constraint
       WHERE conrelid = 'therapy_goal_evidence'::regclass
         AND conname = 'therapy_goal_evidence_evidence_type_check'`
    );
    expect(evidenceTypeConstraint.rows[0]?.definition).toContain("reviewed_activity");

    const deferredLinks = await pool.query<{ conname: string; condeferrable: boolean }>(
      `SELECT conname, condeferrable FROM pg_constraint
       WHERE conrelid = 'therapy_goal_evidence'::regclass
         AND conname IN ('therapy_goal_evidence_assignment_child_clinic_fk', 'therapy_goal_evidence_result_child_assignment_fk')`
    );
    expect(deferredLinks.rows).toHaveLength(2);
    expect(deferredLinks.rows.every((constraint) => constraint.condeferrable)).toBe(true);

    const indexes = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE tablename = 'therapy_goal_evidence'
       AND indexname IN ('therapy_goal_evidence_goal_observed_idx', 'therapy_goal_evidence_child_clinic_idx')`
    );
    expect(indexes.rows.map((row) => row.indexname).sort()).toEqual([
      "therapy_goal_evidence_child_clinic_idx",
      "therapy_goal_evidence_goal_observed_idx",
    ]);
  });
});
