import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ user: null, stats: { materials: 0, favorites: 0, learning: 0, mastered: 0 } });
  }

  const [materials, favorites, learning, mastered] = await Promise.all([
    prisma.material.count({ where: { userId: user.id } }),
    prisma.favorite.count({ where: { userId: user.id } }),
    prisma.reviewRecord.count({
      where: { userId: user.id, mastered: false, wrongCount: { gt: 0 } },
    }),
    prisma.reviewRecord.count({ where: { userId: user.id, mastered: true } }),
  ]);

  return NextResponse.json({
    user,
    stats: { materials, favorites, learning, mastered },
  });
}
