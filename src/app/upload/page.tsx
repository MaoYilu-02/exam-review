"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  FileSearch,
  Brain,
  Zap,
  Loader2,
} from "lucide-react";
import { MAX_PDF_SIZE, formatFileSize, validatePdfFile } from "@/lib/document";

export default function UploadPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);

  const handleFile = useCallback(
    (f: File) => {
      const validationError = validatePdfFile(f);
      if (validationError) {
        setError(validationError);
        return;
      }
      setFile(f);
      setError("");
      if (!name) {
        setName(f.name.replace(/\.pdf$/i, ""));
      }
    },
    [name]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const files = e.dataTransfer.files;
      if (files.length > 1) {
        setError("每次只能上传一个 PDF 文件");
        return;
      }
      const f = files[0];
      if (f) handleFile(f);
    },
    [handleFile]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("请选择 PDF 文件");
      return;
    }

    const validationError = validatePdfFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");
    setProgress(0);

    try {
      // 1. 上传文件到 /api/materials
      setStep("正在上传文件...");
      setProgress(20);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", name || file.name);

      const uploadRes = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok || !uploadData.material?.id) {
        throw new Error(uploadData.error || "上传失败");
      }

      const materialId = uploadData.material.id;

      // 2. 自动触发 AI 解析 + 生成题库
      setStep("AI 正在解析 PDF 并提取知识点...");
      setProgress(45);
      const parseRes = await fetch(`/api/materials/${materialId}/parse`, {
        method: "POST",
      });
      const parseData = await parseRes.json();

      setProgress(90);
      if (!parseRes.ok) {
        // 解析失败也跳转到详情页，那里会显示错误状态
        throw new Error(parseData.error || "AI 解析失败");
      }

      setStep("题库生成完成！");
      setProgress(100);

      // 3. 跳转到课件详情页（有刷题按钮）
      setTimeout(() => {
        router.push(`/materials/${materialId}`);
      }, 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "处理失败");
      setLoading(false);
      setStep("");
      setProgress(0);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
            {progress < 100 ? (
              <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
            ) : (
              <CheckCircle2 className="h-7 w-7 text-emerald-500" />
            )}
          </div>
          <h2 className="text-lg font-bold text-gray-900">
            {progress < 100 ? "正在处理课件" : "处理完成"}
          </h2>
          <p className="mt-2 text-sm text-gray-500">{step}</p>

          {/* 进度条 */}
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-gray-400">{progress}%</p>

          <p className="mt-4 text-center text-xs text-gray-400">
            AI 正在提取文字、识别知识点、生成题目，大文件可能需要 1-3 分钟
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">上传 PDF 课件</h1>
        <p className="mt-2 text-gray-500">
          上传后 AI 自动解析知识点并生成题库，完成后即可刷题
        </p>
      </div>

      {/* 流程说明 */}
      <div className="mb-6 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-emerald-50 p-3">
          <Upload className="mx-auto h-5 w-5 text-emerald-500" />
          <p className="mt-1 text-xs font-medium text-emerald-700">1. 上传 PDF</p>
        </div>
        <div className="rounded-xl bg-blue-50 p-3">
          <Brain className="mx-auto h-5 w-5 text-blue-500" />
          <p className="mt-1 text-xs font-medium text-blue-700">2. AI 生成题库</p>
        </div>
        <div className="rounded-xl bg-purple-50 p-3">
          <Zap className="mx-auto h-5 w-5 text-purple-500" />
          <p className="mt-1 text-xs font-medium text-purple-700">3. 开始刷题</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            课件标题
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：高等数学第三章"
            className="w-full rounded-xl border border-gray-200 px-4 py-3 text-gray-900 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 transition ${dragging
            ? "border-emerald-400 bg-emerald-50"
            : file
              ? "border-emerald-300 bg-emerald-50/50"
              : "border-gray-200 bg-gray-50/50 hover:border-emerald-300 hover:bg-emerald-50/30"
            }`}
          onClick={() => document.getElementById("file-input")?.click()}
        >
          <input
            id="file-input"
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />

          {file ? (
            <>
              <FileText className="h-12 w-12 text-emerald-500" />
              <p className="mt-4 font-medium text-gray-900">{file.name}</p>
              <p className="mt-1 text-sm text-gray-500">
                {formatFileSize(file.size)} · 点击更换文件
              </p>
            </>
          ) : (
            <>
              <Upload className="h-12 w-12 text-gray-400" />
              <p className="mt-4 font-medium text-gray-700">
                拖拽 PDF 到此处，或点击选择文件
              </p>
              <p className="mt-1 text-sm text-gray-400">
                单个文件 · 最大 {formatFileSize(MAX_PDF_SIZE)}
              </p>
            </>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!file}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-200 transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileSearch className="h-5 w-5" />
          上传并 AI 生成题库
        </button>
      </form>

      <div className="mt-8 rounded-2xl bg-gray-50 p-5 text-sm text-gray-500">
        <p className="font-medium text-gray-700">上传后将自动完成：</p>
        <ol className="mt-2 space-y-1.5 pl-5">
          <li>1. 提取 PDF 文字（含图片 OCR）</li>
          <li>2. AI 识别知识点</li>
          <li>3. AI 生成单选/多选/判断/简答四种题型</li>
          <li>4. 跳转到课件详情页，点击「开始刷题」即可</li>
        </ol>
      </div>
    </div>
  );
}
