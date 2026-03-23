# Wind Forecast Monitor

A production-quality forecast monitoring application for UK wind power generation. It compares BMRS FUELHH actuals against WINDFOR forecasts with a configurable look-back horizon.

## Video Demo

[https://youtu.be/lpItbJ5JOqU]

## Live Deployment

[https://wind-forecast-monitor-alpha.vercel.app/]

---

## Tech Stack

- Next.js 15 (App Router)
- TypeScript
- Tailwind CSS v4
- Recharts
- Python 3 — Jupyter, Pandas, Matplotlib, Seaborn, Requests

---

## Setup & Run

### Prerequisites

- Node.js 18+
- Python 3.9+

### Install dependencies

```bash
npm install
```

### Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Jupyter Notebook

Activate the virtual environment and launch Jupyter:

```bash
# From the forecast-app directory
source .venv/Scripts/activate   # Windows
# source .venv/bin/activate     # macOS/Linux

jupyter notebook notebooks/forecast_analysis.ipynb
```

---

## Architecture

```
app/
  api/data/route.ts    — Server route: proxies BMRS API, caches 5 min, retries on 429/500
  components/Chart.tsx — Recharts line chart (Actual = blue, Forecast = green dashed)
  page.tsx             — Main UI: date pickers, horizon slider, date validation, stats bar
lib/
  processData.ts       — Core algorithm: horizon aware forecast selection
notebooks/
  forecast_analysis.ipynb — Offline error analysis: fetches FUELHH + WINDFOR data,
                            aligns forecasts by horizon, plots error distribution,
                            MAE vs horizon, and hourly boxplots
```

### Core Algorithm

For each actual data point at time `T`:

- `cutoff = T − horizonHours`
- Filter WINDFOR forecasts where `startTime === T` AND `publishTime ≤ cutoff`
- Pick the forecast with the **maximum** `publishTime` (latest available before cutoff)
- Skip the point if no qualifying forecast exists

This ensures the chart only shows forecasts that would have been available `horizonHours` before the actual measurement was taken.
