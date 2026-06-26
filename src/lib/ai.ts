import OpenAI from "openai";
import type { GeneratedQuestion, ParsedKnowledgePoint, QuestionType } from "./types";
import { distributeByRatio } from "./types";

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
  })
  : null;

const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

async function chatJson<T>(system: string, user: string): Promise<T> {
  if (!openai) {
    throw new Error("NO_AI_KEY");
  }

  const response = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("AI 返回为空");
  return JSON.parse(content) as T;
}

export async function extractKnowledgePoints(
  content: string
): Promise<ParsedKnowledgePoint[]> {
  if (!openai) return mockKnowledgePoints(content);

  const result = await chatJson<{ knowledgePoints: ParsedKnowledgePoint[] }>(
    `你是大学课程助教。从课件文本中提取核心知识点。
返回 JSON: { "knowledgePoints": [{ "name": "知识点名称", "description": "简要说明" }] }
要求：提取 5-10 个知识点，名称简洁，描述 1-2 句。`,
    content.slice(0, 8000)
  );

  return result.knowledgePoints ?? [];
}

// 按段落累积切分，尽量在段落边界断开，避免把一道完整题目切成两半
function chunkTextByParagraph(text: string, maxChunkSize = 3000): string[] {
  if (!text) return [];
  // 先按换行切段落
  const paragraphs = text.split(/\n+/);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;

    // 单段超长（无换行的长文本），按 maxChunkSize 硬切
    if (p.length > maxChunkSize) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let i = 0; i < p.length; i += maxChunkSize) {
        chunks.push(p.slice(i, i + maxChunkSize));
      }
      continue;
    }

    // 累积到接近上限就断开
    if (current.length + p.length + 1 > maxChunkSize) {
      if (current) chunks.push(current);
      current = p;
    } else {
      current = current ? `${current}\n${p}` : p;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function generateQuestionsFromContent(
  content: string,
  knowledgePoints: ParsedKnowledgePoint[]
): Promise<GeneratedQuestion[]> {
  const chunks = chunkTextByParagraph(content, 3000);

  if (!openai) {
    return mockQuestions(content, knowledgePoints, chunks.length);
  }

  const allQuestions: GeneratedQuestion[] = [];
  let questionIndex = 0;

  for (let i = 0; i < chunks.length; i++) {
    const systemPrompt = `你是题库整理助手。请严格按以下规则处理文本。

【最高原则】严禁编造文本中没有的题目。宁可少提取，绝不可凭空出题。

【处理规则】
1. 若文本中包含现成题目（含题干、选项、答案或解析），必须原样提取这些题目，不得修改题干、选项或答案的内容。
2. 若文本中题目没有明确标注答案，需根据文本内容判断正确答案，并在 analysis 中说明依据，但题干和选项必须与原文一致。
3. 若本段是纯知识点讲解（不含任何完整题目），最多根据讲解内容生成 2 道题，且必须与该段内容直接相关。
4. 若本段没有任何可识别的题目，也非有意义的讲解，返回空数组 { "questions": [] }。
5. 不要为了凑数而编造题目。提取多少道就返回多少道。

【题型说明】
- single_choice (单选题)：原文若有 4 个选项则原样提取；answer 为正确选项的文字内容
- multiple_choice (多选题)：answer 为正确选项文字的数组，例如 ["建立连接", "断开连接"]
- true_false (判断题)：若原文是判断题，options 固定为 ["正确", "错误"]，answer 为 "正确" 或 "错误"
- short_answer (简答题)：options 为空数组 []，answer 为关键词（用逗号分隔）

【字段要求】
每道题必须包含：question, type, options, answer, analysis, knowledge_point
- question: 原文题干，去除题号前缀（如"1."、"（2）"）
- options: 选项文字，去除 "A. " "B. " 等前缀
- analysis: 若原文有解析则提取，否则简要说明答案依据
- knowledge_point: 归类到一个知识点名称

返回 JSON 格式: { "questions": [...] }`;

    const userPrompt = [
      `文本片段 (第 ${i + 1}/${chunks.length} 段，约 ${chunks[i].length} 字):`,
      chunks[i],
    ].join("\n");

    try {
      const result = await chatJson<{ questions: GeneratedQuestion[] }>(
        systemPrompt,
        userPrompt
      );
      const normalized = (result.questions ?? [])
        .map((q) => normalizeQuestion(q, questionIndex++))
        .filter(Boolean) as GeneratedQuestion[];

      allQuestions.push(...normalized);
    } catch (err) {
      // 单段失败跳过，不编造
      console.error(`chunk ${i + 1} 提取失败:`, err);
    }
  }

  return allQuestions;
}

function normalizeQuestion(q: GeneratedQuestion, _index: number): GeneratedQuestion | null {
  if (!q || typeof q !== "object") return null;

  const type = (q.type as QuestionType) || "single_choice";
  let options = Array.isArray(q.options) ? q.options : [];

  if (type === "true_false") {
    options = ["正确", "错误"];
  }

  // 确保选项不带字母前缀
  const cleanOption = (opt: string): string => {
    const s = String(opt).trim();
    // 去除 "A. " "B、" "A:" 等前缀
    const matched = s.match(/^[A-Za-z][.、:\s]+(.*)$/);
    if (matched && matched[1]) return matched[1].trim();
    return s;
  };
  options = options.map(cleanOption);

  let answer = q.answer;
  if (type === "multiple_choice") {
    if (Array.isArray(answer)) {
      answer = answer.map((a) => cleanOption(String(a)));
    } else {
      answer = String(answer || "").split(/[,，;；\n]+/).map(cleanOption).filter(Boolean);
    }
  } else if (Array.isArray(answer)) {
    answer = cleanOption(answer[0] || "");
  } else {
    answer = cleanOption(String(answer || ""));
  }

  const kp = String(q.knowledge_point || "").trim() || "综合";

  return {
    question: String(q.question || "").trim(),
    type,
    options,
    answer: answer as string | string[],
    analysis: String(q.analysis || "暂无解析").trim(),
    knowledge_point: kp,
  };
}

function mockKnowledgePoints(content: string): ParsedKnowledgePoint[] {
  const lines = content
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 8 && l.length < 80)
    .slice(0, 6);

  if (lines.length === 0) {
    return [
      { name: "核心概念", description: "课件中的基础定义与术语" },
      { name: "基本原理", description: "课件阐述的基本原理与机制" },
      { name: "应用场景", description: "知识点的实际应用与案例" },
    ];
  }

  return lines.map((line, i) => ({
    name: line.slice(0, 20).replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, "") || `知识点 ${i + 1} `,
    description: line.slice(0, 100),
  }));
}

function mockQuestionsForChunk(
  chunk: string,
  total: number,
  chunkIndex: number
): GeneratedQuestion[] {
  const snippet = chunk.slice(0, 150).replace(/\s+/g, " ");
  const kp = "核心概念";
  const distribution = distributeByRatio(total);
  const result: GeneratedQuestion[] = [];

  for (let i = 0; i < distribution.single_choice; i++) {
    result.push({
      question: `根据课件第 ${chunkIndex + 1} 段内容，关于「${kp}」的表述，以下哪项最准确？`,
      type: "single_choice",
      options: [
        "与课件核心内容直接相关的正确表述",
        "与主题无关的干扰项",
        "部分正确但不完整的表述",
        "常见误解",
      ],
      answer: "与课件核心内容直接相关的正确表述",
      analysis: `正确答案是第一项。${snippet.slice(0, 80)}...`,
      knowledge_point: kp,
    });
  }
  for (let i = 0; i < distribution.true_false; i++) {
    result.push({
      question: `判断：课件中关于「${kp}」的表述是准确的。`,
      type: "true_false",
      options: ["正确", "错误"],
      answer: "正确",
      analysis: "根据课件内容，该表述正确。",
      knowledge_point: kp,
    });
  }
  for (let i = 0; i < distribution.multiple_choice; i++) {
    result.push({
      question: `关于「${kp}」，以下哪些说法是正确的？（多选）`,
      type: "multiple_choice",
      options: [
        "课件中明确提到的要点",
        "与知识点相关的延伸理解",
        "完全错误的说法",
        "另一个正确要点",
      ],
      answer: ["课件中明确提到的要点", "与知识点相关的延伸理解"],
      analysis: "前两项均符合课件内容，第三项为干扰项。",
      knowledge_point: kp,
    });
  }
  for (let i = 0; i < distribution.short_answer; i++) {
    result.push({
      question: `请简要说明「${kp}」的含义及其在课件中的重要性。`,
      type: "short_answer",
      options: [],
      answer: kp,
      analysis: `应围绕 ${kp} 展开，结合课件中的关键内容进行回答。`,
      knowledge_point: kp,
    });
  }

  return result;
}

function mockQuestions(
  content: string,
  _knowledgePoints: ParsedKnowledgePoint[],
  chunkCount: number
): GeneratedQuestion[] {
  const totalPerChunk = Math.max(5, Math.min(10, Math.ceil(15 / Math.max(1, chunkCount))));
  const chunks = chunkTextByParagraph(content, 1000);
  const result: GeneratedQuestion[] = [];
  for (let i = 0; i < Math.min(chunks.length, 2); i++) {
    result.push(...mockQuestionsForChunk(chunks[i], totalPerChunk, i));
  }
  return result;
}

export function hasAiKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}
