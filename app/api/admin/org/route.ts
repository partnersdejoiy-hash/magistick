import { NextRequest, NextResponse } from "next/server";
import { sql, logAudit, ensureSchema } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { DEPT_BY_ID, LEVEL_BY_ID, isDept, isLevel } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export type OrgDesignation = { id: number; department: string; title: string; level: string; active: boolean };

async function load() {
  await ensureSchema();
  const designations = (await sql()`
    SELECT id, department, title, level, active FROM org_designations ORDER BY department, sort_order, title`) as OrgDesignation[];
  return designations.map((d) => ({ ...d, active: !!d.active }));
}

/** GET /api/admin/org → every designation (job title) by department, for dropdowns and the admin page. */
export async function GET() {
  const g = await requireMe(["manage_roles", "manage_users_team", "manage_users_dept", "manage_users_all"]);
  if ("error" in g) return g.error;
  return NextResponse.json({ designations: await load() });
}

const cleanTitle = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 120) : "");

/** POST /api/admin/org { department, title, level } → add a designation. */
export async function POST(req: NextRequest) {
  const g = await requireMe(["manage_roles"]);
  if ("error" in g) return g.error;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const title = cleanTitle(b.title);
  if (!isDept(b.department) || !isLevel(b.level) || title.length < 2) {
    return NextResponse.json({ error: "Department, title and level are required." }, { status: 400 });
  }
  // a title removed earlier comes back instead of failing on the unique key
  await sql()`
    INSERT INTO org_designations (department, title, level, sort_order) VALUES (${b.department}, ${title}, ${b.level}, 999)
    ON CONFLICT (department, title) DO UPDATE SET level = EXCLUDED.level, active = TRUE`;
  await logAudit(g.me, "org.designation_add", DEPT_BY_ID[b.department].label, `${title} (${LEVEL_BY_ID[b.level].label})`);
  return NextResponse.json({ designations: await load() });
}

/** PATCH /api/admin/org { id, title?, level?, active? } → rename, change level, or remove (active=false). */
export async function PATCH(req: NextRequest) {
  const g = await requireMe(["manage_roles"]);
  if ("error" in g) return g.error;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(b.id);
  if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: "Unknown designation." }, { status: 400 });
  const [cur] = (await sql()`SELECT id, department, title, level, active FROM org_designations WHERE id = ${id}`) as OrgDesignation[];
  if (!cur) return NextResponse.json({ error: "Unknown designation." }, { status: 404 });
  const title = b.title === undefined ? cur.title : cleanTitle(b.title);
  const level = b.level === undefined ? cur.level : b.level;
  const active = b.active === undefined ? !!cur.active : b.active === true;
  if (title.length < 2 || !isLevel(level)) return NextResponse.json({ error: "Title and level are required." }, { status: 400 });
  try {
    await sql()`UPDATE org_designations SET title = ${title}, level = ${level}, active = ${active} WHERE id = ${id}`;
  } catch {
    return NextResponse.json({ error: "That title already exists in this department." }, { status: 409 });
  }
  await logAudit(g.me, active ? "org.designation_edit" : "org.designation_remove", cur.department, `${cur.title} → ${title} (${LEVEL_BY_ID[level].label})`);
  return NextResponse.json({ designations: await load() });
}
