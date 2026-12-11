import { NextRequest, NextResponse } from "next/server";
import { getMe, hashPassword, setSessionCookie, signSession, verifyPassword } from "@/lib/auth";
import { sql, logAudit } from "@/lib/db";

export const dynamic = "force-dynamic";

/** POST /api/me/password { current, next } — anyone (super admin too) changes their own password; also ends a temporary password. */
export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { current?: unknown; next?: unknown };
  const current = String(b.current ?? "");
  const next = String(b.next ?? "");
  if (next.length < 10 || next.length > 200) return NextResponse.json({ error: "Use at least 10 characters." }, { status: 400 });
  if (next === current) return NextResponse.json({ error: "Choose a password different from the current one." }, { status: 400 });
  const rows = (await sql()`SELECT password_hash FROM users WHERE id = ${me.id} LIMIT 1`) as { password_hash: string }[];
  if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) {
    return NextResponse.json({ error: "Your current password is wrong." }, { status: 401 });
  }
  // other sessions end (password_changed_at); this one is re-issued so the person stays signed in here
  const now = Math.floor(Date.now() / 1000);
  await sql()`UPDATE users SET password_hash = ${await hashPassword(next)}, password_changed_at = ${now}, must_change_password = 0 WHERE id = ${me.id}`;
  setSessionCookie(await signSession({ id: me.id, email: me.email, name: me.name, role: me.level }));
  await logAudit(me, "password.change", me.name);
  return NextResponse.json({ ok: true });
}
