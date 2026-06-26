"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  ChevronRight,
  Trophy,
  RotateCcw,
  Home,
  Star,
  ChevronLeft,
} from "lucide-react";
import clsx from "clsx";
import { LoadingSpinner, TypeBadge, KnowledgePointTag } from "@/components/ui";
import type { QuestionType } from "@/lib/types";

interface QuizQuestion {
  id: string;
  type: string;
  question: string;
  options: string[];
  knowledge_point: string;
}

export default function QuizPage() {
  const { materialId } = useParams<{ materialId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const onlyFavorites = searchParams.get("favorites") === "true";
  const onlyReview = searchParams.get("review") === "true";

  const [sessionId, setSessionId] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [shortAnswer, setShortAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{
    isCorrect: boolean;
    correctAnswer: string | string[];
    analysis: string;
    knowledge_point: string;
  } | null>(null);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    async function init() {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId, onlyFavorites, onlyReview }),
      });
      const data = await res.json();
      if (!res.ok || !data.questions?.length) {
        setLoading(false);
        return;
      }
      setSessionId(data.sessionId);
      setQuestions(data.questions);
      setFavoritedIds(new Set(data.favoritedIds || []));
      // 恢复进度
      if (data.resumed) {
        setResumed(true);
        setCurrentIndex(data.currentIndex ?? 0);
        setStats({ correct: data.correctCount ?? 0, wrong: data.wrongCount ?? 0 });
        // 2 秒后隐藏恢复提示
        setTimeout(() => setResumed(false), 2500);
      }
      setLoading(false);
    }
    init();
  }, [materialId, onlyFavorites, onlyReview]);

  const current = questions[currentIndex];
  const qType = current?.type as QuestionType;
  const isFavorited = current ? favoritedIds.has(current.id) : false;

  const toggleOption = useCallback(
    (opt: string) => {
      if (submitted) return;

      if (qType === "multiple_choice") {
        setSelected((prev) =>
          prev.includes(opt) ? prev.filter((s) => s !== opt) : [...prev, opt]
        );
      } else if (qType === "single_choice" || qType === "true_false") {
        setSelected([opt]);
      }
    },
    [submitted, qType]
  );

  async function handleFavorite() {
    if (!current) return;
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: current.id }),
    });
    const data = await res.json();
    setFavoritedIds((prev) => {
      const next = new Set(prev);
      if (data.favorited) next.add(current.id);
      else next.delete(current.id);
      return next;
    });
  }

  async function handleSubmit() {
    if (!current || submitting) return;

    const answer =
      qType === "short_answer"
        ? shortAnswer
        : qType === "multiple_choice"
          ? selected
          : selected[0] || "";

    if (
      (qType === "short_answer" && !shortAnswer.trim()) ||
      (qType !== "short_answer" && !answer)
    ) {
      return;
    }

    setSubmitting(true);

    const res = await fetch("/api/quiz", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        questionId: current.id,
        userAnswer: answer,
      }),
    });

    const data = await res.json();
    setResult(data);
    setSubmitted(true);
    setStats((s) => ({
      correct: s.correct + (data.isCorrect ? 1 : 0),
      wrong: s.wrong + (data.isCorrect ? 0 : 1),
    }));
    setSubmitting(false);
  }

  async function handleNext() {
    if (currentIndex + 1 >= questions.length) {
      await fetch("/api/quiz", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      setFinished(true);
      return;
    }

    setCurrentIndex((i) => i + 1);
    setSelected([]);
    setShortAnswer("");
    setSubmitted(false);
    setResult(null);
  }

  if (loading) return <LoadingSpinner text="正在准备题目..." />;

  if (!questions.length) {
    const emptyText = onlyReview
      ? "暂无到期复习题，过会儿再来吧"
      : onlyFavorites
        ? "暂无收藏题目，刷题时点星标收藏吧"
        : "暂无题目，请先生成题库";
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-gray-500">{emptyText}</p>
        <Link
          href={`/materials/${materialId}`}
          className="mt-4 inline-block text-emerald-600 hover:underline"
        >
          返回课件详情
        </Link>
      </div>
    );
  }

  // ===== 完成页 =====
  if (finished) {
    const total = questions.length;
    const accuracy = Math.round((stats.correct / total) * 100);
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4">
        <div className="w-full rounded-3xl bg-white p-8 text-center shadow-xl shadow-emerald-100">
          <Trophy className="mx-auto h-16 w-16 text-amber-400" />
          <h2 className="mt-4 text-2xl font-bold text-gray-900">本轮刷题完成！</h2>
          <div className="mt-6 grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-2xl font-bold text-emerald-600">{stats.correct}</p>
              <p className="text-xs text-emerald-600/70">答对</p>
            </div>
            <div className="rounded-2xl bg-red-50 p-4">
              <p className="text-2xl font-bold text-red-500">{stats.wrong}</p>
              <p className="text-xs text-red-400">答错</p>
            </div>
            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="text-2xl font-bold text-blue-600">{accuracy}%</p>
              <p className="text-xs text-blue-400">正确率</p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            {stats.wrong > 0 && (
              <Link
                href="/wrong-answers"
                className="flex items-center justify-center gap-2 rounded-xl bg-red-500 py-3 font-medium text-white hover:bg-red-600"
              >
                查看错题本 ({stats.wrong})
              </Link>
            )}
            <button
              onClick={() => router.push(`/quiz/${materialId}`)}
              className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 py-3 text-gray-700 hover:bg-gray-50"
            >
              <RotateCcw className="h-4 w-4" />
              再来一轮
            </button>
            <Link
              href="/"
              className="flex items-center justify-center gap-2 py-2 text-sm text-gray-500 hover:text-gray-700"
            >
              <Home className="h-4 w-4" />
              返回首页
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);

  // ===== 答题页 =====
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      {/* 顶部：进度条 */}
      <header className="sticky top-0 z-10 border-b border-gray-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          <Link
            href={`/materials/${materialId}`}
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            title="退出（进度已自动保存）"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>

          {/* 进度数字 */}
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-bold text-emerald-600">
              {currentIndex + 1}
            </span>
            <span className="text-sm text-gray-400">/ {questions.length}</span>
          </div>

          {/* 进度条 */}
          <div className="flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* 对错统计 */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-emerald-600">✓{stats.correct}</span>
            <span className="text-red-400">✗{stats.wrong}</span>
          </div>
        </div>
        {resumed && (
          <div className="mx-auto max-w-lg px-4 pb-2 text-xs text-amber-600">
            已恢复上次进度，从第 {currentIndex + 1} 题继续
          </div>
        )}
      </header>

      {/* 中间：题目 + 选项 */}
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-6">
        {/* 题型标签 */}
        <div className="mb-4 flex items-center gap-2">
          <TypeBadge type={current.type} />
          <KnowledgePointTag kp={current.knowledge_point} />
        </div>

        {/* 题目卡片 */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-lg shadow-emerald-100/40">
          <div className="bg-gradient-to-br from-emerald-500 to-teal-600 px-6 py-7 text-white">
            <p className="text-sm font-medium opacity-80">
              第 {currentIndex + 1} 题
            </p>
            <p className="mt-2 text-lg font-semibold leading-relaxed">
              {current.question}
            </p>
          </div>

          <div className="p-5">
            {qType === "short_answer" ? (
              <textarea
                value={shortAnswer}
                onChange={(e) => !submitted && setShortAnswer(e.target.value)}
                disabled={submitted}
                placeholder="请输入你的答案..."
                rows={4}
                className="w-full rounded-xl border border-gray-200 p-4 text-gray-900 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 disabled:bg-gray-50"
              />
            ) : (
              <div className="space-y-3">
                {current.options.map((opt, i) => {
                  const isSelected = selected.includes(opt);

                  let optionStyle =
                    "border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50";
                  if (submitted && result) {
                    const correctArr = Array.isArray(result.correctAnswer)
                      ? result.correctAnswer
                      : [result.correctAnswer];
                    const isCorrectOpt = correctArr.includes(opt);

                    if (isCorrectOpt) {
                      optionStyle = "border-emerald-400 bg-emerald-50";
                    } else if (isSelected && !result.isCorrect) {
                      optionStyle = "border-red-400 bg-red-50";
                    }
                  } else if (isSelected) {
                    optionStyle = "border-emerald-400 bg-emerald-50";
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => toggleOption(opt)}
                      disabled={submitted}
                      className={clsx(
                        "flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition",
                        optionStyle,
                        submitted && "cursor-default"
                      )}
                    >
                      <span
                        className={clsx(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                          isSelected
                            ? "bg-emerald-500 text-white"
                            : "bg-gray-100 text-gray-600"
                        )}
                      >
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="flex-1 text-gray-800">{opt}</span>
                      {submitted && result && (() => {
                        const correctArr = Array.isArray(result.correctAnswer)
                          ? result.correctAnswer
                          : [result.correctAnswer];
                        if (correctArr.includes(opt))
                          return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
                        if (isSelected && !result.isCorrect)
                          return <XCircle className="h-5 w-5 text-red-400" />;
                        return null;
                      })()}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 答题反馈区 */}
            {submitted && result && (
              <div
                className={clsx(
                  "mt-5 rounded-2xl p-5",
                  result.isCorrect ? "bg-emerald-50" : "bg-red-50"
                )}
              >
                <div className="flex items-center gap-2">
                  {result.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      <span className="font-semibold text-emerald-700">
                        回答正确！
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-red-500" />
                      <span className="font-semibold text-red-700">回答错误</span>
                    </>
                  )}
                </div>

                {!result.isCorrect && (
                  <p className="mt-2 text-sm text-red-600">
                    正确答案：
                    {Array.isArray(result.correctAnswer)
                      ? result.correctAnswer.join("、")
                      : result.correctAnswer}
                  </p>
                )}

                <div className="mt-3 border-t border-black/5 pt-3">
                  <p className="text-xs font-medium text-gray-500">答案解析</p>
                  <p className="mt-1 text-sm leading-relaxed text-gray-700">
                    {result.analysis}
                  </p>
                </div>

                <div className="mt-3">
                  <KnowledgePointTag kp={result.knowledge_point} />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 底部：收藏 + 提交/下一题 */}
      <footer className="sticky bottom-0 border-t border-gray-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          {/* 收藏按钮 */}
          <button
            onClick={handleFavorite}
            className={clsx(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 transition",
              isFavorited
                ? "border-amber-300 bg-amber-50 text-amber-500"
                : "border-gray-200 text-gray-400 hover:border-amber-300 hover:text-amber-400"
            )}
            title={isFavorited ? "取消收藏" : "收藏题目"}
          >
            <Star
              className="h-5 w-5"
              fill={isFavorited ? "currentColor" : "none"}
            />
          </button>

          {/* 提交 / 下一题 按钮 */}
          {!submitted ? (
            <button
              onClick={handleSubmit}
              disabled={submitting || (qType !== "short_answer" && selected.length === 0)}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-200 transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "提交中..." : "确认答案"}
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gray-900 py-3.5 text-base font-semibold text-white transition hover:bg-gray-800"
            >
              {currentIndex + 1 >= questions.length ? "查看结果" : "下一题"}
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
