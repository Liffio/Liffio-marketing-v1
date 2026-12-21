/**
 * Every country a customer can pick, and how the picker searches them (22.4n).
 *
 * The same 249 codes the API accepts (Backend `src/lib/countryTimezones.ts`,
 * COUNTRY_MAIN_TIMEZONE). `test/countries.test.ts` pins a hash of the list; the
 * API's own test pins the same one, so neither side can gain or lose a country alone.
 *
 * Pure: no React, so the server, the proxy and `node --test` can import it.
 */
export const COUNTRY_CODES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS ' +
  'BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC ' +
  'EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY ' +
  'HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ ' +
  'LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW ' +
  'MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA ' +
  'RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH ' +
  'TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ' +
  'ZW'
).split(' ');

const KNOWN_CODES = new Set(COUNTRY_CODES);

/** A real country as its two capital letters, or null. Never guesses one ("XX" and "T1" are not countries). */
export function knownCountryCode(code: unknown): string | null {
  if (typeof code !== 'string') return null;
  const upper = code.trim().toUpperCase();
  return KNOWN_CODES.has(upper) ? upper : null;
}

export type CountryOption = { code: string; name: string };

/** Names people type that the official name doesn't contain. Search only, never shown. */
const ALSO_KNOWN_AS: Readonly<Record<string, string>> = {
  AE: 'UAE Emirates',
  CD: 'Democratic Republic of the Congo DRC',
  CG: 'Republic of the Congo',
  CI: 'Ivory Coast',
  CV: 'Cabo Verde',
  CZ: 'Czech Republic',
  GB: 'UK Great Britain England Scotland Wales Northern Ireland',
  KR: 'Korea Republic',
  MM: 'Burma',
  NL: 'Holland',
  SZ: 'Swaziland',
  TL: 'East Timor',
  TR: 'Turkey',
  US: 'USA America',
  VA: 'Holy See',
};

/** Lower case, accents off, punctuation as spaces: "Côte d’Ivoire" is "cote d ivoire". */
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** All countries by name, with `first` (the visitor's own) on top when it is one. */
export function listCountries(first?: string | null): CountryOption[] {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const all = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
    a.name.localeCompare(b.name, 'en'),
  );
  const own = knownCountryCode(first);
  return own ? [...all.filter((c) => c.code === own), ...all.filter((c) => c.code !== own)] : all;
}

/** The countries that match what was typed, by code or name, the closest first. Everything for an empty search. */
export function searchCountries(countries: CountryOption[], typed: string): CountryOption[] {
  const query = plain(typed);
  if (!query) return countries;
  const rank = ({ code, name }: CountryOption): number => {
    // The code, or a short form in capitals above ("UK"), before "Ukraine".
    if (code.toLowerCase() === query || (ALSO_KNOWN_AS[code] ?? '').split(' ').includes(query.toUpperCase())) return 0;
    const official = plain(name);
    if (official.startsWith(query)) return 1;
    const other = plain(ALSO_KNOWN_AS[code] ?? '');
    if (` ${official} ${other}`.includes(` ${query}`)) return 2;
    return query.length > 1 && official.includes(query) ? 3 : 4;
  };
  return countries
    .map((country) => ({ country, rank: rank(country) }))
    .filter((hit) => hit.rank < 4)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.country);
}
