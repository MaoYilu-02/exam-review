import clsx from "clsx";
import type { QuestionType } from "@/lib/types";
import { QUESTION_TYPE_LABELS } from "@/lib/types";

const typeColors: Record<QuestionType, string> = {
  single_choice: "bg-blue-100 text-blue-700",
  multiple_choice: "bg-purple-100 text-purple-700",
  true_false: "bg-amber-100 text-amber-700",
  short_answer: "bg-rose-100 text-rose-700",
};

export function TypeBadge({ type }: { type: string }) {
  const t = type as QuestionType;
  return (
    <span
      className={clsx(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
        typeColors[t] || "bg-gray-100 text-gray-700"
      )}
    >
      {QUESTION_TYPE_LABELS[t] || type}
    </span>
  );
}

export function KnowledgePointTag({ kp }: { kp: string }) {
  if (!kp) return null;
  return (
    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
      #{kp}
    </span>
  );
}

export function ProgressBar({ current, total }: { current: number; total: number }) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="w-full">
      <div className="mb-1 flex justify-between text-xs text-gray-500">
        <span>
          进度 {current}/{total}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function LoadingSpinner({ text = "加载中..." }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-500" />
      <p className="text-sm text-gray-500">{text}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/50 px-6 py-16 text-center">
      <p className="text-lg font-semibold text-gray-700">{title}</p>
      <p className="mt-2 max-w-sm text-sm text-gray-500">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
