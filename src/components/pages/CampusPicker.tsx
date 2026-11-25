"use client";

import { useState } from "react";

type Campus = "gurugram" | "bangalore" | "not_sure";

const OPTIONS: { value: Campus; label: string; note: string; tag?: string }[] = [
  { value: "gurugram", label: "Gurugram", note: "Huda City Centre campus" },
  { value: "bangalore", label: "Bangalore", note: "Our new campus", tag: "New" },
  { value: "not_sure", label: "Not sure yet", note: "Decide with your counsellor" },
];

type Status = "idle" | "saving" | "saved" | "error";

/** Optional question on the PGP thank-you page; the application is already saved without it. */
export function CampusPicker({ token }: { token: string }) {
  const [picked, setPicked] = useState<Campus | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function choose(campus: Campus) {
    setPicked(campus);
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch("/api/admissions/campus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, campus }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save your campus.");
      setStatus("saved");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Could not save your campus.");
    }
  }

  return (
    <section
      aria-labelledby="campus-question"
      className="mt-12 w-full max-w-2xl rounded-[1.5rem] border border-white/12 bg-white/[0.04] p-6 text-left sm:p-8"
    >
      <p className="text-sm font-semibold text-accent">One quick question</p>
      <h2 id="campus-question" className="mt-1 text-2xl font-bold text-white sm:text-3xl">
        Which campus would you like to join?
      </h2>
      <p className="mt-2 text-sm text-white/55">
        Optional. Your application is already with us; this helps the admissions team plan your batch.
      </p>

      <div role="radiogroup" aria-labelledby="campus-question" className="mt-6 grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((option) => {
          const isPicked = picked === option.value;
          return (
            <button
              suppressHydrationWarning
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isPicked}
              disabled={status === "saving"}
              onClick={() => choose(option.value)}
              className={`relative rounded-2xl border p-4 text-left transition-all duration-200 disabled:cursor-wait ${
                isPicked
                  ? "border-accent bg-accent text-ink shadow-[0_12px_32px_rgba(255,207,0,0.25)]"
                  : "border-white/15 bg-white/[0.03] text-white hover:border-white/40 hover:bg-white/[0.07]"
              }`}
            >
              {option.tag && (
                <span
                  className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isPicked ? "bg-ink text-accent" : "bg-accent text-ink"
                  }`}
                >
                  {option.tag}
                </span>
              )}
              <span className="block text-base font-bold">{option.label}</span>
              <span className={`mt-1 block text-xs ${isPicked ? "text-ink/70" : "text-white/50"}`}>
                {option.note}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 min-h-5 text-sm" aria-live="polite">
        {status === "saving" && <span className="text-white/60">Saving…</span>}
        {status === "saved" && (
          <span className="text-accent">Saved. You can change it any time before you close this page.</span>
        )}
        {status === "error" && <span className="text-red-300">{error}</span>}
      </p>
    </section>
  );
}
