import { ApiError } from '@/lib/auth/api';

/** `howTo`: the page also offers the steps for switching a personal account. */
export type ConnectProblem = { title: string; text: string; howTo?: true };

const PERSONAL: ConnectProblem = {
  title: "That's a personal account.",
  text: 'Switch it to a Professional account (free, about a minute), then connect again.',
  howTo: true,
};
const OUR_SIDE: ConnectProblem = {
  title: "Something isn't set up right on our side.",
  text: 'Your account is fine. Contact support and we will sort it out.',
};
const UNKNOWN: ConnectProblem = {
  title: "That didn't work.",
  text: 'Instagram gave us no reason. Try once more, and contact support if it keeps happening.',
};

/** The reasons the Instagram callback can come back with (Backend `integrationsMeta.ts`). */
const IG_ERRORS: Record<string, ConnectProblem> = {
  personal_account: PERSONAL,
  no_instagram_business_account: PERSONAL,
  account_checkpointed: {
    title: "Instagram wants to check it's really you.",
    text: 'Open the Instagram app, follow the steps it shows, then connect again.',
  },
  account_not_confirmed: {
    title: 'Finish setting up this account in the Instagram app.',
    text: 'Confirm the email or phone, then connect again.',
  },
  instagram_already_linked: {
    title: 'This account is connected to another workspace.',
    text: 'Disconnect it there first, then connect it here.',
  },
  invalid_state: {
    title: 'That login took too long.',
    text: 'Nothing is wrong with your account. Connect again and it should go straight through.',
  },
  connection_not_persisted: {
    title: 'Almost there.',
    text: "Instagram said yes, but we couldn't save it. Connect once more.",
  },
  // Connect gates (22.4o), same words as the app's instagram-connect-error.ts.
  platform_paused: {
    title: 'New connections are paused',
    text: 'New connections are paused for now. Try again later.',
  },
  platform_not_open: {
    title: 'Not available yet',
    text: "Connecting this platform isn't available yet.",
  },
  platform_limit: {
    title: 'No room for another platform',
    text: 'Your plan has no room for another platform. Disconnect one or upgrade.',
  },
  invalid_platform_app: OUR_SIDE,
  redirect_uri_mismatch: OUR_SIDE,
};

export const problemForReason = (reason: string | null | undefined): ConnectProblem =>
  (reason && Object.hasOwn(IG_ERRORS, reason) && IG_ERRORS[reason]) || UNKNOWN;

/** For a connect that never got as far as Instagram. */
export function problemForError(err: unknown): ConnectProblem {
  // The server's own words, for the refusals it explains (Instagram paused, not open, plan limit).
  if (err instanceof ApiError && err.code?.startsWith('PLATFORM_')) {
    return { title: "Instagram can't be connected right now.", text: err.message };
  }
  const message = err instanceof Error ? err.message : '';
  if (/popup blocked/i.test(message)) {
    return { title: 'Your browser blocked the Instagram window.', text: 'Allow pop-ups for this site, then connect again.' };
  }
  if (/timed out/i.test(message)) return IG_ERRORS.invalid_state;
  return { title: "We couldn't reach Instagram.", text: 'Check your connection and try again.' };
}
