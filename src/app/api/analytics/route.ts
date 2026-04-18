import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { estimateCostUsd } from "@/lib/costCalculator";
import { getCurrentUser } from "@/lib/auth";

function toDayKey(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const totalPrompts = await prisma.prompt.count({ where: { userId: user.id } });
  const recent = await prisma.prompt.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 2000,
    select: {
      createdAt: true,
      modelUsed: true,
      complexity: true,
      tokens: true,
      estimatedCost: true,
      strategy: true,
      cacheHit: true,
      fallbackReason: true,
    },
  });

  const modelUsage: Record<string, number> = {};
  const modelTokens: Record<string, number> = {};
  const modelCostUsd: Record<string, number> = {};
  const complexityUsage: Record<string, number> = {};
  const strategyUsage: Record<string, number> = {};
  const fallbackUsage: Record<string, number> = {};
  let cacheHits = 0;
  let totalTokens = 0;
  let totalActualCostUsd = 0;
  let totalGpt4oCostUsd = 0;

  const days: Record<string, { day: string; actual: number; gpt4o: number; savings: number }> = {};

  for (const p of recent) {
    modelUsage[p.modelUsed] = (modelUsage[p.modelUsed] ?? 0) + 1;
    complexityUsage[p.complexity] = (complexityUsage[p.complexity] ?? 0) + 1;
    strategyUsage[p.strategy] = (strategyUsage[p.strategy] ?? 0) + 1;
    if (p.cacheHit) cacheHits += 1;
    if (p.fallbackReason) fallbackUsage[p.fallbackReason] = (fallbackUsage[p.fallbackReason] ?? 0) + 1;

    totalTokens += p.tokens;
    const actual = Number(p.estimatedCost);
    modelTokens[p.modelUsed] = (modelTokens[p.modelUsed] ?? 0) + p.tokens;
    modelCostUsd[p.modelUsed] = (modelCostUsd[p.modelUsed] ?? 0) + actual;
    const gpt4o = estimateCostUsd("GPT_4O", p.tokens);

    totalActualCostUsd += actual;
    totalGpt4oCostUsd += gpt4o;

    const day = toDayKey(p.createdAt);
    const bucket = (days[day] ??= { day, actual: 0, gpt4o: 0, savings: 0 });
    bucket.actual += actual;
    bucket.gpt4o += gpt4o;
    bucket.savings += Math.max(0, gpt4o - actual);
  }

  const totalSavingsUsd = Math.max(0, totalGpt4oCostUsd - totalActualCostUsd);
  const totalSavingsPercent =
    totalGpt4oCostUsd > 0 ? (totalSavingsUsd / totalGpt4oCostUsd) * 100 : 0;

  const savingsSeries = Object.values(days).sort((a, b) => a.day.localeCompare(b.day));

  return NextResponse.json({
    totalPrompts,
    totalTokens,
    modelUsage,
    modelTokens,
    modelCostUsd,
    complexityUsage,
    strategyUsage,
    fallbackUsage,
    cacheHitRate: recent.length ? cacheHits / recent.length : 0,
    totalActualCostUsd,
    totalGpt4oCostUsd,
    totalSavingsUsd,
    totalSavingsPercent,
    savingsSeries,
  });
}

