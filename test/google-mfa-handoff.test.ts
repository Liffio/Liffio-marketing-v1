import assert from "node:assert/strict";
import test from "node:test";
import { takeGoogleMfaHandoff } from "@/lib/auth/google-mfa-handoff";

// v1.4 3c: Google sign-in for an MFA account lands on /login?mfa=<preAuthToken>&methods=...
const run = (search: string) => {
  const calls: unknown[][] = [];
  const out = takeGoogleMfaHandoff(
    { search, pathname: "/login", hash: "" },
    { state: null, replaceState: (...a: unknown[]) => void calls.push(a) },
  );
  return { out, calls };
};

test("reads the pending token and methods, strips both from the URL, keeps redirect", () => {
  const { out, calls } = run("?mfa=tok.abc&methods=authenticator,email&redirect=%2Fdashboard");
  assert.deepEqual(out, { preAuthToken: "tok.abc", methods: ["authenticator", "email"] });
  assert.deepEqual(calls, [[null, "", "/login?redirect=%2Fdashboard"]]);
});

test("an ordinary login URL is left alone", () => {
  const { out, calls } = run("?redirect=%2Fdashboard");
  assert.equal(out, null);
  assert.equal(calls.length, 0);
});
