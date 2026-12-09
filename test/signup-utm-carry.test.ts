import assert from "node:assert/strict";
import test from "node:test";
import { captureFirstTouch, carryUtmToSignupUrl } from "@/lib/attribution/first-touch";

// v1.4 10.2: UTMs survive the full-page-load click to /register (EU/UK visitors without consent).
const T0 = new Date("2026-12-09T10:00:00Z");

test("a visitor who landed with UTMs carries them onto the signup link", () => {
  const touch = captureFirstTouch({ href: "https://liffio.com/pricing?utm_source=ig&utm_medium=bio&utm_campaign=dec", now: T0 });
  const url = new URL("https://liffio.com/register");
  assert.equal(carryUtmToSignupUrl(url, touch), true);
  assert.equal(url.searchParams.get("utm_source"), "ig");
  assert.equal(url.searchParams.get("utm_medium"), "bio");
  assert.equal(url.searchParams.get("utm_campaign"), "dec");
  assert.equal(url.searchParams.has("utm_term"), false);
});

test("the register page reads them back off its own URL, so the signup is credited", () => {
  const url = new URL("https://liffio.com/register");
  carryUtmToSignupUrl(url, captureFirstTouch({ href: "https://liffio.com/?utm_source=chatgpt.com", now: T0 }));
  const onRegister = captureFirstTouch({ href: url.toString(), now: T0 });
  assert.equal(onRegister.utmSource, "chatgpt.com");
});

test("a link that already names a campaign is left alone; no touch adds nothing", () => {
  const explicit = new URL("https://liffio.com/register?utm_source=newsletter");
  assert.equal(carryUtmToSignupUrl(explicit, { utmSource: "ig" }), false);
  assert.equal(explicit.searchParams.get("utm_source"), "newsletter");
  const plain = new URL("https://liffio.com/register?ref=ABC");
  assert.equal(carryUtmToSignupUrl(plain, null), false);
  assert.equal(carryUtmToSignupUrl(plain, { landingPath: "/" }), false);
  assert.equal(plain.toString(), "https://liffio.com/register?ref=ABC");
});
