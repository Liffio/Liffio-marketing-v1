import test from "node:test";
import assert from "node:assert/strict";

import { cardHeadline, priceSublines } from "@/components/pricing/plan-card-lines";
import type { PricingPlan } from "@/config/pricing.config";
import { readFileSync } from "node:fs";
import { getPricingFaqs, getPricingPlans, validatePricingData } from "@/lib/pricing-data";

const DATA = validatePricingData(JSON.parse(readFileSync(new URL("../src/data/pricing.json", import.meta.url), "utf8")));

/*
  AG.9a website exception (Shivam 24 Dec): on the yearly toggle the card's big number is the
  per-month figure (yearly / 12 rounded UP to the cent or paisa, from the publisher), and right
  below it the exact yearly price as set: "Billed yearly at <yearly>". The agency per-workspace line
  uses the monthly price only. Prices here are test values shaped like pricing.json.
*/

const plan = (over: Partial<PricingPlan>): PricingPlan =>
  ({
    id: "starter",
    name: "Starter",
    monthly: "$11.99",
    annual: "$10",
    annualTotal: "$119.99",
    workspacesIncluded: 1,
    introPrice: null,
    introPriceLabel: null,
    ...over,
  }) as PricingPlan;

/** Twelfth rounded UP to the minor unit, the publisher's rule, for checking a fixture. */
const perMonthUp = (yearlyMinor: number) => Math.ceil(yearlyMinor / 12);

test("yearly: the big number is the per-month figure and the exact yearly price is right below it", () => {
  const p = plan({});
  assert.equal(cardHeadline(p, true), "$10");
  assert.deepEqual(priceSublines(p, true).slice(-1)[0].startsWith("Billed yearly at $119.99"), true);
  // $119.99 / 12 = 9.999 -> rounded UP to the cent: $10.00 (shown whole).
  assert.equal(perMonthUp(11999), 1000);
});

test("INR: Rs 4,999 a year shows ₹416.59 a month and the exact ₹4,999 below it", () => {
  const p = plan({ monthly: "₹499", annual: "₹416.59", annualTotal: "₹4,999" });
  assert.equal(cardHeadline(p, true), "₹416.59");
  assert.ok(priceSublines(p, true).some((l) => l.startsWith("Billed yearly at ₹4,999")));
  assert.equal(perMonthUp(499900), 41659);
});

test("monthly view still shows the exact yearly price", () => {
  const p = plan({});
  assert.equal(cardHeadline(p, false), "$11.99");
  assert.ok(priceSublines(p, false).some((l) => l.startsWith("Or $119.99/year")));
});

test("agency: the per-workspace line uses the monthly price only, on both toggles", () => {
  const agency = plan({ id: "agency10", name: "Agency 10", monthly: "$249.99", annual: "$208.34", annualTotal: "$2,499.99", workspacesIncluded: 10 });
  for (const annual of [false, true]) {
    const lines = priceSublines(agency, annual);
    assert.equal(lines[0], "$25 per workspace per month"); // 24999 / 10 = 2499.9 -> 2500 half up, shown whole (P5 money rule)
    assert.ok(lines.some((l) => l.includes("$2,499.99")), "the exact yearly price is on the card");
  }
});

test("a plan with no yearly price: monthly headline and 'Monthly billing only' on the yearly toggle", () => {
  const p = plan({ annual: "$11.99", annualTotal: null });
  assert.equal(cardHeadline(p, true), "$11.99");
  assert.deepEqual(priceSublines(p, true), ["Monthly billing only"]);
});

test("every published plan: the yearly line equals the set yearly price, and the big number is the publisher's per-month figure", () => {
  for (const region of ["global", "india"] as const) {
    for (const p of getPricingPlans(DATA, region)) {
      if (!p.annualTotal) continue;
      const lines = priceSublines(p, true).join("\n");
      assert.ok(lines.includes(`Billed yearly at ${p.annualTotal}`), `${region} ${p.id}: ${lines}`);
      assert.equal(cardHeadline(p, true), p.annual);
      // The big number is the yearly price / 12 rounded UP to the minor unit.
      const yearlyMinor = Math.round(Number(p.annualTotal.replace(/[^0-9.]/g, "")) * 100);
      const shownMinor = Math.round(Number(p.annual.replace(/[^0-9.]/g, "")) * 100);
      assert.equal(shownMinor, perMonthUp(yearlyMinor), `${region} ${p.id}: ${p.annual} for ${p.annualTotal}`);
    }
  }
});

test("no em dash in any card line", () => {
  const all = [plan({}), plan({ annualTotal: null }), plan({ workspacesIncluded: 10 })].flatMap((p) => [...priceSublines(p, true), ...priceSublines(p, false)]);
  for (const line of all) assert.doesNotMatch(line, /\u2014/);
});

test("no text outside the cards uses the per-month figure: FAQs carry the exact yearly price", () => {
  for (const region of ["global", "india"] as const) {
    const text = JSON.stringify(getPricingFaqs(DATA, region));
    assert.doesNotMatch(text, /billed annually/);
    const plans = getPricingPlans(DATA, region);
    const setPrices = new Set(plans.flatMap((p) => [p.monthly, p.annualTotal, p.introPrice].filter(Boolean)));
    for (const p of plans) {
      if (!p.annualTotal) continue;
      if (!setPrices.has(p.annual)) assert.ok(!text.includes(p.annual), `${region} ${p.id}: FAQ shows the card figure ${p.annual}`);
      assert.ok(text.includes(`${p.annualTotal}/year`), `${region} ${p.id}: FAQ lacks ${p.annualTotal}/year`);
    }
  }
});
