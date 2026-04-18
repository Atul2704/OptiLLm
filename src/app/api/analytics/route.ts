import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { estimateCostUsd } from "@/lib/costCalculator";
import { getCurrentUser } from "@/lib/auth";

function toDayKey(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateRange(searchParams: URLSearchParams) {
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const end = endDate ? new Date(endDate) : new Date();

  // Ensure valid dates
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() };
  }

  return { start, end };
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const { start, end } = parseDateRange(searchParams);
  const format = searchParams.get("format");

  const totalPrompts = await prisma.prompt.count({
    where: {
      userId: user.id,
      createdAt: { gte: start, lte: end }
    }
  });

  const recent = await prisma.prompt.findMany({
    where: {
      userId: user.id,
      createdAt: { gte: start, lte: end }
    },
    orderBy: { createdAt: "desc" },
    take: 10000, // Increased for better analytics
    select: {
      createdAt: true,
      modelUsed: true,
      complexity: true,
      tokens: true,
      inputTokens: true,
      outputTokens: true,
      estimatedCost: true,
      provider: true,
      rawModel: true,
      strategy: true,
      confidence: true,
      cacheHit: true,
      fallbackReason: true,
    },
  });

  const modelUsage: Record<string, number> = {};
  const modelTokens: Record<string, number> = {};
  const modelCostUsd: Record<string, number> = {};
  const providerUsage: Record<string, number> = {};
  const complexityUsage: Record<string, number> = {};
  const strategyUsage: Record<string, number> = {};
  const fallbackUsage: Record<string, number> = {};
  const responseTimeStats: { total: number; count: number; avg: number } = { total: 0, count: 0, avg: 0 };
  let cacheHits = 0;
  let totalTokens = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalActualCostUsd = 0;
  let totalGpt4oCostUsd = 0;
  let successCount = 0;
  let errorCount = 0;

  const days: Record<string, {
    day: string;
    actual: number;
    gpt4o: number;
    savings: number;
    prompts: number;
    tokens: number;
    avgResponseTime: number;
  }> = {};

  for (const p of recent) {
    modelUsage[p.modelUsed] = (modelUsage[p.modelUsed] ?? 0) + 1;
    complexityUsage[p.complexity] = (complexityUsage[p.complexity] ?? 0) + 1;
    strategyUsage[p.strategy] = (strategyUsage[p.strategy] ?? 0) + 1;
    if (p.provider) providerUsage[p.provider] = (providerUsage[p.provider] ?? 0) + 1;
    if (p.cacheHit) cacheHits += 1;
    if (p.fallbackReason) {
      fallbackUsage[p.fallbackReason] = (fallbackUsage[p.fallbackReason] ?? 0) + 1;
      errorCount += 1;
    } else {
      successCount += 1;
    }

    totalTokens += p.tokens;
    totalInputTokens += p.inputTokens || 0;
    totalOutputTokens += p.outputTokens || 0;
    const actual = Number(p.estimatedCost);
    modelTokens[p.modelUsed] = (modelTokens[p.modelUsed] ?? 0) + p.tokens;
    modelCostUsd[p.modelUsed] = (modelCostUsd[p.modelUsed] ?? 0) + actual;
    const gpt4o = estimateCostUsd("GPT_4O", p.tokens);

    totalActualCostUsd += actual;
    totalGpt4oCostUsd += gpt4o;

    const day = toDayKey(p.createdAt);
    const bucket = (days[day] ??= {
      day,
      actual: 0,
      gpt4o: 0,
      savings: 0,
      prompts: 0,
      tokens: 0,
      avgResponseTime: 0
    });
    bucket.actual += actual;
    bucket.gpt4o += gpt4o;
    bucket.savings += Math.max(0, gpt4o - actual);
    bucket.prompts += 1;
    bucket.tokens += p.tokens;
  }

  const totalSavingsUsd = Math.max(0, totalGpt4oCostUsd - totalActualCostUsd);
  const totalSavingsPercent = totalGpt4oCostUsd > 0 ? (totalSavingsUsd / totalGpt4oCostUsd) * 100 : 0;
  const cacheHitRate = recent.length ? cacheHits / recent.length : 0;
  const successRate = recent.length ? successCount / recent.length : 0;

  const savingsSeries = Object.values(days).sort((a, b) => a.day.localeCompare(b.day));

  const analyticsData = {
    totalPrompts,
    totalTokens,
    totalInputTokens,
    totalOutputTokens,
    modelUsage,
    modelTokens,
    modelCostUsd,
    providerUsage,
    complexityUsage,
    strategyUsage,
    fallbackUsage,
    cacheHitRate,
    successRate,
    responseTimeStats,
    totalActualCostUsd,
    totalGpt4oCostUsd,
    totalSavingsUsd,
    totalSavingsPercent,
    savingsSeries,
    dateRange: { start: start.toISOString(), end: end.toISOString() }
  };

  // Handle export formats
  if (format === "csv") {
    const csvHeaders = [
      "Date",
      "Prompts",
      "Tokens",
      "Actual Cost",
      "GPT-4o Cost",
      "Savings",
      "Savings %"
    ].join(",");

    const csvRows = savingsSeries.map(day =>
      [
        day.day,
        day.prompts,
        day.tokens,
        day.actual.toFixed(6),
        day.gpt4o.toFixed(6),
        day.savings.toFixed(6),
        ((day.savings / day.gpt4o) * 100).toFixed(2)
      ].join(",")
    );

    const csvContent = [csvHeaders, ...csvRows].join("\n");

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="analytics_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.csv"`
      }
    });
  }

  if (format === "json") {
    return new NextResponse(JSON.stringify(analyticsData, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="analytics_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json"`
      }
    });
  }

  return NextResponse.json(analyticsData);
}

