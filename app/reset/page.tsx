"use client";

import { useState } from "react";
import AuthCard, { fieldCls, goCls } from "@/components/AuthCard";

export default function Reset() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password !== String(fd.get("password2") ?? "")) return setMsg({ ok: false, text: "The two passwords don't match." });
    setBusy(true);
    const token = new URLSearchParams(window.location.search).get("t") ?? "";
    const r = await fetch("/api/auth/reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, password }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: "Done. Your new password works in every DEJOIY app." } : { ok: false, text: j.error ?? "Connection failed. Try again." });
  }
  return (
    <AuthCard title="New password" lede="At least 8 characters. You'll be signed out on other devices.">
      {msg?.ok ? (
        <>
          <p role="status" className="mt-6 rounded-2xl bg-ok-tint px-4 py-3 text-[13.5px] text-ok">{msg.text}</p>
          <a href="/login" className={goCls}>Sign in</a>
        </>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-stone-700">New password</span>
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={fieldCls} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-stone-700">Type it again</span>
            <input name="password2" type="password" required minLength={8} autoComplete="new-password" className={fieldCls} />
          </label>
          {msg && <p role="alert" className="rounded-2xl bg-bad-tint px-4 py-3 text-[13.5px] text-bad">{msg.text}</p>}
          <button disabled={busy} className={goCls}>{busy ? "Saving…" : "Save password"}</button>
          {msg && !msg.ok && <a href="/forgot" className="block text-center text-[13.5px] font-semibold text-stone-600 underline-offset-4 hover:underline">Get a new link</a>}
        </form>
      )}
    </AuthCard>
  );
}
