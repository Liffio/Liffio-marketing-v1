import { authStore, type AuthMePayload } from './store';
import { getStoredReferralCode } from './referral';
import { attributionForSignup, type SignupAttribution } from '../attribution/first-touch';

export const API_BASE: string =
  (process.env.NEXT_PUBLIC_API_URL as string | undefined) ?? 'https://api.liffio.com';

export const APP_BASE: string =
  (process.env.NEXT_PUBLIC_APP_URL as string | undefined) ?? 'https://app.liffio.com';

const V1 = '/api/v1';

function formatApiError(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return 'Request failed';
  const raw = (payload as { error?: unknown }).error;
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const flat = raw as { formErrors?: string[]; fieldErrors?: Record<string, string[] | string> };
    const parts: string[] = [];
    for (const msg of flat.formErrors ?? []) if (typeof msg === 'string') parts.push(msg);
    for (const [k, v] of Object.entries(flat.fieldErrors ?? {})) {
      parts.push(Array.isArray(v) ? `${k}: ${v.join(', ')}` : `${k}: ${v}`);
    }
    if (parts.length) return parts.join('; ');
  }
  return 'Request failed';
}

/**
 * Thrown by every failed `apiRequest`.
 *
 * Still an `Error` with the same `.message` as before, so existing `catch (err) { (err as
 * Error).message }` call sites are untouched, it just also carries the HTTP status and the
 * server's machine-readable `code`. Some failures are not failures: `PATCH /auth/me/country`
 * answers 409 `COUNTRY_ALREADY_SET` when the value is already there, and onboarding needs to tell
 * that apart from a real error without string-matching a human sentence.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type RequestConfig = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  workspaceId?: string;
};

export async function apiRequest<T>(path: string, config: RequestConfig = {}): Promise<T> {
  const token =
    config.token === null ? null : (config.token ?? authStore.getState().accessToken);
  const method = config.method ?? 'GET';
  const hasBody = config.body !== undefined && config.body !== null;
  const usesJson = hasBody || method !== 'GET';
  const jsonBody = hasBody ? config.body : usesJson ? {} : undefined;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    cache: 'no-store',
    credentials: 'include',
    headers: {
      ...(usesJson ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(config.workspaceId ? { 'x-workspace-id': config.workspaceId } : {}),
    },
    ...(jsonBody !== undefined ? { body: JSON.stringify(jsonBody) } : {}),
  });

  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    const code = (payload as { code?: unknown }).code;
    throw new ApiError(
      formatApiError(payload),
      res.status,
      typeof code === 'string' ? code : null,
    );
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ── Types ──────────────────────────────────────────────────────────────────

export type LoginSuccess = {
  accessToken: string;
  user: { id: string; email: string; name: string };
  authorization: {
    workspaceId: string;
    role: string;
    permissions: string[];
    isOnboarded: boolean;
    emailVerified: boolean;
  };
};

export type MfaChallenge = {
  mfaRequired: true;
  preAuthToken: string;
  methods: Array<'authenticator' | 'email'>;
};

export type RegisterInput = {
  email: string;
  name: string;
  password: string;
  country?: string;
  /** The Terms checkbox; the form cannot submit without it. */
  acceptedTerms?: true;
  referralCode?: string;
  clientRef?: string;
  sessionRef?: string;
  localRef?: string;
  /**
   * First-touch attribution (automation v1.3, Section 11): the backend's strict
   * `signupAttributionSchema`. Omitted when there is none.
   */
  attribution?: SignupAttribution;
};

export type WorkspaceApi = {
  id: string;
  instagramConnected: boolean;
  displayName?: string | null;
  igHandle?: string | null;
  onboarding?: Record<string, unknown> | null;
  onboardingState?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
};

export type AutomationWizardData = {
  tokenValid: boolean;
  workspace: { id: string; plan: string; igHandle: string | null };
  profile: { id: string; username: string | null; profilePictureUrl: string | null };
  media: Array<{
    id: string;
    caption: string;
    mediaType: string;
    thumbnailUrl: string | null;
  }>;
};

export type CreateAutomationInput = {
  name: string;
  keywords?: string[];
  excludedKeywords?: string[];
  anyComment?: boolean;
  postScope?: 'specific' | 'any' | 'next';
  postId?: string | null;
  dmMessage: string;
  autoReply?: boolean;
  replyMessages?: string[];
  dmButtonLabel?: string;
  dmButtonUrl?: string;
};

// ── Auth ──────────────────────────────────────────────────────────────────

export function login(input: { email: string; password: string }) {
  return apiRequest<LoginSuccess | MfaChallenge>(`${V1}/auth/login`, {
    method: 'POST',
    body: input,
    token: null,
  });
}

export function register(input: RegisterInput) {
  return apiRequest<LoginSuccess>(`${V1}/auth/register`, {
    method: 'POST',
    body: input,
    token: null,
  });
}

export function logout() {
  return apiRequest<void>(`${V1}/auth/logout`, { method: 'POST' });
}

export function getAuthMe(options: { token?: string; workspaceId?: string } = {}) {
  return apiRequest<AuthMePayload>(`${V1}/auth/me`, options);
}

/**
 * Set the account's country, the value that decides INR versus USD at checkout.
 *
 * 🔴 **Set-once on the server, and never inferred from IP.** `PATCH /auth/me/country` answers 409
 * `COUNTRY_ALREADY_SET` rather than updating, because currency is baked into the subscription at
 * creation; and the backend deliberately refuses to read `cf-ipcountry` here even though the helper
 * sits in the same module, since that would make a customer's price depend on where they happened
 * to open the browser. The customer answers; we send the answer.
 *
 * This is the missing half of Google signup. That callback is a redirect with no form, so it writes
 * `country: null`, and `createPackageCheckout` then refuses with `CHECKOUT_COUNTRY_REQUIRED`, a
 * dead end until something asks. Onboarding is what asks.
 */
export function setMyCountry(country: string) {
  return apiRequest<{ country: string }>(`${V1}/auth/me/country`, {
    method: 'PATCH',
    body: { country },
  });
}

/**
 * The consent screen's submit: Terms / Privacy agreement plus the confirmed country, in one call.
 * A "Continue with Google" signup never saw the register form, so this is where it gives both.
 * The workspace API refuses (`TERMS_NOT_ACCEPTED`) until it has been recorded.
 */
export function submitSignupConsent(country: string) {
  return apiRequest<{ termsAccepted: true; termsAcceptedAt: string; country: string }>(
    `${V1}/auth/signup-consent`,
    { method: 'POST', body: { acceptedTerms: true, country } },
  );
}

/**
 * Start URL for "Continue with Google".
 *
 * Carries the affiliate referral code as `ref`, because a Google signup never reaches the register
 * form that sends it on the email path: without this, someone who arrived through an affiliate link
 * and chose Google lost the referral. The API puts `ref` inside its signed OAuth state and attributes
 * the new account on the callback (existing accounts are never re-attributed).
 *
 * `referralCode` is what the visitor typed on /register; otherwise the code liffio.com stored when
 * they landed (session/localStorage, then the `.liffio.com` cookie, via `getStoredReferralCode`).
 */
export function googleAuthUrl(
  redirectTo: string,
  frontendOrigin: string,
  referralCode?: string,
  attribution: SignupAttribution | undefined = attributionForSignup(),
): string {
  const ref = referralCode?.trim() || getStoredReferralCode();
  return (
    `${API_BASE}${V1}/auth/google?redirect=${encodeURIComponent(redirectTo)}&fe=${encodeURIComponent(frontendOrigin)}` +
    (ref ? `&ref=${encodeURIComponent(ref)}` : '') +
    // v1.4 10.3: where this visitor came from, carried through Google in the API's signed state.
    // Google signups (59% of them) used to arrive with no attribution at all.
    (attribution ? `&attr=${encodeURIComponent(JSON.stringify(attribution))}` : '')
  );
}

export function verifyEmailCode(code: string) {
  return apiRequest<{ ok?: boolean }>(`${V1}/auth/email-verification/verify-code`, {
    method: 'POST',
    body: { code },
  });
}

export function resendEmailVerification() {
  return apiRequest<{ ok?: boolean; retryAfterSec?: number; expiresInSec?: number }>(
    `${V1}/auth/email-verification/resend`,
    { method: 'POST' },
  );
}

export function forgotPassword(email: string) {
  return apiRequest<{ ok?: boolean; retryAfterSec?: number }>(
    `${V1}/auth/password/forgot`,
    { method: 'POST', body: { email }, token: null },
  );
}

export function resetPassword(input: { email: string; code: string; newPassword: string }) {
  return apiRequest<void>(`${V1}/auth/password/reset`, {
    method: 'POST',
    body: input,
    token: null,
  });
}

export function mfaLoginEmailSend(preAuthToken: string) {
  return apiRequest<{ retryAfterSec?: number; expiresInSec?: number }>(
    `${V1}/auth/mfa/login-email/send`,
    { method: 'POST', body: { preAuthToken }, token: null },
  );
}

export function mfaLoginVerify(input: { preAuthToken: string; code: string; method?: string }) {
  return apiRequest<LoginSuccess>(`${V1}/auth/mfa/login-verify`, {
    method: 'POST',
    body: input,
    token: null,
  });
}

// ── Workspaces ────────────────────────────────────────────────────────────

export function listWorkspaces() {
  return apiRequest<WorkspaceApi[]>(`${V1}/workspaces`);
}

export function updateWorkspace(
  workspaceId: string,
  body: { displayName?: string; isOnboarded?: boolean; onboarding?: Record<string, unknown> },
) {
  return apiRequest<WorkspaceApi>(`${V1}/workspaces/${workspaceId}`, {
    method: 'PATCH',
    workspaceId,
    body,
  });
}

export async function isWorkspaceInstagramConnected(workspaceId: string): Promise<boolean> {
  try {
    const workspaces = await listWorkspaces();
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return false;
    if (typeof ws.instagramConnected === 'boolean') return ws.instagramConnected;
    const ob = ws.onboarding ?? ws.onboardingState;
    return (ob as { ig?: { connected?: boolean } } | null | undefined)?.ig?.connected === true;
  } catch {
    return false;
  }
}

// ── Integrations ──────────────────────────────────────────────────────────

/**
 * `mode` decides how the callback comes back, and it travels inside the signed OAuth state.
 *
 * `popup` (the default, and what desktop sends) keeps the existing behaviour exactly. `redirect`
 * is for touch devices: on a phone the popup usually becomes a new tab or is handed to the
 * Instagram app, so by the time the callback lands there is no opener to postMessage, and the
 * popup-complete page then strands the user on a dark "close this window" screen, on the platform
 * carrying most of the traffic.
 */
export function getMetaOAuthStartUrl(workspaceId: string, mode: 'popup' | 'redirect' = 'popup') {
  const clientOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const params = new URLSearchParams({ returnTo: 'onboarding', clientOrigin, mode });
  return apiRequest<{ url: string }>(
    `${V1}/integrations/meta/oauth/start?${params.toString()}`,
    { workspaceId },
  );
}

// ── Automations ───────────────────────────────────────────────────────────

export function getAutomationWizardData(workspaceId: string) {
  return apiRequest<AutomationWizardData>(`${V1}/automations/wizard-data`, { workspaceId });
}

export function createAutomation(workspaceId: string, body: CreateAutomationInput) {
  return apiRequest<{ id: string }>(`${V1}/automations`, {
    method: 'POST',
    workspaceId,
    body,
  });
}

/**
 * The Free-tier strings appended to every DM a Free workspace sends.
 *
 * Fetched, never hardcoded: the onboarding demo claims to show exactly what will be sent from the
 * customer's own account, and these values are env-driven on the server
 * (`DM_BRANDING_SUGGESTION_LINE`, `FREE_TIER_FOLLOW_UP_*`). A local copy is a copy that drifts,
 * and what it drifts on is a promise about someone else's Instagram account.
 */
export type BrandingConfig = {
  brandingLine: string;
  followUpMessage: string;
  followUpButtonLabel: string;
  followUpButtonUrl: string;
  followUpDelayMinutes: number;
};

export function getBrandingConfig() {
  return apiRequest<BrandingConfig>(`${V1}/workspaces/branding-config`);
}

// ── Affiliate ─────────────────────────────────────────────────────────────

export function validateAffiliateCode(code: string) {
  return apiRequest<{ valid: boolean }>(
    `${V1}/affiliate/validate-code/${encodeURIComponent(code)}`,
    { token: null },
  );
}

// ── Cross-domain handoff ──────────────────────────────────────────────────

export function appHandoffUrl(token: string, redirectPath = '/dashboard'): string {
  const base = APP_BASE.replace(/\/$/, '');
  return `${base}/auth/handoff?token=${encodeURIComponent(token)}&redirect=${encodeURIComponent(redirectPath)}`;
}
