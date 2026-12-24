/**
 * The one money rule (AG.9a, Shivam 24 Dec): every amount on the platform goes through these
 * functions. Amounts are integers in the currency's smallest unit (paise, cents). Nothing is rounded
 * to the whole rupee or dollar. A division is rounded ONCE, half up, to the smallest unit; half up
 * means away from zero, so a refund or credit rounds like a charge. GST is split exactly: taxable +
 * tax is always what was charged.
 *
 * Integers in, integers out, bigint inside, so a x b never loses precision. A float, NaN or an
 * integer past Number.MAX_SAFE_INTEGER throws a RangeError; money is never silently wrong.
 *
 * Marketing copy of Backend `src/lib/money.ts` (the server is the source; Backend, Frontend and Marketing
 * share one test table). Change all three together. Amounts here are integer minor units too: no float money.
 */
// The currencies and their decimals, the same lists as Backend `config/paymentCurrencies.ts` (ISO 4217:
// JPY, KRW, VND, IDR, CLP and UGX have no decimals; BHD, KWD and OMR have three). A currency not on the list throws.
const CURRENCIES: readonly string[] = [
  "INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD",
  "BDT", "BHD", "BRL", "CHF", "CNY", "CZK", "DKK", "EGP", "HKD", "IDR", "ILS", "JPY", "KES", "KRW", "KWD", "LKR", "MXN",
  "MYR", "NGN", "NOK", "NPR", "NZD", "OMR", "PHP", "PKR", "PLN", "QAR", "SAR", "SEK", "THB", "TRY", "TWD", "VND", "ZAR",
];
// CLP and UGX have no decimals either. They are not payment currencies; they are known here so an amount
// stored in them (older Payments rows) is read with the right unit instead of being refused.
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "IDR", "CLP", "UGX"]);
const THREE_DECIMAL = new Set(["BHD", "KWD", "OMR"]);

/** Decimals in the currency's smallest unit. Throws for a currency not on the list. */
export function currencyExponent(code: string): 0 | 2 | 3 {
  if (!CURRENCIES.includes(code) && !ZERO_DECIMAL.has(code)) throw new Error(`Unsupported currency: ${code}`);
  if (ZERO_DECIMAL.has(code)) return 0;
  if (THREE_DECIMAL.has(code)) return 3;
  return 2;
}

export type IntLike = number | bigint;

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
const BPS_WHOLE = BigInt(10_000);

function toBig(value: IntLike, name: string): bigint {
  if (typeof value === "bigint") return value;
  if (!Number.isSafeInteger(value)) throw new RangeError(`${name} must be a safe integer, got ${String(value)}`);
  return BigInt(value);
}

function toSafeNumber(value: bigint, name: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new RangeError(`${name} is past the safe integer range`);
  return n;
}

const abs = (v: bigint): bigint => (v < ZERO ? -v : v);

/** a x b / c as a bigint, rounded once, half away from zero. */
function mulDivBig(a: bigint, b: bigint, c: bigint): bigint {
  if (c === ZERO) throw new RangeError("division by zero");
  const n = a * b;
  const negative = n < ZERO !== c < ZERO && n !== ZERO;
  const an = abs(n);
  const ac = abs(c);
  let q = an / ac;
  if ((an % ac) * TWO >= ac) q += ONE;
  return negative ? -q : q;
}

/** round(a x b / c), once, half up (away from zero for negatives). c must not be 0. */
export function mulDivHalfUp(a: IntLike, b: IntLike, c: IntLike): number {
  return toSafeNumber(mulDivBig(toBig(a, "a"), toBig(b, "b"), toBig(c, "c")), "result");
}

/** A rate in basis points (1800 = 18%) of an amount, rounded once. */
export function percentOf(amountMinor: IntLike, bps: IntLike): number {
  return mulDivHalfUp(amountMinor, bps, BPS_WHOLE);
}

/**
 * The part of an amount for daysLeft of daysInCycle (or ms of ms), rounded once.
 * Throws when daysInCycle <= 0 or daysLeft is outside 0..daysInCycle.
 */
export function prorate(amountMinor: IntLike, daysLeft: IntLike, daysInCycle: IntLike): number {
  const part = toBig(daysLeft, "daysLeft");
  const whole = toBig(daysInCycle, "daysInCycle");
  if (whole <= ZERO) throw new RangeError("daysInCycle must be more than 0");
  if (part < ZERO || part > whole) throw new RangeError("daysLeft must be between 0 and daysInCycle");
  return toSafeNumber(mulDivBig(toBig(amountMinor, "amountMinor"), part, whole), "result");
}

/**
 * Splits a tax-inclusive amount: taxable = amount x 10000 / (10000 + rate) rounded once, and
 * tax = amount - taxable, so the two always add up to what was charged.
 */
export function splitTaxInclusive(amountMinor: IntLike, rateBps: IntLike): { taxableMinor: number; taxMinor: number } {
  const amount = toBig(amountMinor, "amountMinor");
  const rate = toBig(rateBps, "rateBps");
  if (rate < ZERO) throw new RangeError("rateBps must not be negative");
  const taxable = mulDivBig(amount, BPS_WHOLE, BPS_WHOLE + rate);
  return { taxableMinor: toSafeNumber(taxable, "taxable"), taxMinor: toSafeNumber(amount - taxable, "tax") };
}

/**
 * CGST and SGST halves of a tax amount. CGST is the half rounded toward zero, SGST the rest, so SGST
 * carries the odd paisa (the taxEngine convention). A negative tax (credit note) mirrors it.
 */
export function splitHalves(taxMinor: IntLike): { cgstMinor: number; sgstMinor: number } {
  const tax = toBig(taxMinor, "taxMinor");
  const cgst = tax < ZERO ? -(abs(tax) / TWO) : tax / TWO;
  return { cgstMinor: toSafeNumber(cgst, "cgst"), sgstMinor: toSafeNumber(tax - cgst, "sgst") };
}

/**
 * Splits a total across weights by largest remainder: each part is the floor of its share, and the
 * left-over units go one each to the largest remainders (ties: the earlier part). The parts always
 * add up to the total exactly. Weights are integers >= 0 with a sum above 0. A negative total is
 * split as its size, then negated.
 */
export function allocate(totalMinor: IntLike, weights: readonly IntLike[]): number[] {
  if (weights.length === 0) throw new RangeError("allocate needs at least one weight");
  const total = toBig(totalMinor, "totalMinor");
  const ws = weights.map((w, i) => {
    const b = toBig(w, `weights[${i}]`);
    if (b < ZERO) throw new RangeError("weights must not be negative");
    return b;
  });
  const sum = ws.reduce((s, w) => s + w, ZERO);
  if (sum === ZERO) throw new RangeError("weights must add up to more than 0");
  const size = abs(total);
  const parts = ws.map((w) => (size * w) / sum);
  const rems = ws.map((w, i) => ({ i, r: (size * w) % sum }));
  let left = size - parts.reduce((s, p) => s + p, ZERO);
  rems.sort((x, y) => (x.r === y.r ? x.i - y.i : x.r > y.r ? -1 : 1));
  for (const { i } of rems) {
    if (left === ZERO) break;
    parts[i] += ONE;
    left -= ONE;
  }
  return parts.map((p, i) => toSafeNumber(total < ZERO ? -p : p, `part ${i}`));
}

/** A plain decimal text ("83.1234", "0.5") as numerator / 10^scale. Null when it isn't one. */
function parseDecimal(text: string): { num: bigint; scale: number } | null {
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!m) return null;
  const frac = m[3] ?? "";
  const num = BigInt(m[2] + frac);
  return { num: m[1] ? -num : num, scale: frac.length };
}

/**
 * Converts an amount between currencies. `rate` is how many major units of `toCcy` one major unit of
 * `fromCcy` buys, as decimal text ("83.25") so it is never a float; a finite number is read through
 * its text. Each currency's own decimals are used; the result is rounded once.
 */
export function convertMinor(amountMinor: IntLike, fromCcy: string, toCcy: string, rate: string | number): number {
  const text = typeof rate === "number" ? (Number.isFinite(rate) ? String(rate) : "") : rate;
  const r = parseDecimal(text);
  if (!r || r.num < ZERO) throw new RangeError(`rate must be a decimal text of 0 or more, got ${String(rate)}`);
  const fromExp = currencyExponent(fromCcy);
  const toExp = currencyExponent(toCcy);
  // amount / 10^fromExp x rate x 10^toExp, with rate = num / 10^scale
  const shift = toExp - fromExp - r.scale;
  const numerator = r.num * (shift > 0 ? TEN ** BigInt(shift) : ONE);
  const denominator = shift < 0 ? TEN ** BigInt(-shift) : ONE;
  return toSafeNumber(mulDivBig(toBig(amountMinor, "amountMinor"), numerator, denominator), "result");
}

export type ToMinorOptions = { allowZero?: boolean; allowNegative?: boolean };

/**
 * A typed amount ("1499", "19.99") to the smallest unit. Works on the text, never on floats, so 19.99
 * stays 1999. Null when it isn't an amount with at most the currency's decimals (extra trailing zeros
 * are fine). By default only amounts above 0 pass; `allowZero` and `allowNegative` widen that.
 */
export function toMinor(amount: string | number, currency: string, options: ToMinorOptions = {}): number | null {
  const exp = currencyExponent(currency);
  const text = typeof amount === "number" ? (Number.isFinite(amount) ? String(amount) : "") : amount.trim();
  const m = /^(-)?(\d{1,12})(?:\.(\d+))?$/.exec(text);
  if (!m) return null;
  if (m[1] && !options.allowNegative) return null;
  const decimals = m[3] ?? "";
  if (decimals.length > exp && !/^0*$/.test(decimals.slice(exp))) return null;
  const size = BigInt(m[2]) * TEN ** BigInt(exp) + BigInt((decimals + "000").slice(0, exp) || "0");
  const minor = Number(m[1] ? -size : size);
  if (!Number.isSafeInteger(minor)) return null;
  if (minor === 0) return options.allowZero ? 0 : null;
  return minor;
}

/** The smallest unit as plain decimal text: 1999 USD is "19.99", 1499 JPY is "1499", -5 USD is "-0.05". */
export function minorToDecimalString(amountMinor: IntLike, currency: string): string {
  const exp = currencyExponent(currency);
  const v = toBig(amountMinor, "amountMinor");
  const sign = v < ZERO ? "-" : "";
  const digits = abs(v).toString();
  if (exp === 0) return sign + digits;
  const padded = digits.padStart(exp + 1, "0");
  return `${sign}${padded.slice(0, -exp)}.${padded.slice(-exp)}`;
}

/** Same as minorToDecimalString (the name Backend `config/paymentCurrencies` uses). */
export function fromMinor(amountMinor: IntLike, currency: string): string {
  return minorToDecimalString(amountMinor, currency);
}

export type FormatMinorOptions = {
  /**
   * "auto" (default): shows a price exactly as set, whole if it is whole ("₹4,999"), with the paise
   * when it has paise ("₹4,999.50"). "always": every decimal place, for invoices and charge lines
   * ("₹4,999.00").
   */
  decimals?: "auto" | "always";
};

/**
 * Money for people to read: "₹1,499", "₹712.35", "$19.99", "¥1,499". Never drops or rounds a paisa or
 * cent. Grouping follows `locale` (default en-IN for INR, en-US otherwise). Exact for any size: the
 * digits come from the integer, Intl only adds the symbol and separators.
 */
export function formatMinor(amountMinor: IntLike, currency: string, locale?: string, options: FormatMinorOptions = {}): string {
  const exp = currencyExponent(currency);
  const v = toBig(amountMinor, "amountMinor");
  const size = abs(v);
  const unit = TEN ** BigInt(exp);
  const whole = size / unit;
  const fraction = size % unit;
  const showDecimals = exp > 0 && (options.decimals === "always" || fraction !== ZERO);
  const sign = v < ZERO ? "-" : "";
  try {
    const parts = new Intl.NumberFormat(locale ?? (currency === "INR" ? "en-IN" : "en-US"), {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: showDecimals ? exp : 0,
      maximumFractionDigits: showDecimals ? exp : 0,
    }).formatToParts(whole);
    const fractionText = fraction.toString().padStart(exp, "0");
    return sign + parts.map((p) => (p.type === "fraction" ? fractionText : p.value)).join("");
  } catch {
    const text = minorToDecimalString(size, currency);
    return `${sign}${currency} ${showDecimals || exp === 0 ? text : text.slice(0, -(exp + 1))}`;
  }
}

/** The name Backend uses: formatMinor with the default locale, "auto" decimals. */
export function formatMoney(amountMinor: IntLike, currency: string): string {
  return formatMinor(amountMinor, currency);
}
