import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { articlesFromDocument, byTopic, searchArticles, showInAppUrl } from "@/lib/help-articles";

const seed = JSON.parse(readFileSync(new URL("../src/data/help.json", import.meta.url), "utf8"));
const articles = articlesFromDocument(seed);

test("the shipped articles are valid, with no two at one address", () => {
  assert.ok(articles.length >= 9);
  assert.equal(new Set(articles.map((a) => a.slug)).size, articles.length);
});

test("says Auto DM, never automation", () => {
  assert.doesNotMatch(JSON.stringify(articles), /automation/i);
});

test("a missing or broken document throws, so the cache keeps the last good one", () => {
  for (const bad of [null, {}, { articles: [] }, { articles: [{ ...articles[0], slug: "../x" }] }, { articles: [{ ...articles[0], videoUrl: "javascript:alert(1)" }] }]) {
    assert.throws(() => articlesFromDocument(bad));
  }
});

test("groups by module and keeps the published order", () => {
  const [first] = byTopic(articles);
  assert.equal(first.name, "Auto DMs");
  assert.equal(first.articles[0].slug, "autodm-first");
});

test("search looks through the steps, title matches first", () => {
  const found = searchArticles(articles, "first auto dm");
  assert.equal(found[0].slug, "autodm-first");
  assert.deepEqual(searchArticles(articles, "zzz"), []);
  assert.equal(searchArticles(articles, "  ").length, articles.length);
});

test("links straight to a step in the app", () => {
  assert.equal(showInAppUrl("https://app.liffio.com", "autodm.tour", 2), "https://app.liffio.com/guides?show=autodm.tour&step=2");
});
