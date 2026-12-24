/**
 * The pricing JSON contract: `src/data/pricing.json`.
 *
 * The backend publisher (reactova-api, MarketingPricingPublisherService)
 * generates the file; this site reads it at build time and renders it as-is.
 * Every business rule (authored annual prices, emphasis on Growth, the India
 * intro offer, unsupported-claim stripping, feature-flag gates, provisional
 * tiers) is applied BEFORE the file is written. Nothing here re-derives them.
 *
 * Bump `schemaVersion` on any breaking change, and change the backend's copy of
 * these types (src/services/marketingPricing/pricingSchema.ts) in
 * the same release.
 *
 * Adapted from the hand-off template: fields no surface renders (`enabled`,
 * `currency`, `billingPeriods`, `annualSavingsLabel`, the per-region `taxNote`)
 * were dropped, and comparison rows hold their cells in a `values` record keyed
 * by plan id, so a new tier is a new key rather than a type change.
 */

export const PRICING_SCHEMA_VERSION = 1;

export type PricingRegionKey = "global" | "india";

export type PricingSchema = {
  /** Bump on breaking changes. The reader rejects any other version. */
  schemaVersion: number;
  /** ISO 8601, when the publisher generated this file. */
  generatedAt: string;
  /** "reactova-api" in production; "seed" for the one-off seed script. */
  generatedBy: string;
  /** Trust signals under the plan grid, in display order. */
  perks: string[];
  /** Plan cards per region, `sortOrder` ascending. Only published tiers appear. */
  regions: Record<PricingRegionKey, RegionPricing>;
  /** Countries with their own published price. Absent when there are none; older readers ignore it. */
  countries?: CountryPricing[];
  /** The capability matrix on /pricing, rendered verbatim. */
  comparisonMatrix: ComparisonCategory[];
  /** Card copy per tier, keyed by `PlanCard.id`. Region-independent. */
  planContent: Record<string, PlanContent>;
  /** Price-bearing FAQ answers per region, pre-built with real figures. */
  faqs: Record<PricingRegionKey, FaqEntry[]>;
};

export type RegionPricing = {
  plans: PlanCard[];
};

export type PlanCard = {
  /** Stable lowercase slug: "free", "starter", "growth", "business", "agency". */
  id: string;
  /** Display name: "Free", "Starter", ... */
  name: string;
  /** Formatted monthly price, display-ready: "$9", "₹1,499". */
  monthly: string;
  /**
   * The big number on the yearly toggle of the pricing CARDS (AG.9a website exception, Shivam 24 Dec):
   * the yearly price / 12 rounded UP to the cent or paisa, shown whole when whole ("$10", "$7.50",
   * "₹416.59"), always shown with `annualTotal` (the exact yearly price). Cards only: FAQs and every
   * other text use `annualTotal`. Equals `monthly` for a tier with no annual plan (Free).
   */
  annual: string;
  /** The authored annual total the customer is billed. null when there is none. */
  annualTotal: string | null;
  /** Introductory price shown instead of `monthly` on monthly billing. */
  introPrice: string | null;
  /** The unit beside the intro price ("first month"). */
  introPriceLabel: string | null;
  /** One-line plan description. Same sentence as `planContent[id].audience`. */
  description: string;
  badge: string | null;
  highlight: boolean;
  popular: boolean;
  /** Shown but not buyable: the CTA renders disabled and `cta.url` is "". */
  provisional: boolean;
  sortOrder: number;
  /** Button on the card. `url` is on app.liffio.com or liffio.com, or "" when provisional. */
  cta: { text: string; url: string };
  /** Workspaces one subscription includes. 1 everywhere except Agency (20). */
  workspacesIncluded: number;
};

/** The price fields of a card, for one country with a price of its own. */
export type CardPrices = Pick<PlanCard, "monthly" | "annual" | "annualTotal" | "introPrice" | "introPriceLabel">;

/**
 * A country (never IN: that is `regions.india`) whose price differs from `regions.global`. A plan that
 * isn't listed costs the global price there.
 */
export type CountryPricing = { country: string; currency: string; plans: Record<string, CardPrices> };

export type PlanContent = {
  /** Who this tier is for, one sentence. */
  audience: string;
  /** Corner flag. `brand` paints the gradient, `ink` the solid dark pill. */
  flag: { text: string; tone: "brand" | "ink" } | null;
  /** CTA label on the /pricing card ("Choose Starter"). */
  cta: string;
  /** Heading above the bullets ("Everything in Free, plus"). */
  includedLabel: string;
  /** Bullets. `**bold**` renders emphasised, `{beta}` renders a Beta pill. */
  features: string[];
  limitsLabel: string;
  limits: PlanLimit[];
  apiLimitsLabel: string;
  apiLimits: PlanLimit[];
};

export type PlanLimit = {
  label: string;
  value: string;
  beta?: boolean;
};

export type ComparisonCategory = {
  name: string;
  description?: string;
  /** Draws a Beta pill beside the group name. */
  beta?: boolean;
  features: ComparisonRow[];
};

export type ComparisonRow = {
  name: string;
  /** Keyed by `PlanCard.id`. true = tick, false = dash, string = the value shown. */
  values: Record<string, boolean | string>;
};

export type FaqEntry = {
  /**
   * Stable id the site slots the answer in by. Known ids today:
   * "starter-free", "plans-offered", "creators-program".
   */
  id: string;
  q: string;
  a: string;
};
