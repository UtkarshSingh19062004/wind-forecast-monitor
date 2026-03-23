export interface ActualRecord {
  startTime: string;
  generation: number;
}

export interface ForecastRecord {
  publishTime: string;
  startTime: string;
  generation: number;
}

export interface MergedPoint {
  time: string;       // ISO UTC – the actual startTime
  actual: number;     // MW
  forecast: number;   // MW
  forecastPublishTime: string; // ISO UTC – publishTime of the chosen forecast
}

/**
 * For each actual data point at time T:
 *   cutoff = T - horizonHours
 *   Pick the forecast where startTime === T AND publishTime <= cutoff,
 *   choosing the one with the MAXIMUM publishTime.
 *   Skip the point if no qualifying forecast exists.
 */
export function processData(
  actuals: ActualRecord[],
  forecasts: ForecastRecord[],
  horizonHours: number
): MergedPoint[] {
  const forecastsByStart = new Map<string, ForecastRecord[]>();
  for (const f of forecasts) {
    const key = new Date(f.startTime).toISOString();
    const bucket = forecastsByStart.get(key) ?? [];
    bucket.push(f);
    forecastsByStart.set(key, bucket);
  }

  const results: MergedPoint[] = [];
  const horizonMs = horizonHours * 60 * 60 * 1000;

  for (const actual of actuals) {
    const T = new Date(actual.startTime).getTime();
    const cutoff = T - horizonMs;
    const key = new Date(actual.startTime).toISOString();

    const candidates = forecastsByStart.get(key);
    if (!candidates || candidates.length === 0) continue;

    const valid = candidates.filter(
      (f) => new Date(f.publishTime).getTime() <= cutoff
    );
    if (valid.length === 0) continue;

    const best = valid.reduce((prev, curr) =>
      new Date(curr.publishTime).getTime() > new Date(prev.publishTime).getTime()
        ? curr
        : prev
    );

    results.push({
      time: key,
      actual: actual.generation,
      forecast: best.generation,
      forecastPublishTime: new Date(best.publishTime).toISOString(),
    });
  }

  results.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  return results;
}
