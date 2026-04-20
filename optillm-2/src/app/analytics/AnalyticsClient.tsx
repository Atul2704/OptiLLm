"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatUsd } from "@/lib/costCalculator";
import { Download, RefreshCw, Calendar } from "lucide-react";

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
  totalInputTokens: number;
  totalOutputTokens: number;
  modelUsage: Record<string, number>;
  modelTokens: Record<string, number>;
  modelCostUsd: Record<string, number>;
  providerUsage: Record<string, number>;
  complexityUsage: Record<string, number>;
  strategyUsage: Record<string, number>;
  fallbackUsage: Record<string, number>;
  cacheHitRate: number;
  successRate: number;
  responseTimeStats: { total: number; count: number; avg: number };
  totalActualCostUsd: number;
  totalGpt4oCostUsd: number;
  totalSavingsUsd: number;
  totalSavingsPercent: number;
  savingsSeries: { day: string; actual: number; gpt4o: number; savings: number; prompts: number; tokens: number; avgResponseTime: number }[];
  dateRange: { start: string; end: string };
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
  const [startDate, setStartDate] = React.useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = React.useState(() => new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = React.useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString()
      });
      const res = await fetch(`/api/analytics?${params}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to load analytics");
      setData(json as Analytics);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function exportData(format: 'csv' | 'json') {
    setExporting(format);
    try {
      const params = new URLSearchParams({
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        format
      });
      const res = await fetch(`/api/analytics?${params}`);
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics_${startDate}_${endDate}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  React.useEffect(() => {
    void load();
  }, [startDate, endDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-white/70">
            Advanced analytics dashboard with real-time metrics and export capabilities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <Label htmlFor="start-date" className="text-sm">From:</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-32"
              />
            </div>
            <div className="flex items-center gap-1">
              <Label htmlFor="end-date" className="text-sm">To:</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-32"
              />
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            {loading ? "Loading…" : "Refresh"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportData('csv')}
            disabled={exporting === 'csv'}
          >
            <Download className="w-4 h-4 mr-2" />
            {exporting === 'csv' ? 'Exporting…' : 'CSV'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportData('json')}
            disabled={exporting === 'json'}
          >
            <Download className="w-4 h-4 mr-2" />
            {exporting === 'json' ? 'Exporting…' : 'JSON'}
          </Button>
        </div>
      </div>

      {error ? <div className="text-sm text-red-300">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-6">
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
            <CardDescription>Input + Output</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{data?.totalTokens ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Input tokens</CardTitle>
            <CardDescription>Prompt tokens</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{data?.totalInputTokens ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Output tokens</CardTitle>
            <CardDescription>Response tokens</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{data?.totalOutputTokens ?? "—"}</CardContent>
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

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
            <CardDescription>Success rates and cache hits</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm">Success Rate:</span>
              <span className="font-semibold">{data ? `${Math.round(data.successRate * 100)}%` : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Cache Hit Rate:</span>
              <span className="font-semibold">{data ? `${Math.round(data.cacheHitRate * 100)}%` : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm">Avg Response Time:</span>
              <span className="font-semibold">{data?.responseTimeStats?.avg ? `${Math.round(data.responseTimeStats.avg)}ms` : "—"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Provider Usage</CardTitle>
            <CardDescription>AI provider distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <ComplexityPills usage={data?.providerUsage ?? {}} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Error Analysis</CardTitle>
            <CardDescription>Fallback reasons</CardDescription>
          </CardHeader>
          <CardContent>
            {Object.keys(data?.fallbackUsage ?? {}).length > 0 ? (
              <ComplexityPills usage={data?.fallbackUsage ?? {}} />
            ) : (
              <div className="text-sm text-white/60">No errors in selected period</div>
            )}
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

