import type { Me } from "./auth";

/** HR and Leadership departments, and Director/CEO, Admin or Super admin, edit and publish policies in SharePoint. */
export function canApprovePolicy(me: Pick<Me, "level" | "department">): boolean {
  return ["super_admin", "admin", "director"].includes(me.level) || ["hr", "leadership"].includes(me.department);
}
