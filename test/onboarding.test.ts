import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

// No browser storage in this runner: a minimal in-memory stand-in for both.
class FakeStorage {
  #data = new Map<string, string>();
  getItem = (key: string) => this.#data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.#data.set(key, value);
  removeItem = (key: string) => void this.#data.delete(key);
  clear = () => this.#data.clear();
}
const g = globalThis as unknown as { sessionStorage: FakeStorage; localStorage: FakeStorage };
g.sessionStorage = new FakeStorage();
g.localStorage = new FakeStorage();

import { rememberPendingHold } from "@/lib/partner-claim";
import { ApiError, submitSignupConsent } from "@/lib/auth/api";
import { countryHelp } from "@/lib/auth/country-help";
import { forgetPendingPlan, pendingPaidPlan, rememberPendingPlan } from "@/lib/auth/pending-plan";
import {
  clearSignupDraft,
  readSignupDraft,
  saveSignupDraft,
  splitName,
  startingCountry,
} from "@/lib/auth/signup-draft";
import { nextSignupStep, opensBeforeOnboarding, stepAfterSignup } from "@/lib/auth/signup-steps";
import { problemForError, problemForReason } from "@/lib/onboarding/connect-errors";
import {
  answersPatch,
  forgetTabCopy,
  goalPatch,
  readAnswers,
  readTabCopy,
  rememberRedirect,
  rememberedRedirect,
  resumeStep,
  saveTabCopy,
  stepFromAddress,
} from "@/lib/onboarding/progress";
import { goalOptionsForRole, TEMPLATES } from "@/lib/onboarding/templates";

beforeEach(() => {
  g.sessionStorage.clear();
  g.localStorage.clear();
});

const state = (over: object = {}) => ({ termsAccepted: true, emailVerified: true, isOnboarded: false, ...over });
const landsOn = (step: ReturnType<typeof nextSignupStep>) =>
  step.kind === "site" ? step.path : `app:${new URL(step.url).searchParams.get("redirect")}`;

/* ---- the order of steps ---- */

test("an email signup: confirm the email, then the app's onboarding (PF.12: the app owns onboarding)", () => {
  assert.equal(landsOn(nextSignupStep(state({ emailVerified: false }), "t")), "/confirm-email");
  assert.equal(landsOn(nextSignupStep(state(), "t")), "app:/onboarding");
  assert.equal(landsOn(nextSignupStep(state({ isOnboarded: true }), "t")), "app:/dashboard");
});

test("Google: set up your workspace first, straight to onboarding once the Terms are accepted", () => {
  assert.equal(landsOn(nextSignupStep(state({ termsAccepted: false }), "t")), "/complete-signup");
  assert.equal(landsOn(stepAfterSignup(state(), "t")), "app:/onboarding");
});

test("an onboarded account that never agreed to the Terms is asked for them, then goes on to its page", () => {
  assert.equal(
    landsOn(nextSignupStep(state({ termsAccepted: false, isOnboarded: true }), "t", "/planner")),
    "/complete-signup?redirect=%2Fplanner",
  );
  assert.equal(landsOn(nextSignupStep(state({ isOnboarded: true }), "t", "/planner")), "app:/planner");
});

test("the page they were on their way to survives onboarding", () => {
  assert.equal(landsOn(nextSignupStep(state(), "t", "/templates/use/x1")), "app:/onboarding?redirect=%2Ftemplates%2Fuse%2Fx1");
  rememberRedirect("/templates/use/x1");
  // Instagram's way back carries nothing.
  rememberRedirect(null);
  assert.equal(rememberedRedirect(), "/templates/use/x1");
  forgetTabCopy();
  assert.equal(rememberedRedirect(), "/dashboard");
});

test("an invite never goes through onboarding, but still needs the Terms and a confirmed email", () => {
  const invite = "/accept-invite?token=abc";
  assert.equal(landsOn(nextSignupStep(state(), "t", invite)), `app:${invite}`);
  assert.match(landsOn(nextSignupStep(state({ termsAccepted: false }), "t", invite)), /^\/complete-signup\?redirect=/);
  assert.match(landsOn(nextSignupStep(state({ emailVerified: false }), "t", invite)), /^\/confirm-email\?redirect=/);
});

test("only the app's own pages skip onboarding, not ones that look like them", () => {
  assert.equal(opensBeforeOnboarding("/settings/billing/?x=1"), true);
  assert.equal(opensBeforeOnboarding("/oauth/consent?request=1"), true);
  assert.equal(opensBeforeOnboarding("/accept-invites"), false);
  assert.equal(opensBeforeOnboarding("/dashboard?next=/checkout"), false);
  assert.equal(opensBeforeOnboarding("//evil.example/checkout"), false);
});

/* ---- a plan picked before signup ---- */

test("a paid plan goes to checkout, for email and Google alike; the free card's STARTER doesn't", () => {
  for (const plan of ["GROWTH", "BUSINESS", "AGENCY"]) {
    rememberPendingPlan(plan);
    assert.equal(landsOn(stepAfterSignup(state(), "t")), `app:/checkout?plan=${plan}`);
  }
  rememberPendingPlan("STARTER");
  assert.equal(landsOn(stepAfterSignup(state(), "t")), "app:/onboarding");
  rememberPendingPlan("GROWTH&x=1");
  assert.equal(pendingPaidPlan(), null);
});

test("the plan waits for a confirmed email, and goes when it is removed", () => {
  rememberPendingPlan("GROWTH");
  assert.equal(landsOn(stepAfterSignup(state({ emailVerified: false }), "t")), "/confirm-email");
  assert.equal(landsOn(stepAfterSignup(state({ termsAccepted: false }), "t")), "/complete-signup");
  assert.equal(pendingPaidPlan(), "GROWTH");
  forgetPendingPlan();
  assert.equal(landsOn(stepAfterSignup(state(), "t")), "app:/onboarding");
});

test("a partner's perk and an invite come before the plan", () => {
  rememberPendingPlan("GROWTH");
  assert.equal(landsOn(stepAfterSignup(state(), "t", "/accept-invite?token=a")), "app:/accept-invite?token=a");
  rememberPendingHold(new URLSearchParams({ hold: "3f2b8c1e-9a4d-4b7e-8c21-0d5e6f7a8b9c" }));
  // The perk's attach page rides along and opens when the app's onboarding ends (PF.12).
  assert.equal(landsOn(stepAfterSignup(state(), "t")), `app:/onboarding?redirect=${encodeURIComponent("/partner-claim?hold=3f2b8c1e-9a4d-4b7e-8c21-0d5e6f7a8b9c")}`);
});

/* ---- half way ---- */

test("somebody half way through the old flow goes on at the matching step", () => {
  assert.equal(resumeStep(readAnswers(null)), 1);
  assert.equal(resumeStep(readAnswers({ step: 1, handle: "@x" })), 1);
  assert.equal(resumeStep(readAnswers({ role: "creator" })), 2);
  // Skipped is an answer.
  assert.equal(resumeStep(readAnswers({ role: null })), 2);
  assert.equal(resumeStep(readAnswers({ role: "agency", goal: "code", suggestedTemplate: { id: "code", version: 1 } })), 3);
  assert.equal(resumeStep(readAnswers({ role: null, goal: null })), 3);
});

test("junk in what was saved counts as not asked", () => {
  for (const raw of ["x", 7, [], { role: "boss", goal: { a: 1 } }]) assert.deepEqual(readAnswers(raw), {});
});

test("an address with a step is held to the three there are", () => {
  assert.equal(stepFromAddress("2"), 2);
  assert.equal(stepFromAddress("5"), 3);
  for (const junk of [null, "", "0", "-1", "1.5", "x"]) assert.equal(stepFromAddress(junk), null);
});

test("the last save sends what was answered and leaves out what isn't known", () => {
  assert.deepEqual(answersPatch({}), {});
  assert.deepEqual(answersPatch({ role: null }), { role: null });
  assert.deepEqual(answersPatch({ role: "creator", goal: "prices" }), {
    role: "creator",
    goal: "prices",
    suggestedTemplate: { id: "prices", version: 1 },
  });
  assert.deepEqual(goalPatch("unsure"), { goal: "unsure", suggestedTemplate: { id: "resource", version: 1 } });
});

test("this tab's copy is only for the account that made it", () => {
  saveTabCopy("u1", { role: "business", picked: "link" });
  assert.deepEqual(readTabCopy("u1"), { role: "business", picked: "link" });
  assert.deepEqual(readTabCopy("u2"), {});
  g.sessionStorage.setItem("liffio:onboarding", "{broken");
  assert.deepEqual(readTabCopy("u1"), {});
});

/* ---- Set up your workspace ---- */

test("what they typed survives a refresh, without the Terms tick, and only for them", () => {
  const draft = { firstName: "Nina", lastName: "Shah", country: "IN", referralCode: "NINA10", partnerCode: "BOOST30" };
  saveSignupDraft("u1", { ...draft, agreed: true } as typeof draft);
  assert.deepEqual(readSignupDraft("u1"), draft);
  assert.deepEqual(readSignupDraft("u2"), {});
  clearSignupDraft();
  assert.deepEqual(readSignupDraft("u1"), {});
});

test("Google's name fills both fields", () => {
  assert.deepEqual(splitName(" Nina  de Souza "), { firstName: "Nina", lastName: "de Souza" });
  assert.deepEqual(splitName("Nina"), { firstName: "Nina", lastName: "" });
});

test("the country starts from the location, unless they once picked one themselves", () => {
  assert.equal(startingCountry({ country: "US", displayCurrency: null }, "IN"), "IN");
  assert.equal(startingCountry({ country: "US", displayCurrency: "USD" }, "IN"), "US");
  assert.equal(startingCountry({ country: "US" }, ""), "US");
  assert.equal(startingCountry({}, ""), "");
});

test("every country says that it is final", () => {
  for (const c of ["", "IN", "US"]) assert.match(countryHelp(c), /can't change/);
  assert.match(countryHelp("IN"), /rupees, GST included/);
});

test("the consent call sends the name, the country and both codes, once", async () => {
  const calls: { url: string; body: unknown }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ termsAccepted: true }), { status: 200 });
  }) as typeof fetch;
  try {
    await submitSignupConsent({ country: "IN", firstName: "Nina", lastName: "Shah", referralCode: "NINA10", partnerHoldId: "h" });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/api\/v1\/auth\/signup-consent$/);
  assert.deepEqual(calls[0].body, {
    acceptedTerms: true,
    country: "IN",
    firstName: "Nina",
    lastName: "Shah",
    referralCode: "NINA10",
    partnerHoldId: "h",
  });
});

/* ---- words ---- */

test("Instagram's reasons are plain words, with the way to switch only for a personal account", () => {
  assert.equal(problemForReason("personal_account").howTo, true);
  assert.match(problemForReason("account_checkpointed").text, /Open the Instagram app/);
  assert.match(problemForReason("account_not_confirmed").text, /Confirm the email or phone/);
  assert.equal(problemForReason("toString").title, problemForReason(null).title);
  const paused = problemForError(new ApiError("Instagram is paused until 5 PM.", 409, "PLATFORM_PAUSED"));
  assert.equal(paused.text, "Instagram is paused until 5 PM.");
  // A code or a stack is never shown.
  assert.doesNotMatch(problemForError(new TypeError("fetch failed ECONNREFUSED")).text, /ECONN/);
});

test("the starting points come in every order, five of them, and each keyword starts its own", () => {
  for (const role of ["creator", "business", "agency", null] as const) {
    assert.equal(new Set(goalOptionsForRole(role).map((o) => o.goal)).size, 5);
  }
  for (const t of Object.values(TEMPLATES)) {
    assert.ok(t.demoKeywords.includes(t.displayKeyword.toLowerCase()));
    assert.ok(t.demoCaption.includes(t.displayKeyword));
  }
});

test("the register form keeps what was typed for a refresh, never the password", async () => {
  const { saveRegisterDraft, readRegisterDraft, clearRegisterDraft } = await import("@/lib/auth/signup-draft");
  const draft = { email: "nina@company.com", firstName: "Nina", lastName: "Shah", country: "IN", referralCode: "", partnerCode: "" };
  saveRegisterDraft({ ...draft, password: "Sunrise2026" } as typeof draft);
  assert.deepEqual(readRegisterDraft(), draft);
  assert.doesNotMatch(g.sessionStorage.getItem("liffio:register-form") ?? "", /Sunrise/);
  clearRegisterDraft();
  assert.deepEqual(readRegisterDraft(), {});
});

test('connect gates read in plain words, the same as the app (22.4c, 22.4o)', () => {
  assert.equal(problemForReason('platform_paused').title, 'New connections are paused');
  assert.equal(problemForReason('platform_not_open').title, 'Not available yet');
  assert.match(problemForReason('platform_limit').text, /no room for another platform/);
});
