"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { byTopic, searchArticles, type HelpArticle } from "@/lib/help-articles";

/** The help center's front page: every article by module, with a search over their full text. */
export default function HelpTopics({ articles }: { articles: HelpArticle[] }) {
  const [query, setQuery] = useState("");
  const topics = byTopic(searchArticles(articles, query));
  return (
    <section id="guides" className="bg-white py-16 scroll-mt-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative mx-auto mb-10 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, like keyword or chatbot"
            aria-label="Search guides"
            className="w-full rounded-2xl border border-gray-200 bg-white py-3.5 pl-12 pr-4 text-base shadow-sm outline-none focus:border-[#b20d8f] focus:ring-2 focus:ring-[#b20d8f]/20"
          />
        </div>
        {topics.length === 0 ? (
          <p className="text-center text-gray-600">
            No guides match &ldquo;{query.trim()}&rdquo;. Try other words, or{" "}
            <a href="#contact" className="font-semibold text-[#b20d8f] hover:underline">
              ask us
            </a>
            .
          </p>
        ) : (
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <div key={topic.name}>
                <h2 className="mb-3 text-lg font-bold text-gray-900" style={{ fontFamily: "var(--font-outfit, sans-serif)" }}>
                  {topic.name}
                </h2>
                <ul className="space-y-1">
                  {topic.articles.map((a) => (
                    <li key={a.slug}>
                      <Link
                        href={`/help/${a.slug}`}
                        className="flex items-start gap-2 rounded-lg py-1.5 text-sm text-gray-700 hover:text-[#b20d8f]"
                      >
                        <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
