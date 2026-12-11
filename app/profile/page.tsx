"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/roles";
import { Avatar, DeptTag, LevelTag } from "@/components/Stamp";

export default function ProfilePage() {
  const { user, refresh } = useSession();
  const [form, setForm] = useState({ name: "", title: "", location: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) setForm({ name: user.name === "Super Admin" ? "" : user.name, title: user.title ?? "", location: user.location ?? "" });
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      await refresh();
      setMsg({ ok: true, text: "Saved. Your name now shows across magistick, Tempo and Uplift." });
    } else setMsg({ ok: false, text: j.error ?? "Couldn't save. Try again." });
  }

  if (!user) return <div className="skeleton h-72 rounded-3xl" />;
  const field = "mt-1.5 w-full rounded-2xl border border-line bg-white px-4 py-3 text-[15px] text-ink placeholder:text-stone-400 focus:border-ink focus:outline-none";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="flex flex-wrap items-center gap-5 rounded-3xl bg-gold px-6 py-7 sm:px-9">
        <span className="-rotate-3 rounded-[1.5rem] bg-white p-1.5">
          <Avatar id={user.id} v={user.photo_at} name={user.name} dept={user.department} size={80} />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-[40px] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[54px]">Your profile</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <LevelTag level={user.level} />
            <DeptTag dept={user.department} />
          </div>
        </div>
      </section>
      <form onSubmit={save} className="space-y-5 rounded-3xl bg-white p-6 shadow-card sm:p-9">
        <label className="block text-[14px] font-semibold text-ink">
          Full name
          <input required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Deepak Sharma" className={field} autoComplete="name" />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-[14px] font-semibold text-ink">
            Job title
            <input maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Founder" className={field} />
          </label>
          <label className="block text-[14px] font-semibold text-ink">
            Location
            <input maxLength={80} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="New Delhi" className={field} />
          </label>
        </div>
        <p className="text-[13px] text-stone-500">
          Email ({user.email}), level, department and manager are set by an admin. Change your photo from the account menu at the top right.
        </p>
        {msg && <p role="status" className={`rounded-2xl px-4 py-3 text-[14px] font-semibold ${msg.ok ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad"}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="rounded-full bg-ink px-7 py-3.5 text-[15px] font-semibold text-white hover:bg-black disabled:opacity-60">{busy ? "Saving…" : "Save profile"}</button>
          <Link href="/" className="rounded-full bg-black/5 px-6 py-3.5 text-[15px] font-semibold text-ink hover:bg-black/10">Back home</Link>
        </div>
      </form>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-card sm:px-9">
        <div>
          <h2 className="text-[18px] font-bold text-ink">Password</h2>
          <p className="mt-1 text-[13.5px] text-stone-500">Signs you out on every other device.</p>
        </div>
        <Link href="/change-password" className="rounded-full bg-black/5 px-6 py-3 text-[14.5px] font-semibold text-ink hover:bg-black/10">Change password</Link>
      </section>
    </div>
  );
}
