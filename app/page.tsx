"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import type { MergedPoint } from "@/lib/processData";

const Chart = dynamic(() => import("./components/Chart"), { ssr: false });

// Format a Date as YYYY-MM-DDTHH:MM (UTC) for <input type="datetime-local">
function toDatetimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
  );
}

// Treat the datetime-local value as UTC and return an ISO string
function toISO(datetimeLocal: string): string {
  return new Date(datetimeLocal + ":00Z").toISOString();
}

const MIN_DATE = "2025-01-01T00:00";

export default function Home() {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [start, setStart] = useState(toDatetimeLocal(yesterday));
  const [end, setEnd] = useState(toDatetimeLocal(now));
  const [horizon, setHorizon] = useState(6);

  const [data, setData] = useState<MergedPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchData() {
    if (new Date(toISO(start)) >= new Date(toISO(end))) {
      setError("Start date must be earlier than the end date.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        start: toISO(start),
        end: toISO(end),
        horizonHours: String(horizon),
      });
      const res = await fetch(`/api/data?${params}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setData([]);
    } finally {
      setLoading(false);
    }
  }

  // Clear a stale date-range error as soon as the user fixes the inputs
  useEffect(() => {
    if (
      error === "Start date must be earlier than the end date." &&
      new Date(toISO(start)) < new Date(toISO(end))
    ) {
      setError(null);
    }
  }, [start, end, error]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchData(); }, []);

  const pointCount = data.length;
  const avgError =
    pointCount > 0
      ? data.reduce((sum, p) => sum + Math.abs(p.actual - p.forecast), 0) / pointCount
      : null;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-gray-200 bg-white px-6 py-4">
        <h1 className="text-xl font-semibold tracking-tight">Wind Forecast Monitor</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          BMRS FUELHH actuals vs WINDFOR forecasts · UTC
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
              <label
                htmlFor="start"
                className="text-xs font-medium text-gray-600 uppercase tracking-wide"
              >
                Start (UTC)
              </label>
              <input
                id="start"
                type="datetime-local"
                min={MIN_DATE}
                max={end}
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
              <label
                htmlFor="end"
                className="text-xs font-medium text-gray-600 uppercase tracking-wide"
              >
                End (UTC)
              </label>
              <input
                id="end"
                type="datetime-local"
                min={start}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col gap-1 flex-1 min-w-[220px]">
              <label
                htmlFor="horizon"
                className="text-xs font-medium text-gray-600 uppercase tracking-wide"
              >
                Forecast Horizon:{" "}
                <span className="text-blue-600 font-semibold">{horizon}h</span>
              </label>
              <input
                id="horizon"
                type="range"
                min={0}
                max={48}
                step={1}
                value={horizon}
                onChange={(e) => setHorizon(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>0h</span>
                <span>24h</span>
                <span>48h</span>
              </div>
            </div>

            <button
              onClick={fetchData}
              disabled={loading}
              className="h-10 rounded-lg bg-blue-600 px-6 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Loading…" : "Apply"}
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span className="font-medium">Error:</span> {error}
          </div>
        )}

        {!loading && !error && pointCount > 0 && (
          <div className="flex flex-wrap gap-4 text-sm">
            <Stat label="Data points" value={String(pointCount)} />
            <Stat
              label="Avg absolute error"
              value={avgError !== null ? `${Math.round(avgError).toLocaleString()} MW` : "—"}
            />
            <Stat label="Horizon" value={`${horizon}h`} />
          </div>
        )}

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          {loading ? (
            <div className="flex h-64 items-center justify-center gap-3 text-gray-400">
              <Spinner />
              <span>Fetching data from BMRS…</span>
            </div>
          ) : (
            <Chart data={data} />
          )}
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-2 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-semibold text-gray-800">{value}</p>
    </div>
  );
}

function Spinner() {
  return (
    <svg
      className="h-5 w-5 animate-spin text-blue-500"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}
