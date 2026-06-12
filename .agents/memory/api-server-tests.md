---
name: api-server test isolation
description: How the @workspace/api-server vitest suite isolates the database so it never touches dev data.
---

# api-server test DB isolation

The api-server vitest suite runs against a **separate** Postgres database
(`heliumdb_apiserver_test`), never the dev DB — the dev DB holds real seed data.

**Why:** `@workspace/db` opens its pool from `DATABASE_URL` at import time, so
the only way to redirect it is to set `DATABASE_URL` *before* the module loads.

**How to apply:**
- `test/helpers/testDb.ts` derives the test URL by swapping the DB name in
  `DATABASE_URL`.
- `test/globalSetup.ts` drops+creates the test DB and runs
  `pnpm --filter @workspace/db run push-force` (with `DATABASE_URL` overridden)
  to materialize the schema; drops it again on teardown (terminate backends
  first or DROP DATABASE fails on lingering connections).
- `test/setup.ts` (setupFiles) sets `process.env.DATABASE_URL` to the test URL
  and only then dynamically imports `@workspace/db`; closes the pool in afterAll.
- vitest config: `pool: "forks"`, `fileParallelism: false` (serial, single DB).
- `pg`/`@types/pg` must be a direct devDep of api-server for globalSetup's admin
  connection (it's not otherwise a direct dep).
- Vitest 4 removed `test.poolOptions` — use top-level options instead.
