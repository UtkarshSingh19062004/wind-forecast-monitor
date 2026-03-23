import { NextRequest, NextResponse } from "next/server";
import {
  processData,
  ActualRecord,
  ForecastRecord,
} from "@/lib/processData";

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}
const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCached(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: unknown): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function fetchWithRetry(
  url: string,
  retries = 3,
  delayMs = 500
): Promise<Response> {
  let lastError: Error = new Error("Fetch failed");
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) return res;
    lastError = new Error(`BMRS API error: ${res.status} ${res.statusText} — ${url}`);
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, delayMs * 2 ** attempt));
      continue;
    }
    break;
  }
  throw lastError;
}

const BMRS_BASE = "https://data.elexon.co.uk/bmrs/api/v1";
const MIN_DATE = "2025-01-01T00:00:00Z";

async function fetchActuals(
  from: string,
  to: string
): Promise<ActualRecord[]> {
  const params = new URLSearchParams({
    publishDateTimeFrom: from,
    publishDateTimeTo: to,
    fuelType: "WIND",
    format: "json",
  });
  const url = `${BMRS_BASE}/datasets/FUELHH/stream?${params}`;
  const res = await fetchWithRetry(url);
  const json = await res.json();
  return Array.isArray(json) ? json : (json.data ?? []);
}

async function fetchForecasts(
  from: string,
  to: string
): Promise<ForecastRecord[]> {
  const params = new URLSearchParams({
    publishDateTimeFrom: from,
    publishDateTimeTo: to,
    format: "json",
  });
  const url = `${BMRS_BASE}/datasets/WINDFOR/stream?${params}`;
  const res = await fetchWithRetry(url);
  const json = await res.json();
  return Array.isArray(json) ? json : (json.data ?? []);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const horizonHours = Number(searchParams.get("horizonHours") ?? "0");

  if (!start || !end) {
    return NextResponse.json(
      { error: "Missing required query params: start, end" },
      { status: 400 }
    );
  }

  // Enforce minimum date
  const effectiveStart =
    new Date(start) < new Date(MIN_DATE) ? MIN_DATE : start;

  const cacheKey = `${effectiveStart}|${end}|${horizonHours}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const [actuals, forecasts] = await Promise.all([
      fetchActuals(effectiveStart, end),
      fetchForecasts(effectiveStart, end),
    ]);

    const merged = processData(actuals, forecasts, horizonHours);
    setCached(cacheKey, merged);

    return NextResponse.json(merged);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
