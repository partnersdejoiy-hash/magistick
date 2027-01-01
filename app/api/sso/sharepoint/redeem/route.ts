import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { canApprovePolicy } from "@/lib/policyApprovers";
import { isDept, isLevel } from "@/lib/rbac";
import { spendCode as redeem } from "@/lib/sharepoint";

export const dynamic = "force-dynamic";

/** POST /api/sso/sharepoint/redeem { code } — called by SharePoint's server. Answers once per code. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { code?: unknown };
  const c = await redeem(typeof b.code === "string" ? b.code : "");
  if (!c) return NextResponse.json({ error: "This code is used or expired." }, { status: 403 });
  if (c.kind === "feed") return NextResponse.json({ kind: "feed" });
  const u = ((await sql()`SELECT email, name, role, department, status FROM users WHERE id = ${c.userId} LIMIT 1`) as Record<string, string>[])[0];
  if (!u || u.status !== "active" || !isLevel(u.role)) return NextResponse.json({ error: "This account is not active." }, { status: 403 });
  return NextResponse.json({
    kind: "login",
    email: u.email,
    name: u.name,
    level: u.role,
    approver: isDept(u.department) && canApprovePolicy({ level: u.role, department: u.department }),
  });
}
