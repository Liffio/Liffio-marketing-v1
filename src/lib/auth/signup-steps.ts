import { appHandoffUrl } from './api';
import { handoffRedirect, pendingHold } from '../partner-claim';
import { pendingPaidPlan } from './pending-plan';
import type { AuthState } from './store';

type SignupState = Pick<AuthState, 'termsAccepted' | 'emailVerified' | 'isOnboarded'>;
export type NextStep = { kind: 'site'; path: string } | { kind: 'app'; url: string };

/**
 * Pages of the app that open before onboarding: an invite to somebody's team (its workspace is
 * already set up), an app waiting for an answer, the affiliate programme, and paying. The app lets
 * the same ones through.
 */
const BEFORE_ONBOARDING = ['/accept-invite', '/oauth/consent', '/affiliate', '/billings', '/settings/billing', '/checkout'];

export function opensBeforeOnboarding(redirectPath: string): boolean {
  const path = redirectPath.split(/[?#]/)[0].replace(/\/+$/, '');
  return BEFORE_ONBOARDING.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * Where a signed-in account goes next in the signup sequence (plan/google-signup-gates.md D5):
 *
 *   consent (Terms + country) → verify email → onboarding → the app
 *
 * One function so every entry point (Google completion, the consent screen, confirm-email) agrees on
 * the order. Returns a site path for a pending step, or the app handoff URL when nothing is pending.
 * The caller decides how to navigate: a site path via the router, the handoff via a full load.
 */
/** The app's onboarding, with where to go after it when that isn't the dashboard. */
export const onboardingPath = (after: string): string =>
  after === '/dashboard' || after === '' || after === '/' ? '/onboarding' : `/onboarding?redirect=${encodeURIComponent(after)}`;

export function nextSignupStep(state: SignupState, token: string, redirectPath = '/dashboard'): NextStep {
  const redirectQs = redirectPath !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectPath)}` : '';
  if (!state.termsAccepted) return { kind: 'site', path: `/complete-signup${redirectQs}` };
  if (!state.emailVerified) return { kind: 'site', path: `/confirm-email${redirectQs}` };
  if (!state.isOnboarded && !opensBeforeOnboarding(redirectPath)) {
    // The app owns onboarding (Shivam, 27 Dec, PF.12): a verified account goes to the app's own
    // /onboarding, which this site never calls the Backend for. The page they were on their way to
    // (or a partner perk's attach page) rides along and opens when onboarding ends.
    return { kind: 'app', url: appHandoffUrl(token, onboardingPath(handoffRedirect(redirectPath))) };
  }
  // A pending partner perk hold lands on the app's attach route instead of the dashboard.
  return { kind: 'app', url: appHandoffUrl(token, handoffRedirect(redirectPath)) };
}

/**
 * The same, for the end of signing up: a paid plan picked on the pricing page goes to checkout
 * first. A partner perk outranks it (the perk is the free version of the same plan, and checkout is
 * one click away), and so does a page somebody was sent to, like an invite.
 */
export function stepAfterSignup(state: SignupState, token: string, redirectPath = '/dashboard'): NextStep {
  const plan = pendingPaidPlan();
  const ready = state.termsAccepted && state.emailVerified;
  if (ready && plan && !pendingHold() && !opensBeforeOnboarding(redirectPath)) {
    return { kind: 'app', url: appHandoffUrl(token, `/checkout?plan=${plan}`) };
  }
  return nextSignupStep(state, token, redirectPath);
}
