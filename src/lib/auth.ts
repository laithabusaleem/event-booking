import { compare, genSalt, hash } from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { User, UserRole } from "@prisma/client";
import { db } from "./db";
import { COOKIE_NAME } from "./constants";

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "dev-insecure-jwt-secret-change-in-production"
);

type SessionPayload = { sub: string; email: string; role: UserRole };

export async function hashPassword(plain: string) {
  const salt = await genSalt(10);
  return hash(plain, salt);
}

export async function createSessionToken(user: Pick<User, "id" | "email" | "role">) {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" || typeof payload.role !== "string")
      return null;
    return { sub: payload.sub, email: payload.email, role: payload.role as UserRole };
  } catch {
    return null;
  }
}

export async function getSession() {
  const c = await cookies();
  const token = c.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getCurrentUser() {
  const s = await getSession();
  if (!s) return null;
  return db.user.findUnique({ where: { id: s.sub } });
}

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: 60 * 60 * 24 * 7,
};

export function setSessionOnResponse<T>(res: import("next/server").NextResponse<T>, token: string) {
  res.cookies.set(COOKIE_NAME, token, cookieOptions);
  return res;
}

export function clearSessionOnResponse<T>(res: import("next/server").NextResponse<T>) {
  res.cookies.delete(COOKIE_NAME);
  return res;
}

export async function verifyUserPassword(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return null;
  const ok = await compare(password, user.passwordHash);
  if (!ok) return null;
  return user;
}
