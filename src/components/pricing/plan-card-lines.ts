import { annualSavingPercent, currencySymbolOf, displayMinor, formatMoney, isZeroPrice, type PricingPlan } from "@/config/pricing.config";
import { mulDivHalfUp } from "@/lib/money";

/**
 * The price words of a plan card, pure so they are tested without rendering (AG.9a website
 * exception, Shivam 24 Dec).
 *
 * - On the yearly toggle the big number is the publisher's per-month figure (`plan.annual`: the
 *   yearly price / 12 rounded UP to the cent or paisa, shown whole when whole, e.g. "$10" for
 *   $119.99), and right below it the exact yearly price as set: "Billed yearly at $119.99".
 * - Both come from Package Management through pricing.json; nothing here is typed or worked out
 *   from another price, except the per-workspace line.
 * - The agency per-workspace line always uses the MONTHLY price.
 * - The exact yearly price is on the card whenever the plan has one (monthly view: "Or $119.99/year").
 */

/** The big number: the intro price (monthly view only), the per-month figure (yearly view) or the monthly price. */
export function cardHeadline(plan: PricingPlan, annual: boolean): string {
  const intro = !annual && plan.introPrice ? plan.introPrice : null;
  if (intro) return intro;
  return annual && plan.annualTotal ? plan.annual : plan.monthly;
}

/** The lines under the price, in order. */
export function priceSublines(plan: PricingPlan, annual: boolean): string[] {
  if (isZeroPrice(plan.monthly)) return ["Forever. One free workspace per login."];

  // With an intro price in the headline, the ONGOING price is what the subline states.
  if (!annual && plan.introPrice) {
    return [plan.annualTotal ? `Then ${plan.monthly}/month · or ${plan.annualTotal}/year` : `Then ${plan.monthly}/month`];
  }

  const lines: string[] = [];
  const workspaces = plan.workspacesIncluded;
  const monthly = displayMinor(plan.monthly);
  if (workspaces > 1 && monthly) {
    // Always from the MONTHLY price (AG.9a): the yearly per-month figure is never split per workspace.
    // A share of the monthly price as set, rounded once to the cent or paisa (P5's shared money function).
    lines.push(`${formatMoney(mulDivHalfUp(monthly, 1, workspaces), currencySymbolOf(plan.monthly))} per workspace per month`);
  }

  if (!plan.annualTotal) {
    if (annual) lines.push("Monthly billing only");
    return lines;
  }
  const saving = annualSavingPercent(plan);
  lines.push(
    annual
      ? `Billed yearly at ${plan.annualTotal}${saving ? ` · ${saving}% saving` : ""}`
      : `Or ${plan.annualTotal}/year${saving ? `, a ${saving}% saving` : ""}`,
  );
  return lines;
}
