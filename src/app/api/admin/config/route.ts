import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

const PatchSchema = z.object({
  abTestEnabled: z.boolean().optional(),
  abWeightCostAware: z.number().int().min(0).max(100).optional(),
  abWeightAlwaysGpt4o: z.number().int().min(0).max(100).optional(),
  abWeightConservative: z.number().int().min(0).max(100).optional(),
  rateLimitPerMinute: z.number().int().min(1).max(10_000).optional(),
  cacheTtlMs: z.number().int().min(0).max(3_600_000).optional(),
  defaultMonthlyBudgetUsd: z.number().min(0).max(10_000).optional(),
  defaultMonthlyTokenLimit: z.number().int().min(0).max(1_000_000_000).optional(),
  gpt4oInputPer1m: z.number().min(0).max(1_000_000).optional(),
  gpt4oOutputPer1m: z.number().min(0).max(1_000_000).optional(),
  llama3InputPer1m: z.number().min(0).max(1_000_000).optional(),
  llama3OutputPer1m: z.number().min(0).max(1_000_000).optional(),
  phi3InputPer1m: z.number().min(0).max(1_000_000).optional(),
  phi3OutputPer1m: z.number().min(0).max(1_000_000).optional(),
  slackWebhookUrl: z.string().url().nullable().optional(),
  dailySpendAlertUsd: z.number().min(0).max(1_000_000).nullable().optional(),
  fallbackRateAlertPercent: z.number().int().min(0).max(100).nullable().optional(),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json(
      { error: admin.reason === "unauthorized" ? "Unauthorized" : "Forbidden" },
      { status: admin.reason === "unauthorized" ? 401 : 403 },
    );
  }

  const row = await prisma.appConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });

  return NextResponse.json({
    config: {
      ...row,
      defaultMonthlyBudgetUsd: Number(row.defaultMonthlyBudgetUsd),
      dailySpendAlertUsd: row.dailySpendAlertUsd != null ? Number(row.dailySpendAlertUsd) : null,
      gpt4oInputPer1m: Number(row.gpt4oInputPer1m),
      gpt4oOutputPer1m: Number(row.gpt4oOutputPer1m),
      llama3InputPer1m: Number(row.llama3InputPer1m),
      llama3OutputPer1m: Number(row.llama3OutputPer1m),
      phi3InputPer1m: Number(row.phi3InputPer1m),
      phi3OutputPer1m: Number(row.phi3OutputPer1m),
    },
  });
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json(
      { error: admin.reason === "unauthorized" ? "Unauthorized" : "Forbidden" },
      { status: admin.reason === "unauthorized" ? 401 : 403 },
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const updated = await prisma.appConfig.update({
    where: { id: "singleton" },
    data: {
      ...parsed.data,
      defaultMonthlyBudgetUsd:
        parsed.data.defaultMonthlyBudgetUsd === undefined ? undefined : parsed.data.defaultMonthlyBudgetUsd,
      dailySpendAlertUsd:
        parsed.data.dailySpendAlertUsd === undefined ? undefined : parsed.data.dailySpendAlertUsd,
    },
  });

  return NextResponse.json({
    config: {
      ...updated,
      defaultMonthlyBudgetUsd: Number(updated.defaultMonthlyBudgetUsd),
      dailySpendAlertUsd: updated.dailySpendAlertUsd != null ? Number(updated.dailySpendAlertUsd) : null,
      gpt4oInputPer1m: Number(updated.gpt4oInputPer1m),
      gpt4oOutputPer1m: Number(updated.gpt4oOutputPer1m),
      llama3InputPer1m: Number(updated.llama3InputPer1m),
      llama3OutputPer1m: Number(updated.llama3OutputPer1m),
      phi3InputPer1m: Number(updated.phi3InputPer1m),
      phi3OutputPer1m: Number(updated.phi3OutputPer1m),
    },
  });
}

