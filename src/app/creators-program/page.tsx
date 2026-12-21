import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CreatorsProgramContent from "@/components/CreatorsProgramContent";
import { SiteFaqSection } from "@/components/faq/SiteFaqSection";
import { pageSeo } from "@/config/seo.config";
import { getCreatorsFaqCategories } from "@/config/faq.config";
import { BreadcrumbJsonLd, FaqPageJsonLd } from "@/lib/seo/json-ld";
import { SITE_URL } from "@/config/site.config";
import { getPricingContext } from "@/lib/pricing-region.server";
import {
  fetchMarketingPlansContext,
  fetchPricingFaqOverrides,
} from "@/lib/marketing-plans.server";

/**
 * Pricing is read through Next's data cache (src/lib/pricing-data.server.ts);
 * 300s is the safety net behind the backend's on-demand /api/revalidate call.
 */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { businessPlanValue: value } = await fetchMarketingPlansContext(await getPricingContext());
  // `value` is "$59/mo" in USD and "₹2,499/mo" in INR, so the India rendering
  // is 3 chars longer and used to truncate worse (158 chars USD / 161 INR).
  // "at no cost" -> "free" and "our full" -> "the" brings both variants under
  // 155: 147 chars USD, 150 INR.
  const description = `Apply to the Liffio Creators Program and get the Business plan${value ? ` (${value} value)` : ""} free, chatbots included, for Instagram creators with 5K+ followers.`;
  return {
    ...pageSeo.creatorsProgram,
    description,
    openGraph: { ...pageSeo.creatorsProgram.openGraph, description },
    twitter: { ...pageSeo.creatorsProgram.twitter, description },
  };
}

export default async function CreatorsProgramPage() {
  const pricedFor = await getPricingContext();
  const { region } = pricedFor;
  const { businessPlanValue: businessValue } = await fetchMarketingPlansContext(pricedFor);
  const faqCategories = getCreatorsFaqCategories(region, await fetchPricingFaqOverrides(pricedFor));

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", item: SITE_URL },
          { name: "Creators Program", item: `${SITE_URL}/creators-program` },
        ]}
      />
      <FaqPageJsonLd categories={faqCategories} />
      <Navbar />
      <main id="main-content" className="flex-1">
        <CreatorsProgramContent businessPlanValue={businessValue} />
        <SiteFaqSection categories={faqCategories} defaultOpenId="creators-program" />
      </main>
      <Footer />
    </>
  );
}
