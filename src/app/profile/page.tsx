"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  Flame,
  GraduationCap,
  Heart,
  Loader2,
  LogOut,
  Upload,
} from "lucide-react";

interface Profile {
  user: { id: string; username: string; email: string; createdAt: string } | null;
  stats: {
    materials: number;
    favorites: number;
    learning: number;
    mastered: number;
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const [data, setData] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
        // 未登录则跳转登录
        if (!d.user) {
          router.push("/auth?redirect=/profile");
        }
      })
      .catch(() => setLoading(false));
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-gray-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!data?.user) return null;

  const { user, stats } = data;

  const cards = [
    { label: "我的课件", value: stats.materials, icon: BookOpen, color: "text-sky-500", bg: "bg-sky-50", href: "/materials" },
    { label: "收藏题目", value: stats.favorites, icon: Heart, color: "text-rose-500", bg: "bg-rose-50", href: "/wrong-answers" },
    { label: "学习中", value: stats.learning, icon: Flame, color: "text-amber-500", bg: "bg-amber-50", href: "/wrong-answers" },
    { label: "已掌握", value: stats.mastered, icon: GraduationCap, color: "text-emerald-500", bg: "bg-emerald-50", href: "/wrong-answers" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      {/* 用户卡片 */}
      <div className="mb-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-2xl font-bold text-white shadow-lg shadow-emerald-200">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-gray-900">{user.username}</h1>
            <p className="text-sm text-gray-500">{user.email}</p>
            <p className="mt-1 text-xs text-gray-400">
              注册时间：{new Date(user.createdAt).toLocaleDateString("zh-CN")}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            退出
          </button>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color, bg, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-2xl border border-gray-100 bg-white p-4 transition hover:border-emerald-200 hover:shadow-sm"
          >
            <div className={`mb-2 inline-flex rounded-lg ${bg} p-2`}>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500">{label}</p>
          </Link>
        ))}
      </div>

      {/* 快捷入口 */}
      <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">快捷入口</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/upload"
            className="flex items-center gap-3 rounded-2xl border border-gray-100 p-4 transition hover:border-emerald-200 hover:bg-emerald-50/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">上传新课件</p>
              <p className="text-xs text-gray-500">PDF → AI 自动生成题库</p>
            </div>
          </Link>
          <Link
            href="/materials"
            className="flex items-center gap-3 rounded-2xl border border-gray-100 p-4 transition hover:border-sky-200 hover:bg-sky-50/30"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">我的课件库</p>
              <p className="text-xs text-gray-500">查看所有已上传的课件</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
