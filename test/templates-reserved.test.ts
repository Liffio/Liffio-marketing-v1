import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import path from "node:path";

import { MARKETING_TOP_LEVEL_NAMES, USERNAME_RE } from "@/lib/templates-store";

/*
  Every top-level liffio.com path that could also be a username must be on the API's
  RESERVED_USERNAMES (Backend src/types/templates.ts). This keeps the list this site hands over
  complete: a new page or public file that looks like a username fails here until it is added
  (and then added on the API side).
*/

const root = process.cwd();

function topLevelNames(): string[] {
  const names: string[] = [];
  const app = path.join(root, "src", "app");
  for (const entry of readdirSync(app, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (/^\(.*\)$/.test(entry.name)) {
      // A route group adds its children at the top level.
      for (const child of readdirSync(path.join(app, entry.name), { withFileTypes: true })) if (child.isDirectory()) names.push(child.name);
    } else if (!entry.name.startsWith("_") && !entry.name.startsWith("[")) {
      names.push(entry.name);
    }
  }
  for (const entry of readdirSync(path.join(root, "public"))) names.push(entry.toLowerCase());
  return names;
}

test("every username-shaped top-level path is in MARKETING_TOP_LEVEL_NAMES", () => {
  const missing = topLevelNames().filter((n) => USERNAME_RE.test(n) && !MARKETING_TOP_LEVEL_NAMES.includes(n));
  assert.deepEqual(missing, []);
});

test("the list itself holds only username-shaped names (single letters like t and u are kept anyway)", () => {
  assert.deepEqual(MARKETING_TOP_LEVEL_NAMES.filter((n) => n.length > 1 && !USERNAME_RE.test(n)), []);
});
