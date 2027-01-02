import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// UI polish item 11 (29 Dec): official files only for Instagram and YouTube; every other network is named.
test("the public profile shows official logo files, and a name beside every other network", () => {
  const icons = read("src/components/templates/TemplateIcon.tsx");
  assert.doesNotMatch(icons, /<svg|<path/, "no hand-drawn logo");
  for (const [, file] of icons.matchAll(/(?:instagram|youtube): "([^"]+)"/g)) assert.ok(existsSync(new URL(`../public/logo/brands/${file}`, import.meta.url)), file);
  for (const s of ["instagram", "youtube"]) assert.ok(existsSync(new URL(`../public/logo/brands/${s}.SOURCES.md`, import.meta.url)), s);
  const profile = read("src/components/templates/ProfileView.tsx");
  for (const type of ["wa", "x", "li"]) assert.match(profile, new RegExp(`\\b${type}: \\{[^\\n]*mark: "named"`), type);
  for (const type of ["ig", "yt"]) assert.match(profile, new RegExp(`\\b${type}: \\{[^\\n]*BrandLogo[^\\n]*mark: "logo"`), type);
});
