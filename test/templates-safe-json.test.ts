import test from "node:test";
import assert from "node:assert/strict";

import { serializeForScript } from "@/lib/safe-json";
import { blobColour, luminance, themeColours, themeStyle } from "@/lib/profile-look";

test("serializeForScript escapes the five characters and still parses back", () => {
  const value = { name: "</script><script>alert(1)</script>", amp: "a & b", ls: "x\u2028y\u2029z" };
  const out = serializeForScript(value);
  assert.equal(/[<>&\u2028\u2029]/.test(out), false);
  assert.ok(out.includes("\\u003c/script\\u003e"));
  assert.ok(out.includes("\\u0026"));
  assert.ok(out.includes("\\u2028") && out.includes("\\u2029"));
  assert.deepEqual(JSON.parse(out), value);
});

test("serializeForScript never returns undefined", () => {
  assert.equal(serializeForScript(undefined), "null");
});

test("preset themes use the preview's colours", () => {
  const c = themeColours({ theme: "ocean", hex: "#000000" });
  assert.equal(c.ac, "#0F74C5");
  assert.equal(c.acs, "#EAF4FB");
  assert.equal(c.acon, "#fff");
  assert.ok(c.cg.startsWith("linear-gradient("));
});

test("a light custom colour gets dark button text; values are only hex codes", () => {
  const light = themeColours({ theme: "custom", hex: "#FFE066" });
  assert.equal(light.acon, "#160A08");
  assert.ok(luminance("#FFE066") > 0.36);
  const dark = themeColours({ theme: "custom", hex: "#7A33D6" });
  assert.equal(dark.acon, "#fff");
  for (const v of Object.values(themeStyle({ theme: "custom", hex: "#7A33D6" }))) {
    assert.match(v, /^(#[0-9A-Fa-f]{3,6}|linear-gradient\(120deg,#[0-9A-F]{6} 0%,#[0-9A-F]{6} 52%,#[0-9A-F]{6} 100%\))$/);
  }
  assert.equal(themeColours({ theme: "custom", hex: "red;x" }).ac, "#F5184C");
});

test("blob colour is stable for a seed", () => {
  assert.equal(blobColour("abc"), blobColour("abc"));
  assert.match(blobColour("abc"), /^#[0-9A-F]{6}$/);
});
