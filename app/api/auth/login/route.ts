import { NextRequest, NextResponse } from "next/server";
import { sql, ensureSchema } from "@/lib/db";
import {
  bootstrapAdminIfEmpty,
  hashPassword,
  setSessionCookie,
  signSession,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import { isLevel } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/** POST /api/auth/login { email, password } → sets session cookie. */
export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  try {
    await ensureSchema();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database not reachable." },
      { status: 503 },
    );
  }

  // First-ever login bootstraps the admin from env vars.
  try {
    await bootstrapAdminIfEmpty(email);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Portal not initialized." },
      { status: 503 },
    );
  }

  const db = sql();
  const rows = (await db`
    SELECT id, email, name, password_hash, role, status, must_change_password FROM users
    WHERE lower(email) = ${email} LIMIT 1
  `) as { id: string; email: string; name: string; password_hash: string; role: string; status: string; must_change_password: number | null }[];

  if (rows.length === 0) {
    return NextResponse.json({ error: "No account for that email." }, { status: 401 });
  }
  const row = rows[0];
  // The owner's recovery: ADMIN_EMAIL + the ADMIN_PASSWORD env value (spaces ignored) always signs in and resets the stored hash.
  // Forgive paste slips in hPanel: spaces/non-breaking spaces, wrapping quotes, or a pasted "ADMIN_PASSWORD=" prefix.
  const clean = (v: string) => v.replace(/^[\s\u00a0\u200b]+|[\s\u00a0\u200b]+$/g, "").replace(/^ADMIN_PASSWORD\s*=\s*/, "").replace(/^["'`]+|["'`]+$/g, "");
  const envPw = clean(process.env.ADMIN_PASSWORD ?? "");
  const adminEmail = clean(process.env.ADMIN_EMAIL ?? "").toLowerCase();
  const isOwner = !!envPw && email === adminEmail && clean(password) === envPw;
  if (isOwner && !(await verifyPassword(password, row.password_hash))) {
    await db`UPDATE users SET password_hash = ${await hashPassword(envPw)}, status = 'active' WHERE id = ${row.id}`;
  } else if (!(await verifyPassword(password, row.password_hash))) {
    return NextResponse.json({ error: "Wrong password. Try again." }, { status: 401 });
  }

  if (row.status !== "active" || !isLevel(row.role)) {
    return NextResponse.json({ error: "This account is suspended. Contact your manager or HR." }, { status: 403 });
  }
  const user: SessionUser = { id: row.id, email: row.email, name: row.name, role: row.role };
  const token = await signSession(user);
  setSessionCookie(token);
  return NextResponse.json({ user, mustChange: Number(row.must_change_password ?? 0) === 1 && !isOwner });
}
