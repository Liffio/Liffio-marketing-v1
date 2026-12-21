import { headers } from 'next/headers';
import { Suspense } from 'react';
import { getCountryCodeFromHeaders } from '@/lib/pricing-region';
import CompleteSignupForm from './complete-signup-form';

/**
 * "Set up your workspace", for every account that has not agreed to the Terms yet: new Google
 * signups, and accounts from before the agreement was recorded. The server part is only for the
 * country of the visit, the starting value of the country field (`startingCountry`).
 */
export default async function CompleteSignupPage() {
  const headerStore = await headers();
  const countryCode = getCountryCodeFromHeaders(headerStore) ?? '';

  return (
    <Suspense fallback={null}>
      <CompleteSignupForm defaultCountry={countryCode} />
    </Suspense>
  );
}
