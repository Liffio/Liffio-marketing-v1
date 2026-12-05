/**
 * The ONE reader of src/data/pricing.json.
 *
 * The file is published by the backend (reactova-api's marketing pricing
 * publisher) and imported statically, so Next.js resolves it at build time:
 * no fetch, no API, no runtime dependency on the backend.
 *
 * 🚩 Schema checks only. Every business rule (authored annual prices, emphasis,
 * the intro offer, stripped claims, provisional tiers) was applied by the
 * publisher. Re-deriving any of it here is how the drift this file replaced
 * started: two places deciding what a card says.
 *
 * 🚩 Never throws, and never falls back to hardcoded plans. If the JSON is
 * missing a field or carries the wrong version, every getter returns an empty
 * array or null and the pages render their "pricing is being updated" state.
 * A typed price in this repo is a second source, and a second source drifts.
 */
import rawPricing from "@/data/pricing.json" with { type: "json" };
import type { PricingPlan } from "@/config/pricing.config";
import type { PricingRegion } from "@/lib/pricing-region";
import {
  PRICING_SCHEMA_VERSION,
  type ComparisonCategory,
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
 * Structure checks for the published file. Returns the problems found; an empty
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

/** The validated file, or null when it is unusable. */
export function validatePricingData(raw: unknown): PricingSchema | null {
  return findPricingProblems(raw).length === 0 ? (raw as PricingSchema) : null;
}

let cached: { data: PricingSchema | null } | undefined;

/** The validated pricing file, or null. Logs the problems once, never throws. */
export function getPricingData(): PricingSchema | null {
  if (cached) return cached.data;
  const problems = findPricingProblems(rawPricing);
  if (problems.length > 0) {
    console.error(
      `[pricing-data] src/data/pricing.json is invalid, pricing hidden: ${problems.slice(0, 10).join("; ")}`,
    );
  }
  cached = { data: problems.length === 0 ? (rawPricing as PricingSchema) : null };
  return cached.data;
}

// ── Presentation helpers ─────────────────────────────────────────────────────

/**
 * Inline markers stripped for plain-text surfaces. `**bold**` loses its
 * asterisks and `{beta}` becomes " (Beta)". Formatting, not a business rule.
 */
export function stripEmphasis(feature: string): string {
  return feature.replace(/\*\*/g, "").replace(/\s*\{beta\}/g, " (Beta)");
}

const byOrder = (a: PlanCard, b: PlanCard) => a.sortOrder - b.sortOrder;

function regionCards(region: PricingRegion): PlanCard[] {
  return [...(getPricingData()?.regions[region]?.plans ?? [])].sort(byOrder);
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

/** The plan cards for one region, in display order. [] when the file is unusable. */
export function getPricingPlans(region: PricingRegion): PricingPlan[] {
  return regionCards(region).map((card) => ({
    id: card.id,
    name: card.name,
    monthly: card.monthly,
    annual: card.annual,
    annualTotal: card.annualTotal,
    introPrice: card.introPrice,
    introPriceLabel: card.introPriceLabel,
    description: card.description,
    badge: card.badge,
    highlight: card.highlight,
    popular: card.popular,
    provisional: card.provisional,
    features: planFeatureList(getPlanContent(card.id)),
    cta: card.cta.text,
    href: card.cta.url,
    workspacesIncluded: card.workspacesIncluded,
  }));
}

/** Card copy for one tier, by plan id ("growth"). null when absent. */
export function getPlanContent(planId: string): PlanContent | null {
  return getPricingData()?.planContent[planId] ?? null;
}

/** The capability matrix, in display order. */
export function getComparisonMatrix(): ComparisonCategory[] {
  return getPricingData()?.comparisonMatrix ?? [];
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
export function getComparisonColumns(): ComparisonColumn[] {
  return regionCards("global").map((card) => ({
    id: card.id,
    name: card.name,
    workspacesLabel: `${card.workspacesIncluded} ${card.workspacesIncluded === 1 ? "workspace" : "workspaces"}`,
    highlight: card.highlight,
  }));
}

/** The price-bearing FAQ answers for one region. */
export function getPricingFaqs(region: PricingRegion): FaqEntry[] {
  return getPricingData()?.faqs[region] ?? [];
}

/** One FAQ answer by id ("plans-offered"), or null. */
export function getPricingFaqAnswer(region: PricingRegion, id: string): string | null {
  return getPricingFaqs(region).find((faq) => faq.id === id)?.a ?? null;
}

/** Trust signals under the plan grid. */
export function getPricingPerks(): string[] {
  return getPricingData()?.perks ?? [];
}
