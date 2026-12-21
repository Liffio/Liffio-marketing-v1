import { knownCountryCode } from "@/lib/auth/country-codes";

export type PricingRegion = "global" | "india";

export const PRICING_REGION_COOKIE = "pricing-region";

/** The visitor's country, from src/proxy.ts to the server components. */
export const PRICING_COUNTRY_HEADER = "x-pricing-country";

export function resolvePricingRegion(countryCode: string | null | undefined): PricingRegion {
  if (countryCode?.toUpperCase() === "IN") return "india";
  return "global";
}

export function getCountryCodeFromHeaders(headerStore: Headers): string | null {
  return (
    headerStore.get("x-vercel-ip-country") ??
    headerStore.get("cf-ipcountry") ??
    headerStore.get("x-country-code")
  );
}

/**
 * Whose prices /pricing shows: the visitor's own country, or the one they asked to look at with
 * `?country=CA`. Looking changes nothing else: no cookie, no account, and signup still starts from
 * the visitor's own country. Anything that isn't a country is ignored.
 */
export function resolvePricingView(
  visitorCountry: string | null,
  asked: string | string[] | undefined,
): { region: PricingRegion; countryCode: string | null; visitorCountry: string | null; looking: boolean } {
  const visitor = knownCountryCode(visitorCountry);
  const look = knownCountryCode(Array.isArray(asked) ? asked[0] : asked);
  const countryCode = look ?? visitor;
  return {
    region: resolvePricingRegion(countryCode),
    countryCode,
    visitorCountry: visitor,
    looking: look !== null && look !== visitor,
  };
}

export function getCountryFlagEmoji(countryCode: string | null | undefined): string {
  if (!countryCode || countryCode.length !== 2) return "🌍";
  const code = countryCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "🌍";
  return String.fromCodePoint(...[...code].map((char) => 0x1f1e6 + char.charCodeAt(0) - 65));
}

export function getCountryName(countryCode: string | null | undefined): string {
  if (!countryCode) return "International";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(countryCode.toUpperCase()) ?? countryCode;
  } catch {
    return countryCode;
  }
}

export function getPricingRegionLabel(region: PricingRegion): string {
  return region === "india" ? "India pricing (INR)" : "Global pricing (USD)";
}

export function getPricingLocationLabel(
  region: PricingRegion,
  countryCode: string | null,
  currency: string = region === "india" ? "INR" : "USD",
): string {
  const country = getCountryName(countryCode);
  return `${country} · ${currency} pricing`;
}
