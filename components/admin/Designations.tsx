"use client";

import { useEffect, useMemo, useState } from "react";
import { DEPARTMENTS, LEVELS, LEVEL_BY_ID, TIERS, type DeptId, type LevelId } from "@/lib/rbac";
import { useSession } from "@/lib/roles";
import { Stamp } from "../Stamp";
import { Notice, SectionHead, api, btn, inputCls } from "./ui";

type Row = { id: number; department: string; title: string; level: LevelId; active: boolean };

const LEVEL_CHOICES = LEVELS.filter((l) => l.id !== "super_admin");

/** Departments and every job title in them. The same lists feed OrbitDesk, serve-me-now, Tempo and Uplift. */
export default function Designations() {
  const { user } = useSession();
  const canEdit = !!user && (user.level === "super_admin" || user.perms.includes("manage_roles"));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [dept, setDept] = useState<DeptId>("leadership");
  const [draft, setDraft] = useState<{ title: string; level: LevelId }>({ title: "", level: "associate" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ designations: Row[] }>("/api/admin/org").then((d) => setRows(d.designations), (e) => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of rows ?? []) if (r.active) c[r.department] = (c[r.department] ?? 0) + 1;
    return c;
  }, [rows]);
  const list = (rows ?? []).filter((r) => r.department === dept && r.active);

  async function call(method: "POST" | "PATCH", body: object) {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ designations: Row[] }>("/api/admin/org", { method, body: JSON.stringify(body) });
      setRows(d.designations);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-w-0">
      <SectionHead title="Departments & designations">
        One list for every DEJOIY BPO app. A person&apos;s department and designation chosen here show the same way in
        OrbitDesk, serve-me-now, Tempo and Uplift. Each designation carries a level, and the level decides what someone can do.
      </SectionHead>

      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="The five tiers">
        {TIERS.map((t) => (
          <div key={t.id} className="min-w-0 rounded-lg border border-line bg-panel px-3 py-2">
            <p className="text-[13px] font-semibold text-ink">{t.label}</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-stone-500">{t.levels.map((l) => LEVEL_BY_ID[l].label.split(" (")[0]).join(", ")}</p>
          </div>
        ))}
      </div>

      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

      <div className="grid min-w-0 gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Departments" className="flex min-w-0 gap-1 overflow-x-auto no-scrollbar lg:flex-col">
          {DEPARTMENTS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDept(d.id)}
              aria-current={dept === d.id ? "true" : undefined}
              className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-left text-[13.5px] transition-colors ${
                dept === d.id ? "bg-ink text-white" : "text-stone-700 hover:bg-ground"
              }`}
            >
              <Stamp dept={d.id} size={13} color={dept === d.id ? "#fff" : undefined} />
              <span className="flex-1">{d.label}</span>
              <span className={`text-[12px] tabular-nums ${dept === d.id ? "text-white/70" : "text-stone-400"}`}>{counts[d.id] ?? 0}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0">
          {!rows ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-ground" />)}
            </div>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
              {list.length === 0 && <li className="px-4 py-6 text-[13.5px] text-stone-500">No designations yet. Add the first one below.</li>}
              {list.map((r) => (
                <li key={r.id} className="grid items-center gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_15rem_auto]">
                  {canEdit ? (
                    <input
                      className={inputCls}
                      defaultValue={r.title}
                      aria-label={`Title for ${r.title}`}
                      onBlur={(e) => e.target.value.trim() !== r.title && call("PATCH", { id: r.id, title: e.target.value })}
                    />
                  ) : (
                    <span className="text-[14px] text-ink">{r.title}</span>
                  )}
                  {canEdit ? (
                    <select
                      className={inputCls}
                      value={r.level}
                      aria-label={`Level for ${r.title}`}
                      onChange={(e) => call("PATCH", { id: r.id, level: e.target.value })}
                    >
                      {LEVEL_CHOICES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                    </select>
                  ) : (
                    <span className="text-[12.5px] text-stone-500">{LEVEL_BY_ID[r.level]?.label}</span>
                  )}
                  {canEdit && (
                    <button type="button" className={`${btn.quiet} justify-self-start`} disabled={busy} onClick={() => call("PATCH", { id: r.id, active: false })} aria-label={`Remove ${r.title}`}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canEdit && rows && (
            <form
              className="mt-4 grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_15rem_auto]"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await call("POST", { department: dept, ...draft })) setDraft({ title: "", level: draft.level });
              }}
            >
              <label className="min-w-0">
                <span className="mb-1 block text-[12.5px] font-medium text-stone-700">New designation in {DEPARTMENTS.find((d) => d.id === dept)?.label}</span>
                <input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Night Shift Supervisor" required minLength={2} />
              </label>
              <select className={inputCls} aria-label="Level" value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as LevelId })}>
                {LEVEL_CHOICES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
              <button className={btn.primary} disabled={busy || draft.title.trim().length < 2}>Add</button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
