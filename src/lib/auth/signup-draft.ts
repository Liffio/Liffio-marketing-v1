/**
 * What somebody typed on "Set up your workspace" after Google, kept in this tab until it is sent:
 * a refresh, or a failed answer, must not cost them the form. The Terms tick is never kept.
 */
export type SignupDraft = {
  firstName: string;
  lastName: string;
  country: string;
  referralCode: string;
  partnerCode: string;
};

const KEY = 'liffio:signup-details';
const FIELDS = ['firstName', 'lastName', 'country', 'referralCode', 'partnerCode'] as const;

export function saveSignupDraft(userId: string, draft: SignupDraft): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, userId }));
  } catch {
    /* storage blocked: a refresh starts over */
  }
}

/** Only the same account's draft, and only its text fields. */
export function readSignupDraft(userId: string): Partial<SignupDraft> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null;
    if (!raw || raw.userId !== userId) return {};
    return Object.fromEntries(FIELDS.filter((f) => typeof raw[f] === 'string').map((f) => [f, raw[f]]));
  } catch {
    return {};
  }
}

export function clearSignupDraft(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

/**
 * The register form's own copy: the email and the step 2 fields, never the password. A refresh
 * goes back to step 1, where only the password has to be typed again.
 */
export type RegisterDraft = SignupDraft & { email: string };
const REGISTER_KEY = 'liffio:register-form';

export function saveRegisterDraft(draft: RegisterDraft): void {
  try {
    // Field by field: nothing else that rides along on the object is kept.
    const kept = Object.fromEntries([...FIELDS, 'email' as const].map((f) => [f, draft[f]]));
    sessionStorage.setItem(REGISTER_KEY, JSON.stringify(kept));
  } catch {
    /* storage blocked: a refresh starts over */
  }
}

export function readRegisterDraft(): Partial<RegisterDraft> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(REGISTER_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return {};
    return Object.fromEntries(
      [...FIELDS, 'email' as const].filter((f) => typeof raw[f] === 'string').map((f) => [f, raw[f]]),
    );
  } catch {
    return {};
  }
}

export function clearRegisterDraft(): void {
  try {
    sessionStorage.removeItem(REGISTER_KEY);
  } catch {
    /* nothing kept */
  }
}

/** "Nina de Souza" is Nina and de Souza. One word leaves the last name for them to add. */
export function splitName(name: string): { firstName: string; lastName: string } {
  const [firstName = '', ...rest] = name.trim().split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

/**
 * The country the form starts with. A country they once picked themselves wins (the account has a
 * currency then). After Google the account only holds a guess from the Google profile's language,
 * so where they are now is the better one.
 */
export function startingCountry(
  user: { country?: string | null; displayCurrency?: string | null },
  location: string,
): string {
  const own = user.country ?? '';
  return user.displayCurrency && own ? own : location || own;
}
