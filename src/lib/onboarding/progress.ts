import { templateForGoal, type OnboardingGoal, type OnboardingRole } from './templates';

/**
 * What somebody has answered so far. `undefined` is not asked yet, `null` is asked and skipped: the
 * app reads the same difference to know that onboarding was seen.
 */
export type Answers = { role?: OnboardingRole | null; goal?: OnboardingGoal | null };

export const LAST_STEP = 3;
export type Step = 1 | 2 | 3;

const ROLES: readonly unknown[] = ['creator', 'business', 'agency'];
const GOALS: readonly unknown[] = ['link', 'resource', 'code', 'prices', 'unsure'];

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** `workspaces.onboarding_state`, or this tab's copy of it. Anything unknown counts as not asked. */
export function readAnswers(raw: unknown): Answers {
  const { role, goal } = record(raw);
  return {
    ...(role === null || ROLES.includes(role) ? { role: role as OnboardingRole | null } : {}),
    ...(goal === null || GOALS.includes(goal) ? { goal: goal as OnboardingGoal | null } : {}),
  };
}

/**
 * Where to go on. The old four-step flow saved the same keys, `role` after its first screen and
 * `goal` after its second, so somebody who stopped half way there lands on the matching step here.
 */
export function resumeStep(saved: Answers): Step {
  if (saved.goal !== undefined) return 3;
  return saved.role !== undefined ? 2 : 1;
}

/** `?step=` from the address, held to the steps there are (old links may say 4 or 5). */
export function stepFromAddress(value: string | null): Step | null {
  const n = Number(value);
  if (!value || !Number.isInteger(n) || n < 1) return null;
  return Math.min(n, LAST_STEP) as Step;
}

/** What a goal saves: the answer, and the starting point it leads to. */
export const goalPatch = (goal: OnboardingGoal | null) => ({
  goal,
  suggestedTemplate: { id: templateForGoal(goal).id, version: 1 as const },
});

/** Everything that was answered, for the last save. What isn't known is left out, never cleared. */
export const answersPatch = (a: Answers): Record<string, unknown> => ({
  ...(a.role !== undefined ? { role: a.role } : {}),
  ...(a.goal !== undefined ? goalPatch(a.goal) : {}),
});

/* ---- This tab's copy: a refresh, or the trip to Instagram, before a save has landed. ---- */

const ANSWERS_KEY = 'liffio:onboarding';
const REDIRECT_KEY = 'liffio:after-onboarding';

/** `picked` is the starting point chosen on step 2 and not confirmed yet. */
export type TabCopy = Answers & { picked?: OnboardingGoal };

export function saveTabCopy(userId: string, copy: TabCopy): void {
  try {
    sessionStorage.setItem(ANSWERS_KEY, JSON.stringify({ ...copy, userId }));
  } catch {
    /* storage blocked: the server's copy is what's left */
  }
}

export function readTabCopy(userId: string): TabCopy {
  try {
    const raw = record(JSON.parse(sessionStorage.getItem(ANSWERS_KEY) ?? 'null'));
    if (raw.userId !== userId) return {};
    const picked = GOALS.includes(raw.picked) ? { picked: raw.picked as OnboardingGoal } : {};
    return { ...readAnswers(raw), ...picked };
  } catch {
    return {};
  }
}

/** The page of the app they were on their way to. Instagram's way back drops the address. */
export function rememberRedirect(path: string | null): void {
  if (!path || path === '/dashboard' || !path.startsWith('/')) return;
  try {
    sessionStorage.setItem(REDIRECT_KEY, path);
  } catch {
    /* they land on the dashboard */
  }
}

export function rememberedRedirect(): string {
  try {
    return sessionStorage.getItem(REDIRECT_KEY) ?? '/dashboard';
  } catch {
    return '/dashboard';
  }
}

export function forgetTabCopy(): void {
  try {
    sessionStorage.removeItem(ANSWERS_KEY);
    sessionStorage.removeItem(REDIRECT_KEY);
  } catch {
    /* nothing kept */
  }
}
