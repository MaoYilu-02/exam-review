"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Play, RefreshCw, ChevronLeft, Star, RotateCcw } from "lucide-react";
import { LoadingSpinner, TypeBadge, KnowledgePointTag } from "@/components/ui";

interface Question {
  id: string;
  type: string;
  question: string;
  options: string[];
  knowledge_point: string;
}

interface MaterialDetail {
  id: string;
  title: string;
  status: string;
  errorMsg?: string;
  knowledgePoints: { id: string; name: string; description: string }[];
  questions: Question[];
  _count: { questions: number };
}

export default function MaterialDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  async function load() {
    const res = await fetch(`/api/materials/${id}`);
    const data = await res.json();
    setMaterial(data.material);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [id]);

  async function handleRegenerate() {
    setProcessing(true);
    try {
      await fetch(`/api/materials/${id}/parse`, { method: "POST" });
      await load();
    } finally {
      setProcessing(false);
    }
  }

  if (loading) return <LoadingSpinner />;
  if (!material) return <p className="p-10 text-center text-gray-500">课件不存在</p>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/materials"
        className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
      >
        <ChevronLeft className="h-4 w-4" />
        返回课件列表
      </Link>

      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{material.title}</h1>
          <p className="mt-1 text-gray-500">
            {material._count.questions} 道题目 · {material.knowledgePoints.length} 个知识点
          </p>
          {material.errorMsg && (
            <p className="mt-2 text-sm text-red-500">{material.errorMsg}</p>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleRegenerate}
            disabled={processing}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${processing ? "animate-spin" : ""}`} />
            重新生成
          </button>
          {material.status === "ready" && material.questions.length > 0 && (
            <>
              <Link
                href={`/quiz/${material.id}?review=true`}
                className="flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-medium text-orange-600 hover:bg-orange-100"
              >
                <RotateCcw className="h-4 w-4" />
                开始复习
              </Link>
              <Link
                href={`/quiz/${material.id}?favorites=true`}
                className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-600 hover:bg-amber-100"
              >
                <Star className="h-4 w-4" />
                只刷收藏题
              </Link>
              <Link
                href={`/quiz/${material.id}`}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-600"
              >
                <Play className="h-4 w-4" />
                开始刷题
              </Link>
            </>
          )}
        </div>
      </div>

      {material.knowledgePoints.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">知识点</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {material.knowledgePoints.map((kp) => (
              <div
                key={kp.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4"
              >
                <h3 className="font-medium text-emerald-800">{kp.name}</h3>
                <p className="mt-1 text-sm text-emerald-600/80">{kp.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">题库预览</h2>
        <div className="space-y-4">
          {material.questions.map((q, i) => (
            <div
              key={q.id}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 flex items-center gap-2">
                <span className="text-sm font-medium text-gray-400">#{i + 1}</span>
                <TypeBadge type={q.type} />
              </div>
              <p className="text-gray-900">{q.question}</p>
              {q.options.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {q.options.map((opt, j) => (
                    <li key={j} className="text-sm text-gray-600">
                      {opt}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3">
                <KnowledgePointTag kp={q.knowledge_point} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
