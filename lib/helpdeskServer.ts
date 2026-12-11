import { sql } from "./db";
import type { Me } from "./auth";
import { CATEGORY_BY_ID } from "./helpdesk";
import { orbitdeskConfigured, proxyToOrbitDesk } from "./orbitdesk";

/**
 * Get Help ↔ OrbitDesk, server side only.
 *
 * magistick calls OrbitDesk as the signed-in employee (service key + act-as),
 * so tickets and replies are theirs in OrbitDesk and serve-me-now too.
 * helpdesk_tickets still limits Get Help to tickets raised here. Internal
 * notes never leave this file: only comments with isInternal === false.
 */

export class HelpdeskError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

type OrbitTicket = {
  id: number;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  departmentName: string | null;
  assigneeName: string | null;
  slaDeadline: string | null;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
  createdById?: number;
  category?: string | null;
  subcategory?: string | null;
  comments?: OrbitComment[];
  history?: { action: string; oldValue: string | null; newValue: string | null; changedByName?: string; createdAt: string }[];
};
type OrbitComment = { id: number; content: string; isInternal: boolean; authorId: number; authorName?: string; createdAt: string };

async function orbit<T>(me: Me, path: string, init: { method?: string; body?: unknown; query?: string } = {}): Promise<T> {
  const r = await proxyToOrbitDesk(path, {
    actAs: me.email,
    method: init.method,
    query: init.query,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  let data: unknown = null;
  try {
    data = r.body ? JSON.parse(r.body) : null;
  } catch {
    data = null;
  }
  if (r.status >= 400) {
    const d = data as { error?: string; message?: string } | null;
    throw new HelpdeskError(d?.message || d?.error || `OrbitDesk returned ${r.status}`, r.status === 404 ? 404 : 502);
  }
  return data as T;
}

/** OrbitDesk department id for a category: first name match, else none (OrbitDesk classifies). */
let deptCache: { at: number; list: { id: number; name: string }[] } | null = null;
async function departmentFor(me: Me, names: string[]): Promise<number | undefined> {
  if (!deptCache || Date.now() - deptCache.at > 10 * 60_000) {
    try {
      const d = await orbit<{ id: number; name: string }[] | { departments?: { id: number; name: string }[] }>(me, "departments");
      deptCache = { at: Date.now(), list: Array.isArray(d) ? d : (d?.departments ?? []) };
    } catch {
      deptCache = { at: Date.now(), list: [] };
    }
  }
  for (const n of names) {
    const hit = deptCache.list.find((d) => d.name.trim().toLowerCase() === n.toLowerCase());
    if (hit) return hit.id;
  }
  return undefined;
}

export type MyTicket = {
  id: number;
  ticketNumber: string;
  category: string;
  subcategory: string;
  subject: string;
  status: string;
  priority: string;
  assignee: string;
  department: string;
  slaDeadline: string | null;
  createdAt: string;
  updatedAt: string;
  rating: number | null;
};

/** After ServiceDesk resolves a ticket the employee can still reply for this long. */
export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

const rowToTicket = (r: Record<string, unknown>): MyTicket => ({
  id: Number(r.orbit_id),
  ticketNumber: String(r.ticket_number),
  category: String(r.category),
  subcategory: String(r.subcategory),
  subject: String(r.subject),
  status: String(r.status),
  priority: String(r.priority),
  assignee: String(r.assignee ?? ""),
  department: String(r.department ?? ""),
  slaDeadline: (r.sla_deadline as string | null) ?? null,
  createdAt: new Date(String(r.created_at)).toISOString(),
  updatedAt: new Date(String(r.updated_at)).toISOString(),
  rating: r.rating == null ? null : Number(r.rating),
});

async function cache(t: OrbitTicket) {
  await sql()`
    UPDATE helpdesk_tickets SET status = ${t.status}, priority = ${t.priority},
      assignee = ${t.assigneeName ?? ""}, department = ${t.departmentName ?? ""},
      sla_deadline = ${t.slaDeadline}, updated_at = ${t.updatedAt}, synced_at = now()
    WHERE orbit_id = ${t.id}`;
}

/** The employee's tickets, newest first. Open tickets not synced for 2+ minutes are refreshed (max 10). */
export async function listMyTickets(me: Me): Promise<MyTicket[]> {
  const rows = (await sql()`
    SELECT * FROM helpdesk_tickets WHERE user_id = ${me.id} ORDER BY created_at DESC LIMIT 200`) as Record<string, unknown>[];
  if (orbitdeskConfigured()) {
    const stale = rows
      .filter((r) => !["closed"].includes(String(r.status)) && Date.now() - new Date(String(r.synced_at)).getTime() > 120_000)
      .slice(0, 10);
    const fresh = await Promise.allSettled(stale.map((r) => orbit<OrbitTicket>(me, `tickets/${Number(r.orbit_id)}`)));
    for (const f of fresh) if (f.status === "fulfilled" && f.value?.id) await cache(f.value);
    if (stale.length) {
      const again = (await sql()`
        SELECT * FROM helpdesk_tickets WHERE user_id = ${me.id} ORDER BY created_at DESC LIMIT 200`) as Record<string, unknown>[];
      return again.map(rowToTicket);
    }
  }
  return rows.map(rowToTicket);
}

export type NewTicket = { categoryId: string; subcategory: string; subject: string; description: string; priority?: string; details?: Record<string, unknown> };

export async function createTicket(me: Me, input: NewTicket): Promise<MyTicket> {
  const cat = CATEGORY_BY_ID[input.categoryId];
  const sub = cat?.subcategories.find((s) => s.name === input.subcategory);
  if (!cat || !sub) throw new HelpdeskError("Choose a category and subcategory.", 400);
  const subject = input.subject.trim();
  const description = input.description.trim();
  if (subject.length < 4 || subject.length > 200) throw new HelpdeskError("Subject should be 4–200 characters.", 400);
  if (description.length < 10 || description.length > 8000) throw new HelpdeskError("Describe the issue in 10–8000 characters.", 400);
  const priority = ["low", "medium", "high", "urgent"].includes(input.priority ?? "") ? input.priority! : (sub.priority ?? "medium");
  // topic-specific choices (e.g. the purpose of an employment confirmation): only the listed options are accepted
  const picked = (sub.fields ?? []).map((f) => {
    const v = String(input.details?.[f.id] ?? "");
    if (!f.options.includes(v)) throw new HelpdeskError(`Choose: ${f.label}.`, 400);
    return `${f.label}: ${v}`;
  });

  const departmentId = await departmentFor(me, cat.orbitDepartments);
  const header = [`Raised by: ${me.name} <${me.email}>`, me.title && `Title: ${me.title}`, `Department: ${me.department}`, `Via: magistick Get Help`]
    .filter(Boolean)
    .join("\n");

  const t = await orbit<OrbitTicket>(me, "tickets", {
    method: "POST",
    body: {
      subject,
      description: `${picked.length ? `${picked.join("\n")}\n\n` : ""}${description}\n\n---\n${header}`,
      priority,
      category: cat.name,
      subcategory: sub.name,
      ...(departmentId ? { departmentId } : {}),
      tags: ["magistick"],
    },
  });
  if (!t?.id) throw new HelpdeskError("OrbitDesk did not return the new ticket.");

  await sql()`
    INSERT INTO helpdesk_tickets (orbit_id, ticket_number, user_id, category, subcategory, subject, status, priority, assignee, department, sla_deadline, created_at, updated_at)
    VALUES (${t.id}, ${t.ticketNumber}, ${me.id}, ${cat.name}, ${sub.name}, ${subject}, ${t.status}, ${t.priority},
            ${t.assigneeName ?? ""}, ${t.departmentName ?? ""}, ${t.slaDeadline}, ${t.createdAt}, ${t.updatedAt})
    ON CONFLICT (orbit_id) DO NOTHING`;
  const [row] = (await sql()`SELECT * FROM helpdesk_tickets WHERE orbit_id = ${t.id}`) as Record<string, unknown>[];
  return rowToTicket(row);
}

async function ownedRow(me: Me, id: number) {
  const [row] = (await sql()`
    SELECT * FROM helpdesk_tickets WHERE orbit_id = ${id} AND user_id = ${me.id} LIMIT 1`) as Record<string, unknown>[];
  if (!row) throw new HelpdeskError("Ticket not found.", 404);
  return row;
}

export type Message = { id: number; from: "you" | "support"; author: string; body: string; at: string };
export type TicketView = MyTicket & {
  description: string;
  slaBreached: boolean;
  resolvedAt: string | null;
  /** until when the employee may reply after resolution (null while the ticket is not resolved) */
  replyUntil: string | null;
  canReply: boolean;
  ratingComment: string;
  messages: Message[];
  timeline: { label: string; at: string }[];
};

const HISTORY_LABEL: Record<string, (h: { oldValue: string | null; newValue: string | null }) => string | null> = {
  created: () => "Ticket raised",
  status_changed: (h) => `Status: ${(h.newValue ?? "").replace("_", " ")}`,
  assignee_changed: () => "Assigned to an agent",
  priority_changed: (h) => `Priority: ${h.newValue}`,
};

/** When the ticket last moved to resolved, if it is resolved now. */
function resolvedAtOf(t: OrbitTicket): string | null {
  if (t.status !== "resolved") return null;
  const h = (t.history ?? []).filter((x) => x.action === "status_changed" && x.newValue === "resolved").map((x) => x.createdAt).sort();
  return h.at(-1) ?? t.updatedAt;
}
const replyOpen = (t: OrbitTicket) => {
  if (t.status === "closed") return false;
  const at = resolvedAtOf(t);
  return !at || Date.now() - new Date(at).getTime() < REPLY_WINDOW_MS;
};

/** One ticket the employee owns, with public replies only, freshly read from OrbitDesk. */
export async function getMyTicket(me: Me, id: number): Promise<TicketView> {
  const row = await ownedRow(me, id);
  const t = await orbit<OrbitTicket>(me, `tickets/${id}`);
  await cache(t);
  const comments = (t.comments ?? (await orbit<OrbitComment[]>(me, `tickets/${id}/comments`))).filter((c) => c.isInternal === false);
  // the employee raised it as themselves, so their comments share the creator's id
  const messages: Message[] = comments.map((c) => {
    const yours = c.authorId === t.createdById;
    return { id: c.id, from: yours ? "you" : "support", author: yours ? me.name : c.authorName || "Support team", body: c.content, at: c.createdAt };
  });
  const timeline = (t.history ?? [])
    .map((h) => ({ label: HISTORY_LABEL[h.action]?.(h) ?? null, at: h.createdAt }))
    .filter((h): h is { label: string; at: string } => !!h.label);
  const base = rowToTicket({ ...row, status: t.status, priority: t.priority, assignee: t.assigneeName ?? "", department: t.departmentName ?? "", sla_deadline: t.slaDeadline, updated_at: t.updatedAt });
  const resolvedAt = resolvedAtOf(t);
  return {
    ...base,
    description: t.description.split("\n\n---\nRaised by:")[0],
    slaBreached: !!t.slaBreached,
    resolvedAt,
    replyUntil: resolvedAt ? new Date(new Date(resolvedAt).getTime() + REPLY_WINDOW_MS).toISOString() : null,
    canReply: replyOpen(t),
    ratingComment: String(row.rating_comment ?? ""),
    messages,
    timeline,
  };
}

/** Post the employee's public reply, as the employee. */
export async function replyToMyTicket(me: Me, id: number, text: string): Promise<void> {
  const body = text.trim();
  if (body.length < 1 || body.length > 6000) throw new HelpdeskError("Write a reply of up to 6000 characters.", 400);
  const row = await ownedRow(me, id);
  if (String(row.status) === "closed") throw new HelpdeskError("This ticket is closed. Raise a new one if you still need help.", 409);
  const t = await orbit<OrbitTicket>(me, `tickets/${id}`);
  if (!replyOpen(t)) throw new HelpdeskError("The 24-hour reply window for this ticket has ended. Raise a new ticket if you still need help.", 409);
  await orbit(me, `tickets/${id}/comments`, { method: "POST", body: { content: body, isInternal: false } });
  await sql()`UPDATE helpdesk_tickets SET synced_at = now() - interval '1 hour' WHERE orbit_id = ${id}`;
}

/** The employee's 1–5 star rating of a resolved ticket, once. */
export async function rateMyTicket(me: Me, id: number, stars: number, comment: string): Promise<void> {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new HelpdeskError("Pick 1 to 5 stars.", 400);
  const note = comment.trim().slice(0, 1000);
  const row = await ownedRow(me, id);
  if (row.rating != null) throw new HelpdeskError("You have already rated this ticket. Thank you.", 409);
  if (!["resolved", "closed"].includes(String(row.status))) throw new HelpdeskError("You can rate a ticket once it is resolved.", 409);
  // ServiceDesk keeps the rating on the ticket so agents see it; magistick keeps a copy for Get Help
  await orbit(me, `tickets/${id}/rating`, { method: "POST", body: { stars, comment: note } });
  await sql()`UPDATE helpdesk_tickets SET rating = ${stars}, rating_comment = ${note}, rated_at = now() WHERE orbit_id = ${id} AND user_id = ${me.id} AND rating IS NULL`;
}
