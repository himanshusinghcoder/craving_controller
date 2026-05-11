"use client";

import { useState, FormEvent } from "react";

type Verdict = "healthy" | "indulgent" | "neutral";

interface Alternative {
  name: string;
  reason: string;
  portion?: string;
  prepSteps?: string[];
  prepTime?: string;
}

interface CravingResponse {
  craving: string;
  verdict: Verdict;
  summary: string;
  alternatives: Alternative[];
  portionGuidance?: string;
  nutritionTips: string[];
  motivation: string;
}

export default function Home() {
  const [craving, setCraving] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CravingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!craving.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/craving", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ craving }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const verdictBadge = (v: Verdict) => {
    const styles: Record<Verdict, string> = {
      healthy: "bg-emerald-100 text-emerald-800 border-emerald-200",
      indulgent: "bg-orange-100 text-orange-800 border-orange-200",
      neutral: "bg-slate-100 text-slate-700 border-slate-200",
    };
    const labels: Record<Verdict, string> = {
      healthy: "Healthy — enjoy mindfully",
      indulgent: "Indulgent — let's redirect",
      neutral: "Moderate — eat with care",
    };
    return (
      <span
        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${styles[v]}`}
      >
        {labels[v]}
      </span>
    );
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-emerald-900 sm:text-5xl">
          Craving Controller
        </h1>
        <p className="mt-3 text-base text-slate-600 sm:text-lg">
          Tell me what you&apos;re craving. I&apos;ll either redirect you to
          something healthier, or guide your portion so you can enjoy it
          without guilt.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur"
      >
        <label
          htmlFor="craving"
          className="block text-sm font-medium text-slate-700"
        >
          What are you craving right now?
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="craving"
            type="text"
            value={craving}
            onChange={(e) => setCraving(e.target.value)}
            placeholder="e.g. ice cream, banana, samosa, dark chocolate..."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none ring-emerald-500 placeholder:text-slate-400 focus:ring-2"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !craving.trim()}
            className="rounded-xl bg-emerald-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Thinking..." : "Get guidance"}
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Examples: &quot;ice cream&quot;, &quot;banana&quot;, &quot;chocolate
          cake&quot;, &quot;chips&quot;, &quot;mango&quot;, &quot;pizza&quot;.
        </p>
      </form>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <section className="mt-8 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold text-slate-900">
                Craving: <span className="capitalize">{result.craving}</span>
              </h2>
              {verdictBadge(result.verdict)}
            </div>
            <p className="mt-3 text-slate-700">{result.summary}</p>
          </div>

          {result.verdict === "indulgent" && result.alternatives.length > 0 && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-6 shadow-sm">
              <h3 className="mb-3 text-lg font-semibold text-orange-900">
                Healthier alternatives
              </h3>
              <ul className="space-y-3">
                {result.alternatives.map((alt, i) => {
                  const hasPrep = !!alt.prepSteps && alt.prepSteps.length > 0;
                  return (
                    <li
                      key={i}
                      className="rounded-xl border border-orange-200 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          {alt.name}
                          {!hasPrep && (
                            <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                              No prep
                            </span>
                          )}
                        </p>
                        {alt.portion && (
                          <span className="text-xs font-medium text-orange-700">
                            {alt.portion}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {alt.reason}
                      </p>
                      {hasPrep && (
                        <details className="group mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                          <summary className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-700">
                            <span>
                              How to make
                              {alt.prepTime && (
                                <span className="ml-2 text-xs font-normal text-slate-500">
                                  · {alt.prepTime}
                                </span>
                              )}
                            </span>
                            <span className="text-xs text-slate-400 group-open:hidden">
                              Show
                            </span>
                            <span className="hidden text-xs text-slate-400 group-open:inline">
                              Hide
                            </span>
                          </summary>
                          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700 marker:font-semibold marker:text-emerald-700">
                            {alt.prepSteps!.map((step, j) => (
                              <li key={j}>{step}</li>
                            ))}
                          </ol>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {result.verdict !== "indulgent" && result.portionGuidance && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm">
              <h3 className="mb-2 text-lg font-semibold text-emerald-900">
                How much to enjoy
              </h3>
              <p className="text-slate-700">{result.portionGuidance}</p>
            </div>
          )}

          {result.nutritionTips.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm">
              <h3 className="mb-3 text-lg font-semibold text-slate-900">
                Boost your nutrition
              </h3>
              <ul className="list-inside list-disc space-y-1 text-slate-700">
                {result.nutritionTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 to-orange-50 p-6 shadow-sm">
            <p className="text-base font-medium text-emerald-900">
              {result.motivation}
            </p>
          </div>
        </section>
      )}

      <footer className="mt-12 text-center text-xs text-slate-400">
        Powered by Google Gemini. Not medical advice.
      </footer>
    </main>
  );
}
