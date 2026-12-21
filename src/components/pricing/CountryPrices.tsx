"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CountryFlag } from "@/components/pricing/CountryFlag";
import { CountrySelect } from "@/lib/auth/countries";

/**
 * Whose prices the page shows, and a way to look at another country's (22.4m).
 *
 * Looking is only an address, `/pricing?country=CA`: nothing is stored, and signup still starts
 * from the visitor's own country. The names come from the server, so the line and the prices under
 * it always belong to the same answer.
 */
export function CountryPrices({
  countryCode,
  countryName,
  currency,
  visitorCountry,
  visitorCountryName,
  looking,
}: {
  /** The country whose prices are shown. null when the visitor's isn't known. */
  countryCode: string | null;
  countryName: string | null;
  currency: string;
  visitorCountry: string | null;
  visitorCountryName: string | null;
  /** True when it isn't the visitor's own country. */
  looking: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [picking, setPicking] = useState(false);
  const [loading, startTransition] = useTransition();
  const buttonRef = useRef<HTMLButtonElement>(null);

  /** The same page in another country, with every other parameter (campaign, ref) kept. */
  function lookAt(code: string | null) {
    const next = new URLSearchParams(params);
    next.delete("country");
    if (code && code !== visitorCountry) next.set("country", code);
    const query = next.toString();
    setPicking(false);
    buttonRef.current?.focus();
    startTransition(() => router.push(query ? `/pricing?${query}` : "/pricing", { scroll: false }));
  }

  const linkClass =
    "rounded font-semibold text-[#C20E3A] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5184C]";

  return (
    <div className="mx-auto mb-5 max-w-[34rem] text-center text-[13px] text-[#4A4350]" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <p role="status" className="inline-flex items-center gap-2">
          <CountryFlag countryCode={countryCode} size={16} />
          <span>
            {countryName ? (
              <>
                Prices for <b className="font-semibold text-[#17131A]">{countryName}</b> ({currency})
              </>
            ) : (
              <>Prices in {currency}. We couldn&rsquo;t tell your country.</>
            )}
          </span>
        </p>
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={picking}
          aria-controls="price-country-panel"
          onClick={() => setPicking((p) => !p)}
          className={linkClass}
        >
          {loading ? "Loading prices" : countryName ? "See another country" : "Pick your country"}
        </button>
      </div>

      <div id="price-country-panel" hidden={!picking} className="mx-auto mt-3 max-w-[20rem] text-left">
        {picking ? (
          <>
            <label htmlFor="price-country" className="mb-1 block text-[12px] font-semibold">
              Look at the prices in
            </label>
            <CountrySelect id="price-country" value={countryCode ?? ""} first={visitorCountry} onChange={lookAt} />
          </>
        ) : null}
      </div>

      <p className="mt-1.5 text-[12px] text-[#6B6472]">
        You pay the price of the country on your account.
        {looking ? (
          <>
            {" "}
            <button type="button" onClick={() => lookAt(null)} className={linkClass}>
              {visitorCountryName ? `Back to ${visitorCountryName}` : "Back to the usual prices"}
            </button>
          </>
        ) : null}
      </p>
    </div>
  );
}
