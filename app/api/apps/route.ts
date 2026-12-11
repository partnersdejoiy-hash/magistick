import { NextResponse } from "next/server";
import { sql, type DbApp } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { allowedAppIds } from "@/lib/access";

export const dynamic = "force-dynamic";

/** GET /api/apps → the apps this person may open (access sheet, then level and department rules). */
export async function GET() {
  const g = await requireMe();
  if ("error" in g) return g.error;
  const [rows, ok] = await Promise.all([
    sql()`SELECT id, name, blurb, category, href, icon, logo, color, sort_order FROM apps ORDER BY sort_order ASC, name ASC` as Promise<DbApp[]>,
    allowedAppIds(g.me),
  ]);
  return NextResponse.json({ apps: rows.filter((a) => ok.has(a.id)) });
}
