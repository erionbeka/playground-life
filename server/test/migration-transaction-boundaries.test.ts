// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { poolConnectMock, clientQueryMock, clientReleaseMock, readdirMock, readFileMock } = vi.hoisted(() => {
  const clientQuery = vi.fn(async (_sql: string) => ({ rows: [] as Array<{ name?: string }> }));
  const release = vi.fn();
  return {
    poolConnectMock: vi.fn(async () => ({ query: clientQuery, release })),
    clientQueryMock: clientQuery,
    clientReleaseMock: release,
    readdirMock: vi.fn(async () => ["001_add_enum.sql", "002_use_enum.sql"]),
    readFileMock: vi.fn(async (filePath: string): Promise<string> =>
      filePath.endsWith("001_add_enum.sql")
        ? "ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'superadmin';"
        : "UPDATE users SET role = 'superadmin' WHERE role = 'admin';"
    ),
  };
});

vi.mock("../db.ts", () => ({
  pool: { connect: poolConnectMock },
}));

vi.mock("node:fs/promises", () => ({
  readdir: readdirMock,
  readFile: readFileMock,
}));

import { runMigrations } from "../migration.ts";

beforeEach(() => {
  clientQueryMock.mockReset();
  clientQueryMock.mockImplementation(async () => ({ rows: [] }));
  clientReleaseMock.mockClear();
  poolConnectMock.mockClear();
  poolConnectMock.mockResolvedValue({ query: clientQueryMock, release: clientReleaseMock });
  readdirMock.mockClear();
  readdirMock.mockResolvedValue(["001_add_enum.sql", "002_use_enum.sql"]);
  readFileMock.mockClear();
  readFileMock.mockImplementation(async (filePath: string) =>
    filePath.endsWith("001_add_enum.sql")
      ? "ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'superadmin';"
      : "UPDATE users SET role = 'superadmin' WHERE role = 'admin';"
  );
});

describe("migration transaction boundaries", () => {
  it("commits each migration separately while holding one advisory lock", async () => {
    await runMigrations();

    const sqlCalls = clientQueryMock.mock.calls.map(([sql]) => String(sql));
    const enumIndex = sqlCalls.findIndex((sql) => sql.includes("ALTER TYPE user_role"));
    const firstCommit = sqlCalls.indexOf("COMMIT");
    const secondBegin = sqlCalls.lastIndexOf("BEGIN");
    const promoteIndex = sqlCalls.findIndex((sql) => sql.includes("UPDATE users SET role = 'superadmin'"));
    const lastCommit = sqlCalls.lastIndexOf("COMMIT");

    expect(sqlCalls[0]).toContain("pg_advisory_lock");
    expect(enumIndex).toBeGreaterThan(sqlCalls.indexOf("BEGIN"));
    expect(firstCommit).toBeGreaterThan(enumIndex);
    expect(secondBegin).toBeGreaterThan(firstCommit);
    expect(promoteIndex).toBeGreaterThan(secondBegin);
    expect(lastCommit).toBeGreaterThan(promoteIndex);
    expect(sqlCalls.at(-1)).toContain("pg_advisory_unlock");
    expect(clientReleaseMock).toHaveBeenCalledOnce();
  });

  it("rolls back a failed migration and still releases the advisory lock", async () => {
    clientQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FAIL MIGRATION")) throw new Error("migration failed");
      return { rows: [] };
    });
    readFileMock.mockResolvedValue("FAIL MIGRATION");

    await expect(runMigrations()).rejects.toThrow("migration failed");
    const sqlCalls = clientQueryMock.mock.calls.map(([sql]) => String(sql));
    expect(sqlCalls).toContain("ROLLBACK");
    expect(sqlCalls.at(-1)).toContain("pg_advisory_unlock");
    expect(clientReleaseMock).toHaveBeenCalledOnce();
  });
});
