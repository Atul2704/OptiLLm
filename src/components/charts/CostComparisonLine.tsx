"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

export function CostComparisonLine({
  data,
}: {
  data: { day: string; actual: number; gpt4o: number; savings: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
        <XAxis dataKey="day" tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }} />
        <YAxis
          tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
          tickFormatter={(v) => `$${Number(v).toFixed(3)}`}
        />
        <Tooltip
          contentStyle={{
            background: "rgba(0,0,0,0.8)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 12,
          }}
          formatter={(v: unknown, n: unknown) => {
            const val = typeof v === "number" ? v : Number(v);
            return [`$${val.toFixed(4)}`, String(n)];
          }}
        />
        <Line type="monotone" dataKey="gpt4o" stroke="#8b5cf6" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="actual" stroke="#22d3ee" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

