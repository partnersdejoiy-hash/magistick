/**
 * Who may open which app. One rule for every DEJOIY BPO app:
 *   1. Super Admin: always.
 *   2. A per-person setting in org_app_access (the access sheet): allow or block.
 *   3. Otherwise the app's level rule (app_permissions) AND department rule (app_departments, empty = all).
 */
import { sql } from "./db";

export type AccessState = "rule" | "allow" | "block";

/** SQL condition (alias a = apps) that is true when this person may open the app. */
export async function allowedAppIds(me: { id: string; level: string; department: string }): Promise<Set<string>> {
  const rows = (await sql()`
    SELECT a.id,
      CASE WHEN o.allowed IS NOT NULL THEN o.allowed
           ELSE (COALESCE(p.allowed, TRUE) = TRUE
                 AND (NOT EXISTS (SELECT 1 FROM app_departments d WHERE d.app_id = a.id)
                      OR EXISTS (SELECT 1 FROM app_departments d WHERE d.app_id = a.id AND d.department = ${me.department})))
      END AS ok
    FROM apps a
    LEFT JOIN app_permissions p ON p.app_id = a.id AND p.role = ${me.level}
    LEFT JOIN org_app_access o ON o.app_id = a.id AND o.user_id = ${me.id}`) as { id: string; ok: unknown }[];
  if (me.level === "super_admin") return new Set(rows.map((r) => r.id));
  return new Set(rows.filter((r) => r.ok === true || r.ok === 1 || r.ok === "1").map((r) => r.id));
}

export async function canOpenApp(me: { id: string; level: string; department: string }, appId: string) {
  return (await allowedAppIds(me)).has(appId);
}
