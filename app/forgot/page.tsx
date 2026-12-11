"use client";

import { useEffect, useState } from "react";
import AuthCard, { fieldCls, goCls } from "@/components/AuthCard";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("email");
    if (e) setEmail(e);
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/auth/forgot", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    setMsg(r?.ok ? { ok: true, text: j.message } : { ok: false, text: j.error ?? "Connection failed. Try again." });
  }
  return (
    <AuthCard title="Forgot password?" lede="Happens to the best of us. We'll mail you a link to choose a new one. It's the same password for every DEJOIY app.">
      <form onSubmit={submit} className="mt-6">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-stone-700">Work email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@dejoiy.com" className={fieldCls} />
        </label>
        {msg && (
          <p role="status" className={`mt-4 rounded-2xl px-4 py-3 text-[13.5px] ${msg.ok ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad"}`}>{msg.text}</p>
        )}
        <button disabled={busy || msg?.ok} className={goCls}>{busy ? "Sending…" : msg?.ok ? "Check your inbox" : "Send me a link"}</button>
        <a href="/login" className="mt-4 block text-center text-[13.5px] font-semibold text-stone-600 underline-offset-4 hover:underline">Back to sign in</a>
      </form>
    </AuthCard>
  );
}
