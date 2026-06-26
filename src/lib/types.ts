export type QuestionType = "single_choice" | "multiple_choice" | "true_false" | "short_answer";

export interface GeneratedQuestion {
  question: string;
  type: QuestionType;
  options: string[];
  answer: string | string[];
  analysis: string;
  knowledge_point: string;
}

export interface ParsedKnowledgePoint {
  name: string;
  description: string;
}

export interface MaterialSummary {
  knowledgePoints: ParsedKnowledgePoint[];
  questions: GeneratedQuestion[];
}

export function parseJsonField<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function normalizeAnswer(answer: string | string[]): string[] {
  return Array.isArray(answer) ? answer.map(String) : [String(answer)];
}

export function checkAnswer(
  type: QuestionType,
  correctAnswer: string | string[],
  userAnswer: string | string[]
): boolean {
  const correct = normalizeAnswer(correctAnswer).map((a) => a.trim().toLowerCase());
  const user = normalizeAnswer(userAnswer).map((a) => a.trim().toLowerCase());

  if (type === "multiple_choice") {
    if (correct.length !== user.length) return false;
    const sortedCorrect = [...correct].sort();
    const sortedUser = [...user].sort();
    return sortedCorrect.every((v, i) => v === sortedUser[i]);
  }

  if (type === "short_answer") {
    const keywords = correct[0]?.split(/[,，;；|]/).map((k) => k.trim().toLowerCase()) ?? [];
    const userText = user.join(" ").toLowerCase();
    return keywords.some((kw) => kw && userText.includes(kw));
  }

  return correct[0] === user[0];
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: "单选题",
  multiple_choice: "多选题",
  true_false: "判断题",
  short_answer: "简答题",
};

export const QUESTION_TYPE_RATIO: Record<QuestionType, number> = {
  single_choice: 0.5,
  true_false: 0.2,
  multiple_choice: 0.2,
  short_answer: 0.1,
};

export function distributeByRatio(total: number): Record<QuestionType, number> {
  const types: QuestionType[] = ["single_choice", "true_false", "multiple_choice", "short_answer"];
  const distribution: Record<QuestionType, number> = {
    single_choice: 0,
    true_false: 0,
    multiple_choice: 0,
    short_answer: 0,
  };

  if (total <= 0) return distribution;

  let assigned = 0;
  for (const t of types) {
    distribution[t] = Math.max(1, Math.round(total * QUESTION_TYPE_RATIO[t]));
    assigned += distribution[t];
  }

  let diff = assigned - total;
  const ordered: QuestionType[] = ["short_answer", "true_false", "multiple_choice", "single_choice"];
  let idx = 0;
  while (diff !== 0 && idx < ordered.length * 2) {
    const t = ordered[idx % ordered.length];
    if (diff > 0 && distribution[t] > 1) {
      distribution[t] -= 1;
      diff -= 1;
    } else if (diff < 0) {
      distribution[t] += 1;
      diff += 1;
    }
    idx += 1;
  }

  return distribution;
}
