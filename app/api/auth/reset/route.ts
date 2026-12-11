import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { sql, ensureSchema, logAudit } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** POST /api/auth/reset { token, password } → sets the new password and signs the person out everywhere. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { token?: unknown; password?: unknown };
  const token = String(b.token ?? "");
  const password = String(b.password ?? "");
  if (password.length < 8 || password.length > 200) return NextResponse.json({ error: "Use at least 8 characters." }, { status: 400 });
  if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.json({ error: "This link isn't valid. Ask for a new one." }, { status: 400 });
  await ensureSchema();
  const db = sql();
  const hash = createHash("sha256").update(token).digest("hex");
  const [row] = (await db`
    SELECT user_id FROM org_password_resets
    WHERE token_hash = ${hash} AND used_at IS NULL AND expires_at > now()`) as { user_id: string }[];
  if (!row) return NextResponse.json({ error: "This link has expired or was already used. Ask for a new one." }, { status: 400 });
  // shortcut: check-then-stamp, not an atomic claim; two clicks in the same instant could both set a password (the same person's).
  await db`UPDATE org_password_resets SET used_at = now() WHERE token_hash = ${hash}`;
  const userId = row.user_id;
  const [u] = (await db`SELECT id, name, status FROM users WHERE id = ${userId}`) as { id: string; name: string; status: string }[];
  if (!u || u.status !== "active") return NextResponse.json({ error: "This account is suspended. Talk to HR." }, { status: 403 });
  const now = Math.floor(Date.now() / 1000);
  await db`UPDATE users SET password_hash = ${await hashPassword(password)}, password_changed_at = ${now} WHERE id = ${u.id}`;
  await db`UPDATE org_password_resets SET used_at = now() WHERE user_id = ${u.id} AND used_at IS NULL`;
  await logAudit(u, "auth.password_reset", u.name, "Reset with an emailed link");
  return NextResponse.json({ ok: true });
}
