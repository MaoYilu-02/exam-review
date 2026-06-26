"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, BookOpen, Trash2, RefreshCw } from "lucide-react";
import { LoadingSpinner, EmptyState, TypeBadge } from "@/components/ui";

interface Material {
  id: string;
  title: string;
  fileName: string;
  status: string;
  createdAt: string;
  _count: { questions: number; knowledgePoints: number };
}

const statusMap: Record<string, { label: string; color: string }> = {
  uploaded: { label: "已上传", color: "bg-gray-100 text-gray-600" },
  parsing: { label: "解析中", color: "bg-yellow-100 text-yellow-700" },
  parsed: { label: "已解析", color: "bg-blue-100 text-blue-700" },
  generating: { label: "生成中", color: "bg-purple-100 text-purple-700" },
  ready: { label: "可刷题", color: "bg-emerald-100 text-emerald-700" },
  error: { label: "出错", color: "bg-red-100 text-red-700" },
};

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/materials");
    const data = await res.json();
    setMaterials(data.materials || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("确定删除此课件及所有题目？")) return;
    await fetch(`/api/materials/${id}`, { method: "DELETE" });
    load();
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">我的课件</h1>
          <p className="mt-1 text-gray-500">管理已上传的课件和题库</p>
        </div>
        <Link
          href="/upload"
          className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-600"
        >
          上传新课件
        </Link>
      </div>

      {materials.length === 0 ? (
        <EmptyState
          title="还没有课件"
          description="上传 PDF 课件，AI 将自动为你生成复习题库"
          action={
            <Link
              href="/upload"
              className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-medium text-white"
            >
              立即上传
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {materials.map((m) => {
            const st = statusMap[m.status] || statusMap.uploaded;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
                    <BookOpen className="h-6 w-6 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{m.title}</h3>
                    <p className="mt-0.5 text-sm text-gray-400">{m.fileName}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.color}`}>
                        {st.label}
                      </span>
                      {m._count.questions > 0 && (
                        <span className="text-xs text-gray-500">
                          {m._count.questions} 道题 · {m._count.knowledgePoints} 个知识点
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {m.status === "ready" && (
                    <Link
                      href={`/quiz/${m.id}`}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
                    >
                      <Play className="h-4 w-4" />
                      刷题
                    </Link>
                  )}
                  <Link
                    href={`/materials/${m.id}`}
                    className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
                  >
                    详情
                  </Link>
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="rounded-xl p-2 text-gray-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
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
