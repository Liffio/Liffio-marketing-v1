import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getPricingContext } from '@/lib/pricing-region.server';
import RegisterForm from './register-form';
import { getPlanPriceTable } from '@/lib/pricing-data';
import { loadPricingData } from '@/lib/pricing-data.server';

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

// The visitor's country is only the starting value of the country field. What they pick there is
// the country on the account, and the one whose price they pay.
export default async function RegisterPage() {
  const { countryCode } = await getPricingContext();
  // Every country's prices, so the plan banner follows the country picked in the form.
  const prices = getPlanPriceTable(await loadPricingData());

  return (
    <Suspense fallback={null}>
      <RegisterForm defaultCountry={countryCode ?? ''} prices={prices} />
    </Suspense>
  );
}
