"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DEPARTMENTS } from "@/lib/rbac";
import { Stamp } from "@/components/Stamp";

/**
 * Sign-in — email + password. First ever sign-in bootstraps the admin
 * account from ADMIN_EMAIL / ADMIN_PASSWORD env vars (server-side).
 */
function LoginForm() {
  const search = useSearchParams();
  const next = search.get("next") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Sign-in failed. Check your email and password.");
        return;
      }
      // Full load so the session context picks up the new cookie.
      window.location.href = data.mustChange ? "/change-password" : next.startsWith("/") && !next.startsWith("//") ? next : "/";
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const [show, setShow] = useState(false);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    // Full-bleed: covers the portal header/footer while signed out.
    <div className="login-stage fixed inset-0 z-40 overflow-y-auto overflow-x-hidden bg-[#0D0D0C] text-white">
      <span aria-hidden className="animate-drift-a pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-gold/25 blur-[110px]" />
      <span aria-hidden className="animate-drift-b pointer-events-none absolute -bottom-48 right-[-10rem] h-[38rem] w-[38rem] rounded-full bg-magenta/25 blur-[120px]" />

      <div className="relative mx-auto grid min-h-[100dvh] max-w-7xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        {/* Brand side */}
        <section className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[12.5px] font-medium text-white/80 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-gold shadow-[0_0_12px_#D9FF3A]" /> DEJOIY BPO · internal
          </p>
          <h1 className="mt-6 font-display text-[64px] font-extrabold leading-[0.82] tracking-[-0.06em] sm:text-[104px] xl:text-[132px]">
            magi<span className="text-gold">stick</span>
            <span className="text-magenta">.</span>
          </h1>
          <p className="mt-6 max-w-md text-[16.5px] leading-relaxed text-white/70 text-pretty">
            Your whole DEJOIY day behind one door: apps, team updates, your reporting line and every ticket.
          </p>

          <ul className="mt-9 flex max-w-xl flex-wrap gap-2.5" aria-label="What's inside">
            {[
              ["OrbitDesk", "bg-gold text-ink", "-rotate-3"],
              ["Tempo", "bg-sky text-ink", "rotate-2"],
              ["Uplift", "bg-magenta text-ink", "-rotate-1"],
              ["Updates", "bg-white text-ink", "rotate-3"],
              ["Policies", "bg-mint text-ink", "-rotate-2"],
              ["Get Help", "bg-tang text-ink", "rotate-1"],
            ].map(([label, tone, tilt], i) => (
              <li
                key={label}
                className={`sticker ${tone} ${tilt} rounded-full px-4 py-2 text-[14px] font-bold shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)]`}
                style={{ animationDelay: `${i * 0.35}s` }}
              >
                {label}
              </li>
            ))}
          </ul>

          <div className="mt-10 hidden overflow-hidden border-y border-white/10 py-3 lg:block" aria-hidden>
            <div className="marquee flex w-max gap-8 text-[13px] font-medium uppercase tracking-[0.18em] text-white/35">
              {[...DEPARTMENTS, ...DEPARTMENTS].map((d, i) => (
                <span key={i} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: d.dye }} />
                  {d.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Form side */}
        <section className="relative">
          <span aria-hidden className="absolute -right-3 -top-5 z-10 rotate-12 rounded-full bg-gold px-3 py-1 font-display text-[13px] font-extrabold text-ink shadow-lg">
            hi there
          </span>
          <form
            onSubmit={submit}
            noValidate
            className="relative rounded-[2rem] bg-white p-7 text-ink shadow-[0_40px_120px_-30px_rgba(217,255,58,0.35)] sm:p-10"
          >
            <p className="text-[13.5px] font-medium text-stone-500">{hello}</p>
            <h2 className="mt-1 font-display text-[38px] font-extrabold leading-none tracking-[-0.04em]">Sign in</h2>
            <p className="mt-2 text-[14px] text-stone-600">Use your DEJOIY work email.</p>

            {error && (
              <p role="alert" className="mt-5 rounded-2xl border border-bad/30 bg-bad-tint px-4 py-3 text-[13.5px] text-bad">
                {error}
              </p>
            )}

            <label className="mt-7 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-stone-700">Work email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@dejoiy.com"
                className="w-full rounded-2xl border-2 border-line bg-ground px-4 py-3.5 text-[15px] text-ink placeholder:text-stone-400 transition-colors focus:border-ink focus:bg-white focus:outline-none"
              />
            </label>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-stone-700">Password</span>
              <span className="relative block">
                <input
                  type={show ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border-2 border-line bg-ground py-3.5 pl-4 pr-20 text-[15px] text-ink transition-colors focus:border-ink focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-stone-600 hover:bg-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
                  aria-pressed={show}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="btn-magic group mt-7 flex h-14 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2 text-[15.5px] font-bold text-white disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Let's go"}
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-ink transition-transform group-hover:translate-x-0.5" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </span>
            </button>

            <p className="mt-6 text-center text-[13.5px] text-stone-600">
              <a href={`/forgot${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`} className="font-semibold text-ink underline underline-offset-4 hover:text-stone-600">
                Forgot password?
              </a>
            </p>
          </form>
          <p className="mt-5 text-center text-[12px] text-white/40">DEJOIY India Pvt. Ltd. · Internal use only</p>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
