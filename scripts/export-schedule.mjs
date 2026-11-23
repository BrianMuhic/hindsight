#!/usr/bin/env node
/** Thin wrapper so `node scripts/export-schedule.mjs` still works. */
import { spawnSync } from "node:child_process";

const result = spawnSync(
  "npx",
  ["--yes", "tsx", "scripts/export-schedule.ts", ...process.argv.slice(2)],
  { cwd: process.cwd(), stdio: "inherit" },
);
process.exit(result.status ?? 1);
