import type { Me } from "./auth";

export type PolicyState = "Draft" | "Published";
export type PolicyStatusRow = { status: PolicyState; by: string; at: string };

/** HR and Leadership departments, and Director/CEO, Admin or Super admin, approve and publish policies. */
export function canApprovePolicy(me: Pick<Me, "level" | "department">): boolean {
  return ["super_admin", "admin", "director"].includes(me.level) || ["hr", "leadership"].includes(me.department);
}
