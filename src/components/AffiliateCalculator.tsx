"use client";

import { useState } from "react";
import {
  currencySymbolOf,
  displayMinor,
  formatMoney,
  isZeroPrice,
  type PricingPlan,
} from "@/config/pricing.config";
import { mulDivHalfUp } from "@/lib/money";
import {
  COMMISSION_MONTHS_COUNT,
  COMMISSION_RATE,
  NET_REVENUE_BASIS_NOTE,
  PROJECTION_DISCLAIMER,
  REFERRED_USER_FIRST_PAYMENT_DISCOUNT,
} from "@/config/affiliate.config";

/**
 * What one referred workspace is worth over the commission term.
 *
 * 🔴 The arithmetic is the policy's, not a marketing shape. Section 2.1 pays
 * 50% of Net Revenue on every payment a referred workspace makes inside a
 * COMMISSION_MONTHS_COUNT-month term measured from its first payment. An
 * earlier version paid 25% in month one and 10% in months two and three, a
 * taper the policy never granted; the version after that ran the 50% on to
 * twelve months and beyond, which was right while the programme was lifetime
 * and became an overstatement on 2026-10-21 when the term was capped.
 *
 * 🚩 This component models a MONTHLY subscription, which is what the plan
 * selector shows (`plan.monthly`). On an annual plan the term contains ONE
 * payment, so the affiliate earns 50% of the annual amount once and nothing
 * after - do not multiply an annual price by the month count. The footnote
 * below says so, because the selector cannot.
 *
 * 🚩 Prices are passed in, never written down here. They used to be three
 * literals with a note to "bump these by hand when the ladder moves", which had
 * already gone stale: Growth was excluded as "not purchasable" long after it
 * went on sale. They now come from the same catalogue the pricing cards render,
 * so `npm run check:prices` covers this page too.
 *
 * 🚩 Every output is labelled as 50% of the PLAN PRICE and carries the Net
 * Revenue note. Section 2.2 deducts tax, processing fees and discounts before
 * commission is calculated, and Liffio publishes neither the GST rate nor the
 * processor's fee, so an exact figure cannot be computed here. Showing an upper
 * bound and saying so is honest; inventing a fee percentage would not be.
 */
export default function AffiliateCalculator({ plans }: { plans: PricingPlan[] }) {
  // Section 2.6: paid plans only. Free earns nothing because nothing is paid.
  const paidPlans = plans.filter((plan) => !isZeroPrice(plan.monthly));
  const [referrals, setReferrals] = useState(5);
  const [planName, setPlanName] = useState<string | null>(null);

  if (paidPlans.length === 0) return null;

  const selected =
    paidPlans.find((plan) => plan.name === planName) ??
    paidPlans.find((plan) => plan.name === "Business") ??
    paidPlans[0];

  const symbol = currencySymbolOf(selected.monthly);
  // Minor units (paise, cents) throughout; each figure is rounded once, half up, to the minor unit.
  const price = displayMinor(selected.monthly) ?? 0;
  const money = (minor: number) => formatMoney(minor, symbol);
  const commissionBps = Math.round(COMMISSION_RATE * 10_000);
  const firstPaymentBps = Math.round((1 - REFERRED_USER_FIRST_PAYMENT_DISCOUNT) * 10_000);

  // Section 2.3: the referred user's first payment is 10% off, and commission
  // is calculated on the discounted amount, so month one is smaller than every
  // month after it. That is a policy rule, not a rounding artefact.
  const perReferralOngoing = mulDivHalfUp(price, commissionBps, 10_000);
  const firstPayments = mulDivHalfUp(price * referrals, firstPaymentBps * commissionBps, 100_000_000);
  const ongoingMonthly = mulDivHalfUp(price * referrals, commissionBps, 10_000);
  // Their discounted first payment, then the rest of the term at the ongoing
  // rate. Nothing here assumes a second cohort arrives, because nothing in the
  // policy predicts one.
  const termTotal = firstPayments + ongoingMonthly * (COMMISSION_MONTHS_COUNT - 1);

  const figures = [
    { label: "Their first payment", value: firstPayments, highlight: false },
    { label: "Every month after", value: ongoingMonthly, highlight: true },
    { label: "Per referral, per month", value: perReferralOngoing, highlight: false },
    { label: `Across ${COMMISSION_MONTHS_COUNT} months`, value: termTotal, highlight: true },
  ];

  return (
    <section className="section-py bg-white px-4 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-brand-100 p-6 sm:p-8 shadow-sm">
          <h2
            className="text-xl font-extrabold text-[#0a0a0a] mb-1"
            style={{ fontFamily: "var(--font-outfit,sans-serif)" }}
          >
            Recurring commission calculator
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            50% of every payment a referred workspace makes in the {COMMISSION_MONTHS_COUNT}{" "}
            months after its first one. Pick how many workspaces you refer and which plan they buy.
          </p>

          <div className="space-y-5 mb-8">
            <div>
              <label
                htmlFor="affiliate-referrals"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Referred workspaces on an active subscription:{" "}
                <span className="text-[#f5184c]">{referrals}</span>
              </label>
              <input
                id="affiliate-referrals"
                type="range"
                min={1}
                max={50}
                value={referrals}
                onChange={(e) => setReferrals(Number(e.target.value))}
                className="w-full accent-[#f5184c]"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>1</span>
                <span>25</span>
                <span>50</span>
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Plan they subscribe to</p>
              <div className="flex flex-wrap gap-2">
                {paidPlans.map((plan) => (
                  <button
                    key={plan.name}
                    type="button"
                    aria-pressed={selected.name === plan.name}
                    onClick={() => setPlanName(plan.name)}
                    className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-all ${
                      selected.name === plan.name
                        ? "border-[#f5184c] bg-[#f5184c] text-white shadow-sm"
                        : "border-gray-200 bg-white text-gray-700 hover:border-[#f5184c]/50"
                    }`}
                  >
                    {plan.name} ({plan.monthly}/mo)
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {figures.map((row) => (
              <div
                key={row.label}
                className={`rounded-xl p-4 text-center ${
                  row.highlight
                    ? "border border-[#ffe4e6] bg-[#fff7f7]"
                    : "border border-gray-100 bg-gray-50"
                }`}
              >
                <p className="text-xs text-gray-500 mb-1 leading-tight">{row.label}</p>
                <p
                  className="text-xl font-extrabold"
                  style={{
                    fontFamily: "var(--font-outfit,sans-serif)",
                    color: row.highlight ? "#f5184c" : "#374151",
                  }}
                >
                  {money(row.value)}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-center text-xs font-bold text-[#f5184c]">
            {PROJECTION_DISCLAIMER}
          </p>

          <p className="mt-2 text-center text-[11px] leading-relaxed text-gray-500">
            Based on {referrals} referred workspace{referrals !== 1 ? "s" : ""} on{" "}
            {selected.name} at {selected.monthly}/month, each earning{" "}
            {Math.round(COMMISSION_RATE * 100)}% of every payment. Their first payment is{" "}
            {Math.round(REFERRED_USER_FIRST_PAYMENT_DISCOUNT * 100)}% off, so your first month is
            lower than the months after it. Commission runs for{" "}
            {COMMISSION_MONTHS_COUNT} months from a workspace&apos;s first payment and then stops.
            An annual subscription makes one payment in that term, so it earns one commission of{" "}
            {Math.round(COMMISSION_RATE * 100)}% of the annual amount rather than{" "}
            {COMMISSION_MONTHS_COUNT} monthly ones. {NET_REVENUE_BASIS_NOTE} Commission on a
            workspace also stops if its subscription lapses past the grace period.
          </p>
        </div>
      </div>
    </section>
  );
}
