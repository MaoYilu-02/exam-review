import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkAnswer, parseJsonField, type QuestionType } from "@/lib/types";
import { getNextReviewTime, MASTER_THRESHOLD, isDue } from "@/lib/review";
import { getCurrentUserId } from "@/lib/auth";

function modeFromParams(onlyFavorites?: boolean, onlyReview?: boolean): string {
  if (onlyReview) return "review";
  if (onlyFavorites) return "favorites";
  return "all";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { materialId, questionIds, onlyFavorites, onlyReview } = body as {
      materialId: string;
      questionIds?: string[];
      onlyFavorites?: boolean;
      onlyReview?: boolean;
    };

    if (!materialId) {
      return NextResponse.json({ error: "缺少 materialId" }, { status: 400 });
    }

    const uid = await getCurrentUserId();
    const mode = modeFromParams(onlyFavorites, onlyReview);

    // 若只刷到期复习题，先查该用户在此 material 下到期且未掌握的题目 ID
    let reviewQuestionIds: string[] | null = null;
    if (onlyReview) {
      const records = await prisma.reviewRecord.findMany({
        where: {
          userId: uid,
          mastered: false,
          question: { materialId },
        },
        select: { questionId: true, nextReviewTime: true },
      });
      reviewQuestionIds = records
        .filter((r) => isDue(r.nextReviewTime))
        .map((r) => r.questionId);
      if (reviewQuestionIds.length === 0) {
        return NextResponse.json({
          sessionId: null,
          questions: [],
          favoritedIds: [],
          message: "暂无到期复习题",
        });
      }
    }

    // 若只刷收藏题，先查该用户在此 material 下的收藏题目 ID
    let favoriteQuestionIds: string[] | null = null;
    if (onlyFavorites) {
      const favs = await prisma.favorite.findMany({
        where: {
          userId: uid,
          question: { materialId },
        },
        select: { questionId: true },
      });
      favoriteQuestionIds = favs.map((f) => f.questionId);
      if (favoriteQuestionIds.length === 0) {
        return NextResponse.json({
          sessionId: null,
          questions: [],
          favoritedIds: [],
          message: "暂无收藏题目",
        });
      }
    }

    const where =
      questionIds?.length
        ? { materialId, id: { in: questionIds } }
        : reviewQuestionIds
          ? { materialId, id: { in: reviewQuestionIds } }
          : favoriteQuestionIds
            ? { materialId, id: { in: favoriteQuestionIds } }
            : { materialId };

    const questions = await prisma.question.findMany({
      where,
      orderBy: { createdAt: "asc" },
    });

    // ===== 恢复未完成会话 =====
    // 同一用户、同一课件、同一模式、未完成的会话，直接复用
    // 匿名用户 uid 为 "anonymous"，其 session 的 userId 为 null
    const existing = await prisma.quizSession.findFirst({
      where: {
        materialId,
        userId: uid === "anonymous" ? null : uid,
        mode,
        completed: false,
      },
      orderBy: { createdAt: "desc" },
      include: {
        answers: {
          select: { questionId: true, isCorrect: true, userAnswer: true },
        },
      },
    });

    // 已答题目数与 session.totalCount 一致说明已完成，不应恢复
    if (existing && existing.answers.length < existing.totalCount) {
      // 已答题目 id 集合，前端用于跳过已答的题
      const answeredMap = new Map(
        existing.answers.map((a) => [a.questionId, a])
      );

      // 恢复进度：currentIndex 指向下一道未答的题
      // 保险起见，取 max(existing.currentIndex, 已答数量)
      const restoredIndex = Math.min(
        Math.max(existing.currentIndex, existing.answers.length),
        questions.length - 1
      );

      const safeQuestions = questions.map((q) => ({
        id: q.id,
        type: q.type,
        question: q.question,
        options: parseJsonField<string[]>(q.options_json, []),
        knowledge_point: q.knowledge_point,
      }));

      const favorites = await prisma.favorite.findMany({
        where: {
          userId: uid,
          questionId: { in: questions.map((q) => q.id) },
        },
        select: { questionId: true },
      });
      const favoritedIds = new Set(favorites.map((f) => f.questionId));

      return NextResponse.json({
        sessionId: existing.id,
        questions: safeQuestions,
        favoritedIds: [...favoritedIds],
        currentIndex: restoredIndex,
        correctCount: existing.correctCount,
        wrongCount: existing.wrongCount,
        answeredIds: [...answeredMap.keys()],
        resumed: true,
      });
    }

    // ===== 创建新会话 =====
    // userId 为可选字段；未登录用户 uid 为 "anonymous"，不写入 userId 以免外键约束失败
    const session = await prisma.quizSession.create({
      data: {
        materialId,
        userId: uid === "anonymous" ? null : uid,
        totalCount: questions.length,
        mode,
      },
    });

    const safeQuestions = questions.map((q) => ({
      id: q.id,
      type: q.type,
      question: q.question,
      options: parseJsonField<string[]>(q.options_json, []),
      knowledge_point: q.knowledge_point,
    }));

    // 查询当前用户已收藏的题目
    const favorites = await prisma.favorite.findMany({
      where: {
        userId: uid,
        questionId: { in: questions.map((q) => q.id) },
      },
      select: { questionId: true },
    });
    const favoritedIds = new Set(favorites.map((f) => f.questionId));

    return NextResponse.json({
      sessionId: session.id,
      questions: safeQuestions,
      favoritedIds: [...favoritedIds],
      currentIndex: 0,
      correctCount: 0,
      wrongCount: 0,
      answeredIds: [],
      resumed: false,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "创建刷题会话失败" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { sessionId, questionId, userAnswer } = body as {
      sessionId: string;
      questionId: string;
      userAnswer: string | string[];
    };

    const [session, question] = await Promise.all([
      prisma.quizSession.findUnique({ where: { id: sessionId } }),
      prisma.question.findUnique({ where: { id: questionId } }),
    ]);

    if (!session || !question) {
      return NextResponse.json({ error: "会话或题目不存在" }, { status: 404 });
    }

    const uid = await getCurrentUserId();
    const correctAnswer = parseJsonField<string | string[]>(question.answer, "");
    const isCorrect = checkAnswer(
      question.type as QuestionType,
      correctAnswer,
      userAnswer
    );

    await prisma.quizAnswer.create({
      data: {
        sessionId,
        questionId,
        userAnswer: JSON.stringify(userAnswer),
        isCorrect,
      },
    });

    // 找到刚答的题在 session 题序中的位置，更新 currentIndex 指向下一题
    // session.questions 通过 totalCount 顺序推断，这里用当前题目位置 +1
    const answeredCount = await prisma.quizAnswer.count({ where: { sessionId } });
    const newIndex = Math.min(answeredCount, session.totalCount);

    if (isCorrect) {
      await prisma.quizSession.update({
        where: { id: sessionId },
        data: {
          correctCount: { increment: 1 },
          currentIndex: newIndex,
        },
      });
    } else {
      await prisma.quizSession.update({
        where: { id: sessionId },
        data: {
          wrongCount: { increment: 1 },
          currentIndex: newIndex,
        },
      });
    }

    // ===== 间隔重复复习机制 =====
    // 匿名用户无 User 关联，跳过复习记录（避免外键约束失败）
    if (uid !== "anonymous") {
      const existing = await prisma.reviewRecord.findUnique({
        where: { userId_questionId: { userId: uid, questionId } },
      });

      if (isCorrect) {
        // 答对：仅当存在复习记录且未掌握时，累加 correctCount
        if (existing && !existing.mastered) {
          const newCorrect = existing.correctCount + 1;
          const mastered = newCorrect >= MASTER_THRESHOLD;
          await prisma.reviewRecord.update({
            where: { id: existing.id },
            data: {
              correctCount: newCorrect,
              mastered,
              // 掌握后不再安排复习
              nextReviewTime: mastered ? null : existing.nextReviewTime,
            },
          });
        }
      } else {
        // 答错：重置 correctCount，wrongCount +1，按错误次数调度下次复习
        const newWrong = (existing?.wrongCount ?? 0) + 1;
        if (existing) {
          await prisma.reviewRecord.update({
            where: { id: existing.id },
            data: {
              wrongCount: newWrong,
              correctCount: 0,
              mastered: false,
              nextReviewTime: getNextReviewTime(newWrong),
            },
          });
        } else {
          await prisma.reviewRecord.create({
            data: {
              userId: uid,
              questionId,
              wrongCount: 1,
              correctCount: 0,
              mastered: false,
              nextReviewTime: getNextReviewTime(1),
            },
          });
        }
      }
    } // end if (uid !== "anonymous")

    return NextResponse.json({
      isCorrect,
      correctAnswer,
      analysis: question.analysis,
      knowledge_point: question.knowledge_point,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "提交答案失败" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { sessionId } = (await request.json()) as { sessionId: string };

    const session = await prisma.quizSession.update({
      where: { id: sessionId },
      data: { completed: true, finishedAt: new Date() },
    });

    return NextResponse.json({ session });
  } catch (error) {
    return NextResponse.json({ error: "结束会话失败" }, { status: 500 });
  }
}
