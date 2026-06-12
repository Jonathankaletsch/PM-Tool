import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { adminUrl, testDbName, testUrl } from "./helpers/testDb";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

async function dropTestDb(): Promise<void> {
  const admin = new pg.Pool({ connectionString: adminUrl });
  try {
    await admin.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [testDbName],
    );
    await admin.query(`DROP DATABASE IF EXISTS ${testDbName}`);
  } finally {
    await admin.end();
  }
}

export default async function setup(): Promise<() => Promise<void>> {
  await dropTestDb();

  const admin = new pg.Pool({ connectionString: adminUrl });
  try {
    await admin.query(`CREATE DATABASE ${testDbName}`);
  } finally {
    await admin.end();
  }

  execSync("pnpm --filter @workspace/db run push-force", {
    cwd: repoRoot,
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: "inherit",
  });

  return async () => {
    await dropTestDb();
  };
}
