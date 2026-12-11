import { NextResponse } from "next/server";
import { requireMe } from "@/lib/auth";
import { myWork } from "@/lib/work";

export const dynamic = "force-dynamic";

/** GET /api/work → the signed-in person's My work hub (shifts and leave from Tempo, help, team). */
export async function GET() {
  const g = await requireMe();
  if ("error" in g) return g.error;
  if (g.me.mustChange) return NextResponse.json({ error: "Set a new password first." }, { status: 403 });
  return NextResponse.json(await myWork(g.me));
}
