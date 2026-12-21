'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth-v2/AuthShell';
import { useStoryBeat } from '@/components/auth-v2/AuthStoryPanel';
import { trackSignupStep } from '@/lib/analytics/analytics';
import {
  ApiError,
  appHandoffUrl,
  getAuthMe,
  getMetaOAuthStartUrl,
  isWorkspaceInstagramConnected,
  listWorkspaces,
  updateWorkspace,
  type WorkspaceApi,
} from '@/lib/auth/api';
import {
  META_OAUTH_BC_CHANNEL,
  META_OAUTH_MESSAGE_TYPE,
  openMetaOAuthPopup,
  type MetaOAuthResult,
} from '@/lib/auth/meta-oauth-popup';
import { signOut } from '@/lib/auth/sign-out';
import { nextSignupStep } from '@/lib/auth/signup-steps';
import { authStore, type AuthMePayload } from '@/lib/auth/store';
import { Spinner } from '@/lib/auth/ui';
import { problemForError, problemForReason, type ConnectProblem } from '@/lib/onboarding/connect-errors';
import {
  answersPatch,
  forgetTabCopy,
  goalPatch,
  readAnswers,
  readTabCopy,
  rememberRedirect,
  rememberedRedirect,
  resumeStep,
  saveTabCopy,
  stepFromAddress,
  type Answers,
  type Step,
} from '@/lib/onboarding/progress';
import { templateForGoal, type OnboardingGoal, type OnboardingRole } from '@/lib/onboarding/templates';
import { takeHandoffRedirect } from '@/lib/partner-claim';
import { CountryAsk } from './country-ask';
import { storyFor } from './phone';
import { Connected, StepConnect } from './step-connect';
import { StepFirstDm } from './step-first-dm';
import { StepWho } from './step-who';

/**
 * Onboarding in three steps: who it's for, the first Auto DM (with a trial on a sample post), and
 * connecting Instagram. Preview: `onboarding-ui-v4.html` (22.4p).
 *
 * - **It creates nothing.** The workspace was made with the account, and the first draft is made by
 *   the server after the connect. The trial is a picture.
 * - **Only ids are saved** (`templates.ts`), to `onboarding_state`. A save never holds anybody up:
 *   the answers also live in this tab, and the last save sends all of them again.
 * - **The step is in the address** (`?step=2`), so Back, Forward and a refresh do what they say.
 */

/** A slow answer is not waited for longer than this. */
const PATIENCE_MS = 8000;
/** How long a tapped card stays selected before the page moves on, and the "connected" page shows. */
const ADVANCE_MS = 180;
const CONNECTED_MS = 1800;

const inTime = <T,>(work: Promise<T>): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Too slow')), PATIENCE_MS)),
  ]);

/** On a phone a popup becomes a new tab or the Instagram app, and nobody is left to come back to. */
function preferredOAuthMode(): 'popup' | 'redirect' {
  const touch = window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(hover: none)').matches;
  return touch ? 'redirect' : 'popup';
}

const addressOf = (step: Step) => `/onboarding?step=${step}`;

function connectedHandleOf(workspace: WorkspaceApi | undefined): string | null {
  const state = (workspace?.onboardingState ?? workspace?.onboarding) as { ig?: { username?: unknown } } | null | undefined;
  const username = state?.ig?.username;
  return workspace?.igHandle ?? (typeof username === 'string' ? username : null);
}

type Start = {
  me: AuthMePayload;
  answers: Answers;
  /** False when the server's copy didn't load: then nothing is written over it by guess. */
  known: boolean;
  picked: OnboardingGoal | null;
  connected: { handle: string | null } | null;
  problem: ConnectProblem | null;
};

export default function OnboardingClient({ defaultCountry }: { defaultCountry: string }) {
  return (
    <Suspense fallback={<Waiting />}>
      <Boot defaultCountry={defaultCountry} />
    </Suspense>
  );
}

function Waiting({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="ob-wait">
      {onRetry ? (
        <div role="alert">
          <p>We couldn&apos;t load your account. Check your connection and try again.</p>
          <button className="a2-outline" type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <div role="status">
          <Spinner size={32} />
          <span className="sr-only">Loading</span>
        </div>
      )}
    </div>
  );
}

/** Who is this, what have they answered, and do they belong here at all. */
function Boot({ defaultCountry }: { defaultCountry: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [start, setStart] = useState<Start | null>(null);
  const [failed, setFailed] = useState(false);
  // Read once: the address is cleaned below, and a retry still needs what it said.
  const [arrived] = useState(() => ({
    token: params.get('token'),
    redirect: params.get('redirect'),
    step: stepFromAddress(params.get('step')),
    meta: params.get('meta'),
    reason: params.get('reason'),
    handle: params.get('igHandle'),
  }));

  const load = useCallback(async () => {
    setFailed(false);
    if (arrived.token) authStore.setSession({ accessToken: arrived.token });
    rememberRedirect(arrived.redirect);
    const { accessToken } = authStore.getState();
    if (!accessToken) {
      router.replace('/login');
      return;
    }

    let me: AuthMePayload;
    try {
      me = await inTime(getAuthMe({ token: accessToken }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/login');
      else setFailed(true);
      return;
    }
    authStore.setAuthMe(me);

    // Consent and email verification come first, an onboarded account goes to the app, and so does
    // somebody on their way to a page that needs no onboarding, like an invite.
    const next = nextSignupStep(authStore.getState(), accessToken, rememberedRedirect());
    if (next.kind === 'site' && !next.path.startsWith('/onboarding')) {
      router.replace(next.path);
      return;
    }
    // Our team, and members of somebody else's workspace: it isn't theirs to set up.
    if (next.kind === 'app' || me.isPlatformSuperAdmin || me.role !== 'OWNER') {
      const redirect = takeHandoffRedirect(rememberedRedirect());
      forgetTabCopy();
      window.location.href = appHandoffUrl(accessToken, redirect);
      return;
    }

    const tab = readTabCopy(me.user.id);
    // Without the server's copy we go on with this tab's: these answers never hold anybody up.
    const workspaces = await inTime(listWorkspaces()).catch(() => null);
    const mine = workspaces?.find((w) => w.id === me.workspaceId);
    const answers = { ...readAnswers(mine?.onboardingState ?? mine?.onboarding), ...readAnswers(tab) };

    const back = arrived.meta === 'connected';
    const connected = back || mine?.instagramConnected ? { handle: arrived.handle ?? connectedHandleOf(mine) } : null;
    if (back) trackSignupStep('instagram_connected');
    const problem =
      arrived.meta === 'error' && !connected && arrived.reason !== 'user_canceled' ? problemForReason(arrived.reason) : null;

    const step = arrived.meta || connected ? 3 : (arrived.step ?? resumeStep(answers));
    window.history.replaceState(null, '', addressOf(step));
    setStart({ me, answers, known: Boolean(mine), picked: tab.picked ?? answers.goal ?? null, connected, problem });
  }, [arrived, router]);

  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    // The token leaves the address bar before anything else happens.
    if (arrived.token) window.history.replaceState(null, '', '/onboarding');
    void load();
  }, [arrived, load]);

  if (!start) return <Waiting onRetry={failed ? () => void load() : undefined} />;
  return <Flow start={start} defaultCountry={defaultCountry} />;
}

function Flow({ start, defaultCountry }: { start: Start; defaultCountry: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { workspaceId, user } = start.me;

  const [askCountry, setAskCountry] = useState(!user.country);
  const [answers, setAnswers] = useState(start.answers);
  const [picked, setPicked] = useState(start.picked);
  /** Their comment in Try it, and how often they pressed Post: each time plays the phone again. */
  const [trial, setTrial] = useState({ comment: '', play: 0 });
  const [connected, setConnected] = useState(start.connected);
  const [problem, setProblem] = useState(start.problem);
  const [connecting, setConnecting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const step: Step = connected ? 3 : (stepFromAddress(params.get('step')) ?? 1);
  const template = templateForGoal(step === 1 ? null : picked);
  const { beat, finished } = useStoryBeat(trial.play);

  const go = (to: Step) => window.history.pushState(null, '', addressOf(to));

  // A new step starts at its top, with the focus on its question.
  const screen = askCountry ? 'country' : connected ? 'connected' : step;
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    window.scrollTo(0, 0);
    document.getElementById('h-step')?.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    saveTabCopy(user.id, { ...answers, ...(picked ? { picked } : {}) });
  }, [answers, picked, user.id]);

  /**
   * Saves go one after the other. The server reads, merges and writes the whole object, so two at
   * once would lose one of them. A failed one is made up for by the last save.
   */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const save = useCallback(
    (body: Parameters<typeof updateWorkspace>[1]) => {
      const next = queue.current.catch(() => undefined).then(() => updateWorkspace(workspaceId, body));
      queue.current = next;
      next.catch(() => undefined);
      return next;
    },
    [workspaceId],
  );

  const moving = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (moving.current && clearTimeout(moving.current)), []);

  function answerRole(role: OnboardingRole | null) {
    if (moving.current) return;
    setAnswers((a) => ({ ...a, role }));
    void save({ onboarding: { role } });
    moving.current = setTimeout(() => {
      moving.current = null;
      go(2);
    }, role ? ADVANCE_MS : 0);
  }

  function pickGoal(goal: OnboardingGoal) {
    if (goal === picked) return;
    setPicked(goal);
    setTrial((t) => ({ comment: '', play: t.play }));
  }

  /** Skip keeps a starting point that was already picked, else it is the free resource. */
  function answerGoal() {
    const goal = picked ?? 'unsure';
    setPicked(goal);
    setAnswers((a) => ({ ...a, goal }));
    void save({ onboarding: goalPatch(goal) });
    go(3);
  }

  /**
   * The end: everything they answered once more, then the app. They leave even when that save fails
   * or takes too long, since the app asks again for what it misses.
   */
  const leavingRef = useRef(false);
  const leave = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    const last = { onboarding: answersPatch(start.known ? { role: null, goal: 'unsure', ...answers } : answers), isOnboarded: true };
    try {
      await inTime(save(last).catch(() => save(last)));
    } catch {
      /* they go on, see above */
    }
    const { accessToken } = authStore.getState();
    if (!accessToken) {
      router.replace('/login');
      return;
    }
    // A partner perk picked up at signup goes to the app's attach page, not to the dashboard.
    const redirect = takeHandoffRedirect(rememberedRedirect());
    forgetTabCopy();
    window.location.href = appHandoffUrl(accessToken, redirect);
  }, [answers, router, save, start.known]);

  useEffect(() => {
    if (!connected || askCountry) return;
    const t = setTimeout(() => void leave(), CONNECTED_MS);
    return () => clearTimeout(t);
  }, [connected, askCountry, leave]);

  // Back from Instagram or from the app with the browser's Back button: the page comes out of the
  // cache as it was left, so its buttons have to work again.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setConnecting(false);
      setLeaving(false);
      leavingRef.current = false;
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const tracked = useRef(false);
  const finishConnect = useCallback(async (result: MetaOAuthResult) => {
    if (result.meta === 'connected') {
      if (result.workspaceId && !(await isWorkspaceInstagramConnected(result.workspaceId))) {
        setProblem(problemForReason('connection_not_persisted'));
        return;
      }
      if (!tracked.current) trackSignupStep('instagram_connected');
      tracked.current = true;
      setProblem(null);
      setConnected((c) => (c?.handle ? c : { handle: result.igHandle ?? null }));
    } else if (result.reason !== 'user_canceled') {
      setProblem(problemForReason(result.reason));
    }
  }, []);

  // The popup's answer when Instagram cut it off from this window, or after we stopped waiting.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(META_OAUTH_BC_CHANNEL);
    channel.onmessage = (e: MessageEvent) => {
      if (e.data?.type === META_OAUTH_MESSAGE_TYPE) void finishConnect(e.data.payload as MetaOAuthResult);
    };
    return () => channel.close();
  }, [finishConnect]);

  const busy = useRef(false);
  async function connect() {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setConnecting(true);
    try {
      if (preferredOAuthMode() === 'redirect') {
        // The page is left behind: what was answered has to be on its way first.
        await inTime(queue.current).catch(() => undefined);
        const { url } = await inTime(getMetaOAuthStartUrl(workspaceId, 'redirect'));
        window.location.assign(url);
        return;
      }
      const isConnected = () => isWorkspaceInstagramConnected(workspaceId);
      const url = async () => (await getMetaOAuthStartUrl(workspaceId, 'popup')).url;
      await finishConnect(
        await openMetaOAuthPopup(url, {
          oauthWorkspaceId: workspaceId,
          checkConnected: isConnected,
          verifyConnected: isConnected,
        }),
      );
      setConnecting(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/login');
      else setProblem(problemForError(err));
      setConnecting(false);
    } finally {
      busy.current = false;
    }
  }

  async function onSignOut() {
    setSignOutFailed(false);
    try {
      await inTime(signOut());
      forgetTabCopy();
      // A full load: the login page must not remember who was signed in.
      window.location.replace('/login');
    } catch {
      setSignOutFailed(true);
    }
  }

  const story = storyFor(template, step === 2 ? trial.comment : '', step === 3 ? 3 : 2, connected?.handle);

  return (
    <AuthShell
      topRight={
        <button className="ob-top" type="button" onClick={() => void onSignOut()}>
          Sign out
        </button>
      }
      storyHeadline="Someone comments. They get your link in their DMs."
      story={!askCountry && (step === 3 || (step === 2 && picked)) ? { story, beat } : undefined}
      glow={connected ? 'ok' : step === 3 && problem ? 'err' : undefined}
    >
      {signOutFailed ? (
        <div className="ob-err" role="alert">
          We couldn&apos;t sign you out. Check your connection and try again.
        </div>
      ) : null}
      {askCountry ? (
        <CountryAsk defaultCountry={defaultCountry} onDone={() => setAskCountry(false)} />
      ) : connected ? (
        <Connected
          handle={connected.handle}
          keyword={template.displayKeyword}
          leaving={leaving}
          onContinue={() => void leave()}
        />
      ) : step === 1 ? (
        <StepWho value={answers.role ?? null} onPick={answerRole} onSkip={() => answerRole(null)} />
      ) : step === 2 ? (
        <StepFirstDm
          role={answers.role ?? null}
          value={picked}
          posted={trial.comment}
          story={story}
          beat={beat}
          finished={finished}
          onPick={pickGoal}
          onPost={(comment) => setTrial((t) => ({ comment, play: comment ? t.play + 1 : t.play }))}
          onBack={() => go(1)}
          onNext={answerGoal}
          onSkip={answerGoal}
        />
      ) : (
        <StepConnect
          role={answers.role ?? null}
          connecting={connecting}
          leaving={leaving}
          problem={problem}
          onBack={() => go(2)}
          onConnect={() => void connect()}
          onLater={() => void leave()}
        />
      )}
    </AuthShell>
  );
}
