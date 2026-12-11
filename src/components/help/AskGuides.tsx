"use client";

import { useState } from "react";
import { BookOpen, MousePointerClick, Sparkles } from "lucide-react";
import { showInAppUrl } from "@/lib/help-articles";
import { API_ORIGIN, APP_ORIGIN } from "@/lib/origins";

type Answer = { text: string; guideKey: string; guideTitle: string; step: number };
type State = { status: "idle" | "loading" | "failed" } | { status: "done"; answer: Answer | null };

/** A question in, a step from a guide out. It only quotes guides, so it can't see anyone's account. */
export default function AskGuides() {
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  const ask = async () => {
    setState({ status: "loading" });
    try {
      const res = await fetch(`${API_ORIGIN}/api/v1/public/guides/ask?q=${encodeURIComponent(question.trim())}`);
      if (!res.ok) throw new Error(String(res.status));
      const { answer } = (await res.json()) as { answer: Answer | null };
      setState({ status: "done", answer });
    } catch {
      setState({ status: "failed" });
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
        <Sparkles className="h-5 w-5 text-[#f5184c]" aria-hidden /> Still stuck? Ask Liffio AI
      </h2>
      <p className="mt-1 text-sm text-gray-600">It answers from these guides only and can&apos;t see your account.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) void ask();
        }}
      >
        <input
          aria-label="Your question"
          placeholder="How do I slow down my DMs?"
          maxLength={200}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-base outline-none focus:border-[#b20d8f]"
        />
        <button
          type="submit"
          disabled={state.status === "loading" || !question.trim()}
          className="rounded-xl bg-[#e31048] px-5 text-sm font-semibold text-white hover:bg-[#f5184c] disabled:opacity-50"
        >
          Ask
        </button>
      </form>
      <div role="status">
        {state.status === "failed" && <p className="mt-3 text-sm text-red-700">That didn&apos;t work. Try again.</p>}
        {state.status === "done" && !state.answer && (
          <p className="mt-3 text-sm text-gray-700">None of the guides cover that yet. Try other words, or ask us below.</p>
        )}
        {state.status === "done" && state.answer && (
          <div className="mt-3 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-800">
            <p>{state.answer.text}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
              <BookOpen className="h-3.5 w-3.5" aria-hidden /> From: {state.answer.guideTitle}, step {state.answer.step + 1}
            </p>
            <a
              href={showInAppUrl(APP_ORIGIN, state.answer.guideKey, state.answer.step + 1)}
              className="mt-3 inline-flex items-center gap-1.5 font-semibold text-[#b20d8f] hover:underline"
            >
              <MousePointerClick className="h-4 w-4" aria-hidden /> Show me in the app
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
