"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function SavingsAreaChart({
  data,
}: {
  data: { day: string; actual: number; gpt4o: number; savings: number }[];
}) {
  const safe = React.useMemo(() => data.slice(-30), [data]);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={safe} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="day" hide />
        <YAxis hide />
        <Tooltip
          contentStyle={{
            background: "rgba(0,0,0,0.8)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 12,
          }}
          formatter={(v: unknown, n: unknown) => {
            const val = typeof v === "number" ? v : Number(v);
            const name = String(n);
            return [`$${val.toFixed(4)}`, name];
          }}
        />
        <Area type="monotone" dataKey="savings" stroke="#22d3ee" fill="url(#savingsFill)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

