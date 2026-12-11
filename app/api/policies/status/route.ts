import { NextResponse } from "next/server";
import { requireMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { canApprovePolicy, type PolicyStatusRow } from "@/lib/policyStatus";

export const dynamic = "force-dynamic";

/** GET /api/policies/status → each decided policy's status, and whether the caller may approve. */
export async function GET() {
  const g = await requireMe();
  if ("error" in g) return g.error;
  const rows = (await sql()`SELECT slug, status, decided_by_name, decided_at FROM policy_status`) as Record<string, string>[];
  const status: Record<string, PolicyStatusRow> = {};
  for (const r of rows) {
    status[r.slug] = { status: r.status === "Published" ? "Published" : "Draft", by: r.decided_by_name, at: new Date(r.decided_at).toISOString() };
  }
  return NextResponse.json({ status, canApprove: canApprovePolicy(g.me) });
}
