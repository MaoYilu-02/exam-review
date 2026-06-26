import Link from "next/link";
import {
  Upload,
  Brain,
  Zap,
  BookMarked,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
const steps = [
  {
    icon: Upload,
    title: "上传 PDF 课件",
    desc: "支持大学课件、讲义、复习资料",
  },
  {
    icon: Brain,
    title: "AI 解析内容",
    desc: "自动提取知识点，无需手动整理",
  },
  {
    icon: Zap,
    title: "AI 生成题库",
    desc: "单选、多选、判断、简答四种题型",
  },
  {
    icon: BookMarked,
    title: "刷题 & 错题本",
    desc: "百词斩式刷题，自动记录错题",
  },
];

const features = [
  "每题含题目、选项、答案、解析、知识点标签",
  "所有题目持久化存储到数据库",
  "答错自动收录错题本，支持标记掌握",
  "支持 OpenAI 及兼容 API，也可演示模式运行",
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50 to-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(16,185,129,0.12),transparent_50%)]" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
            <Zap className="h-4 w-4" />
            AI 驱动 · 大学生期末复习神器
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            上传课件，<span className="text-emerald-600">AI 帮你刷题</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-500">
            不用自己整理题目。上传 PDF 课件，AI 自动解析知识点并生成题库，
            百词斩式刷题体验，错题自动收录。
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/upload"
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-200 transition hover:shadow-xl"
            >
              <Upload className="h-5 w-5" />
              上传课件开始
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/materials"
              className="rounded-2xl border border-gray-200 bg-white px-8 py-4 text-base font-medium text-gray-700 transition hover:bg-gray-50"
            >
              查看我的课件
            </Link>
          </div>
        </div>
      </section>

      {/* Flow */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold text-gray-900">核心流程</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <div key={step.title} className="relative rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <span className="absolute -top-3 -left-1 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">
                {i + 1}
              </span>
              <step.icon className="h-8 w-8 text-emerald-500" />
              <h3 className="mt-4 font-semibold text-gray-900">{step.title}</h3>
              <p className="mt-2 text-sm text-gray-500">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-2xl font-bold text-gray-900">功能亮点</h2>
          <ul className="mt-8 space-y-4">
            {features.map((f) => (
              <li key={f} className="flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <span className="text-gray-700">{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 text-center">
        <Link
          href="/wrong-answers"
          className="inline-flex items-center gap-2 text-emerald-600 hover:underline"
        >
          <BookMarked className="h-4 w-4" />
          查看错题本
        </Link>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-400">
        考霸斩 · 大学生 AI 考试复习助手
      </footer>
    </>
  );
}
