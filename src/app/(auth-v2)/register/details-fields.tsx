'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { validateAffiliateCode } from '@/lib/auth/api';
import { CountrySelect } from '@/lib/auth/countries';
import { countryHelp } from '@/lib/auth/country-help';
import { CheckIcon } from '@/lib/auth/ui';
import { HaveACode, type AppliedCode } from './have-a-code';

/**
 * "Set up your workspace": the same fields for an email signup (step 2 of 3 on /register) and a
 * Google one (/complete-signup), so the two can't ask different things.
 */
export type Details = {
  firstName: string;
  lastName: string;
  country: string;
  referralCode: string;
  agreed: boolean;
};
export type DetailsErrors = { name?: boolean; country?: boolean; terms?: boolean };

/** The Terms are never ticked for anybody. */
export const EMPTY_DETAILS: Details = { firstName: '', lastName: '', country: '', referralCode: '', agreed: false };

export const detailsProblems = (d: Details): DetailsErrors => ({
  name: !d.firstName.trim() || !d.lastName.trim(),
  country: !d.country,
  terms: !d.agreed,
});

/** An error goes away as soon as its field changes. */
export const withoutFixed = (errors: DetailsErrors, patch: Partial<Details>): DetailsErrors => ({
  name: errors.name && patch.firstName === undefined && patch.lastName === undefined,
  country: errors.country && patch.country === undefined,
  terms: errors.terms && patch.agreed === undefined,
});

/** In a new tab, so reading the Terms doesn't cost them what they typed. */
function NewTab({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}

export function DetailsFields({
  value,
  onChange,
  errors,
  guess,
  fromGoogle = false,
  partnerCode,
  disabled,
  onStart,
}: {
  value: Details;
  onChange: (patch: Partial<Details>) => void;
  errors: DetailsErrors;
  /** The country their location points to: only a starting value. */
  guess: string;
  fromGoogle?: boolean;
  /** Left out when they already carry a perk from a claim page: a second one can't be used. */
  partnerCode?: { error: string | null; onChange: (c: AppliedCode) => void; initial?: string };
  disabled?: boolean;
  onStart?: () => void;
}) {
  const [toggled, setToggled] = useState<boolean | null>(null);
  // Open from the start when a code came along with them.
  const referralOpen = toggled ?? value.referralCode !== '';
  const referral = value.referralCode.trim();
  const [checked, setChecked] = useState<{ code: string; valid: boolean } | null>(null);

  useEffect(() => {
    if (!referral) return;
    const t = setTimeout(async () => {
      try {
        setChecked({ code: referral, valid: (await validateAffiliateCode(referral)).valid });
      } catch {
        setChecked(null);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [referral]);
  const referralValid = checked && checked.code === referral ? checked.valid : null;

  const badName = (v: string) => (errors.name && !v.trim() ? ' a2-bad' : '');
  const noCountry = Boolean(errors.country) && !value.country;

  return (
    <fieldset className="a2-plain" disabled={disabled}>
      <div className="a2-two">
        <div className="a2-f">
          <label htmlFor="fn">First name {fromGoogle ? <small>From Google</small> : null}</label>
          <input
            id="fn"
            autoComplete="given-name"
            placeholder="Alex"
            maxLength={80}
            className={`a2-input${badName(value.firstName)}`}
            value={value.firstName}
            onFocus={onStart}
            onChange={(e) => onChange({ firstName: e.target.value })}
          />
        </div>
        <div className="a2-f">
          <label htmlFor="ln">Last name</label>
          <input
            id="ln"
            autoComplete="family-name"
            placeholder="Morgan"
            maxLength={80}
            className={`a2-input${badName(value.lastName)}`}
            value={value.lastName}
            onFocus={onStart}
            onChange={(e) => onChange({ lastName: e.target.value })}
          />
        </div>
      </div>
      {errors.name && (
        <div className="a2-msg" role="alert">
          Add your first and last name.
        </div>
      )}

      <div className="a2-f">
        <label htmlFor="country">
          Country {value.country && value.country === guess ? <small>Picked from your location</small> : null}
        </label>
        <CountrySelect
          id="country"
          value={value.country}
          first={guess}
          disabled={disabled}
          onFocus={onStart}
          onChange={(country) => onChange({ country })}
          invalid={noCountry}
          describedBy="country-help"
          inputClassName={`a2-input${noCountry ? ' a2-bad' : ''}`}
        />
        {noCountry && (
          <div className="a2-msg" role="alert">
            Pick your country.
          </div>
        )}
        <div className="a2-help" id="country-help">
          {countryHelp(value.country)}
        </div>
      </div>

      <button
        className="a2-reflink"
        type="button"
        aria-expanded={referralOpen}
        aria-controls="refBox"
        onClick={() => setToggled(!referralOpen)}
      >
        {referralOpen ? 'Hide referral code' : 'Got a referral code?'}
      </button>
      {referralOpen && (
        <div className="a2-f" id="refBox">
          <label htmlFor="ref">
            Referral code <small>Optional</small>
          </label>
          <input
            id="ref"
            placeholder="Friend's code"
            className="a2-input"
            value={value.referralCode}
            onFocus={onStart}
            onChange={(e) => {
              setToggled(true);
              onChange({ referralCode: e.target.value });
            }}
          />
          {referral && referralValid === true && (
            <div className="a2-refok">Code applied. 10% off your first payment.</div>
          )}
          {referral && referralValid === false && (
            <div className="a2-msg" role="alert">
              Referral code not found
            </div>
          )}
        </div>
      )}

      {partnerCode && <HaveACode {...partnerCode} />}

      <label className="a2-agree" htmlFor="terms">
        <input
          type="checkbox"
          id="terms"
          checked={value.agreed}
          onChange={(e) => onChange({ agreed: e.target.checked })}
        />
        <span className="a2-cb">
          <CheckIcon size={11} />
        </span>
        <span>
          I agree to the <NewTab href="/terms-of-service">Terms</NewTab>, <NewTab href="/privacy-policy">Privacy Policy</NewTab> and{' '}
          <NewTab href="/creators-policy">Creators Program Policy</NewTab>
        </span>
      </label>
      {errors.terms && (
        <div className="a2-msg" role="alert">
          Tick the box to accept the terms.
        </div>
      )}
    </fieldset>
  );
}
