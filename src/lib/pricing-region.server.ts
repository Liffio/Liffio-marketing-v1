import "server-only";

import { headers } from "next/headers";
import { knownCountryCode } from "@/lib/auth/country-codes";
import {
  PRICING_COUNTRY_HEADER,
  getCountryCodeFromHeaders,
  resolvePricingRegion,
  type PricingRegion,
} from "@/lib/pricing-region";

export type PricingContext = {
  region: PricingRegion;
  /** The visitor's exact country, or null when it isn't known. A hint: the account's country decides what is paid. */
  countryCode: string | null;
};

export async function getPricingContext(): Promise<PricingContext> {
  const envCountry = process.env.PRICING_COUNTRY?.trim().toUpperCase();
  if (envCountry && /^[A-Z]{2}$/.test(envCountry)) {
    return {
      region: resolvePricingRegion(envCountry),
      countryCode: envCountry,
    };
  }

  const envOverride = process.env.PRICING_REGION?.toLowerCase();
  if (envOverride === "india" || envOverride === "in") {
    return { region: "india", countryCode: "IN" };
  }
  if (envOverride === "global" || envOverride === "us") {
    return { region: "global", countryCode: "US" };
  }

  const headerStore = await headers();

  // Set by src/proxy.ts on every page request, "" when the country isn't known.
  const countryCode = knownCountryCode(
    headerStore.get(PRICING_COUNTRY_HEADER) ?? getCountryCodeFromHeaders(headerStore),
  );
  return { region: resolvePricingRegion(countryCode), countryCode };
}

/** @deprecated Use getPricingContext() */
export async function getPricingRegion(): Promise<PricingRegion> {
  const { region } = await getPricingContext();
  return region;
}
