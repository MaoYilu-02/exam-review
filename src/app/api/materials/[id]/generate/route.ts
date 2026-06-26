import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateQuestionsFromContent } from "@/lib/ai";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;

  const material = await prisma.material.findUnique({
    where: { id },
    include: { knowledgePoints: true },
  });

  if (!material) {
    return NextResponse.json({ error: "课件不存在" }, { status: 404 });
  }

  if (!material.content) {
    return NextResponse.json({ error: "请先解析课件" }, { status: 400 });
  }

  try {
    await prisma.material.update({
      where: { id },
      data: { status: "generating", errorMsg: null },
    });

    const generated = await generateQuestionsFromContent(
      material.content,
      material.knowledgePoints.map((kp) => ({
        name: kp.name,
        description: kp.description,
      }))
    );

    await prisma.question.deleteMany({ where: { materialId: id } });

    const kpMap = new Map(material.knowledgePoints.map((kp) => [kp.name, kp.id]));

    const questions = await Promise.all(
      generated.map((q) =>
        prisma.question.create({
          data: {
            materialId: id,
            knowledgePointId: kpMap.get(q.knowledge_point) ?? null,
            type: q.type,
            question: q.question,
            options_json: JSON.stringify(q.options),
            answer: JSON.stringify(q.answer),
            analysis: q.analysis,
            knowledge_point: q.knowledge_point,
          },
        })
      )
    );

    await prisma.material.update({
      where: { id },
      data: { status: "ready" },
    });

    return NextResponse.json({
      count: questions.length,
      demo: !process.env.OPENAI_API_KEY,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "生成题目失败";

    await prisma.material.update({
      where: { id },
      data: { status: "error", errorMsg: message },
    });

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
