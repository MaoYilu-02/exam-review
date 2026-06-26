import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseJsonField } from "@/lib/types";
import { getCurrentUserId } from "@/lib/auth";

// 获取收藏列表
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const materialId = searchParams.get("materialId");
  const userId = await getCurrentUserId();

  const favorites = await prisma.favorite.findMany({
    where: {
      userId,
      ...(materialId ? { question: { materialId } } : {}),
    },
    include: {
      question: {
        include: {
          material: { select: { id: true, title: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const items = favorites.map((f) => ({
    id: f.id,
    userId: f.userId,
    questionId: f.questionId,
    createdAt: f.createdAt,
    question: {
      id: f.question.id,
      type: f.question.type,
      question: f.question.question,
      options: parseJsonField<string[]>(f.question.options_json, []),
      answer: parseJsonField<string | string[]>(f.question.answer, ""),
      analysis: f.question.analysis,
      knowledge_point: f.question.knowledge_point,
      material: f.question.material,
    },
  }));

  return NextResponse.json({ items, total: items.length });
}

// 收藏 / 取消收藏
export async function POST(request: Request) {
  const { questionId } = (await request.json()) as { questionId: string };

  if (!questionId) {
    return NextResponse.json({ error: "缺少 questionId" }, { status: 400 });
  }

  const uid = await getCurrentUserId();

  const existing = await prisma.favorite.findUnique({
    where: { userId_questionId: { userId: uid, questionId } },
  });

  if (existing) {
    await prisma.favorite.delete({
      where: { userId_questionId: { userId: uid, questionId } },
    });
    return NextResponse.json({ favorited: false });
  }

  await prisma.favorite.create({
    data: { userId: uid, questionId },
  });
  return NextResponse.json({ favorited: true });
}

// 检查是否已收藏（批量）
export async function PUT(request: Request) {
  const { questionIds } = (await request.json()) as { questionIds: string[] };

  const uid = await getCurrentUserId();

  const favorites = await prisma.favorite.findMany({
    where: { userId: uid, questionId: { in: questionIds } },
    select: { questionId: true },
  });

  const set = new Set(favorites.map((f) => f.questionId));
  return NextResponse.json({ favoritedIds: [...set] });
}
