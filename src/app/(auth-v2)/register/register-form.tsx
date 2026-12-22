'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authStore } from '@/lib/auth/store';
import { ApiError, register, getAuthMe, googleAuthUrl } from '@/lib/auth/api';
import {
  readReferralCodeFromSearch,
  getStoredReferralCode,
  getReferralPayloadForRegister,
  clearStoredReferralCode,
} from '@/lib/auth/referral';
import { SignedInNotice, EyeIcon, GoogleIcon, Spinner } from '@/lib/auth/ui';
import { useRedirectWhenSignedIn } from '@/lib/auth/app-redirect';
import { holdFromSearch, isHoldId, partnerClaimPath, rememberPendingHold } from '@/lib/partner-claim';
import { holdCode, NOT_APPLIED, type AppliedCode } from './have-a-code';
import { DetailsFields, detailsProblems, EMPTY_DETAILS, withoutFixed, type Details, type DetailsErrors } from './details-fields';
import { forgetPendingPlan, rememberPendingPlan } from '@/lib/auth/pending-plan';
import { clearRegisterDraft, readRegisterDraft, saveRegisterDraft } from '@/lib/auth/signup-draft';
import { useHydrated } from '@/lib/auth/use-hydrated';
import { isKnownCountryCode } from '@/lib/auth/countries';
import { planInCountry, type PlanPriceTable } from '@/lib/pricing-data';
import { precheckRegistration } from './actions';
import { signupEmailError, splitEmail } from '@/lib/auth/email-rules';
import { attributionForSignup } from '@/lib/attribution/first-touch';
import { emailErrorReason, serverErrorReason, type FormErrorReason } from '@/lib/analytics/form-errors';
import {
  trackFormStart,
  trackFormError,
  trackFormSubmit,
  trackFormAbandon,
  trackSignupStep,
} from '@/lib/analytics/analytics';
import { AuthShell } from '@/components/auth-v2/AuthShell';

function GiftIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="13" rx="2" />
      <path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}
function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" strokeWidth={3} />
    </svg>
  );
}
function BoltIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
    </svg>
  );
}
function BackIcon() {
  return (
    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

const PERKS = [
  { icon: <GiftIcon />, tint: '#FFF1F3', accent: '#F5184C', title: 'Free', sub: 'forever' },
  { icon: <ChatIcon />, tint: '#FDF1E6', accent: '#EE7A1F', title: 'Unlimited', sub: 'DMs' },
  { icon: <BoltIcon />, tint: '#F6ECF6', accent: '#AD36A7', title: 'Live', sub: 'in 5 min' },
];

function pwRules(v: string) {
  return { len: v.length >= 8, num: /\d/.test(v), case: /[a-z]/.test(v) && /[A-Z]/.test(v) };
}

export default function RegisterForm({
  defaultCountry,
  prices,
}: {
  defaultCountry: string;
  /** The published prices per country, loaded by the server page for the plan banner. */
  prices: PlanPriceTable;
}) {
  const router = useRouter();
  const params = useSearchParams();
  // A partner perk hold from liffio.com/claim/:slug rides the same redirect the email, Google
  // and login paths already carry, landing on the app's attach route after signup.
  const hold = params.get('hold');
  const redirectPath = params.get('redirect') ?? (isHoldId(hold) ? partnerClaimPath(hold) : '');
  const pendingPlanParam = params.get('plan')?.toUpperCase() ?? null;

  const [step, setStep] = useState<1 | 2>(1);

  // ── step 1 ──
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [pw, setPw] = useState('');
  const [cpw, setCpw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState(false);
  const [cpwError, setCpwError] = useState('');
  const [planRemoved, setPlanRemoved] = useState(false);

  // ── step 2 ──
  const [details, setDetails] = useState<Details>({
    ...EMPTY_DETAILS,
    country: isKnownCountryCode(defaultCountry) ? defaultCountry : '',
  });
  const [detailsErrors, setDetailsErrors] = useState<DetailsErrors>({});
  const { country, referralCode, agreed } = details;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [partnerCode, setPartnerCode] = useState<AppliedCode>({ status: 'empty' });
  const [partnerCodeError, setPartnerCodeError] = useState<string | null>(null);
  /** True once the copy kept for a refresh has been read back: saving starts only then. */
  const draftRead = useRef(false);
  const mounted = useHydrated();
  // Already carrying a perk from a claim page: the code row would only offer a second one.
  const carriesHold = holdFromSearch(params) !== null;

  const signedIn = useRedirectWhenSignedIn(redirectPath);

  const formStartedRef = useRef(false);
  const formSubmittedRef = useRef(false);
  const detailsStartedRef = useRef(false);

  function changeDetails(patch: Partial<Details>) {
    setDetails((d) => ({ ...d, ...patch }));
    setDetailsErrors((e) => withoutFixed(e, patch));
  }

  function markFormStarted() {
    if (formStartedRef.current) return;
    formStartedRef.current = true;
    trackFormStart('register');
    trackSignupStep('signup_started');
  }

  useEffect(() => {
    // First sight of a partner perk hold: kept for the rest of this tab's signup (see partner-claim.ts).
    rememberPendingHold(params);
    if (pendingPlanParam) rememberPendingPlan(pendingPlanParam);
    const urlRef = params.get('ref');
    /*
      🚩 READ, not capture. See the identical note this was carried over from
      in the pre-redesign register-form.tsx: filling the field is not storing,
      and the write stays with CookieConsent.
    */
    const captured = urlRef ? readReferralCodeFromSearch(`?ref=${encodeURIComponent(urlRef)}`) : null;
    const stored = captured ?? getStoredReferralCode();
    // What they typed before a refresh, without the password. A code from the link wins.
    const { email: draftEmail, partnerCode: draftCode, ...draft } = readRegisterDraft();
    if (draftEmail) setEmail(draftEmail);
    if (draftCode) setPartnerCode({ status: 'pending', code: draftCode });
    const known = (v: string | undefined) => (v ? { country: isKnownCountryCode(v) ? v : '' } : {});
    setDetails((d) => ({ ...d, ...draft, ...known(draft.country), ...(stored ? { referralCode: stored } : {}) }));
    draftRead.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftRead.current) return;
    const { firstName, lastName, country, referralCode: ref } = details;
    const code = partnerCode.status === 'empty' ? '' : partnerCode.code;
    saveRegisterDraft({ email, firstName, lastName, country, referralCode: ref, partnerCode: code });
  }, [email, details, partnerCode]);

  useEffect(() => {
    function onPageHide() {
      if (formStartedRef.current && !formSubmittedRef.current) {
        trackFormAbandon('register');
      }
    }
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  const gUrl = mounted ? googleAuthUrl(redirectPath || '/dashboard', window.location.origin, referralCode) : '#';

  const plan = useMemo(() => {
    if (!pendingPlanParam) return null;
    return planInCountry(prices, pendingPlanParam, country);
  }, [pendingPlanParam, prices, country]);
  const showPlanBanner = !!plan && !planRemoved;

  function togglePasswordVisibility() {
    setShowPw((s) => !s);
  }

  function onContinue(e: React.FormEvent) {
    e.preventDefault();
    const ruleError = signupEmailError(email);
    const rules = pwRules(pw);
    const matches = cpw.length > 0 && pw === cpw;

    setEmailTouched(true);
    setEmailError(ruleError ?? '');
    setPwError(!rules.len);
    setCpwError(cpw.length === 0 ? 'Type your password again to confirm it.' : !matches ? "The two passwords don't match." : '');

    if (ruleError || !rules.len || !matches) {
      // One event per failing field, fixed codes only: never what was typed (v1.3 Section 12).
      if (ruleError) trackFormError('register', { field: 'email', reason: emailErrorReason(email) ?? 'email_invalid' });
      if (!rules.len) trackFormError('register', { field: 'password', reason: 'password_short' });
      if (!matches) trackFormError('register', { field: 'password_confirm', reason: 'password_mismatch' });
      return;
    }

    setStep(2);
    if (!detailsStartedRef.current) {
      detailsStartedRef.current = true;
      trackSignupStep('details_started');
    }
  }

  async function onCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    const fn = details.firstName.trim();
    const ln = details.lastName.trim();
    // The API requires a country (it decides INR or USD); asking here beats a bare 400 later.
    setDetailsErrors(detailsProblems(details));
    if (!fn || !ln || !agreed || !country) {
      if (!fn || !ln) trackFormError('register', { field: 'name', reason: 'name_short' });
      if (!country) trackFormError('register', { field: 'country', reason: 'country_missing' });
      if (!agreed) trackFormError('register', { field: 'terms', reason: 'terms_unchecked' });
      return;
    }
    if (partnerCode.status === 'pending') {
      setPartnerCodeError(NOT_APPLIED);
      trackFormError('register', { field: 'code', reason: 'code_not_applied' });
      return;
    }

    setError('');
    setLoading(true);
    try {
      // Server-side domain check right before the API sees the signup. Only "@domain" is sent, never
      // the part before the "@". A failed call (network, deploy skew) is not a verdict, so it falls
      // through to register rather than blocking.
      const precheck = await precheckRegistration(`@${splitEmail(email)?.domain ?? ''}`).catch(() => null);
      if (precheck && !precheck.ok) {
        const precheckReason: FormErrorReason = /too many/i.test(precheck.error)
          ? 'rate_limited'
          : /permanent/i.test(precheck.error)
            ? 'email_disposable'
            : 'email_invalid';
        trackFormError('register', { field: 'email', reason: precheckReason });
        setStep(1);
        setEmailError(precheck.error);
        setLoading(false);
        return;
      }

      /*
        A code applied in "Have a code?": hold it now, exactly as Claim on /claim/<slug> does, and
        carry the hold the same way (?redirect= to confirm-email, sessionStorage through
        onboarding and the Instagram connect, then the app's attach route applies it).
      */
      let nextRedirect = redirectPath;
      if (partnerCode.status === 'found') {
        const held = await holdCode(partnerCode);
        if ('error' in held) {
          setPartnerCodeError(held.error);
          trackFormError('register', { field: 'code', reason: 'code_invalid' });
          setLoading(false);
          return;
        }
        nextRedirect = partnerClaimPath(held.holdId);
      }

      const refPayload = getReferralPayloadForRegister();
      const result = await register({
        name: `${fn} ${ln}`.trim(),
        email,
        password: pw,
        country: country || undefined,
        acceptedTerms: true,
        referralCode: referralCode.trim() || refPayload.referralCode,
        clientRef: refPayload.clientRef,
        sessionRef: refPayload.sessionRef,
        localRef: refPayload.localRef,
        // Where this visitor first came from (lf_attr, else this visit's touch in memory).
        attribution: attributionForSignup(),
      });
      clearStoredReferralCode();
      clearRegisterDraft();
      authStore.setSession({ accessToken: result.accessToken });
      const authMe = await getAuthMe({ token: result.accessToken });
      authStore.setAuthMe(authMe);
      formSubmittedRef.current = true;
      trackFormSubmit('register');
      trackSignupStep('account_created');
      // The workspace is created together with the account, right here, not
      // at any point in onboarding. See CHECKLIST.md C5.
      trackSignupStep('workspace_created');
      router.replace(`/confirm-email${nextRedirect ? `?redirect=${encodeURIComponent(nextRedirect)}` : ''}`);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : null;
      trackFormError('register', { field: 'server', reason: serverErrorReason(status) });
      setError(
        status === 409
          ? 'This email already has an account. Log in instead.'
          : (err as Error).message,
      );
    } finally {
      setLoading(false);
    }
  }

  if (signedIn) return <SignedInNotice />;

  const topRight = (
    <>
      Have an account?{' '}
      <Link href={`/login${redirectPath ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`} className="a2-swap">
        Sign in
      </Link>
    </>
  );

  return (
    <AuthShell topRight={topRight} storyHeadline="Someone comments. They get your link in their DMs.">
      {step === 1 ? (
        <section aria-labelledby="h-register-1">
          <h1 id="h-register-1" className="a2-h1">
            Start free on Liffio
          </h1>
          <p className="a2-sub">Auto DM everyone who comments on your posts. No card needed.</p>

          <div className="a2-mini" aria-label="What you get">
            {PERKS.map((p) => (
              <div key={p.title} style={{ '--a2-tint': p.tint } as React.CSSProperties}>
                <i style={{ '--a2-accent': p.accent } as React.CSSProperties}>{p.icon}</i>
                <span>
                  <b>{p.title}</b>
                  <small>{p.sub}</small>
                </span>
              </div>
            ))}
          </div>

          {showPlanBanner && plan && (
            <div className="a2-plan">
              <div className="a2-plan-dot">{plan.name[0]}</div>
              <p>
                <strong>
                  {plan.name}, {plan.monthly} a month
                </strong>
                You&apos;ll check out after verifying your email.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlanRemoved(true);
                  forgetPendingPlan();
                }}
              >
                Remove
              </button>
            </div>
          )}

          <a href={gUrl} className="a2-gbtn">
            <GoogleIcon />
            Sign up with Google
          </a>
          <div className="a2-or">or use your email</div>

          <div className="a2-prog" aria-hidden="true">
            <span className="a2-now" />
            <span />
            <span />
          </div>
          <div className="a2-progtxt">Step 1 of 3, your login</div>

          <form onSubmit={onContinue} noValidate>
            <div className="a2-f">
              <label htmlFor="email">Email</label>
              <div className="a2-box">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@brand.com"
                  className={`a2-input${emailTouched && emailError ? ' a2-bad' : emailTouched && !emailError && email ? ' a2-good' : ''}`}
                  value={email}
                  onFocus={markFormStarted}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError('');
                  }}
                  onBlur={() => {
                    if (!email.trim()) return;
                    setEmailTouched(true);
                    setEmailError(signupEmailError(email) ?? '');
                  }}
                  aria-describedby="emailMsg"
                  aria-invalid={emailTouched && !!emailError}
                />
                {emailTouched && !emailError && email && (
                  <svg className="a2-tick" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                    <path d="M5 12l5 5L20 7" />
                  </svg>
                )}
              </div>
              {emailTouched && emailError && (
                <div className="a2-msg" id="emailMsg" role="alert">
                  {emailError}
                </div>
              )}
            </div>

            <div className="a2-f">
              <label htmlFor="pw">Password</label>
              <div className="a2-box">
                <input
                  id="pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Create a password"
                  className={`a2-input${pwError ? ' a2-bad' : ''}`}
                  value={pw}
                  onFocus={markFormStarted}
                  onChange={(e) => {
                    setPw(e.target.value);
                    setPwError(false);
                  }}
                  aria-describedby="pwRules"
                />
                <button type="button" className="a2-eye" aria-label={showPw ? 'Hide passwords' : 'Show passwords'} onClick={togglePasswordVisibility}>
                  <EyeIcon open={showPw} />
                </button>
              </div>
              <div className="a2-rules" id="pwRules">
                <span className={pwRules(pw).len ? 'a2-ok' : ''}>8+ characters</span>
                <span className={pwRules(pw).num ? 'a2-ok' : ''}>A number</span>
                <span className={pwRules(pw).case ? 'a2-ok' : ''}>Upper and lower case</span>
              </div>
            </div>

            <div className="a2-f">
              <label htmlFor="cpw">Confirm password</label>
              <div className="a2-box">
                <input
                  id="cpw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Type it again"
                  className={`a2-input${cpw.length > 0 && cpw !== pw ? ' a2-bad' : cpw.length > 0 && cpw === pw ? ' a2-good' : ''}`}
                  value={cpw}
                  onFocus={markFormStarted}
                  onChange={(e) => {
                    setCpw(e.target.value);
                    setCpwError('');
                  }}
                  aria-describedby="cpwMsg"
                />
                {cpw.length > 0 && cpw === pw && (
                  <svg className="a2-tick" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                    <path d="M5 12l5 5L20 7" />
                  </svg>
                )}
              </div>
              {cpw.length > 0 && cpw !== pw && (
                <div className="a2-msg" id="cpwMsg" role="alert">
                  The two passwords don&apos;t match.
                </div>
              )}
              {cpwError && cpw.length === 0 && (
                <div className="a2-msg" role="alert">
                  {cpwError}
                </div>
              )}
            </div>

            <button className="a2-go" type="submit">
              <span>Continue</span>
            </button>
          </form>
          <p className="a2-end">
            Have an account?{' '}
            <Link href={`/login${redirectPath ? `?redirect=${encodeURIComponent(redirectPath)}` : ''}`}>Sign in</Link>
          </p>
        </section>
      ) : (
        <section aria-labelledby="h-register-2">
          <button className="a2-back" type="button" onClick={() => setStep(1)}>
            <BackIcon />
            Back
          </button>
          <h1 id="h-register-2" className="a2-h1">
            Set up your workspace
          </h1>
          <p className="a2-sub">This goes on your invoices and in your account.</p>

          <div className="a2-prog" aria-hidden="true">
            <span className="a2-done" />
            <span className="a2-now" />
            <span />
          </div>
          <div className="a2-progtxt">Step 2 of 3, about you</div>

          <div className="a2-who">
            <span className="a2-av">{email.trim()[0]?.toUpperCase() ?? ''}</span>
            <span>{email}</span>
            <button type="button" onClick={() => setStep(1)}>
              Change
            </button>
          </div>

          <form onSubmit={onCreateAccount} noValidate>
            <DetailsFields
              value={details}
              onChange={changeDetails}
              errors={detailsErrors}
              guess={defaultCountry}
              partnerCode={
                carriesHold
                  ? undefined
                  : {
                      error: partnerCodeError,
                      initial: partnerCode.status === 'pending' ? partnerCode.code : undefined,
                      onChange: (c) => {
                        setPartnerCode(c);
                        setPartnerCodeError(null);
                      },
                    }
              }
              onStart={markFormStarted}
            />

            {error && (
              <div className="a2-msg" role="alert">
                {error}
              </div>
            )}

            <button className="a2-go" type="submit" disabled={loading}>
              <span>
                {loading && <Spinner size={16} />}
                Create account
              </span>
            </button>
          </form>
        </section>
      )}
    </AuthShell>
  );
}
