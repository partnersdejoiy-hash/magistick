import { NextRequest, NextResponse } from "next/server";
import { sql, logAudit, ensureSchema } from "@/lib/db";
import { requireMe } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Person = { id: string; name: string; email: string; level: string; department: string; title: string };

/**
 * GET /api/admin/access → everything the access sheet needs: apps, active people,
 * each app's level/department rule, and the per-person settings.
 */
export async function GET() {
  const g = await requireMe(["manage_app_access"]);
  if ("error" in g) return g.error;
  await ensureSchema();
  const db = sql();
  const [apps, people, perms, depts, overrides] = await Promise.all([
    db`SELECT id, name, color, logo FROM apps ORDER BY sort_order ASC, name ASC`,
    db`SELECT id, name, email, role AS level, department, title FROM users WHERE status = 'active' ORDER BY name ASC`,
    db`SELECT app_id, role, allowed FROM app_permissions`,
    db`SELECT app_id, department FROM app_departments`,
    db`SELECT user_id, app_id, allowed FROM org_app_access`,
  ]);
  const rules: Record<string, { blockedLevels: string[]; departments: string[] }> = {};
  for (const a of apps as { id: string }[]) rules[a.id] = { blockedLevels: [], departments: [] };
  for (const p of perms as { app_id: string; role: string; allowed: unknown }[]) {
    if (rules[p.app_id] && !(p.allowed === true || p.allowed === 1)) rules[p.app_id].blockedLevels.push(p.role);
  }
  for (const d of depts as { app_id: string; department: string }[]) rules[d.app_id]?.departments.push(d.department);
  return NextResponse.json({
    apps,
    people: people as Person[],
    rules,
    overrides: (overrides as { user_id: string; app_id: string; allowed: unknown }[]).map((o) => ({
      userId: o.user_id,
      appId: o.app_id,
      allowed: o.allowed === true || o.allowed === 1,
    })),
  });
}

/** PUT /api/admin/access { userIds, appIds, state: "allow" | "block" | "rule" } → many cells at once. */
export async function PUT(req: NextRequest) {
  const g = await requireMe(["manage_app_access"]);
  if ("error" in g) return g.error;
  const b = (await req.json().catch(() => ({}))) as { userIds?: unknown; appIds?: unknown; state?: unknown };
  const userIds = Array.isArray(b.userIds) ? b.userIds.map(String).slice(0, 2000) : [];
  const appIds = Array.isArray(b.appIds) ? b.appIds.map(String).slice(0, 50) : [];
  const state = b.state;
  if (!userIds.length || !appIds.length || !["allow", "block", "rule"].includes(String(state))) {
    return NextResponse.json({ error: "Pick at least one person, one app and allow, block or rule." }, { status: 400 });
  }
  const db = sql();
  const known = new Set(((await db`SELECT id FROM apps`) as { id: string }[]).map((a) => a.id));
  // the Super Admin always keeps every app, so their row is never changed
  const users = ((await db`SELECT id, role FROM users WHERE status = 'active'`) as { id: string; role: string }[])
    .filter((u) => u.role !== "super_admin" && userIds.includes(u.id))
    .map((u) => u.id);
  let changed = 0;
  for (const appId of appIds.filter((a) => known.has(a))) {
    for (const userId of users) {
      if (state === "rule") {
        await db`DELETE FROM org_app_access WHERE user_id = ${userId} AND app_id = ${appId}`;
      } else {
        await db`
          INSERT INTO org_app_access (user_id, app_id, allowed, updated_by, updated_at)
          VALUES (${userId}, ${appId}, ${state === "allow"}, ${g.me.id}, now())
          ON CONFLICT (user_id, app_id) DO UPDATE SET allowed = EXCLUDED.allowed, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at`;
      }
      changed++;
    }
  }
  await logAudit(g.me, `access.${state}`, `${users.length} people`, `Apps: ${appIds.join(", ")}`);
  return NextResponse.json({ changed });
}
