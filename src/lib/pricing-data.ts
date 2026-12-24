/**
 * The pricing schema checks and the getters every pricing surface renders from.
 *
 * PURE and isomorphic: no data source, no driver, no Next.js import, so client
 * components may import it too. The data itself is loaded on the server by
 * src/lib/pricing-data.server.ts (MongoDB Atlas, published by reactova-api's
 * marketing pricing publisher; src/data/pricing.json in local dev) and handed
 * to every getter here as its first argument. A server page loads it once and
 * passes what a client component needs down as props.
 *
 * 🚩 Schema checks only. Every business rule (authored annual prices, emphasis,
 * the intro offer, stripped claims, provisional tiers) was applied by the
 * publisher. Re-deriving any of it here is how the drift this file replaced
 * started: two places deciding what a card says.
 *
 * 🚩 Never throws, and never falls back to hardcoded plans. If the JSON is
 * missing a field or carries the wrong version, the loader returns null, every
 * getter returns an empty array or null, and the pages render their "pricing is
 * being updated" state.
 * A typed price in this repo is a second source, and a second source drifts.
 */
import { annualSaving, currencySymbolOf, displayMinor, formatMoney, isZeroPrice, parseDisplayAmount, type PricingPlan } from "@/config/pricing.config";
import { knownCountryCode } from "@/lib/auth/country-codes";
import type { PricingRegion } from "@/lib/pricing-region";
import {
  PRICING_SCHEMA_VERSION,
  type CardPrices,
  type ComparisonCategory,
  type CountryPricing,
  type FaqEntry,
  type PlanCard,
  type PlanContent,
  type PricingSchema,
} from "@/types/pricing-schema";

// ── Validation ───────────────────────────────────────────────────────────────

const REGION_KEYS = ["global", "india"] as const;

/** CTA targets the publisher may emit. Relative paths stay on liffio.com. */
const ALLOWED_CTA_HOSTS = new Set(["app.liffio.com", "liffio.com", "www.liffio.com"]);

type Problems = string[];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isStringOrNull = (value: unknown) => value === null || isString(value);
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);

function isAllowedCtaUrl(url: string): boolean {
  if (url === "") return true;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && ALLOWED_CTA_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function checkPlan(plan: unknown, where: string, problems: Problems) {
  if (!isObject(plan)) {
    problems.push(`${where}: not an object`);
    return;
  }
  for (const key of ["id", "name", "monthly", "annual", "description"] as const) {
    if (!isString(plan[key]) || plan[key] === "") problems.push(`${where}.${key}: expected a non-empty string`);
  }
  for (const key of ["annualTotal", "introPrice", "introPriceLabel", "badge"] as const) {
    if (!isStringOrNull(plan[key])) problems.push(`${where}.${key}: expected a string or null`);
  }
  for (const key of ["highlight", "popular", "provisional"] as const) {
    if (typeof plan[key] !== "boolean") problems.push(`${where}.${key}: expected a boolean`);
  }
  for (const key of ["sortOrder", "workspacesIncluded"] as const) {
    if (typeof plan[key] !== "number" || !Number.isFinite(plan[key])) {
      problems.push(`${where}.${key}: expected a number`);
    }
  }
  const cta = plan.cta;
  if (!isObject(cta) || !isString(cta.text) || !isString(cta.url)) {
    problems.push(`${where}.cta: expected { text, url } strings`);
  } else if (!isAllowedCtaUrl(cta.url)) {
    problems.push(`${where}.cta.url: "${cta.url}" is not on liffio.com or app.liffio.com`);
  }
}

/**
 * One country's own prices. A bad entry refuses the whole file, on purpose: dropping it would show
 * that country the global price, which is not what it pays. Refused, the last good file stays up.
 */
function checkCountry(entry: unknown, where: string, seen: Set<string>, problems: Problems) {
  if (!isObject(entry) || !isObject(entry.plans)) {
    problems.push(`${where}: expected { country, currency, plans }`);
    return;
  }
  const { country, currency } = entry;
  if (!isString(country) || knownCountryCode(country) !== country || country === "IN") {
    problems.push(`${where}.country: expected a country code other than IN`);
  } else if (seen.has(country)) {
    problems.push(`${where}.country: ${country} is listed twice`);
  } else {
    seen.add(country);
  }
  if (!isString(currency) || !/^[A-Z]{3}$/.test(currency)) problems.push(`${where}.currency: expected a currency code`);
  for (const [id, prices] of Object.entries(entry.plans)) {
    const at = `${where}.plans.${id}`;
    if (!isObject(prices)) {
      problems.push(`${at}: not an object`);
      continue;
    }
    for (const key of ["monthly", "annual"] as const) {
      if (!isString(prices[key]) || !parseDisplayAmount(prices[key])) problems.push(`${at}.${key}: expected a price above zero`);
    }
    for (const key of ["annualTotal", "introPrice"] as const) {
      if (prices[key] !== null && (!isString(prices[key]) || !parseDisplayAmount(prices[key]))) {
        problems.push(`${at}.${key}: expected a price above zero or null`);
      }
    }
    if (!isStringOrNull(prices.introPriceLabel)) problems.push(`${at}.introPriceLabel: expected a string or null`);
  }
}

function checkLimits(limits: unknown, where: string, problems: Problems) {
  if (!Array.isArray(limits)) {
    problems.push(`${where}: expected an array`);
    return;
  }
  limits.forEach((limit, i) => {
    if (!isObject(limit) || !isString(limit.label) || !isString(limit.value)) {
      problems.push(`${where}[${i}]: expected { label, value } strings`);
    } else if (limit.beta !== undefined && typeof limit.beta !== "boolean") {
      problems.push(`${where}[${i}].beta: expected a boolean`);
    }
  });
}

function checkPlanContent(content: unknown, where: string, problems: Problems) {
  if (!isObject(content)) {
    problems.push(`${where}: not an object`);
    return;
  }
  for (const key of ["audience", "cta", "includedLabel", "limitsLabel", "apiLimitsLabel"] as const) {
    if (!isString(content[key])) problems.push(`${where}.${key}: expected a string`);
  }
  if (!isStringArray(content.features)) problems.push(`${where}.features: expected a string array`);
  const flag = content.flag;
  if (flag !== null && (!isObject(flag) || !isString(flag.text) || (flag.tone !== "brand" && flag.tone !== "ink"))) {
    problems.push(`${where}.flag: expected null or { text, tone: "brand" | "ink" }`);
  }
  checkLimits(content.limits, `${where}.limits`, problems);
  checkLimits(content.apiLimits, `${where}.apiLimits`, problems);
}

function checkCategory(category: unknown, where: string, problems: Problems) {
  if (!isObject(category) || !isString(category.name) || !Array.isArray(category.features)) {
    problems.push(`${where}: expected { name, features[] }`);
    return;
  }
  if (category.description !== undefined && !isString(category.description)) {
    problems.push(`${where}.description: expected a string`);
  }
  category.features.forEach((row, i) => {
    if (!isObject(row) || !isString(row.name) || !isObject(row.values)) {
      problems.push(`${where}.features[${i}]: expected { name, values }`);
      return;
    }
    for (const [plan, value] of Object.entries(row.values)) {
      if (typeof value !== "boolean" && !isString(value)) {
        problems.push(`${where}.features[${i}].values.${plan}: expected boolean or string`);
      }
    }
  });
}

/**
 * Structure checks for the published pricing document. Returns the problems found; an empty
 * list means the file is safe to render. Exported for the CI check and tests.
 */
export function findPricingProblems(raw: unknown): string[] {
  const problems: Problems = [];
  if (!isObject(raw)) return ["root: not an object"];

  if (raw.schemaVersion !== PRICING_SCHEMA_VERSION) {
    problems.push(`schemaVersion: expected ${PRICING_SCHEMA_VERSION}, got ${JSON.stringify(raw.schemaVersion)}`);
  }
  if (!isString(raw.generatedAt)) problems.push("generatedAt: expected a string");
  if (!isString(raw.generatedBy)) problems.push("generatedBy: expected a string");
  if (!isStringArray(raw.perks)) problems.push("perks: expected a string array");

  const regions = raw.regions;
  if (!isObject(regions)) {
    problems.push("regions: not an object");
  } else {
    for (const key of REGION_KEYS) {
      const region = regions[key];
      if (!isObject(region) || !Array.isArray(region.plans) || region.plans.length === 0) {
        problems.push(`regions.${key}.plans: expected a non-empty array`);
        continue;
      }
      region.plans.forEach((plan, i) => checkPlan(plan, `regions.${key}.plans[${i}]`, problems));
    }
  }

  if (raw.countries !== undefined) {
    if (!Array.isArray(raw.countries)) {
      problems.push("countries: expected an array");
    } else {
      const seen = new Set<string>();
      raw.countries.forEach((c, i) => checkCountry(c, `countries[${i}]`, seen, problems));
    }
  }

  if (!Array.isArray(raw.comparisonMatrix) || raw.comparisonMatrix.length === 0) {
    problems.push("comparisonMatrix: expected a non-empty array");
  } else {
    raw.comparisonMatrix.forEach((c, i) => checkCategory(c, `comparisonMatrix[${i}]`, problems));
  }

  if (!isObject(raw.planContent) || Object.keys(raw.planContent).length === 0) {
    problems.push("planContent: expected a non-empty object");
  } else {
    for (const [id, content] of Object.entries(raw.planContent)) {
      checkPlanContent(content, `planContent.${id}`, problems);
    }
  }

  const faqs = raw.faqs;
  if (!isObject(faqs)) {
    problems.push("faqs: not an object");
  } else {
    for (const key of REGION_KEYS) {
      const list = faqs[key];
      if (!Array.isArray(list)) {
        problems.push(`faqs.${key}: expected an array`);
        continue;
      }
      list.forEach((f, i) => {
        if (!isObject(f) || !isString(f.id) || !isString(f.q) || !isString(f.a)) {
          problems.push(`faqs.${key}[${i}]: expected { id, q, a } strings`);
        }
      });
    }
  }

  return problems;
}

/** The validated document, or null when it is unusable. */
export function validatePricingData(raw: unknown): PricingSchema | null {
  return findPricingProblems(raw).length === 0 ? (raw as PricingSchema) : null;
}

/** What every getter below takes: the loaded pricing, or null when there is none. */
export type PricingData = PricingSchema | null;

// ── Presentation helpers ─────────────────────────────────────────────────────

/**
 * Inline markers stripped for plain-text surfaces. `**bold**` loses its
 * asterisks and `{beta}` becomes " (Beta)". Formatting, not a business rule.
 */
export function stripEmphasis(feature: string): string {
  return feature.replace(/\*\*/g, "").replace(/\s*\{beta\}/g, " (Beta)");
}

const byOrder = (a: PlanCard, b: PlanCard) => a.sortOrder - b.sortOrder;

/** The country's entry, when it has prices of its own. India's are `regions.india`. */
function countryPricing(data: PricingData, countryCode: string | null | undefined): CountryPricing | null {
  return (countryCode && data?.countries?.find((c) => c.country === countryCode)) || null;
}

/**
 * The cards for a region, with a country's own prices in place of the global ones. The five price
 * fields are replaced together, so a country without a yearly price never keeps the global one.
 */
function regionCards(data: PricingData, region: PricingRegion, countryCode?: string | null): PlanCard[] {
  const own = region === "global" ? countryPricing(data, countryCode) : null;
  return (data?.regions[region]?.plans ?? [])
    .map((card) => {
      const prices: CardPrices | undefined = own?.plans[card.id];
      if (!prices) return card;
      const { monthly, annual, annualTotal, introPrice, introPriceLabel } = prices;
      return { ...card, monthly, annual, annualTotal, introPrice, introPriceLabel };
    })
    .sort(byOrder);
}

/**
 * The bullets in the PlanFeature[] shape the plain cards render: every one
 * included, led by the "Everything in X, plus" heading on tiers that build on
 * another, as the homepage card has no heading of its own.
 */
function planFeatureList(content: PlanContent | null) {
  if (!content) return [];
  const lead = content.includedLabel === "Included" ? [] : [content.includedLabel];
  return [...lead, ...content.features].map((text) => ({ text: stripEmphasis(text), included: true }));
}

// ── Getters ──────────────────────────────────────────────────────────────────

/**
 * The plan cards for one region, in display order, at `countryCode`'s own prices when it has any.
 * [] when there is no usable pricing.
 */
export function getPricingPlans(
  data: PricingData,
  region: PricingRegion,
  countryCode?: string | null,
): PricingPlan[] {
  return regionCards(data, region, countryCode).map((card) => ({
    id: card.id,
    name: card.name,
    monthly: card.monthly,
    // AG.9a website exception (Shivam 24 Dec): on the cards the yearly toggle's big number is the
    // per-month figure the publisher wrote (the yearly price / 12 rounded UP to the cent or paisa);
    // the exact yearly price is `annualTotal`, shown beside it. A file written while `annual` held
    // the yearly total (P5, before the exception) gets the figure worked out here the same way.
    annual: cardPerMonth(card),
    annualTotal: card.annualTotal,
    introPrice: card.introPrice,
    introPriceLabel: card.introPriceLabel,
    description: card.description,
    badge: card.badge,
    highlight: card.highlight,
    popular: card.popular,
    provisional: card.provisional,
    features: planFeatureList(getPlanContent(data, card.id)),
    cta: card.cta.text,
    href: card.cta.url,
    workspacesIncluded: card.workspacesIncluded,
    content: getPlanContent(data, card.id),
  }));
}

/** Card copy for one tier, by plan id ("growth"). null when absent. */
export function getPlanContent(data: PricingData, planId: string): PlanContent | null {
  return data?.planContent[planId] ?? null;
}

/** The capability matrix, in display order. */
export function getComparisonMatrix(data: PricingData): ComparisonCategory[] {
  return data?.comparisonMatrix ?? [];
}

export type ComparisonColumn = {
  id: string;
  name: string;
  /** "1 workspace" / "20 workspaces", under the column header. */
  workspacesLabel: string;
  highlight: boolean;
};

/**
 * The matrix columns: the tiers, in card order. Taken from the global region;
 * the tier set is the same in both, only the currency differs.
 */
export function getComparisonColumns(data: PricingData): ComparisonColumn[] {
  return regionCards(data, "global").map((card) => ({
    id: card.id,
    name: card.name,
    workspacesLabel: `${card.workspacesIncluded} ${card.workspacesIncluded === 1 ? "workspace" : "workspaces"}`,
    highlight: card.highlight,
  }));
}

/** The currency a visitor is shown, "USD" or "INR" today. */
export function getPricingCurrency(data: PricingData, region: PricingRegion, countryCode?: string | null): string {
  if (region === "india") return "INR";
  return countryPricing(data, countryCode)?.currency ?? "USD";
}

/** The countries with a price of their own, for structured data. */
export function getCountryPricing(data: PricingData): CountryPricing[] {
  return data?.countries ?? [];
}

/** The card's per-month figure: the publisher's, or the yearly price / 12 rounded UP when it wrote the total. */
function cardPerMonth(card: Pick<PlanCard, "monthly" | "annual" | "annualTotal">): string {
  if (!card.annualTotal) return card.monthly;
  if (card.annual && card.annual !== card.annualTotal) return card.annual;
  const total = displayMinor(card.annualTotal);
  return total === null ? card.annualTotal : formatMoney(Math.ceil(total / 12), currencySymbolOf(card.annualTotal));
}

/** How the publisher writes a plan's price into a sentence, "$9/mo or $90/year". */
const priceInWords = (p: Pick<PlanCard, "monthly" | "annualTotal">) =>
  p.annualTotal ? `${p.monthly}/mo or ${p.annualTotal}/year` : `${p.monthly}/mo`;

/** The same sentence as a file published before the display rule (24 Dec) wrote it, with a per-month figure. */
const oldPriceInWords = (p: Pick<PlanCard, "monthly" | "annual">) =>
  p.annual !== p.monthly ? `${p.monthly}/mo or ${p.annual}/mo billed annually` : `${p.monthly}/mo`;

/**
 * The price-bearing FAQ answers for one region. The publisher writes them with the global prices, so
 * a country with its own gets them swapped in. An answer that still quotes a price the country doesn't
 * pay is left out: no answer beats a wrong one.
 */
export function getPricingFaqs(data: PricingData, region: PricingRegion, countryCode?: string | null): FaqEntry[] {
  const faqs = data?.faqs[region] ?? [];
  const own = region === "global" ? countryPricing(data, countryCode) : null;
  if (!own) return faqs;
  const swaps = regionCards(data, region).flatMap((card) => {
    const prices = own.plans[card.id];
    return prices ? [{ card, prices }] : [];
  });
  return faqs.flatMap((faq) => {
    let answer = faq.a;
    let rest = faq.a;
    const swap = (from: string, to: string) => {
      answer = answer.replaceAll(from, () => to);
      rest = rest.replaceAll(from, "");
    };
    for (const { card, prices } of swaps) {
      swap(`${card.name} (${priceInWords(card)}`, `${card.name} (${priceInWords(prices)}`);
      swap(`${card.name} (${oldPriceInWords(card)}`, `${card.name} (${priceInWords(prices)}`);
      swap(`${card.name} plan (${card.monthly}/mo`, `${card.name} plan (${prices.monthly}/mo`);
    }
    const quotes = (price: string | null) =>
      price !== null && new RegExp(`${price.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d]|[.,]\\d)`).test(rest);
    const stale = swaps.some(({ card }) => [card.monthly, card.annual, card.annualTotal].some(quotes));
    return stale ? [] : [{ ...faq, a: answer }];
  });
}

/** One FAQ answer by id ("plans-offered"), or null. */
export function getPricingFaqAnswer(
  data: PricingData,
  region: PricingRegion,
  id: string,
  countryCode?: string | null,
): string | null {
  return getPricingFaqs(data, region, countryCode).find((faq) => faq.id === id)?.a ?? null;
}

/**
 * "Can I pay monthly or annually?" for a country with its own prices, where the site's usual "10
 * months instead of 12" may not hold. null for everybody else: the usual answer stands.
 */
export function getBillingCycleAnswer(
  data: PricingData,
  region: PricingRegion,
  countryCode?: string | null,
): string | null {
  if (region !== "global" || !countryPricing(data, countryCode)) return null;
  const paid = getPricingPlans(data, region, countryCode).filter((p) => !isZeroPrice(p.monthly));
  const yearly = paid.filter((p) => p.annualTotal);
  if (yearly.length === 0) return "Paid plans are billed monthly. Payments are handled via Razorpay.";
  const saving = annualSaving(paid);
  const saves = saving ? `, and saves ${saving.everyPlan ? "" : "up to "}${saving.percent}%` : "";
  return yearly.length === paid.length
    ? `Yes. All paid plans are available on monthly or annual billing. Annual billing is one payment a year${saves}. Payments are handled via Razorpay.`
    : `All paid plans can be billed monthly. Annual billing is available on ${yearly.map((p) => p.name).join(", ")}: one payment a year${saves}. Payments are handled via Razorpay.`;
}

/** Plan id to name and monthly price, per country: what a form needs to quote the picked country. */
export type PlanPriceTable = {
  regions: Record<PricingRegion, Record<string, { name: string; monthly: string }>>;
  countries: Record<string, Record<string, string>>;
};

export function getPlanPriceTable(data: PricingData): PlanPriceTable {
  const names = (region: PricingRegion) =>
    Object.fromEntries(regionCards(data, region).map((c) => [c.id, { name: c.name, monthly: c.monthly }]));
  return {
    regions: { global: names("global"), india: names("india") },
    countries: Object.fromEntries(
      getCountryPricing(data).map((c) => [
        c.country,
        Object.fromEntries(Object.entries(c.plans).map(([id, prices]) => [id, prices.monthly])),
      ]),
    ),
  };
}

/** One plan in one country, by name in any case. null when it isn't sold there. */
export function planInCountry(
  table: PlanPriceTable,
  planName: string,
  countryCode: string,
): { name: string; monthly: string } | null {
  const plans = table.regions[countryCode === "IN" ? "india" : "global"];
  const hit = Object.entries(plans).find(([, p]) => p.name.toUpperCase() === planName.toUpperCase());
  if (!hit) return null;
  const [id, plan] = hit;
  return { name: plan.name, monthly: table.countries[countryCode]?.[id] ?? plan.monthly };
}

/** Trust signals under the plan grid. */
export function getPricingPerks(data: PricingData): string[] {
  return data?.perks ?? [];
}
