"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, ChevronLeft, RefreshCw, Flame, Clock, CheckCircle2, GraduationCap, AlertCircle } from "lucide-react";
import { LoadingSpinner, TypeBadge, KnowledgePointTag, EmptyState } from "@/components/ui";
import { formatNextReview } from "@/lib/review";

interface ReviewItem {
  id: string;
  userId: string;
  questionId: string;
  correctCount: number;
  wrongCount: number;
  nextReviewTime: string | null;
  mastered: boolean;
  due: boolean;
  question: {
    id: string;
    type: string;
    question: string;
    options: string[];
    answer: string | string[];
    analysis: string;
    knowledge_point: string;
    material: { id: string; title: string } | null;
    knowledgePoint: string | null;
  };
}

interface Stats {
  total: number;
  due: number;
  mastered: number;
  learning: number;
}

interface MaterialOption {
  id: string;
  title: string;
}

type Scope = "all" | "due" | "mastered";

export default function WrongAnswersPage() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, due: 0, mastered: 0, learning: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("all");
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [materialId, setMaterialId] = useState<string>("");

  async function load(s: Scope = scope, mid: string = materialId) {
    setLoading(true);
    const params = new URLSearchParams();
    if (s !== "all") params.set("scope", s);
    if (mid) params.set("materialId", mid);
    const qs = params.toString();
    const res = await fetch(`/api/wrong-answers${qs ? `?${qs}` : ""}`);
    const data = await res.json();
    setItems(data.items || []);
    setStats(data.stats || { total: 0, due: 0, mastered: 0, learning: 0 });
    setLoading(false);
  }

  useEffect(() => {
    // 加载题库列表用于筛选
    fetch("/api/materials")
      .then((r) => r.json())
      .then((data) => setMaterials(data.materials || []))
      .catch(() => { });
    load("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function switchScope(s: Scope) {
    setScope(s);
    await load(s);
  }

  async function switchMaterial(mid: string) {
    setMaterialId(mid);
    await load(scope, mid);
  }

  async function handleDelete(questionId: string) {
    await fetch(`/api/wrong-answers?questionId=${questionId}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.questionId !== questionId));
    setStats((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
    }));
  }

  if (loading) return <LoadingSpinner text="加载复习记录..." />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
      >
        <ChevronLeft className="h-4 w-4" />
        返回首页
      </Link>

      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">复习计划</h1>
          <p className="mt-1 text-sm text-gray-500">
            答错自动安排复习 · 答对 3 次标记掌握
          </p>
        </div>
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          刷新
        </button>
      </div>

      {/* 题库筛选 */}
      {materials.length > 0 && (
        <div className="mb-6 flex items-center gap-2">
          <label className="text-sm text-gray-500">题库：</label>
          <select
            value={materialId}
            onChange={(e) => switchMaterial(e.target.value)}
            className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
          >
            <option value="">全部题库</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 统计卡片 */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <button
          onClick={() => switchScope("due")}
          className={`rounded-2xl border p-4 text-left transition ${scope === "due"
              ? "border-amber-300 bg-amber-50"
              : "border-gray-100 bg-white hover:border-amber-200"
            }`}
        >
          <div className="flex items-center gap-1.5 text-amber-500">
            <AlertCircle className="h-4 w-4" />
            <span className="text-xs font-medium">待复习</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.due}</p>
        </button>
        <button
          onClick={() => switchScope("all")}
          className={`rounded-2xl border p-4 text-left transition ${scope === "all"
              ? "border-sky-300 bg-sky-50"
              : "border-gray-100 bg-white hover:border-sky-200"
            }`}
        >
          <div className="flex items-center gap-1.5 text-sky-500">
            <Flame className="h-4 w-4" />
            <span className="text-xs font-medium">学习中</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.learning}</p>
        </button>
        <button
          onClick={() => switchScope("mastered")}
          className={`rounded-2xl border p-4 text-left transition ${scope === "mastered"
              ? "border-emerald-300 bg-emerald-50"
              : "border-gray-100 bg-white hover:border-emerald-200"
            }`}
        >
          <div className="flex items-center gap-1.5 text-emerald-500">
            <GraduationCap className="h-4 w-4" />
            <span className="text-xs font-medium">已掌握</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.mastered}</p>
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={scope === "mastered" ? "暂无已掌握题目" : scope === "due" ? "暂无到期复习题" : "暂无错题"}
          description="刷题时答错的题目会按 1小时 → 1天 → 3天 → 7天 → 15天 的节奏自动安排复习，连续答对 3 次即标记掌握。"
          action={
            <Link
              href="/materials"
              className="rounded-xl bg-emerald-500 px-6 py-3 font-medium text-white hover:bg-emerald-600"
            >
              去刷题
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const expanded = expandedId === item.id;
            const correctAnswer = Array.isArray(item.question.answer)
              ? item.question.answer.join("、")
              : item.question.answer;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition ${item.mastered
                    ? "border-emerald-100"
                    : item.due
                      ? "border-amber-200 ring-1 ring-amber-100"
                      : "border-gray-100"
                  }`}
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <TypeBadge type={item.question.type} />
                  {item.question.material && (
                    <span className="text-xs text-gray-400">
                      {item.question.material.title}
                    </span>
                  )}

                  {/* 状态徽章 */}
                  <div className="ml-auto flex items-center gap-1.5">
                    {item.mastered ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" />
                        已掌握
                      </span>
                    ) : (
                      <>
                        <span className="flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-500">
                          <Flame className="h-3 w-3" />
                          错 {item.wrongCount}
                        </span>
                        <span className="flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-500">
                          <CheckCircle2 className="h-3 w-3" />
                          对 {item.correctCount}/3
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <p className="font-medium text-gray-900">{item.question.question}</p>

                {item.question.options.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {item.question.options.map((opt, j) => {
                      const correctArr = Array.isArray(item.question.answer)
                        ? item.question.answer
                        : [item.question.answer];
                      const isCorrect = correctArr.includes(opt);
                      return (
                        <li
                          key={j}
                          className={`text-sm ${isCorrect
                              ? "font-medium text-emerald-600"
                              : "text-gray-600"
                            }`}
                        >
                          {opt}
                          {isCorrect && " ✓"}
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <KnowledgePointTag kp={item.question.knowledge_point} />
                  {!item.mastered && (
                    <span
                      className={`flex items-center gap-1 text-xs ${item.due ? "font-medium text-amber-600" : "text-gray-400"
                        }`}
                    >
                      <Clock className="h-3 w-3" />
                      {item.due ? "已到期，建议复习" : `下次复习：${formatNextReview(item.nextReviewTime)}`}
                    </span>
                  )}
                </div>

                {expanded && (
                  <div className="mt-4 space-y-2 border-t border-gray-100 pt-4">
                    <p className="text-sm text-emerald-600">正确答案：{correctAnswer}</p>
                    <p className="text-sm leading-relaxed text-gray-700">
                      {item.question.analysis}
                    </p>
                  </div>
                )}

                <div className="mt-4 flex items-center gap-2">
                  <button
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    {expanded ? "收起" : "查看解析"}
                  </button>
                  {item.question.material && !item.mastered && (
                    <Link
                      href={`/quiz/${item.question.material.id}?review=true`}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-600 hover:bg-amber-100"
                    >
                      去复习
                    </Link>
                  )}
                  <button
                    onClick={() => handleDelete(item.questionId)}
                    className={`flex items-center gap-1 text-sm text-red-400 hover:text-red-600 ${item.question.material && !item.mastered ? "" : "ml-auto"
                      }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    移除
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
