"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatUsd } from "@/lib/costCalculator";

type HealthResponse = {
  status: string;
  at: string;
  providers: { model: string; failures: number; circuitOpen: boolean; retryAt: number | null; configured: boolean }[];
};

type Analytics = {
  totalPrompts: number;
  totalTokens: number;
  modelUsage: Record<string, number>;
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

type TopUser = { email: string; tokens: number; costUsd: number; prompts: number };

export default function AdminOverviewPage() {
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [analytics, setAnalytics] = React.useState<Analytics | null>(null);
  const [topUsers, setTopUsers] = React.useState<TopUser[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [h, a, t] = await Promise.all([
        fetch("/api/health", { cache: "no-store" }),
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/admin/top-users", { cache: "no-store" }),
      ]);
      const hj = await h.json();
      if (!h.ok) throw new Error(hj?.error || "Failed to load health");
      const aj = await a.json();
      if (!a.ok) throw new Error(aj?.error || "Failed to load analytics");
      const tj = await t.json();
      if (!t.ok) throw new Error(tj?.error || "Failed to load top users");

      setHealth(hj as HealthResponse);
      setAnalytics(aj as Analytics);
      setTopUsers((tj?.users ?? []) as TopUser[]);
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
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin overview</h1>
          <p className="mt-1 text-sm text-white/70">Health, costs, and top users.</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {error ? <div className="text-sm text-red-300">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Total prompts</CardTitle>
            <CardDescription>Current user scope</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{analytics?.totalPrompts ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actual cost</CardTitle>
            <CardDescription>Routed</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {analytics ? formatUsd(analytics.totalActualCostUsd) : "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Savings</CardTitle>
            <CardDescription>Vs GPT‑4o</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {analytics ? formatUsd(analytics.totalSavingsUsd) : "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cache hit rate</CardTitle>
            <CardDescription>Recent requests</CardDescription>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {analytics ? `${Math.round((analytics.cacheHitRate ?? 0) * 100)}%` : "—"}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Provider health</CardTitle>
            <CardDescription>Circuit breaker status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(health?.providers ?? []).map((p) => (
              <div key={p.model} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{p.model}</div>
                  <div className="text-white/60">{p.configured ? "configured" : "not configured"}</div>
                </div>
                <div className="mt-1 text-xs text-white/60">
                  failures: {p.failures} • circuit: {p.circuitOpen ? "open" : "closed"}
                </div>
              </div>
            ))}
            {!loading && !health ? <div className="text-white/60">No health data.</div> : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Top users</CardTitle>
            <CardDescription>By estimated cost (recent)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {topUsers.map((u) => (
              <div key={u.email} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="font-medium">{u.email}</div>
                  <div className="text-white/70">{formatUsd(u.costUsd)}</div>
                </div>
                <div className="mt-1 text-xs text-white/60">
                  prompts: {u.prompts} • tokens: {u.tokens}
                </div>
              </div>
            ))}
            {!loading && topUsers.length === 0 ? <div className="text-white/60">No user data yet.</div> : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

