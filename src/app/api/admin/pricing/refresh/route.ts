import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

// Official pricing snapshot from provider pages (USD / 1M tokens).
const OFFICIAL_SNAPSHOT = {
  GPT_4O: { input: 2.5, output: 10.0 },
  LLAMA_3: { input: 0.59, output: 0.79 },
  PHI_3_MINI: { input: 0.05, output: 0.08 },
};

export async function POST() {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json(
      { error: admin.reason === "unauthorized" ? "Unauthorized" : "Forbidden" },
      { status: admin.reason === "unauthorized" ? 401 : 403 },
    );
  }

  const updated = await prisma.appConfig.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      gpt4oInputPer1m: OFFICIAL_SNAPSHOT.GPT_4O.input,
      gpt4oOutputPer1m: OFFICIAL_SNAPSHOT.GPT_4O.output,
      llama3InputPer1m: OFFICIAL_SNAPSHOT.LLAMA_3.input,
      llama3OutputPer1m: OFFICIAL_SNAPSHOT.LLAMA_3.output,
      phi3InputPer1m: OFFICIAL_SNAPSHOT.PHI_3_MINI.input,
      phi3OutputPer1m: OFFICIAL_SNAPSHOT.PHI_3_MINI.output,
    },
    update: {
      gpt4oInputPer1m: OFFICIAL_SNAPSHOT.GPT_4O.input,
      gpt4oOutputPer1m: OFFICIAL_SNAPSHOT.GPT_4O.output,
      llama3InputPer1m: OFFICIAL_SNAPSHOT.LLAMA_3.input,
      llama3OutputPer1m: OFFICIAL_SNAPSHOT.LLAMA_3.output,
      phi3InputPer1m: OFFICIAL_SNAPSHOT.PHI_3_MINI.input,
      phi3OutputPer1m: OFFICIAL_SNAPSHOT.PHI_3_MINI.output,
    },
  });

  return NextResponse.json({
    ok: true,
    updatedAt: updated.updatedAt,
    snapshot: OFFICIAL_SNAPSHOT,
  });
}

