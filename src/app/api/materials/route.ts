import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/auth";

export async function GET() {
  const userId = await getCurrentUserId();
  const materials = await prisma.material.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { questions: true, knowledgePoints: true } },
    },
  });

  return NextResponse.json({ materials });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const title = (formData.get("title") as string) || "未命名课件";

    if (!file) {
      return NextResponse.json({ error: "请上传 PDF 文件" }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "仅支持 PDF 格式" }, { status: 400 });
    }

    const userId = await getCurrentUserId();
    const { ensureUploadDir } = await import("@/lib/pdf");
    const uploadDir = await ensureUploadDir();
    const fileName = `${Date.now()}-${file.name}`;
    const filePath = `${uploadDir}/${fileName}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const fs = await import("fs/promises");
    await fs.writeFile(filePath, buffer);

    const material = await prisma.material.create({
      data: {
        title,
        fileName: file.name,
        filePath,
        status: "uploaded",
        userId,
      },
    });

    return NextResponse.json({ material });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "上传失败" }, { status: 500 });
  }
}
