import { execFileSync } from "node:child_process";
import { test } from "vitest";

test("generated entry registers tools and handles idle sessions without loading Pi or the Goal runtime", () => {
  execFileSync(process.execPath, ["test/support/idle-entry.mjs"], { cwd: new URL("../", import.meta.url) });
});
