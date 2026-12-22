import test from "node:test";
import assert from "node:assert/strict";

import {
  getAffiliateFaqCategories,
  getCreatorsFaqCategories,
  getFeaturesFaqCategories,
  getHelpFaqCategories,
  getHomeFaqCategories,
  getHomepageFaqCategories,
  getPricingDetailedFaqCategories,
  getRegionFreeFaqCategories,
  type FaqCategory,
} from "@/config/faq.config";

// Every FAQ set the site renders, built WITHOUT the pricing overrides: what is
// left is the copy typed into faq.config.ts. Plan numbers and prices may only
// arrive through the overrides, which come from the published pricing
// (Package Management -> Atlas), never from this file.
const sets: Record<string, FaqCategory[]> = {
  help: getHelpFaqCategories("global"),
  helpIndia: getHelpFaqCategories("india"),
  pricing: getPricingDetailedFaqCategories("global"),
  features: getFeaturesFaqCategories(),
  home: getHomeFaqCategories("global"),
  homepage: getHomepageFaqCategories(),
  creators: getCreatorsFaqCategories("global"),
  affiliate: getAffiliateFaqCategories("global"),
  legal: getRegionFreeFaqCategories(),
};

type Line = { where: string; field: "label" | "question" | "answer"; text: string };

function lines(): Line[] {
  const out: Line[] = [];
  for (const [page, categories] of Object.entries(sets)) {
    for (const c of categories) {
      out.push({ where: `${page}/${c.id}`, field: "label", text: c.label });
      for (const i of c.items) {
        out.push({ where: `${page}/${c.id}/${i.id}`, field: "question", text: i.question });
        out.push({ where: `${page}/${c.id}/${i.id}`, field: "answer", text: i.answer });
      }
    }
  }
  return out;
}

const all = lines();

// Figures that are not plan values: affiliate payout rules from the affiliate terms.
const NOT_PLAN_FIGURES = new Set(["affiliate/affiliate/affiliate-payout"]);

const UNITS =
  "(?:live\\s+)?(?:chatbots?|auto\\s?dms?|automations?|workflows?|workspaces?|team\\s+members?|follow-ups?|keys|requests|ai\\s+tokens|day\\s+history)";
const COUNT = "(?:\\d[\\d,]*|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|fifty)";
const PLAN_COUNT = new RegExp(`\\b${COUNT}\\s+(?:complete\\s+business\\s+)?${UNITS}\\b`, "i");
const PLAN_THEN_DIGIT = /\b(?:Free|Starter|Growth|Business|Agency|Creator)\b(?:\s+(?:plan|has|runs|includes|raises that to|up to))*\s+\(?\d/;
const MONEY = /[$₹€£]\s?\d|\b\d[\d,.]*\s?(?:USD|INR|dollars|rupees)\b|\d\s?\/mo(?:nth)?\b/i;

test("the FAQ sets are not empty", () => {
  for (const [page, categories] of Object.entries(sets)) {
    assert.ok(categories.length > 0 && categories.every((c) => c.items.length > 0), page);
  }
});

test("says Auto DM, never automation, in every label, question and answer", () => {
  const bad = all.filter((l) => /automation/i.test(l.text));
  assert.deepEqual(bad.map((l) => `${l.where} ${l.field}: ${l.text.slice(0, 80)}`), []);
});

test("never claims a Facebook Page is needed: Instagram Login needs none", () => {
  const bad: string[] = [];
  for (const l of all) {
    if (l.field === "question") continue;
    for (const sentence of l.text.split(/(?<=[.!?:])\s+/)) {
      if (!/facebook page/i.test(sentence)) continue;
      const claimsNeed = /\b(?:requir\w*|must|need\w*|linked to|connection|re-link|reconnect)\b/i.test(sentence);
      const negated = /\b(?:no|not|never|don't|doesn't|optional)\b/i.test(sentence);
      if (claimsNeed && !negated) bad.push(`${l.where}: ${sentence}`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(!all.some((l) => /reconnect my facebook page/i.test(l.text)), "the old reconnect-a-Page question is back");
});

test("help answers the Facebook Page question with a no", () => {
  const item = sets.help.flatMap((c) => c.items).find((i) => i.id === "facebook-page");
  assert.ok(item);
  assert.match(item.answer, /^No\./);
  assert.match(item.answer, /optional/);
});

test("no plan number or price is typed into the FAQ copy", () => {
  const bad: string[] = [];
  for (const l of all) {
    if (NOT_PLAN_FIGURES.has(l.where)) continue;
    for (const re of [PLAN_COUNT, PLAN_THEN_DIGIT, MONEY]) {
      const m = l.text.match(re);
      if (m) bad.push(`${l.where} ${l.field}: "${m[0]}"`);
    }
  }
  assert.deepEqual(bad, []);
});

test("the scanner itself catches the old wording", () => {
  for (const old of ["The Free plan includes 2 live chatbots", "Starter 50", "Agency includes 20, each one", "$19/month", "₹499", "Growth runs 15", "3 automation workflows"]) {
    assert.ok([PLAN_COUNT, PLAN_THEN_DIGIT, MONEY].some((re) => re.test(old)) || /automation/i.test(old), old);
  }
});

test("plan numbers come in only from the published pricing answers", () => {
  const overrides = {
    freePlanFaqAnswer: "FREE-FROM-PRICING",
    plansOfferedFaqAnswer: "PLANS-FROM-PRICING",
    creatorsProgramFaqAnswer: "CREATORS-FROM-PRICING",
  };
  const items = getHelpFaqCategories("global", overrides).flatMap((c) => c.items);
  assert.equal(items.find((i) => i.id === "starter-free")?.answer, "FREE-FROM-PRICING");
  assert.equal(items.find((i) => i.id === "plans-offered")?.answer, "PLANS-FROM-PRICING");
  assert.equal(items.find((i) => i.id === "creators-program")?.answer, "CREATORS-FROM-PRICING");
  // Without them the questions are dropped, never shown with a typed fallback.
  const bare = sets.help.flatMap((c) => c.items).map((i) => i.id);
  assert.ok(!bare.includes("starter-free") && !bare.includes("plans-offered"));
});
