import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonField } from "@/lib/types";
import { isDue, formatNextReview } from "@/lib/review";
import { getCurrentUserId } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const materialId = searchParams.get("materialId");
  const userId = await getCurrentUserId();
  const scope = searchParams.get("scope"); // "due" | "mastered" | undefined(全部错题)

  const where: {
    userId: string;
    wrongCount?: { gt: number };
    mastered?: boolean;
    question?: { materialId: string };
  } = {
    userId,
    wrongCount: { gt: 0 },
    ...(materialId ? { question: { materialId } } : {}),
  };

  if (scope === "mastered") {
    where.mastered = true;
  } else if (scope === "due") {
    where.mastered = false;
  }

  const records = await prisma.reviewRecord.findMany({
    where,
    include: {
      question: {
        include: {
          material: { select: { id: true, title: true } },
          knowledgePoint: { select: { name: true } },
        },
      },
    },
    orderBy: { nextReviewTime: "asc" },
  });

  const items = records.map((r) => ({
    id: r.id,
    userId: r.userId,
    questionId: r.questionId,
    correctCount: r.correctCount,
    wrongCount: r.wrongCount,
    nextReviewTime: formatNextReview(r.nextReviewTime),
    mastered: r.mastered,
    due: isDue(r.nextReviewTime),
    question: {
      id: r.question.id,
      type: r.question.type,
      question: r.question.question,
      options: parseJsonField<string[]>(r.question.options_json, []),
      answer: parseJsonField<string | string[]>(r.question.answer, ""),
      analysis: r.question.analysis,
      knowledge_point: r.question.knowledge_point,
      material: r.question.material,
      knowledgePoint: r.question.knowledgePoint?.name,
    },
  }));

  // 汇总统计
  const stats = {
    total: records.length,
    due: records.filter((r) => isDue(r.nextReviewTime) && !r.mastered).length,
    mastered: records.filter((r) => r.mastered).length,
    learning: records.filter((r) => !r.mastered).length,
  };

  return NextResponse.json({ items, stats });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const questionId = searchParams.get("questionId");
  const userId = await getCurrentUserId();

  if (!questionId) {
    return NextResponse.json({ error: "缺少 questionId" }, { status: 400 });
  }

  await prisma.reviewRecord.deleteMany({
    where: { userId, questionId },
  });
  return NextResponse.json({ success: true });
}
