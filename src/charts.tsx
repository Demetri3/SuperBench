"use client";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { date, Row } from "./lib";
export default function ActivityChart({ data }: { data: Row[] }) {
  return (
    <div
      className="main-chart"
      role="img"
      aria-label="Daily CPU and GPU benchmark submissions"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={data}
          margin={{ left: -28, right: 5, top: 5, bottom: 0 }}
        >
          <defs>
            <linearGradient id="cpuArea" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#387cfc" stopOpacity=".33" />
              <stop offset="1" stopColor="#387cfc" stopOpacity=".015" />
            </linearGradient>
            <linearGradient id="gpuArea" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#23cfcb" stopOpacity=".16" />
              <stop offset="1" stopColor="#23cfcb" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="var(--grid)"
            strokeDasharray="3 4"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={date}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            minTickGap={32}
            dy={7}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            allowDecimals={false}
            tickCount={5}
          />
          <Tooltip
            labelFormatter={(s) => date(String(s))}
            contentStyle={{
              background: "var(--panel)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="CPU"
            stroke="#4889fc"
            fill="url(#cpuArea)"
            strokeWidth={2.5}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="GPU"
            stroke="#26cfcd"
            fill="url(#gpuArea)"
            strokeWidth={2.3}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
