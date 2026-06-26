import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "exam_session";
const TOKEN_EXPIRES_IN = "7d";
const BCRYPT_ROUNDS = 10;

export interface SessionPayload {
  userId: string;
  username: string;
  email: string;
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET 未配置，请在 .env 中设置");
  }
  return secret;
}

// 密码哈希与校验
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Token 签发与校验
export function createToken(payload: SessionPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: TOKEN_EXPIRES_IN });
}

export function verifyToken(token: string): SessionPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as SessionPayload;
  } catch {
    return null;
  }
}

// Cookie 操作（服务端）
export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 天
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getTokenFromCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value;
}

// 从请求中获取当前用户 ID（已登录返回用户 ID，否则返回 "anonymous"）
export async function getCurrentUserId(): Promise<string> {
  const token = await getTokenFromCookie();
  if (!token) return "anonymous";
  const payload = verifyToken(token);
  return payload?.userId || "anonymous";
}

// 获取当前用户（未登录返回 null）
export async function getCurrentUser() {
  const token = await getTokenFromCookie();
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, username: true, email: true, createdAt: true },
  });
  return user;
}

// 判断是否已登录
export async function isAuthenticated(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null;
}

// 要求登录，否则抛出错误（供 API 路由使用）
export async function requireAuth(): Promise<{ id: string; username: string; email: string }> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("未登录", 401);
  }
  return user;
}

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
