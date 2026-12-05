import type { PricingPlan } from '@/config/pricing.config'
import type { PricingRegion } from '@/lib/pricing-region'
import { getPricingFaqAnswer, getPricingPlans } from '@/lib/pricing-data'

/**
 * Plan cards for every page that shows a price.
 *
 * Reads src/data/pricing.json, which the backend publishes whenever an admin
 * changes a package. There is no API call and no sanitising here any more: the
 * publisher strips unsupported claims, applies the authored annual prices, the
 * Growth emphasis, the India intro offer and provisional tiers before it
 * commits the file. See src/data/README.md.
 *
 * Still async so every caller keeps its `await` and the export shape is
 * unchanged. `plans` is [] when the file is unusable; pages render their
 * "pricing is being updated" state rather than a guessed price.
 */
export async function fetchMarketingPlansContext(region: PricingRegion): Promise<{
  plans: PricingPlan[]
  businessPlanValue: string
}> {
  const plans = getPricingPlans(region)
  const business = plans.find((p) => p.name === 'Business')
  return {
    plans,
    businessPlanValue: business ? `${business.monthly}/mo` : '',
  }
}

/*
  The three price-bearing FAQ answers. Pre-built by the publisher with the real
  figures and the region's tax wording; `undefined` when the file has none, so
  faq.config drops the question instead of rendering an empty answer.
*/

export function buildFreePlanFaqAnswer(region: PricingRegion): string | undefined {
  return getPricingFaqAnswer(region, 'starter-free') ?? undefined
}

export function buildPlansOfferedFaqAnswer(region: PricingRegion): string | undefined {
  return getPricingFaqAnswer(region, 'plans-offered') ?? undefined
}

export function buildCreatorsProgramFaqAnswer(region: PricingRegion): string | undefined {
  return getPricingFaqAnswer(region, 'creators-program') ?? undefined
}
