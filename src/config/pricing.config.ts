/**
 * Pricing TYPES and pure formatting utilities.
 *
 * 🚩 No plan data lives here any more. Prices, bullets, the comparison matrix,
 * perks and the price-bearing FAQ answers are published by the backend to
 * MongoDB Atlas and read through src/lib/pricing-data.server.ts (with
 * src/data/pricing.json as the local-dev fallback). A typed price in this file
 * would be a second source, and a second source drifts.
 */

import type { PlanContent } from "@/types/pricing-schema";
import { formatMinor, toMinor } from "@/lib/money";

export type PlanFeature = { text: string; included: boolean };

/** The shape every plan card renders. Built from the published pricing by pricing-data.ts. */
export type PricingPlan = {
  /** Stable lowercase slug: the key into planContent and the matrix columns. */
  id: string;
  name: string;
  monthly: string;
  /**
   * The price the yearly toggle shows: the AUTHORED yearly price exactly as set,
   * the same text as `annualTotal`, or `monthly` for a tier with no yearly price.
   * Never a per-month figure worked out from the yearly price (display rule,
   * 24 Dec): yearly prices are set on their own.
   */
  annual: string;
  /**
   * The AUTHORED annual price, what the customer is actually billed.
   * `null` for tiers with no annual plan (Free).
   */
  annualTotal: string | null;
  /**
   * Shown, but not yet sellable: the CTA renders disabled and `href` is "".
   * The publisher sets it for any tier the checkout cannot take.
   */
  provisional?: boolean;
  /**
   * Introductory price, shown INSTEAD of `monthly` on monthly billing only.
   * `introPriceLabel` is its unit ("first month"), not a slogan: it is what
   * stops ₹49 reading as the ongoing price beside Growth's ₹1,499.
   */
  introPrice?: string | null;
  introPriceLabel?: string | null;
  description: string;
  badge: string | null;
  highlight: boolean;
  popular: boolean;
  features: PlanFeature[];
  cta: string;
  href: string;
  /** Workspaces one subscription includes: 1, or 20 on Agency. */
  workspacesIncluded: number;
  /**
   * The tier's full card copy (flag, bullets, limits), carried on the plan so a
   * client component can render it from props alone. null when the published
   * pricing has no copy for this tier.
   */
  content?: PlanContent | null;
};

/**
 * A zero price must still RENDER: the Free tier's headline is "$0"/"₹0".
 *
 * 🚩 Never gate a price on truthiness. `0` is falsy and `"$0"` is not, so any
 * refactor that moves from the formatted string to a numeric amount turns
 * `if (price)` into "hide the Free card". Compare against the zero VALUE
 * explicitly, as here, and keep it that way.
 */
export function isZeroPrice(price: string): boolean {
  return price === "$0" || price === "₹0";
}

/**
 * "$2,499" -> 2499. Null when the string is not a plain money amount. For checks
 * only; any sum works in minor units through `displayMinor`.
 */
export function parseDisplayAmount(display: string | null | undefined): number | null {
  if (!display) return null;
  const numeric = display.replace(/[^0-9.]/g, "");
  if (!/^\d+(\.\d+)?$/.test(numeric)) return null;
  return Number(numeric);
}

/** The leading currency symbol of a rendered price, for formatting derived figures. */
export function currencySymbolOf(display: string): string {
  return /^[^0-9]*/.exec(display)?.[0] ?? "";
}

/** The currency a rendered price is in: "₹" is INR, every other price the site shows is USD. */
export function currencyForSymbol(symbol: string): "INR" | "USD" {
  return symbol === "₹" ? "INR" : "USD";
}

/**
 * "₹4,999.50" -> 499950: a rendered price back to exact minor units (paise, cents), read from the
 * text, never through a float. Null when the string is not a plain money amount; "$0" is 0.
 *
 * 🚩 The break-even calculator and the commission figures work from the SAME strings the cards
 * render, rather than a parallel field: a second source could drift from the displayed one. The
 * publisher prints every price exactly as set, so reading it back is lossless.
 */
export function displayMinor(display: string | null | undefined): number | null {
  if (!display) return null;
  const numeric = display.replace(/[^0-9.]/g, "");
  return toMinor(numeric, currencyForSymbol(currencySymbolOf(display)), { allowZero: true });
}

/**
 * What paying yearly saves on this plan, in whole percent, or null when it has no yearly price.
 * Worked out from the two prices the card shows, so it is right for a country with its own prices.
 */
export function annualSavingPercent(plan: Pick<PricingPlan, "monthly" | "annualTotal">): number | null {
  const monthly = parseDisplayAmount(plan.monthly);
  const yearly = parseDisplayAmount(plan.annualTotal);
  if (!monthly || !yearly) return null;
  const saving = Math.round((1 - yearly / (monthly * 12)) * 100);
  return saving > 0 ? saving : null;
}

/** The saving over a whole row of plans: the most any plan saves, and whether every paid plan saves that. */
export function annualSaving(
  plans: ReadonlyArray<Pick<PricingPlan, "monthly" | "annualTotal">>,
): { percent: number; everyPlan: boolean } | null {
  const savings = plans.filter((p) => !isZeroPrice(p.monthly)).map(annualSavingPercent);
  const percent = Math.max(0, ...savings.map((s) => s ?? 0));
  return percent > 0 ? { percent, everyPlan: savings.every((s) => s === percent) } : null;
}

/** One matrix cell: the row's value for a plan id. `false` (a dash) when absent. */
export function getPlanColumnValue(
  row: { values: Record<string, boolean | string> },
  planId: string,
): boolean | string {
  return row.values[planId] ?? false;
}

/** en-IN groups as 2,29,999; everything else as 229,999. */
export function localeForSymbol(symbol: string): string {
  return symbol === "₹" ? "en-IN" : "en-US";
}

/**
 * An amount in MINOR units (paise, cents), in the currency the page is already rendering, through the
 * one shared money formatter: whole when it is whole ("₹4,999", "$9"), with the paise or cents when it
 * has them ("₹416.58", "$7.50"). Never rounded to the rupee or dollar. A derived figure (per account,
 * a difference) is worked out in minor units with `mulDivHalfUp` first, rounded once.
 */
export function formatMoney(amountMinor: number, symbol: string): string {
  return formatMinor(amountMinor, currencyForSymbol(symbol), localeForSymbol(symbol), { decimals: "auto" });
}
