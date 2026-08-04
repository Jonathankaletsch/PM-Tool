---
name: App Vitest environment
description: Environment variables required when running the web app's Vitest suite directly
---

The web app's Vite configuration validates `PORT` and `BASE_PATH` at module load time, and Vitest loads that configuration.

**Why:** Running the app test script without workflow-provided variables fails before any test file is collected.

**How to apply:** Keep the app test script self-contained by setting a harmless test port and root base path before invoking Vitest.