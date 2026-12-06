import type { Metadata } from 'next';
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { getCountryCodeFromHeaders } from '@/lib/pricing-region';
import { getPricingContext } from '@/lib/pricing-region.server';
import RegisterForm from './register-form';
import { fetchMarketingPlansContext } from '@/lib/marketing-plans.server';

// robots.txt no longer disallows /register, so agentic browsers that honour it
// (Claude-User among them) can reach sign-up. Indexing is still unwanted, so it
// is refused here at the page level instead of at the crawler level.
/**
 * Renders pricing (the offers in SoftwareApplicationJsonLd, or the plan banner),
 * read through Next's data cache; 300s is the safety net behind /api/revalidate.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

// Read the raw Vercel geo header directly: getPricingContext() returns
// countryCode: null for non-India regions which would leave the dropdown
// blank for US, CA, UK etc. Reading the header directly gives us the
// actual country code regardless of pricing region.
export default async function RegisterPage() {
  const headerStore = await headers();
  const countryCode = getCountryCodeFromHeaders(headerStore) ?? '';
  // The plan banner's price must come from the pricing source for the
  // visitor's region, never be hardcoded.
  const { region } = await getPricingContext();
  const { plans } = await fetchMarketingPlansContext(region);

  return (
    <Suspense fallback={null}>
      <RegisterForm defaultCountry={countryCode} plans={plans} />
    </Suspense>
  );
}
