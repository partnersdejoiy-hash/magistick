import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { sql, ensureSchema } from "@/lib/db";
import { getSecret, hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/admin-reset { token, password } — the owner's recovery link.
 * The token is a 30-minute JWT (audience "admin-reset") signed with AUTH_SECRET, so only someone
 * who holds the server secret can make one. It only works for the ADMIN_EMAIL account.
 * shortcut: a link can be reused until it expires (30 min); add a one-time nonce if that ever matters.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { token?: string; password?: string };
  const password = String(b.password ?? "");
  if (password.length < 10) return NextResponse.json({ error: "Use at least 10 characters." }, { status: 400 });
  let email = "";
  try {
    const { payload } = await jwtVerify(String(b.token ?? ""), getSecret(), { audience: "admin-reset" });
    email = String(payload.email ?? "").toLowerCase();
  } catch {
    return NextResponse.json({ error: "This reset link has expired or is not valid. Ask for a new one." }, { status: 400 });
  }
  if (!email || email !== (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase()) {
    return NextResponse.json({ error: "This link is only for the portal owner's account." }, { status: 403 });
  }
  await ensureSchema();
  const db = sql();
  const hash = await hashPassword(password);
  const found = (await db`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`) as { id: string }[];
  if (found.length) {
    await db`UPDATE users SET password_hash = ${hash}, status = 'active', role = 'super_admin' WHERE id = ${found[0].id}`;
  } else {
    const { randomUUID } = await import("crypto");
    await db`INSERT INTO users (id, email, name, password_hash, role, department, title)
             VALUES (${randomUUID()}, ${email}, 'Super Admin', ${hash}, 'super_admin', 'leadership', 'Founder')`;
  }
  return NextResponse.json({ ok: true });
}
