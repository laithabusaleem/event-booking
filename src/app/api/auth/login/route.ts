import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, setSessionOnResponse, verifyUserPassword } from "@/lib/auth";

const schema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const user = await verifyUserPassword(parsed.data.email, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const token = await createSessionToken(user);
  const res = NextResponse.json({ user: { id: user.id, email: user.email, role: user.role, name: user.name } });
  return setSessionOnResponse(res, token);
}
