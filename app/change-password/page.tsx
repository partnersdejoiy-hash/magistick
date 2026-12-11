"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/lib/roles";

const field =
  "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-gold-tint";

/** Change your own password. After an admin's temporary password, magistick sends people here before anything else. */
export default function ChangePassword() {
  const { user } = useSession();
  const forced = !!user?.mustChange;
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next = String(fd.get("next") ?? "");
    if (next !== String(fd.get("next2") ?? "")) return setMsg({ ok: false, text: "The two new passwords don't match." });
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/me/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ current: fd.get("current"), next }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ ok: false, text: j.error ?? "Couldn't change the password. Try again." });
      if (forced) return void window.location.replace("/");
      setMsg({ ok: true, text: "Password changed. Other devices are signed out." });
      e.currentTarget?.reset();
    } catch {
      setMsg({ ok: false, text: "Couldn't reach magistick. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div>
        <h1 className="font-display text-[38px] font-extrabold leading-none tracking-[-0.04em] text-ink">{forced ? "Choose your password" : "Change password"}</h1>
        <p className="mt-3 text-[14.5px] text-stone-600">
          {forced ? "You signed in with a temporary password. Pick your own to continue." : "At least 10 characters. Other devices will be signed out."}
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-3xl bg-white p-6 shadow-card sm:p-8">
        <label className="block text-[14px] font-semibold text-ink">
          {forced ? "Temporary password (from the email)" : "Current password"}
          <input name="current" type="password" required autoComplete="current-password" className={field} />
        </label>
        <label className="block text-[14px] font-semibold text-ink">
          New password
          <input name="next" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className={field} />
        </label>
        <label className="block text-[14px] font-semibold text-ink">
          Type it again
          <input name="next2" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className={field} />
        </label>
        {msg && <p role="status" className={`rounded-2xl px-4 py-3 text-[14px] font-semibold ${msg.ok ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad"}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="rounded-full bg-ink px-7 py-3.5 text-[15px] font-semibold text-white hover:bg-black disabled:opacity-60">
            {busy ? "Saving…" : "Save password"}
          </button>
          {!forced && <Link href="/profile" className="rounded-full bg-black/5 px-6 py-3.5 text-[15px] font-semibold text-ink hover:bg-black/10">Back to profile</Link>}
        </div>
      </form>
    </div>
  );
}
