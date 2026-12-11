"use client";
import { useState } from "react";

export default function AdminReset() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password !== String(fd.get("password2") ?? "")) return setMsg({ ok: false, text: "The two passwords don't match." });
    setBusy(true);
    const token = new URLSearchParams(window.location.search).get("t") ?? "";
    const r = await fetch("/api/auth/admin-reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, password }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Password saved. Sign in with it now." } : { ok: false, text: j.error ?? "Something went wrong. Try again." });
  }
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <div className="rounded-3xl border border-line bg-panel p-7 shadow-card">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Set your admin password</h1>
        <p className="mt-2 text-sm text-inksoft">For the magistick owner account. At least 10 characters.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-ink">New password
            <input name="password" type="password" required minLength={10} autoComplete="new-password" className="mt-1.5 w-full rounded-xl border border-line px-3 py-2.5 text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-gold-tint" />
          </label>
          <label className="block text-sm font-semibold text-ink">Type it again
            <input name="password2" type="password" required autoComplete="new-password" className="mt-1.5 w-full rounded-xl border border-line px-3 py-2.5 text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-gold-tint" />
          </label>
          {msg && <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad"}`}>{msg.text}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-ember px-4 py-3 font-semibold text-white hover:bg-ember-deep disabled:opacity-60">{busy ? "Saving…" : "Save password"}</button>
          {msg?.ok && <a href="/login" className="block text-center text-sm font-semibold text-ink underline">Go to sign in</a>}
        </form>
      </div>
    </main>
  );
}
