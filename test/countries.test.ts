import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { COUNTRY_CODES, knownCountryCode, listCountries, searchCountries } from "@/lib/auth/country-codes";

const ALL = listCountries();
const find = (typed: string) => searchCountries(ALL, typed).map((c) => c.code);

test("the 249 countries the API accepts, no more and no fewer", () => {
  assert.equal(COUNTRY_CODES.length, 249);
  assert.equal(new Set(COUNTRY_CODES).size, 249);
  // The same hash is pinned next to the API's list (Backend countryTimezones). Change both together.
  assert.equal(
    createHash("sha256").update([...COUNTRY_CODES].sort().join(",")).digest("hex"),
    "99840783efeb8ffe2160bf61d28fb6aee572504d3c61074797cc192cc6074e89",
  );
});

test("every country has a name, in order, and none twice", () => {
  assert.equal(ALL.length, 249);
  assert.deepEqual(ALL.filter((c) => c.name === c.code), []);
  assert.equal(new Set(ALL.map((c) => c.name)).size, 249);
  assert.deepEqual(ALL.map((c) => c.name), [...ALL.map((c) => c.name)].sort((a, b) => a.localeCompare(b, "en")));
});

test("the visitor's country comes first, once", () => {
  const list = listCountries("ca");
  assert.equal(list[0].code, "CA");
  assert.equal(list.length, 249);
  assert.deepEqual(listCountries("XX"), ALL);
  assert.deepEqual(listCountries(null), ALL);
});

test("search by name, code, accent and everyday name", () => {
  assert.equal(find("Cote")[0], "CI");
  assert.equal(find("côte d'iv")[0], "CI");
  assert.equal(find("IN")[0], "IN");
  assert.equal(find("in")[0], "IN");
  assert.deepEqual(find("united").slice(0, 3).sort(), ["AE", "GB", "US"]);
  assert.deepEqual(["UAE", "uk", "usa", "Turkey", "czech rep", "holland"].map((q) => find(q)[0]), ["AE", "GB", "US", "TR", "CZ", "NL"]);
  assert.deepEqual(find("zzzz"), []);
  assert.equal(find("   ").length, 249);
});

test("only a real country is a country", () => {
  assert.equal(knownCountryCode(" ca "), "CA");
  for (const junk of ["XX", "T1", "", "CAN", "<script>", "ZZ", null, undefined, 5, ["CA"]]) {
    assert.equal(knownCountryCode(junk), null);
  }
});
