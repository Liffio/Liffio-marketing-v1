import test from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_REVALIDATE_PATHS, handleRevalidate, secretMatches } from "@/lib/revalidate-handler";

/*
  POST /api/revalidate, the route the backend's publisher calls after each
  Atlas write. Next's revalidateTag/revalidatePath are replaced by recorders.
*/

const SECRET = "s3cret-revalidate";

function harness(opts: { secret?: string | undefined; throws?: boolean } = {}) {
  const calls = { expired: 0, paths: [] as string[], logs: [] as string[] };
  const deps = {
    secret: "secret" in opts ? opts.secret : SECRET,
    expirePricing: () => {
      if (opts.throws) throw new Error("cache handler down");
      calls.expired += 1;
    },
    revalidatePath: (p: string) => void calls.paths.push(p),
    log: (m: string) => void calls.logs.push(m),
  };
  const call = async (query: string, body?: string) => {
    const res = await handleRevalidate(
      new Request(`https://liffio.com/api/revalidate${query}`, { method: "POST", body }),
      deps,
    );
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  return { calls, call };
}

test("valid secret: 200, the pricing tag expired, the default paths marked", async () => {
  const { calls, call } = harness();
  const res = await call(`?secret=${SECRET}`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { revalidated: true, paths: ["/pricing", "/"] });
  assert.equal(calls.expired, 1);
  assert.deepEqual(calls.paths, [...DEFAULT_REVALIDATE_PATHS]);
});

test("valid secret with the backend's body: each path marked once", async () => {
  const { calls, call } = harness();
  const paths = ["/", "/pricing", "/affiliate", "/creators-program", "/instagram-automation-for-agencies", "/pricing"];
  const res = await call(`?secret=${SECRET}`, JSON.stringify({ paths }));
  assert.equal(res.status, 200);
  assert.deepEqual(calls.paths, ["/", "/pricing", "/affiliate", "/creators-program", "/instagram-automation-for-agencies"]);
  assert.equal(calls.expired, 1);
});

test("a body without paths uses the defaults", async () => {
  const { calls, call } = harness();
  assert.equal((await call(`?secret=${SECRET}`, "{}")).status, 200);
  assert.deepEqual(calls.paths, ["/pricing", "/"]);
});

test("invalid secret: 401 and nothing revalidated", async () => {
  const { calls, call } = harness();
  const res = await call("?secret=wrong");
  assert.equal(res.status, 401);
  assert.deepEqual(res.body, { error: "Invalid secret" });
  assert.equal(calls.expired, 0);
  assert.deepEqual(calls.paths, []);
});

test("missing secret: 401 and nothing revalidated", async () => {
  const { calls, call } = harness();
  assert.equal((await call("")).status, 401);
  assert.equal((await call("?secret=")).status, 401);
  assert.equal(calls.expired, 0);
});

test("REVALIDATION_SECRET unset: every call is refused, even one that sends no secret", async () => {
  const { calls, call } = harness({ secret: undefined });
  for (const query of ["", "?secret=", "?secret=undefined", `?secret=${SECRET}`]) {
    assert.equal((await call(query)).status, 401, query);
  }
  assert.equal(calls.expired, 0);
  assert.match(calls.logs[0], /REVALIDATION_SECRET is not set/);
});

test("malformed paths or body: 400 and nothing revalidated", async () => {
  const { calls, call } = harness();
  for (const body of [
    JSON.stringify({ paths: ["https://evil.example/"] }),
    JSON.stringify({ paths: ["//evil.example"] }),
    JSON.stringify({ paths: "/pricing" }),
    JSON.stringify({ paths: [42] }),
    JSON.stringify({ paths: Array.from({ length: 21 }, (_, i) => `/p${i}`) }),
    JSON.stringify(["/pricing"]),
    "not json",
  ]) {
    assert.equal((await call(`?secret=${SECRET}`, body)).status, 400, body);
  }
  assert.equal(calls.expired, 0);
  assert.deepEqual(calls.paths, []);
});

test("a revalidation error is a 500, not a crash", async () => {
  const { call, calls } = harness({ throws: true });
  const res = await call(`?secret=${SECRET}`);
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { error: "Revalidation failed" });
  assert.match(calls.logs[0], /cache handler down/);
});

test("secretMatches: exact match only", () => {
  assert.equal(secretMatches(SECRET, SECRET), true);
  assert.equal(secretMatches(`${SECRET}x`, SECRET), false);
  assert.equal(secretMatches(SECRET.slice(1), SECRET), false);
  assert.equal(secretMatches(null, SECRET), false);
  assert.equal(secretMatches("", ""), false);
  assert.equal(secretMatches("x", undefined), false);
});
