import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractPdfText } from "@/lib/pdf";
import { extractKnowledgePoints, generateQuestionsFromContent } from "@/lib/ai";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;

  const material = await prisma.material.findUnique({ where: { id } });
  if (!material) {
    return NextResponse.json({ error: "课件不存在" }, { status: 404 });
  }

  try {
    await prisma.material.update({
      where: { id },
      data: { status: "parsing", errorMsg: null },
    });

    const content = await extractPdfText(material.filePath);

    if (!content || content.length < 20) {
      await prisma.material.update({
        where: { id },
        data: {
          status: "error",
          errorMsg: "PDF 内容为空或无法解析，请确认文件包含可提取的文字",
        },
      });
      return NextResponse.json({ error: "PDF 内容为空" }, { status: 400 });
    }

    const knowledgePoints = await extractKnowledgePoints(content);

    await prisma.knowledgePoint.deleteMany({ where: { materialId: id } });
    const createdKps = await Promise.all(
      knowledgePoints.map((kp) =>
        prisma.knowledgePoint.create({
          data: {
            materialId: id,
            name: kp.name,
            description: kp.description,
          },
        })
      )
    );

    await prisma.material.update({
      where: { id },
      data: { content, status: "generating" },
    });

    const generated = await generateQuestionsFromContent(content, knowledgePoints);

    await prisma.question.deleteMany({ where: { materialId: id } });

    const kpMap = new Map(createdKps.map((kp) => [kp.name, kp.id]));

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
      content: content.slice(0, 500) + (content.length > 500 ? "..." : ""),
      knowledgePoints: createdKps,
      questionCount: questions.length,
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message === "NO_AI_KEY"
        ? "未配置 OPENAI_API_KEY，将使用演示模式生成示例知识点和题目"
        : error instanceof Error
          ? error.message
          : "解析失败";

    if (error instanceof Error && error.message === "NO_AI_KEY") {
      try {
        const content = await extractPdfText(material.filePath);
        const knowledgePoints = await extractKnowledgePoints(content);

        await prisma.knowledgePoint.deleteMany({ where: { materialId: id } });
        const createdKps = await Promise.all(
          knowledgePoints.map((kp) =>
            prisma.knowledgePoint.create({
              data: { materialId: id, name: kp.name, description: kp.description },
            })
          )
        );

        const generated = await generateQuestionsFromContent(content, knowledgePoints);

        await prisma.question.deleteMany({ where: { materialId: id } });
        const kpMap = new Map(createdKps.map((kp) => [kp.name, kp.id]));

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
          data: { content, status: "ready" },
        });

        return NextResponse.json({
          content: content.slice(0, 500) + "...",
          knowledgePoints: createdKps,
          questionCount: questions.length,
          demo: true,
        });
      } catch (inner) {
        console.error(inner);
      }
    }

    await prisma.material.update({
      where: { id },
      data: { status: "error", errorMsg: message },
    });

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
