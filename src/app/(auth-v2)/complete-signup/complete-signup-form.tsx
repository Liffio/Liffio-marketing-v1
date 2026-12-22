'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth-v2/AuthShell';
import { ApiError, getAuthMe, submitSignupConsent } from '@/lib/auth/api';
import { isKnownCountryCode } from '@/lib/auth/countries';
import { wasGoogleLastUsed } from '@/lib/auth/last-auth-method';
import { forgetPendingPlan, pendingPaidPlan } from '@/lib/auth/pending-plan';
import { clearStoredReferralCode, getStoredReferralCode } from '@/lib/auth/referral';
import { signOut } from '@/lib/auth/sign-out';
import {
  clearSignupDraft,
  readSignupDraft,
  saveSignupDraft,
  splitName,
  startingCountry,
} from '@/lib/auth/signup-draft';
import { stepAfterSignup } from '@/lib/auth/signup-steps';
import { authStore, type AuthMePayload } from '@/lib/auth/store';
import { GoogleIcon, Spinner } from '@/lib/auth/ui';
import { holdFromSearch, pendingHold, rememberPendingHold, takeHandoffRedirect } from '@/lib/partner-claim';
import {
  DetailsFields,
  detailsProblems,
  EMPTY_DETAILS,
  withoutFixed,
  type Details,
  type DetailsErrors,
} from '../register/details-fields';
import { holdCode, NOT_APPLIED, type AppliedCode } from '../register/have-a-code';

/**
 * "Set up your workspace" for everybody who hasn't agreed to the Terms yet: Google signups, who
 * never saw the register form, and accounts from before the agreement was recorded.
 *
 * The server refuses the workspace API until this is sent (`TERMS_NOT_ACCEPTED`), so this page is
 * the only way on. The workspace itself was made with the account: sending this twice makes nothing
 * twice.
 */
type Loaded = { me: AuthMePayload; details: Details; partnerCode: string; carriesHold: boolean };

export default function CompleteSignupForm({ defaultCountry }: { defaultCountry: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const redirectPath = params.get('redirect') ?? '/dashboard';
  const guess = isKnownCountryCode(defaultCountry) ? defaultCountry : '';
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [arrived] = useState(() => ({ token: params.get('token'), carriesHold: holdFromSearch(params) !== null }));

  const goNext = useCallback(
    (token: string) => {
      const next = stepAfterSignup(authStore.getState(), token, redirectPath);
      // Confirming the email comes first: the plan waits for it.
      if (authStore.getState().emailVerified) forgetPendingPlan();
      if (next.kind === 'site') {
        router.replace(next.path);
        return;
      }
      takeHandoffRedirect(redirectPath);
      window.location.href = next.url;
    },
    [redirectPath, router],
  );

  const load = useCallback(async () => {
    setFailed(false);
    // The app's guard sends a session that hasn't agreed here with its token, like confirm-email.
    if (arrived.token) authStore.setSession({ accessToken: arrived.token });
    const { accessToken } = authStore.getState();
    const login = `/login?redirect=${encodeURIComponent(redirectPath)}`;
    if (!accessToken) {
      router.replace(login);
      return;
    }
    let me: AuthMePayload;
    try {
      me = await getAuthMe({ token: accessToken });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace(login);
      else setFailed(true);
      return;
    }
    authStore.setAuthMe(me);
    if (me.termsAccepted !== false) {
      goNext(accessToken);
      return;
    }
    const { partnerCode = '', ...draft } = readSignupDraft(me.user.id);
    const country = draft.country ?? startingCountry(me.user, guess);
    setLoaded({
      me,
      partnerCode,
      carriesHold: arrived.carriesHold || pendingHold() !== null,
      details: {
        ...EMPTY_DETAILS,
        ...splitName(me.user.name),
        // READ, not captured: filling the field stores nothing (see register-form.tsx).
        referralCode: getStoredReferralCode() ?? '',
        ...draft,
        country: isKnownCountryCode(country) ? country : '',
      },
    });
  }, [arrived, goNext, guess, redirectPath, router]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (arrived.token) {
      const query = redirectPath !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectPath)}` : '';
      window.history.replaceState(null, '', `/complete-signup${query}`);
    }
    rememberPendingHold(params);
    void load();
  }, [arrived, load, params, redirectPath]);

  if (!loaded) {
    return (
      <div className="ob-wait">
        {failed ? (
          <div role="alert">
            <p>We couldn&apos;t load your account. Check your connection and try again.</p>
            <button className="a2-outline" type="button" onClick={() => void load()}>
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
  return <SetUp loaded={loaded} guess={guess} redirectPath={redirectPath} onDone={goNext} />;
}

function SetUp({
  loaded,
  guess,
  redirectPath,
  onDone,
}: {
  loaded: Loaded;
  guess: string;
  redirectPath: string;
  onDone: (token: string) => void;
}) {
  const router = useRouter();
  const { user } = loaded.me;
  const [viaGoogle] = useState(wasGoogleLastUsed);
  const [details, setDetails] = useState(loaded.details);
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [partnerCode, setPartnerCode] = useState<AppliedCode>(
    loaded.partnerCode ? { status: 'pending', code: loaded.partnerCode } : { status: 'empty' },
  );
  const [partnerCodeError, setPartnerCodeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  /** A code is held once: sending again after a failed answer uses the same hold. */
  const held = useRef<{ code: string; holdId: string } | null>(null);

  useEffect(() => {
    const { firstName, lastName, country, referralCode } = details;
    const code = partnerCode.status === 'empty' ? '' : partnerCode.code;
    saveSignupDraft(user.id, { firstName, lastName, country, referralCode, partnerCode: code });
  }, [details, partnerCode, user.id]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    const problems = detailsProblems(details);
    setErrors(problems);
    setError('');
    const first = problems.name ? (details.firstName.trim() ? 'ln' : 'fn') : problems.country ? 'country' : problems.terms ? 'terms' : null;
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    if (partnerCode.status === 'pending') {
      setPartnerCodeError(NOT_APPLIED);
      document.getElementById('partnerCode')?.focus();
      return;
    }
    const { accessToken } = authStore.getState();
    if (!accessToken) {
      router.replace(`/login?redirect=${encodeURIComponent(redirectPath)}`);
      return;
    }

    sending.current = true;
    setSaving(true);
    try {
      if (partnerCode.status === 'found' && held.current?.code !== partnerCode.code) {
        const answer = await holdCode(partnerCode);
        if ('error' in answer) {
          setPartnerCodeError(answer.error);
          return;
        }
        held.current = { code: partnerCode.code, holdId: answer.holdId };
      }
      await submitSignupConsent({
        country: details.country,
        firstName: details.firstName.trim(),
        lastName: details.lastName.trim(),
        referralCode: details.referralCode.trim() || undefined,
        partnerHoldId: partnerCode.status === 'found' ? held.current?.holdId : (pendingHold() ?? undefined),
      });
      clearSignupDraft();
      clearStoredReferralCode();
      // It is recorded: a failed read now must not ask for it again.
      const me = await getAuthMe({ token: accessToken }).catch(() => ({ ...loaded.me, termsAccepted: true }));
      authStore.setAuthMe(me);
      onDone(accessToken);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'COUNTRY_LOCKED' && user.country) {
        // A plan is running in the account's own country: that one stays.
        setDetails((d) => ({ ...d, country: user.country ?? d.country }));
        setError(`${err.message} We put your country back, so you can continue.`);
      } else if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?redirect=${encodeURIComponent(redirectPath)}`);
      } else {
        setError(err instanceof ApiError ? err.message : "We couldn't save that. Check your connection and try again.");
      }
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  /** Back to step 1 with another account, keeping the plan and the page they came for. */
  async function onChangeAccount() {
    setError('');
    try {
      await signOut();
    } catch {
      setError("We couldn't sign you out. Check your connection and try again.");
      return;
    }
    clearSignupDraft();
    const query = new URLSearchParams();
    if (redirectPath !== '/dashboard') query.set('redirect', redirectPath);
    const plan = pendingPaidPlan();
    if (plan) query.set('plan', plan);
    // A full load: the page must not remember who was signed in.
    window.location.replace(`/register${query.size ? `?${query}` : ''}`);
  }

  return (
    <AuthShell
      topRight={
        <button className="ob-top" type="button" onClick={() => void onChangeAccount()}>
          Sign out
        </button>
      }
      storyHeadline="Someone comments. They get your link in their DMs."
    >
      <section aria-labelledby="h-complete-signup">
        <h1 id="h-complete-signup" className="a2-h1">
          Set up your workspace
        </h1>
        <p className="a2-sub">This goes on your invoices and in your account.</p>

        <div className="a2-prog" aria-hidden="true">
          <span className="a2-done" />
          <span className="a2-now" />
        </div>
        <div className="a2-progtxt">Step 2 of 2, about you</div>

        <div className="a2-who">
          {viaGoogle ? (
            <span className="a2-av a2-av-google">
              <GoogleIcon />
            </span>
          ) : (
            <span className="a2-av">{user.email.trim()[0]?.toUpperCase() ?? ''}</span>
          )}
          <span className="rr-mask">{user.email}</span>
          <button type="button" aria-label="Use another account" onClick={() => void onChangeAccount()}>
            Change
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate>
          <DetailsFields
            value={details}
            onChange={(patch) => {
              setDetails((d) => ({ ...d, ...patch }));
              setErrors((was) => withoutFixed(was, patch));
            }}
            errors={errors}
            guess={guess}
            fromGoogle={viaGoogle && details.firstName === splitName(user.name).firstName && details.firstName !== ''}
            partnerCode={
              loaded.carriesHold
                ? undefined
                : {
                    error: partnerCodeError,
                    initial: loaded.partnerCode,
                    onChange: (c) => {
                      setPartnerCode(c);
                      setPartnerCodeError(null);
                    },
                  }
            }
            disabled={saving}
          />

          {error && (
            <div className="a2-msg" role="alert">
              {error}
            </div>
          )}

          <button className="a2-go" type="submit" disabled={saving}>
            <span>
              {saving && <Spinner size={16} />}
              Continue
            </span>
          </button>
        </form>
      </section>
    </AuthShell>
  );
}
