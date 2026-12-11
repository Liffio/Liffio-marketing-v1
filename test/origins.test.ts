import { test } from "node:test";
import assert from "node:assert/strict";
import { API_ORIGIN, APP_ORIGIN, pickOrigin } from "../src/lib/origins";

const LIVE = "https://api.liffio.com";
const LOCAL = "http://localhost:3001";

test("next dev ignores a live address and the missing one", () => {
  assert.equal(pickOrigin(LIVE, LIVE, LOCAL, true), LOCAL);
  assert.equal(pickOrigin(undefined, LIVE, LOCAL, true), LOCAL);
  assert.equal(pickOrigin("http://localhost.liffio.com", LIVE, LOCAL, true), LOCAL);
  assert.equal(pickOrigin("http://localhost:4001/", LIVE, LOCAL, true), "http://localhost:4001");
});

test("live builds keep their defaults and their configured address", () => {
  assert.equal(pickOrigin(undefined, LIVE, LOCAL, false), LIVE);
  assert.equal(pickOrigin("https://staging.example.com/", LIVE, LOCAL, false), "https://staging.example.com");
  assert.equal(API_ORIGIN, LIVE);
  assert.equal(APP_ORIGIN, "https://app.liffio.com");
});
