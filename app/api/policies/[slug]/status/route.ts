import { NextRequest, NextResponse } from "next/server";
import { requireMe } from "@/lib/auth";
import { sql, logAudit } from "@/lib/db";
import { POLICY_BY_SLUG } from "@/lib/policies";
import { canApprovePolicy } from "@/lib/policyStatus";

export const dynamic = "force-dynamic";

/** POST /api/policies/:slug/status { status: "Published" | "Draft" } — approve and publish, or take back to draft. */
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const g = await requireMe();
  if ("error" in g) return g.error;
  if (g.me.mustChange) return NextResponse.json({ error: "Set a new password first." }, { status: 403 });
  if (!canApprovePolicy(g.me)) {
    return NextResponse.json({ error: "Only HR, Leadership, a Director, an Admin or the Super admin can approve policies." }, { status: 403 });
  }
  const policy = POLICY_BY_SLUG[params.slug];
  if (!policy) return NextResponse.json({ error: "Policy not found." }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { status?: unknown };
  if (b.status !== "Published" && b.status !== "Draft") return NextResponse.json({ error: "Status must be Published or Draft." }, { status: 400 });
  await sql()`
    INSERT INTO policy_status (slug, status, decided_by_name, decided_at) VALUES (${policy.slug}, ${b.status}, ${g.me.name}, now())
    ON CONFLICT (slug) DO UPDATE SET status = EXCLUDED.status, decided_by_name = EXCLUDED.decided_by_name, decided_at = EXCLUDED.decided_at`;
  await logAudit(g.me, b.status === "Published" ? "policy.publish" : "policy.draft", policy.title);
  return NextResponse.json({ ok: true });
}
