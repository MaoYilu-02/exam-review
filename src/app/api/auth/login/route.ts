import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  verifyPassword,
  createToken,
  setSessionCookie,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const { account, password } = (await request.json()) as {
      account?: string; // 用户名或邮箱
      password?: string;
    };

    if (!account || !password) {
      return NextResponse.json(
        { error: "请输入账号和密码" },
        { status: 400 }
      );
    }

    const normalized = account.trim().toLowerCase();

    // 支持用户名或邮箱登录
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized }, { username: account.trim() }],
      },
      select: { id: true, username: true, email: true, passwordHash: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "账号或密码错误" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "账号或密码错误" },
        { status: 401 }
      );
    }

    const token = createToken({
      userId: user.id,
      username: user.username,
      email: user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: { id: user.id, username: user.username, email: user.email },
      message: "登录成功",
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "登录失败" }, { status: 500 });
  }
}
