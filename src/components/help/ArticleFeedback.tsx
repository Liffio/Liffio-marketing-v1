"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { API_ORIGIN } from "@/lib/origins";

/** "Was this helpful?" One answer per visit. */
export default function ArticleFeedback({ guideKey }: { guideKey: string }) {
  const [answer, setAnswer] = useState<boolean | null>(null);
  const send = (helpful: boolean) => {
    setAnswer(helpful);
    void fetch(`${API_ORIGIN}/api/v1/public/guides/${encodeURIComponent(guideKey)}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ helpful }),
    }).catch(() => {});
  };
  return (
    <div className="mt-10 flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 px-5 py-4">
      <b className="text-sm text-gray-900">{answer === null ? "Was this helpful?" : "Thanks for telling us."}</b>
      {answer === null &&
        ([true, false] as const).map((yes) => (
          <button
            key={String(yes)}
            type="button"
            onClick={() => send(yes)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            {yes ? <ThumbsUp className="h-4 w-4" aria-hidden /> : <ThumbsDown className="h-4 w-4" aria-hidden />}
            {yes ? "Yes" : "No"}
          </button>
        ))}
    </div>
  );
}
