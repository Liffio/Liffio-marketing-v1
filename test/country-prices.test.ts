import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  findPricingProblems,
  getBillingCycleAnswer,
  getPlanPriceTable,
  getPricingCurrency,
  getPricingFaqAnswer,
  getPricingFaqs,
  getPricingPlans,
  planInCountry,
  validatePricingData,
} from "@/lib/pricing-data";
import { resolvePricingView } from "@/lib/pricing-region";
import { annualSaving, annualSavingPercent } from "@/config/pricing.config";
import type { CountryPricing, PricingSchema } from "@/types/pricing-schema";

/*
  Prices by country (22.4m). The committed file has no `countries` block, exactly like one written
  by an older publisher; the block is added here with made-up prices.
*/

const OLD = JSON.parse(readFileSync(new URL("../src/data/pricing.json", import.meta.url), "utf8")) as PricingSchema;

const CANADA: CountryPricing = {
  country: "CA",
  currency: "USD",
  plans: {
    starter: { monthly: "$7", annual: "$70", annualTotal: "$70", introPrice: null, introPriceLabel: null },
    business: { monthly: "$47", annual: "$47", annualTotal: null, introPrice: null, introPriceLabel: null },
  },
};
const withCountries = (countries: unknown): PricingSchema => ({ ...structuredClone(OLD), countries }) as PricingSchema;
const NEW = withCountries([CANADA]);
const plan = (data: PricingSchema, country: string | null, id: string) =>
  getPricingPlans(data, country === "IN" ? "india" : "global", country).find((p) => p.id === id)!;

test("a file without the block gives every country exactly what it gave before", () => {
  assert.deepEqual(findPricingProblems(OLD), []);
  for (const region of ["global", "india"] as const) {
    const before = getPricingPlans(OLD, region);
    for (const country of [null, "CA", "IN", "US", "XX"]) {
      assert.deepEqual(getPricingPlans(OLD, region, country), before);
      assert.deepEqual(getPricingFaqs(OLD, region, country), OLD.faqs[region]);
      assert.equal(getBillingCycleAnswer(OLD, region, country), null);
    }
  }
});

test("a country with its own price gets it whole; the plans it doesn't list stay global", () => {
  assert.deepEqual(findPricingProblems(NEW), []);
  const { monthly, annual, annualTotal } = plan(NEW, "CA", "starter");
  // AG.9a card rule: the big number is the per-month figure (70 / 12 = 5.833 -> 5.84 rounded up); the exact yearly price stays $70.
  assert.deepEqual([monthly, annual, annualTotal], ["$7", "$5.84", "$70"]);
  assert.deepEqual(plan(NEW, "CA", "growth"), plan(OLD, null, "growth"));
  // Not sold yearly there: the global yearly price must not shine through.
  assert.equal(plan(NEW, "CA", "business").annualTotal, null);
  assert.equal(plan(NEW, "CA", "business").annual, "$47");
  // Everything that isn't a price is the plan's own.
  assert.equal(plan(NEW, "CA", "starter").href, plan(OLD, null, "starter").href);
});

test("one country's price never reaches another, India or an unknown visitor", () => {
  for (const country of [null, "US", "BR", "GB"]) {
    assert.deepEqual(getPricingPlans(NEW, "global", country), getPricingPlans(OLD, "global"));
    assert.deepEqual(getPricingFaqs(NEW, "global", country), OLD.faqs.global);
  }
  assert.deepEqual(getPricingPlans(NEW, "india", "IN"), getPricingPlans(OLD, "india"));
  // Asking for Canada first leaves the shared file untouched for the next visitor.
  getPricingPlans(NEW, "global", "CA");
  getPricingFaqs(NEW, "global", "CA");
  assert.deepEqual(NEW.regions, OLD.regions);
  assert.deepEqual(NEW.faqs, OLD.faqs);
});

test("the FAQ answers quote the country's price, or say nothing", () => {
  const starter = plan(OLD, null, "starter");
  const business = plan(OLD, null, "business");
  const plans = getPricingFaqAnswer(NEW, "global", "plans-offered", "CA")!;
  assert.match(plans, /Starter \(\$7\/mo or \$70\/year\)/);
  assert.match(plans, /Business \(\$47\/mo\)/);
  assert.equal(plans.includes(`Starter (${starter.monthly}/`), false);
  assert.match(getPricingFaqAnswer(NEW, "global", "creators-program", "CA")!, /Business plan \(\$47\/mo value\)/);
  assert.equal(getPricingFaqAnswer(NEW, "global", "starter-free", "CA"), OLD.faqs.global.find((f) => f.id === "starter-free")!.a);

  // Another wording than the publisher's own: an old price can't be swapped, so the answer goes.
  const odd = withCountries([CANADA]);
  odd.faqs.global = [{ id: "plans-offered", q: "q", a: `Business costs ${business.monthly} a month.` }];
  assert.equal(getPricingFaqAnswer(odd, "global", "plans-offered", "CA"), null);
  assert.notEqual(getPricingFaqAnswer(odd, "global", "plans-offered", "US"), null);
});

test("yearly billing is described as it is in that country", () => {
  const answer = getBillingCycleAnswer(NEW, "global", "CA")!;
  assert.match(answer, /available on Starter, Growth, Agency:/);
  assert.equal(/Business/.test(answer), false);
  assert.equal(getBillingCycleAnswer(NEW, "global", "US"), null);
  assert.equal(annualSavingPercent({ monthly: "$10", annualTotal: "$120" }), null);
  assert.equal(annualSavingPercent({ monthly: "$10", annualTotal: "$60" }), 50);
  assert.deepEqual(annualSaving(getPricingPlans(OLD, "global")), { percent: 17, everyPlan: true });
  assert.equal(annualSaving(getPricingPlans(NEW, "global", "CA"))?.everyPlan, false);
  assert.equal(annualSaving([{ monthly: "$0", annualTotal: null }]), null);
});

test("a bad block refuses the file, so the last good prices stay up", () => {
  const bad: unknown[] = [
    {},
    [{ ...CANADA, country: "IN" }],
    [{ ...CANADA, country: "XX" }],
    [{ ...CANADA, country: "ca" }],
    [CANADA, CANADA],
    [{ ...CANADA, currency: "dollars" }],
    [{ country: "CA", currency: "USD" }],
    ...["$0", "", "free", null, 9].map((monthly) => [
      { ...CANADA, plans: { starter: { ...CANADA.plans.starter, monthly } } },
    ]),
    [{ ...CANADA, plans: { starter: { ...CANADA.plans.starter, annualTotal: "$0" } } }],
  ];
  for (const countries of bad) {
    assert.equal(validatePricingData(withCountries(countries)), null, JSON.stringify(countries));
  }
  assert.ok(validatePricingData(withCountries([])));
});

test("whose prices are shown: the visitor's, or the country asked for", () => {
  const view = (visitor: string | null, asked?: string | string[]) => {
    const v = resolvePricingView(visitor, asked);
    return [v.countryCode, v.region, v.looking];
  };
  assert.deepEqual(view("IN"), ["IN", "india", false]);
  assert.deepEqual(view("US"), ["US", "global", false]);
  assert.deepEqual(view(null), [null, "global", false]);
  assert.deepEqual(view("XX"), [null, "global", false]);
  assert.deepEqual(view("IN", "ca"), ["CA", "global", true]);
  assert.deepEqual(view("US", "IN"), ["IN", "india", true]);
  assert.deepEqual(view("US", ["CA", "IN"]), ["CA", "global", true]);
  assert.deepEqual(view("CA", "CA"), ["CA", "global", false]);
  assert.deepEqual(view(null, "CA"), ["CA", "global", true]);
  for (const junk of ["", "XX", "Canada", "<b>", "__proto__"]) {
    assert.deepEqual(view("IN", junk), ["IN", "india", false]);
    assert.deepEqual(view(null, junk), [null, "global", false]);
  }
});

test("the signup banner quotes the picked country, and hides a plan that isn't sold there", () => {
  const table = getPlanPriceTable(NEW);
  assert.deepEqual(planInCountry(table, "STARTER", "CA"), { name: "Starter", monthly: "$7" });
  assert.equal(planInCountry(table, "starter", "US")?.monthly, plan(OLD, null, "starter").monthly);
  assert.equal(planInCountry(table, "STARTER", "IN")?.monthly, plan(OLD, "IN", "starter").monthly);
  assert.equal(planInCountry(table, "STARTER", "")?.monthly, plan(OLD, null, "starter").monthly);
  assert.equal(planInCountry(table, "GROWTH", "CA")?.monthly, plan(OLD, null, "growth").monthly);
  assert.equal(planInCountry(table, "NOPE", "CA"), null);
  const notInIndia = structuredClone(NEW);
  notInIndia.regions.india.plans = notInIndia.regions.india.plans.filter((p) => p.id !== "growth");
  assert.equal(planInCountry(getPlanPriceTable(notInIndia), "GROWTH", "IN"), null);
  assert.equal(planInCountry(getPlanPriceTable(null), "GROWTH", "IN"), null);
});

test("no prices loaded: nothing to show, never a zero", () => {
  assert.deepEqual(getPricingPlans(null, "global", "CA"), []);
  assert.deepEqual(getPricingFaqs(null, "global", "CA"), []);
  assert.equal(getPricingCurrency(null, "global", "CA"), "USD");
});

test("/pricing names no price in its own code or in its written answers", () => {
  const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const file of ["app/pricing/page.tsx", "components/pricing/CountryPrices.tsx", "components/pricing/EditorialPlansGrid.tsx", "components/pricing/EditorialPlanCard.tsx"]) {
    const code = strip(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"));
    assert.equal(/[$₹]\d|\b17%/.test(code), false, file);
  }
  const seo = strip(readFileSync(new URL("../src/config/seo.config.ts", import.meta.url), "utf8"));
  assert.equal(/[$₹]\d/.test(seo), false, "seo.config.ts");
});
