const { spawnSync } = require("node:child_process");
const dotenv = require("dotenv");

dotenv.config({ quiet: true });

function fail(message) {
  process.stderr.write(`Refusing to run tests: ${message}\n`);
  process.exit(1);
}

const rawDatabaseUrl = process.env.DATABASE_URL;
if (!rawDatabaseUrl) fail("DATABASE_URL is not set");

let baseUrl;
try {
  baseUrl = new URL(rawDatabaseUrl);
} catch {
  fail("DATABASE_URL is not a valid URL");
}

if (!["postgres:", "postgresql:"].includes(baseUrl.protocol)) {
  fail("DATABASE_URL must use PostgreSQL");
}
if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(baseUrl.hostname)) {
  fail("DATABASE_URL must point to a local PostgreSQL server");
}
if (!["/playground_life", "/playground_test"].includes(baseUrl.pathname)) {
  fail("DATABASE_URL must target the local playground_life or CI playground_test database");
}
if (baseUrl.search || baseUrl.hash) {
  fail("DATABASE_URL must not contain query parameters or a fragment");
}

const isolatedDatabases = {
  TEST_DATABASE_URL_MIGRATIONS_020_023: "playground_test_migrations_020_023",
  TEST_DATABASE_URL_MIGRATION_024: "playground_test_migration_024",
  TEST_DATABASE_URL_MIGRATION_025: "playground_test_migration_025",
  TEST_DATABASE_URL_MIGRATION_030: "playground_test_migration_030",
};

const env = { ...process.env };
for (const [key, databaseName] of Object.entries(isolatedDatabases)) {
  const isolatedUrl = new URL(baseUrl.toString());
  isolatedUrl.pathname = `/${databaseName}`;
  env[key] = isolatedUrl.toString();
}

// Prevent tests from accidentally using the production-like base URL directly.
env.DATABASE_URL = "postgres://test:test@127.0.0.1:5432/test";
env.NODE_ENV = "test";

process.stdout.write("Running Vitest with four isolated migration databases.\n");
const vitest = require("node:path").join(process.cwd(), "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(process.execPath, [vitest, "run"], {
  stdio: "inherit",
  env,
  cwd: process.cwd(),
});

process.exit(result.status ?? 1);
