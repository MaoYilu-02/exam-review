import fs from "fs/promises";
import path from "path";
import { PDFParse } from "pdf-parse";
import { createWorker, type Worker } from "tesseract.js";

export function getUploadDir() {
  return path.join(process.cwd(), "uploads");
}

export async function ensureUploadDir() {
  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export function truncateText(text: string, maxLength = 12000): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "\n\n[内容已截断，仅使用前部分生成题目]";
}

interface ParseResult {
  rawText: string;
  textLength: number;
  ocrImageCount: number;
  ocrPageCount: number;
}

let ocrWorker: Worker | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!ocrWorker) {
    ocrWorker = await createWorker("chi_sim+eng", undefined, {
      logger: () => {},
    });
  }
  return ocrWorker;
}

async function ocrImageBuffer(buffer: Uint8Array): Promise<string> {
  const worker = await getOcrWorker();
  const { data } = await worker.recognize(Buffer.from(buffer));
  return data.text.trim();
}

export async function parsePdfFull(filePath: string): Promise<ParseResult> {
  const buffer = await fs.readFile(filePath);
  const parser = new PDFParse({ data: buffer });

  try {
    const textResult = await parser.getText({ pageJoiner: "\n\n" });
    const embeddedText = textResult.text.trim();

    const sections: string[] = [];
    if (embeddedText) {
      sections.push(embeddedText);
    }

    let ocrImageCount = 0;
    let ocrPageCount = 0;

    // OCR embedded images in PDF
    const imageResult = await parser.getImage({
      imageThreshold: 80,
      imageBuffer: true,
      imageDataUrl: false,
    });

    for (const page of imageResult.pages) {
      for (const img of page.images) {
        if (img.width < 80 || img.height < 80) continue;
        try {
          const ocrText = await ocrImageBuffer(img.data);
          if (ocrText) {
            ocrImageCount++;
            sections.push(
              `\n[图片 OCR - 第${page.pageNumber}页]\n${ocrText}`
            );
          }
        } catch {
          // skip failed image OCR
        }
      }
    }

    // For scanned PDFs with little/no text layer, OCR full page renders
    const pageCount = textResult.total || 1;
    const avgTextPerPage = embeddedText.length / pageCount;
    if (avgTextPerPage < 50) {
      const screenshots = await parser.getScreenshot({
        scale: 1.5,
        imageBuffer: true,
        imageDataUrl: false,
      });

      for (const shot of screenshots.pages) {
        try {
          const ocrText = await ocrImageBuffer(shot.data);
          if (ocrText) {
            ocrPageCount++;
            sections.push(
              `\n[页面 OCR - 第${shot.pageNumber}页]\n${ocrText}`
            );
          }
        } catch {
          // skip failed page OCR
        }
      }
    }

    const rawText = sections.join("\n").trim();

    return {
      rawText,
      textLength: embeddedText.length,
      ocrImageCount,
      ocrPageCount,
    };
  } finally {
    await parser.destroy();
  }
}

/** @deprecated use parsePdfFull */
export async function extractPdfText(filePath: string): Promise<string> {
  const result = await parsePdfFull(filePath);
  return result.rawText;
}

export async function terminateOcrWorker() {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }
}
