import { sql } from "./db";
import type { Me } from "./auth";
import { rankOf } from "./rbac";
import { canOpenApp } from "./access";

/**
 * My work — the Workday-style hub. Each thing stays in the app built for it (Tempo for shifts and time off,
 * Get Help/ServiceDesk for requests, Document Center for letters); magistick shows it in one place.
 * Tempo's tables (tm_*) share this database; if Tempo has not been opened yet they may not exist.
 */

const DAY_MIN = 570; // Tempo counts a leave day as a 9:30 shift

export type Shift = { day: string; kind: string; code: string; start: string; minutes: number };
export type Balance = { code: string; name: string; days: number; planned: number };
export type Work = {
  today: string;
  week: Shift[];
  balances: Balance[];
  myRequests: { pending: number; approvedUpcoming: number };
  wfmQueue: number | null;
  team: number;
  manager: { name: string; email: string } | null;
  help: { open: number; toRate: number };
  apps: { tempo: boolean; documents: boolean };
};

const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400_000).toISOString().slice(0, 10);
const safe = async <T>(f: () => Promise<T>, fallback: T) => {
  try {
    return await f();
  } catch {
    return fallback; // Tempo not set up yet
  }
};

export async function myWork(me: Me): Promise<Work> {
  const db = sql();
  const today = todayIST();
  const year = Number(today.slice(0, 4));
  const wfm = me.department === "wfm" || rankOf(me.level) >= rankOf("admin");

  const [week, balRows, used, names, reqs, queue, team, mgr, help, tempo, documents] = await Promise.all([
    safe(async () => (await db`
      SELECT to_char(day, 'YYYY-MM-DD') AS day, kind, code, start, minutes FROM tm_shifts
      WHERE user_id = ${me.id} AND published = TRUE AND day BETWEEN ${today} AND ${addDays(today, 6)} ORDER BY day`) as Shift[], []),
    safe(async () => (await db`SELECT code, earned, carried FROM tm_balances WHERE user_id = ${me.id} AND year = ${year}`) as { code: string; earned: number; carried: number }[], []),
    safe(async () => (await db`
      SELECT code, to_char(day, 'YYYY-MM-DD') AS day FROM tm_shifts
      WHERE user_id = ${me.id} AND kind = 'leave' AND day BETWEEN ${`${year}-01-01`} AND ${`${year}-12-31`}`) as { code: string; day: string }[], []),
    safe(async () => (await db`SELECT code, name FROM tm_activities WHERE kind = 'leave'`) as { code: string; name: string }[], []),
    safe(async () => (await db`
      SELECT status, count(*) AS n FROM tm_requests WHERE user_id = ${me.id} AND status IN ('pending','waitlisted') GROUP BY status`) as { status: string; n: number }[], []),
    wfm ? safe(async () => Number(((await db`SELECT count(*) AS n FROM tm_requests WHERE status IN ('pending','waitlisted')`) as { n: number }[])[0]?.n ?? 0), 0) : Promise.resolve(null),
    db`SELECT count(*) AS n FROM users WHERE manager_id = ${me.id} AND status = 'active'` as Promise<{ n: number }[]>,
    me.manager_id ? (db`SELECT name, email FROM users WHERE id = ${me.manager_id} LIMIT 1` as Promise<{ name: string; email: string }[]>) : Promise.resolve([]),
    db`SELECT
         sum(CASE WHEN status NOT IN ('resolved','closed') THEN 1 ELSE 0 END) AS open,
         sum(CASE WHEN status IN ('resolved','closed') AND rating IS NULL THEN 1 ELSE 0 END) AS to_rate
       FROM helpdesk_tickets WHERE user_id = ${me.id}` as Promise<{ open: number | null; to_rate: number | null }[]>,
    canOpenApp(me, "tempo"),
    canOpenApp(me, "document-center"),
  ]);

  const nameOf = new Map(names.map((n) => [n.code, n.name]));
  const codes = new Set([...balRows.map((b) => b.code), ...used.map((u) => u.code)].filter((c) => c !== "HOL" && (nameOf.size === 0 || nameOf.has(c))));
  const balances = Array.from(codes)
    .map((code) => {
      const b = balRows.find((x) => x.code === code);
      const taken = used.filter((u) => u.code === code && u.day <= today).length;
      const planned = used.filter((u) => u.code === code && u.day > today).length;
      const days = (Number(b?.earned ?? 0) + Number(b?.carried ?? 0)) / DAY_MIN - taken - planned;
      return { code, name: nameOf.get(code) ?? code, days: Math.round(days * 10) / 10, planned };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
  const upcomingLeave = used.filter((u) => u.day > today).length;

  return {
    today,
    week,
    balances,
    myRequests: { pending: reqs.reduce((s, r) => s + Number(r.n), 0), approvedUpcoming: upcomingLeave },
    wfmQueue: queue,
    team: Number(team[0]?.n ?? 0),
    manager: mgr[0] ? { name: String(mgr[0].name), email: String(mgr[0].email) } : null,
    help: { open: Number(help[0]?.open ?? 0), toRate: Number(help[0]?.to_rate ?? 0) },
    apps: { tempo, documents },
  };
}
