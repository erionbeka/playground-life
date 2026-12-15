import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./db.ts";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(dirname, "sql");
const MIGRATION_LOCK = "SELECT pg_advisory_lock(hashtext('playground-life:migrations')::bigint)";
const MIGRATION_UNLOCK = "SELECT pg_advisory_unlock(hashtext('playground-life:migrations')::bigint)";

export async function getAvailableMigrations(): Promise<string[]> {
  const entries = await readdir(migrationsDir);
  return entries
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

export function pendingMigrations(applied: string[], available: string[]): string[] {
  const appliedSet = new Set(applied);
  return available.filter((name) => !appliedSet.has(name));
}

export async function runMigrations(): Promise<void> {
  const available = await getAvailableMigrations();
  const client = await pool.connect();
  let lockAcquired = false;

  try {
    // Hold a session-level lock across the migration set, but commit each
    // migration separately. PostgreSQL enum additions cannot be consumed
    // until the transaction that adds the enum value has committed.
    await client.query(MIGRATION_LOCK);
    lockAcquired = true;

    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
    );

    const appliedResult = await client.query<{ name: string }>(
      "SELECT name FROM schema_migrations"
    );
    const pending = pendingMigrations(
      appliedResult.rows.map((row) => row.name),
      available
    );

    for (const name of pending) {
      const sql = (await readFile(path.join(migrationsDir, name), "utf8"))
        .replace(/^\uFEFF/, "");

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (name) VALUES ($1)",
          [name]
        );
        await client.query("COMMIT");
        console.log(`Applied migration ${name}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    if (pending.length === 0) {
      console.log("Database already up to date");
    }
  } finally {
    try {
      if (lockAcquired) await client.query(MIGRATION_UNLOCK);
    } finally {
      client.release();
    }
  }
}
