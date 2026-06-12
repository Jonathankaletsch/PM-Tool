---
name: Monorepo libs must be built before app typecheck
description: tsc project-reference libs aren't prebuilt; build them first
---

The shared libs (`lib/db`, `lib/api-client-react`, `lib/api-zod`, `lib/api-spec`) are
TypeScript project references and are **not** prebuilt in a fresh environment.

**Rule:** run `pnpm run typecheck:libs` (which is `tsc --build`) BEFORE
`pnpm --filter @workspace/app run typecheck`. Otherwise the app typecheck reads stale/missing
`dist` + `.d.ts` and either errors spuriously or hides real errors.

**How to apply:** verification sequence is
`pnpm run typecheck:libs && pnpm --filter @workspace/app run typecheck`.
