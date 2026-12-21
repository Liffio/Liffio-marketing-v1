import type { PricingPlan } from '@/config/pricing.config'
import type { MarketingFaqOverrides } from '@/config/faq.config'
import type { PricingRegion } from '@/lib/pricing-region'
import { getBillingCycleAnswer, getPricingCurrency, getPricingFaqAnswer, getPricingPlans } from '@/lib/pricing-data'
import { loadPricingData } from '@/lib/pricing-data.server'

export type PricedFor = { region: PricingRegion; countryCode: string | null }

/**
 * Plan cards for every page that shows a price.
 *
 * Reads the published pricing (MongoDB Atlas, through Next's data cache; the
 * seed file in local dev), which the backend publishes whenever an admin
 * changes a package. There is no API call and no sanitising here: the
 * publisher strips unsupported claims, applies the authored annual prices, the
 * Growth emphasis, the India intro offer and provisional tiers before it
 * writes the document. See src/data/README.md.
 *
 * `plans` is [] when there is no usable pricing; pages render their "pricing
 * is being updated" state rather than a guessed price.
 *
 * Pass the whole pricing context: a country with a price of its own is only
 * found by its code, the region alone gives the global price.
 */
export async function fetchMarketingPlansContext({ region, countryCode }: PricedFor): Promise<{
  plans: PricingPlan[]
  businessPlanValue: string
  currency: string
}> {
  const data = await loadPricingData()
  const plans = getPricingPlans(data, region, countryCode)
  const business = plans.find((p) => p.name === 'Business')
  return {
    plans,
    businessPlanValue: business ? `${business.monthly}/mo` : '',
    currency: getPricingCurrency(data, region, countryCode),
  }
}

/*
  The three price-bearing FAQ answers, pre-built by the publisher with the real
  figures and the region's tax wording. An answer the pricing does not carry
  stays undefined, so faq.config drops the question instead of rendering an
  empty answer. Every page that shows the "Plans & billing" FAQ passes these.
*/
export async function fetchPricingFaqOverrides({ region, countryCode }: PricedFor): Promise<MarketingFaqOverrides> {
  const data = await loadPricingData()
  const answer = (id: string) => getPricingFaqAnswer(data, region, id, countryCode) ?? undefined
  return {
    freePlanFaqAnswer: answer('starter-free'),
    plansOfferedFaqAnswer: answer('plans-offered'),
    creatorsProgramFaqAnswer: answer('creators-program'),
    billingCycleFaqAnswer: getBillingCycleAnswer(data, region, countryCode) ?? undefined,
  }
}
