"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEPARTMENTS, DEPT_BY_ID, LEVELS, LEVEL_BY_ID, isDept, isLevel } from "@/lib/rbac";
import { Stamp } from "../Stamp";
import { Notice, SectionHead, api, btn, inputCls } from "./ui";

type App = { id: string; name: string; color: string; logo: string };
type Person = { id: string; name: string; email: string; level: string; department: string; title: string };
type Rule = { blockedLevels: string[]; departments: string[] };
type State = "rule" | "allow" | "block";
type Data = { apps: App[]; people: Person[]; rules: Record<string, Rule>; overrides: { userId: string; appId: string; allowed: boolean }[] };

const key = (u: string, a: string) => `${u}|${a}`;
const NEXT: Record<State, State> = { rule: "allow", allow: "block", block: "rule" };
const levelLabel = (l: string) => (isLevel(l) ? LEVEL_BY_ID[l].label.split(" (")[0] : l);
const deptLabel = (d: string) => (isDept(d) ? DEPT_BY_ID[d].label : d);

function byRule(rule: Rule | undefined, p: Person) {
  if (p.level === "super_admin") return true;
  if (!rule) return true;
  return !rule.blockedLevels.includes(p.level) && (rule.departments.length === 0 || rule.departments.includes(p.department));
}

function ruleReason(rule: Rule | undefined, p: Person) {
  if (p.level === "super_admin") return "Super Admin always has every app";
  if (!rule) return "Open to everyone";
  if (rule.blockedLevels.includes(p.level)) return `Off for ${levelLabel(p.level)} by the app rule`;
  if (rule.departments.length && !rule.departments.includes(p.department)) return `Only for ${rule.departments.map(deptLabel).join(", ")}`;
  return rule.departments.length ? `On for ${deptLabel(p.department)}` : "On for everyone at this level";
}

/** One cell of the sheet: what this person gets for this app, and why. */
function Cell({ state, open, locked, onClick, label }: { state: State; open: boolean; locked: boolean; onClick: () => void; label: string }) {
  const look =
    state === "allow"
      ? "bg-ok text-white"
      : state === "block"
        ? "bg-bad text-white"
        : open
          ? "bg-ok-tint text-ok"
          : "bg-ground text-stone-400";
  const mark = state === "allow" ? "✓" : state === "block" ? "✕" : open ? "●" : "–";
  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`mx-auto grid h-8 w-8 place-items-center rounded-md text-[13px] font-bold transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${look}`}
    >
      {mark}
    </button>
  );
}

export default function AccessSheet() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [cells, setCells] = useState<Map<string, State>>(new Map());
  const [dept, setDept] = useState<string>("all");
  const [level, setLevel] = useState<string>("all");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [appsPicked, setAppsPicked] = useState<Set<string>>(new Set());
  const [person, setPerson] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api<Data>("/api/admin/access").then(
      (d) => {
        setData(d);
        setCells(new Map(d.overrides.map((o) => [key(o.userId, o.appId), o.allowed ? "allow" : "block"])));
      },
      (e) => setError(e.message),
    );
  }, []);
  useEffect(load, [load]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (data?.people ?? []).filter(
      (p) =>
        (dept === "all" || p.department === dept) &&
        (level === "all" || p.level === level) &&
        (!n || `${p.name} ${p.email} ${p.title}`.toLowerCase().includes(n)),
    );
  }, [data, dept, level, q]);

  const deptCount = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of data?.people ?? []) c[p.department] = (c[p.department] ?? 0) + 1;
    return c;
  }, [data]);

  const stateOf = (u: string, a: string): State => cells.get(key(u, a)) ?? "rule";

  async function save(userIds: string[], appIds: string[], state: State) {
    if (!userIds.length || !appIds.length) return;
    const before = new Map(cells);
    setCells((m) => {
      const next = new Map(m);
      for (const u of userIds) for (const a of appIds) state === "rule" ? next.delete(key(u, a)) : next.set(key(u, a), state);
      return next;
    });
    setBusy(true);
    setError("");
    try {
      const r = await api<{ changed: number }>("/api/admin/access", { method: "PUT", body: JSON.stringify({ userIds, appIds, state }) });
      if (userIds.length > 1 || appIds.length > 1) setNote(`Updated ${r.changed} cells.`);
    } catch (e) {
      setCells(before);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const bulkTargets = picked.size ? shown.filter((p) => picked.has(p.id)) : shown;
  const bulkApps = Array.from(appsPicked);
  const bulk = (state: State) => {
    const users = bulkTargets.filter((p) => p.level !== "super_admin").map((p) => p.id);
    if (state !== "rule" && !confirmBulk(users.length, bulkApps.length, state)) return;
    void save(users, bulkApps, state);
  };
  const confirmBulk = (u: number, a: number, s: State) =>
    u * a < 50 || window.confirm(`${s === "allow" ? "Allow" : "Block"} ${a} app${a > 1 ? "s" : ""} for ${u} people?`);

  if (error && !data) return <Notice kind="error">{error}</Notice>;

  return (
    <section className="min-w-0">
      <SectionHead title="App access sheet">
        Who can open what, across every DEJOIY app. Click a cell to cycle it: follow the rule, allow, block. Pick a department on the
        left or tick people to change many at once. Click a name to open that person&apos;s own sheet.
      </SectionHead>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-stone-600" aria-label="Legend">
        <span className="inline-flex items-center gap-1.5"><i className="grid h-5 w-5 place-items-center rounded bg-ok-tint not-italic text-ok">●</i> On by rule</span>
        <span className="inline-flex items-center gap-1.5"><i className="grid h-5 w-5 place-items-center rounded bg-ground not-italic text-stone-400">–</i> Off by rule</span>
        <span className="inline-flex items-center gap-1.5"><i className="grid h-5 w-5 place-items-center rounded bg-ok not-italic text-white">✓</i> Allowed for this person</span>
        <span className="inline-flex items-center gap-1.5"><i className="grid h-5 w-5 place-items-center rounded bg-bad not-italic text-white">✕</i> Blocked for this person</span>
      </div>

      {error && <div className="mb-3"><Notice kind="error">{error}</Notice></div>}
      {note && <div className="mb-3"><Notice kind="ok">{note}</Notice></div>}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Departments" className="flex min-w-0 gap-1 overflow-x-auto no-scrollbar xl:flex-col">
          <DeptButton active={dept === "all"} onClick={() => { setDept("all"); setPicked(new Set()); }} label="Everyone" count={data?.people.length ?? 0} />
          {DEPARTMENTS.filter((d) => deptCount[d.id]).map((d) => (
            <DeptButton
              key={d.id}
              active={dept === d.id}
              onClick={() => { setDept(d.id); setPicked(new Set()); }}
              label={d.label}
              count={deptCount[d.id]}
              stamp={d.id}
            />
          ))}
        </nav>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input className={`${inputCls} max-w-xs`} placeholder="Search name, email or designation" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
            <select className={`${inputCls} sm:max-w-[14rem]`} value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Filter by level">
              <option value="all">All levels</option>
              {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <span className="text-[12.5px] text-stone-500">{shown.length} people</span>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2.5">
            <span className="text-[13px] text-ink">
              <b>{picked.size ? picked.size : "All " + shown.length}</b> {picked.size ? "ticked" : "shown"} ·{" "}
              <b>{appsPicked.size || "no"}</b> app{appsPicked.size === 1 ? "" : "s"} picked
            </span>
            <span className="text-[12px] text-stone-500">Tick app names in the header to pick them.</span>
            <span className="ml-auto flex flex-wrap gap-2">
              <button type="button" className={btn.primary} disabled={busy || !bulkApps.length} onClick={() => bulk("allow")}>Allow</button>
              <button type="button" className={btn.danger} disabled={busy || !bulkApps.length} onClick={() => bulk("block")}>Block</button>
              <button type="button" className={btn.quiet} disabled={busy || !bulkApps.length} onClick={() => bulk("rule")}>Back to rule</button>
            </span>
          </div>

          {!data ? (
            <div className="h-64 animate-pulse rounded-xl bg-ground" aria-busy="true" />
          ) : (
            <div className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-panel scroll-thin">
              <table className="border-separate border-spacing-0 text-[13px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-30 min-w-[240px] border-b border-r border-line bg-parchment px-3 py-2 text-left">
                      <label className="inline-flex items-center gap-2 font-medium text-stone-700">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-ember"
                          checked={shown.length > 0 && shown.every((p) => picked.has(p.id))}
                          onChange={(e) => setPicked(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())}
                          aria-label="Tick everyone shown"
                        />
                        Person
                      </label>
                    </th>
                    {data.apps.map((a) => (
                      <th key={a.id} className="sticky top-0 z-20 min-w-[92px] border-b border-line bg-parchment px-2 py-2 text-center align-bottom">
                        <label className="flex cursor-pointer flex-col items-center gap-1">
                          <span className="grid h-7 w-7 place-items-center overflow-hidden rounded-lg text-[12px] font-bold text-white" style={{ background: a.color || "#121212" }}>
                            {a.logo ? <img src={a.logo} alt="" className="h-full w-full object-cover" /> : a.name[0]}
                          </span>
                          <span className="max-w-[84px] truncate text-[12px] font-semibold text-ink">{a.name}</span>
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-ember"
                            checked={appsPicked.has(a.id)}
                            onChange={(e) =>
                              setAppsPicked((s) => {
                                const n = new Set(s);
                                e.target.checked ? n.add(a.id) : n.delete(a.id);
                                return n;
                              })
                            }
                            aria-label={`Pick ${a.name} for bulk changes`}
                          />
                        </label>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => (
                    <tr key={p.id} className="group">
                      <td className="sticky left-0 z-10 border-b border-r border-line bg-panel px-3 py-1.5 group-hover:bg-ground">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-ember"
                            checked={picked.has(p.id)}
                            onChange={(e) =>
                              setPicked((s) => {
                                const n = new Set(s);
                                e.target.checked ? n.add(p.id) : n.delete(p.id);
                                return n;
                              })
                            }
                            aria-label={`Tick ${p.name}`}
                          />
                          <button type="button" onClick={() => setPerson(p)} className="min-w-0 text-left">
                            <span className="block truncate font-semibold text-ink hover:text-ember">{p.name}</span>
                            <span className="block truncate text-[11.5px] text-stone-500">
                              {p.title || levelLabel(p.level)} · {deptLabel(p.department)}
                            </span>
                          </button>
                        </div>
                      </td>
                      {data.apps.map((a) => {
                        const s = stateOf(p.id, a.id);
                        const open = byRule(data.rules[a.id], p);
                        return (
                          <td key={a.id} className="border-b border-line px-2 py-1.5 text-center group-hover:bg-ground">
                            <Cell
                              state={s}
                              open={open}
                              locked={p.level === "super_admin"}
                              label={`${p.name}, ${a.name}: ${s === "rule" ? (open ? "on by rule" : "off by rule") : s === "allow" ? "allowed" : "blocked"}`}
                              onClick={() => save([p.id], [a.id], NEXT[s])}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {shown.length === 0 && (
                    <tr><td colSpan={data.apps.length + 1} className="px-4 py-8 text-center text-stone-500">Nobody matches these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {person && data && (
        <PersonSheet
          person={person}
          apps={data.apps}
          rules={data.rules}
          stateOf={stateOf}
          busy={busy}
          onSet={(appId, s) => save([person.id], [appId], s)}
          onClose={() => setPerson(null)}
        />
      )}
    </section>
  );
}

function DeptButton({ active, onClick, label, count, stamp }: { active: boolean; onClick: () => void; label: string; count: number; stamp?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-left text-[13px] transition-colors ${active ? "bg-ink text-white" : "text-stone-700 hover:bg-ground"}`}
    >
      {stamp && isDept(stamp) ? <Stamp dept={stamp} size={12} color={active ? "#fff" : undefined} /> : <span className="h-3 w-3 rounded-full bg-ember" />}
      <span className="flex-1">{label}</span>
      <span className={`tabular-nums text-[12px] ${active ? "text-white/70" : "text-stone-400"}`}>{count}</span>
    </button>
  );
}

/** One person's own sheet: every app, what they get, and why. */
function PersonSheet({
  person,
  apps,
  rules,
  stateOf,
  busy,
  onSet,
  onClose,
}: {
  person: Person;
  apps: App[];
  rules: Record<string, Rule>;
  stateOf: (u: string, a: string) => State;
  busy: boolean;
  onSet: (appId: string, s: State) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const locked = person.level === "super_admin";
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${person.name}'s app access`}
        className="flex h-full w-full max-w-lg flex-col bg-panel shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[18px] font-semibold text-ink">{person.name}</h3>
            <p className="truncate text-[13px] text-stone-500">
              {[person.title, levelLabel(person.level), deptLabel(person.department)].filter(Boolean).join(" · ")}
            </p>
            <p className="truncate text-[12.5px] text-stone-400">{person.email}</p>
          </div>
          <button type="button" className={btn.quiet} onClick={onClose}>Close</button>
        </header>
        <ul className="flex-1 divide-y divide-line overflow-y-auto">
          {apps.map((a) => {
            const s = stateOf(person.id, a.id);
            const open = byRule(rules[a.id], person);
            const gets = s === "allow" || (s === "rule" && open) || locked;
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg text-[13px] font-bold text-white" style={{ background: a.color || "#121212" }}>
                  {a.logo ? <img src={a.logo} alt="" className="h-full w-full object-cover" /> : a.name[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{a.name} <span className={`ml-1 text-[12px] font-medium ${gets ? "text-ok" : "text-bad"}`}>{gets ? "Can open" : "Can't open"}</span></p>
                  <p className="text-[12px] text-stone-500">{s === "rule" ? ruleReason(rules[a.id], person) : s === "allow" ? "Allowed for this person" : "Blocked for this person"}</p>
                </div>
                <div role="radiogroup" aria-label={`${a.name} access`} className="inline-flex rounded-lg bg-ground p-0.5">
                  {(["rule", "allow", "block"] as State[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      role="radio"
                      aria-checked={s === o}
                      disabled={busy || locked}
                      onClick={() => onSet(a.id, o)}
                      className={`min-h-9 rounded-md px-3 text-[12.5px] font-medium transition-colors disabled:opacity-50 ${
                        s === o ? (o === "allow" ? "bg-ok text-white" : o === "block" ? "bg-bad text-white" : "bg-panel text-ink shadow-sm") : "text-stone-600"
                      }`}
                    >
                      {o === "rule" ? "Rule" : o === "allow" ? "Allow" : "Block"}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
