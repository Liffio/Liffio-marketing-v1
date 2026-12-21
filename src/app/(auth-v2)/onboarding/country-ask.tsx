'use client';

import { useState } from 'react';
import { ApiError, setMyCountry } from '@/lib/auth/api';
import { CountrySelect, isKnownCountryCode } from '@/lib/auth/countries';
import { countryHelp } from '@/lib/auth/country-help';
import { Spinner } from '@/lib/auth/ui';

/**
 * Asked before step 1, and only of an account that agreed to the Terms long ago without giving a
 * country. The guess from their location is a starting value they confirm, never the answer: the
 * country sets the prices they pay, and only our support team can change it later.
 *
 * It has no skip, because checkout refuses without a country. "Continue without it" shows only when
 * a save has failed, so nobody is locked out by a bad minute of ours.
 */
export function CountryAsk({ defaultCountry, onDone }: { defaultCountry: string; onDone: () => void }) {
  const guess = isKnownCountryCode(defaultCountry) ? defaultCountry : '';
  const [country, setCountry] = useState(guess);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!country) {
      setError('Pick your country.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await setMyCountry(country);
    } catch (err) {
      // Already answered, in another tab or by our support team: the account has one.
      const answered = err instanceof ApiError && (err.code === 'COUNTRY_ALREADY_SET' || err.code === 'COUNTRY_LOCKED');
      if (!answered) {
        setSaving(false);
        setFailed(true);
        setError("We couldn't save that. Check your connection and try again.");
        return;
      }
    }
    onDone();
  }

  return (
    <section className="ob" aria-labelledby="h-step">
      <h1 id="h-step" tabIndex={-1} className="a2-h1">
        Where are you based?
      </h1>
      <p className="a2-sub">One thing is missing from your account. Then we set up your first Auto DM.</p>
      <form onSubmit={save} noValidate>
        <div className="a2-f">
          <label htmlFor="country">
            Country {guess && country === guess ? <small>Picked from your location</small> : null}
          </label>
          <CountrySelect
            value={country}
            first={guess}
            disabled={saving}
            onChange={(code) => {
              setCountry(code);
              setError('');
            }}
            invalid={!country && error !== ''}
            describedBy="country-help"
            inputClassName={`a2-input${!country && error ? ' a2-bad' : ''}`}
          />
          {error ? (
            <div className="a2-msg" role="alert">
              {error}
            </div>
          ) : null}
          <div className="a2-help" id="country-help">
            {countryHelp(country)}
          </div>
        </div>
        <button className="a2-go" type="submit" disabled={saving}>
          <span>
            {saving ? <Spinner size={16} /> : null}
            Continue
          </span>
        </button>
      </form>
      {failed && !saving ? (
        <button className="ob-skip" type="button" onClick={onDone}>
          Continue without it
        </button>
      ) : null}
    </section>
  );
}
