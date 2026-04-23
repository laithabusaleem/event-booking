import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, createSessionToken, setSessionOnResponse } from "@/lib/auth";
import { UserRole } from "@prisma/client";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(100).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const { email, password, name } = parsed.data;
  const e = email.toLowerCase();
  const exists = await db.user.findUnique({ where: { email: e } });
  if (exists) {
    return NextResponse.json({ error: "Email already in use" }, { status: 400 });
  }
  const count = await db.user.count();
  const role: UserRole = count === 0 ? "ORGANIZER" : "USER";
  const user = await db.user.create({
    data: {
      email: e,
      passwordHash: await hashPassword(password),
      name: name ?? e.split("@")[0],
      role,
    },
  });
  const token = await createSessionToken(user);
  const res = NextResponse.json({ user: { id: user.id, email: user.email, role: user.role, name: user.name } });
  return setSessionOnResponse(res, token);
}
