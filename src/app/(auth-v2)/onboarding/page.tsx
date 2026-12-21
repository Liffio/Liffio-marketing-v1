import { headers } from 'next/headers';
import { getCountryCodeFromHeaders } from '@/lib/pricing-region';
import OnboardingClient from './onboarding-flow';

/**
 * The server part is only for the country of the visit: an old account that never gave its country
 * is asked for it, with this one filled in for them to confirm.
 */
export default async function OnboardingPage() {
  const headerStore = await headers();
  const countryCode = getCountryCodeFromHeaders(headerStore) ?? '';

  return <OnboardingClient defaultCountry={countryCode} />;
}
