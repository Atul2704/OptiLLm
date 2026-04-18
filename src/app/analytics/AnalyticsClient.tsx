"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/lib/costCalculator";

const ModelUsagePie = dynamic(
  () => import("@/components/charts/ModelUsagePie").then((m) => m.ModelUsagePie),
  { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-white/60">Loading chart…</div> },
);
const CostComparisonLine = dynamic(
  () => import("@/components/charts/CostComparisonLine").then((m) => m.CostComparisonLine),
  { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-white/60">Loading chart…</div> },
);

type Analytics = {
  totalPrompts: number;
  totalTokens: number;
  modelUsage: Record<string, number>;
  modelTokens: Record<string, number>;
  modelCostUsd: Record<string, number>;
  complexityUsage: Record<string, number>;
  strategyUsage: Record<string, number>;
  fallbackUsage: Record<string, number>;
  cacheHitRate: number;
  totalActualCostUsd: number;
  totalGpt4oCostUsd: number;
  totalSavingsUsd: number;
  totalSavingsPercent: number;
  savingsSeries: { day: string; actual: number; gpt4o: number; savings: number }[];
};

function ComplexityPills({ usage }: { usage: Record<string, number> }) {
  const entries = Object.entries(usage).sort((a, b) => b[1] - a[1]);
  return (
    <div className="flex flex-wrap gap-2">
      {entries.map(([k, v]) => (
        <Badge key={k} className="bg-white/5">
          {k}: {v}
        </Badge>
      ))}
    </div>
  );
}

function MoneyPills({ usage }: { usage: Record<string, number> }) {
  const entries = Object.entries(usage).sort((a, b) => b[1] - a[1]);
  return (
    <div className="flex flex-wrap gap-2">
      {entries.map(([k, v]) => (
        <Badge key={k} className="bg-white/5">
          {k}: {formatUsd(v)}
        </Badge>
      ))}
    </div>
  );
}

export function AnalyticsClient() {
  const [data, setData] = React.useState<Analytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to load analytics");
      setData(json as Analytics);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-white/70">
            Admin view: routing distribution, usage, and savings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      {error ? <div className="text-sm text-red-300">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Total prompts</CardTitle>
            <CardDescription>Logged requests</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{data?.totalPrompts ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total tokens</CardTitle>
            <CardDescription>Estimated / provider usage</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{data?.totalTokens ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actual cost</CardTitle>
            <CardDescription>Routed model costs</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {data ? formatUsd(data.totalActualCostUsd) : "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Savings</CardTitle>
            <CardDescription>Vs GPT‑4o baseline</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-semibold">
              {data ? formatUsd(data.totalSavingsUsd) : "—"}
            </div>
            <div className="text-sm text-white/60">
              {data ? `${Math.round(data.totalSavingsPercent)}%` : "—"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Model usage</CardTitle>
            <CardDescription>Pie distribution</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ModelUsagePie usage={data?.modelUsage ?? {}} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Cost comparison</CardTitle>
            <CardDescription>Actual vs GPT‑4o baseline (recent)</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <CostComparisonLine data={(data?.savingsSeries ?? []).slice(-30)} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cost by model</CardTitle>
          <CardDescription>Actual routed spend split</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <MoneyPills usage={data?.modelCostUsd ?? {}} />
          <div className="text-sm text-white/60">Tokens by model</div>
          <ComplexityPills usage={data?.modelTokens ?? {}} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Complexity breakdown</CardTitle>
          <CardDescription>Classifier distribution</CardDescription>
        </CardHeader>
        <CardContent>
          <ComplexityPills usage={data?.complexityUsage ?? {}} />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Strategy breakdown</CardTitle>
            <CardDescription>A/B routing strategy usage</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ComplexityPills usage={data?.strategyUsage ?? {}} />
            <div className="text-sm text-white/60">
              Cache hit rate: {data ? `${Math.round((data.cacheHitRate ?? 0) * 100)}%` : "—"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fallback reasons</CardTitle>
            <CardDescription>When providers failed over</CardDescription>
          </CardHeader>
          <CardContent>
            <ComplexityPills usage={data?.fallbackUsage ?? {}} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

