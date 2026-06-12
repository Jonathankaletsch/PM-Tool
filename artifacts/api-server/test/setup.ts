import { afterAll } from "vitest";
import { testUrl } from "./helpers/testDb";

process.env["DATABASE_URL"] = testUrl;

const { pool } = await import("@workspace/db");

afterAll(async () => {
  await pool.end();
});
