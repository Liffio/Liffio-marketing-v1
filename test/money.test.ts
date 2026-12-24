import test from "node:test";
import assert from "node:assert/strict";

import {
  allocate,
  convertMinor,
  currencyExponent,
  formatMinor,
  formatMoney,
  fromMinor,
  minorToDecimalString,
  mulDivHalfUp,
  percentOf,
  prorate,
  splitHalves,
  splitTaxInclusive,
  toMinor,
} from "@/lib/money";

// ---- MONEY CASES: the same table is in Backend, Frontend and Marketing money tests. Change all three. ----
const MAX = Number.MAX_SAFE_INTEGER;
const CASES = {
  mulDivHalfUp: [
    // [a, b, c, expected]
    [1005, 1, 10, 101], // 100.5 -> 101 (float 1.005 * 100 gives 100.49999)
    [1, 1, 2, 1], // 0.5 -> 1
    [-1, 1, 2, -1], // -0.5 -> -1, away from zero
    [-1005, 1, 10, -101],
    [1005, -1, 10, -101],
    [-1005, -1, -10, -101],
    [1004, 1, 10, 100],
    [-1004, 1, 10, -100],
    [7, 1, 3, 2],
    [8, 1, 3, 3],
    [0, 5, 7, 0],
    [MAX, 3, 3, MAX], // a x b past 2^53 stays exact
    [MAX, 10_000, 11_800, 7633219707407619], // remainder 5800 of 11800: just under half, rounds down
  ],
  percentOf: [
    // [amountMinor, bps, expected]
    [139900, 1800, 25182], // Rs 1,399 extra
    [49900, 1000, 4990],
    [4995, 1000, 500], // 499.5 -> 500
    [-4995, 1000, -500],
    [12345, 0, 0],
    [12345, 10_000, 12345],
  ],
  prorate: [
    // [amountMinor, daysLeft, daysInCycle, expected]
    [139900, 15, 30, 69950],
    [139900, 10, 31, 45129], // 45129.03
    [100, 1, 3, 33],
    [200, 1, 3, 67], // 66.67
    [5, 1, 2, 3], // 2.5 -> 3
    [-5, 1, 2, -3],
    [139900, 0, 30, 0],
    [139900, 30, 30, 139900],
  ],
  splitTaxInclusive: [
    // [amountMinor, rateBps, taxableMinor, taxMinor]
    [139900, 1800, 118559, 21341], // Rs 1,399 extra = 1,185.59 + 213.41
    [1399900, 1800, 1186356, 213544], // Rs 13,999 = 11,863.56 + 2,135.44
    [4410, 1800, 3737, 673], // Rs 44.10 = 37.37 + 6.73
    [71235, 1800, 60369, 10866], // Rs 712.35 = 603.69 + 108.66
    [9327, 1800, 7904, 1423], // 2 days of a Rs 1,399 extra carried: Rs 93.27 = 79.04 + 14.23
    [8534800, 1800, 7232881, 1301919], // Agency 10 + 51 extras: Rs 13,999 + 51 x 1,399 = Rs 85,348.00 as one line
    [1999, 0, 1999, 0], // export / USD at 0%
    [0, 1800, 0, 0],
    [-4410, 1800, -3737, -673], // credit note mirrors the charge
    [1, 1800, 1, 0],
  ],
  splitHalves: [
    // [taxMinor, cgstMinor, sgstMinor]
    [21341, 10670, 10671], // odd paisa to SGST
    [673, 336, 337], // odd paisa to SGST
    [10866, 5433, 5433],
    [1423, 711, 712],
    [1301919, 650959, 650960],
    [1, 0, 1],
    [0, 0, 0],
    [-673, -336, -337],
  ],
  allocate: [
    // [totalMinor, weights, expected]
    [100, [1, 1, 1], [34, 33, 33]],
    [-100, [1, 1, 1], [-34, -33, -33]],
    [1000, [1, 2, 3], [167, 333, 500]], // 166.67, 333.33, 500
    [5, [0, 1, 0], [0, 5, 0]],
    [10, [3, 3, 3, 1], [3, 3, 3, 1]],
    [7, [1, 1], [4, 3]],
    [0, [1, 2], [0, 0]],
  ],
  convertMinor: [
    // [amountMinor, from, to, rate, expected]
    [1999, "USD", "INR", "83.25", 166417], // 1664.1675 -> 1664.17
    [100, "USD", "USD", "1.005", 101], // 100.5 -> 101
    [-100, "USD", "USD", "1.005", -101],
    [1000, "USD", "JPY", "150.5", 1505], // $10 -> 1505 yen
    [1505, "JPY", "USD", "0.0066445", 1000], // 999.997 cents
    [100000, "INR", "KWD", "0.0037", 3700], // Rs 1,000 -> 3.700 KWD
    [149900, "INR", "INR", "1", 149900],
  ],
  toMinor: [
    // [text, currency, expected]
    ["1499", "INR", 149900],
    ["712.35", "INR", 71235],
    ["44.1", "INR", 4410],
    ["19.99", "USD", 1999],
    ["0.1", "USD", 10],
    ["19.990", "USD", 1999],
    ["1499", "JPY", 1499],
    ["1499.00", "JPY", 1499],
    ["2.5", "KWD", 2500],
    ["999999999999.99", "INR", 99999999999999],
    ["1.005", "INR", null], // more decimals than paise: refused, never rounded
    ["10.5", "JPY", null],
    ["1499", "CLP", 1499], // CLP and UGX have no decimals, like JPY
    ["10.5", "CLP", null],
    ["25000", "UGX", 25000],
    ["0", "INR", null],
    ["-5", "INR", null],
    ["1,499", "INR", null],
    ["1e3", "INR", null],
    ["", "INR", null],
  ],
  minorToDecimalString: [
    // [minor, currency, expected]
    [1999, "USD", "19.99"],
    [5, "USD", "0.05"],
    [-5, "USD", "-0.05"],
    [71235, "INR", "712.35"],
    [149900, "INR", "1499.00"],
    [1499, "JPY", "1499"],
    [1499, "CLP", "1499"],
    [2500, "KWD", "2.500"],
    [0, "INR", "0.00"],
    [MAX, "INR", "90071992547409.91"],
  ],
  formatAuto: [
    // [minor, currency, expected] shown exactly as set: whole stays whole, paise only when present
    [499900, "INR", "₹4,999"],
    [499950, "INR", "₹4,999.50"],
    [71235, "INR", "₹712.35"],
    [4410, "INR", "₹44.10"],
    [10000000, "INR", "₹1,00,000"],
    [1999, "USD", "$19.99"],
    [1500, "GBP", "£15"],
    [5, "USD", "$0.05"],
    [-71235, "INR", "-₹712.35"],
    [1499, "JPY", "¥1,499"],
    [2500, "KWD", "KWD\u00a02.500"], // Intl puts a no-break space after a code
    [MAX, "INR", "₹9,00,71,99,25,47,409.91"],
  ],
  formatAlways: [
    // [minor, currency, expected] invoices and charge lines: every decimal place
    [499900, "INR", "₹4,999.00"],
    [71235, "INR", "₹712.35"],
    [1500, "USD", "$15.00"],
    [0, "INR", "₹0.00"],
    [-100, "USD", "-$1.00"],
    [1499, "JPY", "¥1,499"],
  ],
} as const;
// ---- END MONEY CASES ----

const sum = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0);

test("money: mulDivHalfUp rounds once, half away from zero", () => {
  for (const [a, b, c, want] of CASES.mulDivHalfUp) assert.equal(mulDivHalfUp(a, b, c), want, `${a} x ${b} / ${c}`);
  assert.throws(() => mulDivHalfUp(1.5, 1, 1), RangeError);
  assert.throws(() => mulDivHalfUp(Number.NaN, 1, 1), RangeError);
  assert.throws(() => mulDivHalfUp(MAX + 1, 1, 1), RangeError);
  assert.throws(() => mulDivHalfUp(1, 1, 0), RangeError);
  assert.throws(() => mulDivHalfUp(MAX, 2, 1), RangeError);
});

test("money: percentOf and prorate", () => {
  for (const [amount, bps, want] of CASES.percentOf) assert.equal(percentOf(amount, bps), want, `${amount} @ ${bps}`);
  for (const [amount, left, cycle, want] of CASES.prorate) assert.equal(prorate(amount, left, cycle), want, `${amount} ${left}/${cycle}`);
  assert.throws(() => prorate(100, -1, 30), RangeError);
  assert.throws(() => prorate(100, 31, 30), RangeError);
  assert.throws(() => prorate(100, 0, 0), RangeError);
});

test("money: GST split exactly", () => {
  for (const [amount, rate, taxable, tax] of CASES.splitTaxInclusive) {
    const got = splitTaxInclusive(amount, rate);
    assert.deepEqual(got, { taxableMinor: taxable, taxMinor: tax }, `${amount} @ ${rate}`);
    assert.equal(got.taxableMinor + got.taxMinor, amount);
  }
  for (const [tax, cgst, sgst] of CASES.splitHalves) {
    const got = splitHalves(tax);
    assert.deepEqual(got, { cgstMinor: cgst, sgstMinor: sgst }, `${tax}`);
    assert.equal(got.cgstMinor + got.sgstMinor, tax);
  }
  assert.throws(() => splitTaxInclusive(100, -1), RangeError);
});

test("money: allocate adds up exactly", () => {
  for (const [total, weights, want] of CASES.allocate) {
    const got = allocate(total, weights);
    assert.deepEqual(got, [...want], `${total} over ${weights.join(",")}`);
    assert.equal(sum(got), total);
  }
  const extras = allocate(8534800, Array.from({ length: 51 }, () => 1));
  assert.equal(extras.length, 51);
  assert.equal(extras[0], 167350);
  assert.ok(extras.slice(1).every((p) => p === 167349));
  assert.equal(sum(extras), 8534800);
  assert.throws(() => allocate(100, []), RangeError);
  assert.throws(() => allocate(100, [1, -1]), RangeError);
  assert.throws(() => allocate(100, [0, 0]), RangeError);
});

test("money: currencies, parsing and decimal text", () => {
  for (const [amount, from, to, rate, want] of CASES.convertMinor) assert.equal(convertMinor(amount, from, to, rate), want, `${amount} ${from}->${to}`);
  assert.throws(() => convertMinor(100, "USD", "INR", "-1"), RangeError);
  assert.throws(() => convertMinor(100, "USD", "INR", "1e3"), RangeError);
  assert.throws(() => convertMinor(100, "USD", "INR", Number.NaN), RangeError);
  assert.throws(() => convertMinor(100, "USD", "XYZ", "1"));
  for (const [text, ccy, want] of CASES.toMinor) assert.equal(toMinor(text, ccy), want, `${text} ${ccy}`);
  assert.equal(toMinor("0", "INR", { allowZero: true }), 0);
  assert.equal(toMinor("-712.35", "INR", { allowNegative: true }), -71235);
  assert.equal(toMinor("-0", "INR", { allowNegative: true }), null);
  assert.equal(toMinor(19.99, "USD"), 1999);
  for (const [minor, ccy, want] of CASES.minorToDecimalString) {
    assert.equal(minorToDecimalString(minor, ccy), want);
    assert.equal(fromMinor(minor, ccy), want);
  }
  assert.equal(currencyExponent("INR"), 2);
  assert.equal(currencyExponent("JPY"), 0);
  assert.equal(currencyExponent("KWD"), 3);
  assert.throws(() => currencyExponent("XYZ"));
  assert.throws(() => formatMinor(100, "XYZ"));
});

test("money: display shows a price exactly as set, or every decimal for invoices", () => {
  for (const [minor, ccy, want] of CASES.formatAuto) {
    assert.equal(formatMinor(minor, ccy), want);
    assert.equal(formatMoney(minor, ccy), want);
  }
  for (const [minor, ccy, want] of CASES.formatAlways) assert.equal(formatMinor(minor, ccy, undefined, { decimals: "always" }), want);
  assert.equal(formatMinor(10000000, "INR", "en-US"), "₹100,000");
  assert.equal(formatMinor(12345678, "USD", "en-IN", { decimals: "always" }), "$1,23,456.78");
});
