import assert from "node:assert/strict";
import test from "node:test";
import { googleAuthUrl } from "@/lib/auth/api";

// v1.4 10.3: a Google signup carries the visitor's attribution to the API.
test("the Google sign-in URL carries the attribution as JSON in attr", () => {
  const url = new URL(googleAuthUrl("/dashboard", "https://liffio.com", undefined, { utmSource: "ig", landingPath: "/pricing" }), "https://api.liffio.com");
  assert.deepEqual(JSON.parse(url.searchParams.get("attr")!), { utmSource: "ig", landingPath: "/pricing" });
  assert.equal(url.searchParams.get("redirect"), "/dashboard");
});

test("no attribution, no attr parameter", () => {
  const url = new URL(googleAuthUrl("/dashboard", "https://liffio.com", undefined, undefined), "https://api.liffio.com");
  assert.equal(url.searchParams.has("attr"), false);
});
