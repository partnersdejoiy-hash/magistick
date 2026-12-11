import { NextRequest, NextResponse } from "next/server";
import { requireMe } from "@/lib/auth";
import { sql, logAudit } from "@/lib/db";

export const dynamic = "force-dynamic";

/** PATCH /api/me { name, title, location } — anyone edits their own display details (not level, dept or manager). */
export async function PATCH(req: NextRequest) {
  const g = await requireMe();
  if ("error" in g) return g.error;
  const b = (await req.json().catch(() => ({}))) as { name?: unknown; title?: unknown; location?: unknown };
  const name = String(b.name ?? "").trim().replace(/\s+/g, " ");
  const title = String(b.title ?? "").trim().slice(0, 80);
  const location = String(b.location ?? "").trim().slice(0, 80);
  if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Enter your name (2 to 80 characters)." }, { status: 400 });
  await sql()`UPDATE users SET name = ${name}, title = ${title}, location = ${location} WHERE id = ${g.me.id}`;
  await logAudit(g.me, "profile.update", name);
  return NextResponse.json({ ok: true });
}
