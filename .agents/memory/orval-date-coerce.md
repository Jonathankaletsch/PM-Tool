---
name: Orval date query param coercion
description: Why date query/path params 400 unless orval zod coerce includes 'date'
---

In `lib/api-spec/orval.config.ts` the zod generator's `override.zod.coerce` controls which
types get `zod.coerce.*` instead of strict `zod.*`. Query and path params arrive over HTTP
as **strings**, so a `format: date` param generated as `zod.date()` rejects every request
with a 400 (`expected date, received string`).

**Rule:** include `'date'` in both `coerce.query` and `coerce.param` (in addition to
`'boolean','number','string'`). That makes the server schema `zod.coerce.date()`, which
parses the ISO string the orval TS client sends.

**Why:** symptom was hard 400s on `/dashboard/timeline` and `/dashboard/resource-capacity`
even though the handlers don't even use the dates. The TS client type marks the date params
required (`startDate: string`), so callers must send them — and the server must accept them.

**How to apply:** after editing orval.config.ts, run `pnpm --filter @workspace/api-spec run codegen`
(runs orval + typecheck:libs) and restart the api-server workflow so the rebuilt zod is used.
