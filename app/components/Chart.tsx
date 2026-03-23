"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { MergedPoint } from "@/lib/processData";

interface TooltipPayloadItem {
  payload: MergedPoint;
  value: number;
  name: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}

interface ChartProps {
  data: MergedPoint[];
}

function formatAxisTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function formatFullTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-lg text-sm">
      <p className="font-semibold text-gray-800 mb-1">{formatFullTime(point.time)}</p>
      <p className="text-blue-600">
        Actual Generation:{" "}
        <span className="font-medium">{point.actual.toLocaleString()} MW</span>
      </p>
      <p className="text-green-600">
        Forecasted Generation:{" "}
        <span className="font-medium">{point.forecast.toLocaleString()} MW</span>
      </p>
      <p className="text-gray-500 mt-1 text-xs">
        Forecast published: {formatFullTime(point.forecastPublishTime)}
      </p>
    </div>
  );
}

export default function Chart({ data }: ChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        No data to display for the selected range and horizon.
      </div>
    );
  }

  // Thin out X-axis ticks to avoid crowding
  const tickInterval = Math.max(1, Math.floor(data.length / 12));

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={data} margin={{ top: 8, right: 24, left: 16, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis
          dataKey="time"
          tickFormatter={formatAxisTime}
          interval={tickInterval}
          tick={{ fontSize: 11, fill: "#6b7280" }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}k`}
          tick={{ fontSize: 11, fill: "#6b7280" }}
          tickLine={false}
          axisLine={false}
          label={{
            value: "MW",
            angle: -90,
            position: "insideLeft",
            offset: -4,
            style: { fontSize: 11, fill: "#9ca3af" },
          }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          wrapperStyle={{ fontSize: 13, paddingTop: 12 }}
          formatter={(value) =>
            value === "actual" ? "Actual Generation (MW)" : "Forecasted Generation (MW)"
          }
        />
        <Line
          type="monotone"
          dataKey="actual"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
        <Line
          type="monotone"
          dataKey="forecast"
          stroke="#22c55e"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
          strokeDasharray="5 3"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
