/**
 * The plan picked on the pricing page before signup (`/register?plan=GROWTH`), kept until the
 * account exists: through email verification, and through Google, which drops the page's address.
 */
const KEY = 'pending_plan';

/**
 * Plans that go to checkout after signup.
 *
 * STARTER is not one of them: the Free card's button is `?plan=STARTER`, so adding it would send
 * every free signup to a payment page.
 */
const PAID_PLANS = ['GROWTH', 'BUSINESS', 'AGENCY'];

const isPaidPlan = (plan: string | null | undefined): plan is string => PAID_PLANS.includes(plan ?? '');

export function rememberPendingPlan(plan: string): void {
  try {
    localStorage.setItem(KEY, plan);
  } catch {
    /* storage blocked: checkout is one click away in the app */
  }
}

export function forgetPendingPlan(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

/** The paid plan waiting for checkout, or null. */
export function pendingPaidPlan(): string | null {
  try {
    const plan = localStorage.getItem(KEY);
    return isPaidPlan(plan) ? plan : null;
  } catch {
    return null;
  }
}
