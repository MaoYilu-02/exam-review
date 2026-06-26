import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonField } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;

  const material = await prisma.material.findUnique({
    where: { id },
    include: {
      knowledgePoints: { orderBy: { createdAt: "asc" } },
      questions: { orderBy: { createdAt: "asc" } },
      _count: { select: { questions: true } },
    },
  });

  if (!material) {
    return NextResponse.json({ error: "课件不存在" }, { status: 404 });
  }

  const questions = material.questions.map((q) => ({
    ...q,
    options: parseJsonField<string[]>(q.options_json, []),
    answer: parseJsonField<string | string[]>(q.answer, ""),
  }));

  return NextResponse.json({ material: { ...material, questions } });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;

  const material = await prisma.material.findUnique({ where: { id } });
  if (!material) {
    return NextResponse.json({ error: "课件不存在" }, { status: 404 });
  }

  try {
    const fs = await import("fs/promises");
    await fs.unlink(material.filePath).catch(() => {});
  } catch {
    /* ignore */
  }

  await prisma.material.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
