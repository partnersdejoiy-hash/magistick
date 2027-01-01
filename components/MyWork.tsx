"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/lib/roles";
import type { Work } from "@/lib/work";

const DAY = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" });
const end = (start: string, minutes: number) => {
  const [h, m] = start.split(":").map(Number);
  const t = (h * 60 + m + minutes) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
function shiftText(s: Work["week"][number] | undefined) {
  if (!s) return "Not scheduled";
  if (s.kind === "off") return "Day off";
  if (s.kind === "leave") return s.code === "HOL" ? "Holiday" : `On leave (${s.code})`;
  return s.start ? `${s.start} – ${end(s.start, s.minutes)}` : "Working";
}
const greet = () => {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

function Tile({ big, label, foot, href, tone = "white", cta }: { big: ReactNode; label: string; foot?: string; href?: string; tone?: "lime" | "white" | "ink"; cta?: string }) {
  const tones = { lime: "bg-gold text-ink", white: "bg-white text-ink", ink: "bg-nil text-white" };
  const body = (
    <>
      <p className={`text-[13px] font-semibold ${tone === "ink" ? "text-white/70" : "text-inksoft"}`}>{label}</p>
      <p className="mt-2 font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{big}</p>
      {foot && <p className={`mt-2 text-[13px] ${tone === "ink" ? "text-white/70" : "text-stone-600"}`}>{foot}</p>}
      {cta && <span className={`mt-4 inline-block text-[13px] font-semibold ${tone === "ink" ? "text-gold" : "text-ink"} underline decoration-2 underline-offset-4`}>{cta} →</span>}
    </>
  );
  const cls = `block rounded-3xl p-5 transition-transform duration-200 ${tones[tone]} ${href ? "hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" : ""}`;
  if (!href) return <div className={cls}>{body}</div>;
  return href.startsWith("/api/") ? <a href={href} className={cls}>{body}</a> : <Link href={href} className={cls}>{body}</Link>;
}

/** My work: today's shift, the week, leave, help, team and documents — each from the app that owns it. */
export default function MyWork() {
  const { user } = useSession();
  const [w, setW] = useState<Work | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/work", { cache: "no-store" })
      .then(async (r) => (r.ok ? setW(await r.json()) : setError((await r.json().catch(() => ({}))).error ?? "Couldn't load your work.")))
      .catch(() => setError("Couldn't reach magistick. Check your connection."));
  }, []);

  if (error) return <p className="rounded-2xl bg-bad-tint px-4 py-3 text-[14px] font-semibold text-bad">{error}</p>;
  if (!w || !user) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading">
        <div className="h-44 animate-pulse rounded-[2rem] bg-[#E6E1FA]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-white" />)}</div>
      </div>
    );
  }

  const tempo = (page: string) => (w.apps.tempo ? `/api/sso/tempo?next=${page}` : undefined);
  const today = w.week.find((s) => s.day === w.today);
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(w.today + "T00:00:00Z") + i * 86400_000).toISOString().slice(0, 10));
  const leaveLeft = w.balances.reduce((s, b) => s + Math.max(0, b.days), 0);

  return (
    <div className="space-y-5 rounded-[2.25rem] bg-[#ECE8FB] p-4 sm:p-7">
      {/* Today strip */}
      <section className="grid gap-4 rounded-[1.75rem] bg-nil p-6 text-white sm:p-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-[13px] font-semibold text-gold">Today · {new Date(w.today + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p>
          <h1 className="mt-2 font-display text-[38px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[52px]">
            {greet()}, {user.name.split(" ")[0]}.
          </h1>
          <p className="mt-3 max-w-md text-[15px] text-white/75">Your shift, leave, requests and team in one place. Each opens in the app that runs it.</p>
        </div>
        <div className="self-end rounded-3xl bg-gold p-5 text-ink">
          <p className="text-[13px] font-semibold text-gold-ink">Your shift today</p>
          <p className="mt-1 font-display text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{shiftText(today)}</p>
          {w.apps.tempo && (
            <a href={tempo("/schedule")} className="mt-3 inline-block text-[13px] font-semibold underline decoration-2 underline-offset-4">
              Open schedule in Tempo →
            </a>
          )}
        </div>
      </section>

      {/* Big numbers */}
      <section aria-label="At a glance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile tone="lime" big={w.balances.length ? leaveLeft.toLocaleString("en-IN", { maximumFractionDigits: 1 }) : "—"} label="Leave days left" foot={w.balances.length ? `${w.myRequests.approvedUpcoming} day${w.myRequests.approvedUpcoming === 1 ? "" : "s"} planned ahead` : "Balances appear once WFM sets them in Tempo"} href={tempo("/time-off")} cta={w.apps.tempo ? "Request time off" : undefined} />
        <Tile big={w.myRequests.pending} label="Your requests waiting" foot="Time off and schedule changes in Tempo" href={tempo("/time-off")} />
        <Tile big={w.help.open} label="Open help tickets" foot={w.help.toRate ? `${w.help.toRate} resolved, waiting for your rating` : "Raised from Get Help"} href="/help" cta={w.help.toRate ? "Rate them" : "Get help"} />
        {w.wfmQueue !== null ? (
          <Tile tone="ink" big={w.wfmQueue} label="Waiting for WFM approval" foot="Time off and trades across the floor" href={tempo("/approvals")} cta={w.apps.tempo ? "Review in Tempo" : undefined} />
        ) : (
          <Tile tone="ink" big={w.team} label={w.team === 1 ? "Person reports to you" : "People report to you"} foot={w.manager ? `You report to ${w.manager.name}` : "No manager set"} href="/team" cta="Open team" />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* The week */}
        <section aria-labelledby="week" className="rounded-3xl bg-white p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="week" className="text-[18px] font-bold text-ink">Next 7 days</h2>
            <p className="text-[12.5px] text-stone-500">Published shifts from Tempo</p>
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {days.map((d) => {
              const s = w.week.find((x) => x.day === d);
              const leave = s?.kind === "leave";
              return (
                <li key={d} className={`rounded-2xl p-3 ${d === w.today ? "bg-gold" : leave ? "bg-[#E6E1FA]" : "bg-parchment/60"}`}>
                  <p className="text-[12px] font-semibold text-inksoft">{DAY(d)}</p>
                  <p className="mt-1 text-[13.5px] font-bold leading-snug text-ink tabular-nums">{shiftText(s)}</p>
                </li>
              );
            })}
          </ol>
          {!w.week.length && <p className="mt-3 text-[13px] text-stone-500">No published shifts yet. WFM publishes the next week every Friday.</p>}
        </section>

        {/* Leave balances */}
        <section aria-labelledby="leave" className="rounded-3xl bg-white p-5 sm:p-6">
          <h2 id="leave" className="text-[18px] font-bold text-ink">Leave balance {w.today.slice(0, 4)}</h2>
          {w.balances.length ? (
            <ul className="mt-4 divide-y divide-line">
              {w.balances.map((b) => (
                <li key={b.code} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="text-[14px] text-inksoft">{b.name}</span>
                  <span className="font-display text-[22px] font-extrabold tabular-nums text-ink">
                    {b.days.toLocaleString("en-IN", { maximumFractionDigits: 1 })}
                    <span className="ml-1 text-[12px] font-semibold text-stone-500">days</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13.5px] text-stone-500">WFM hasn&apos;t set your leave for this year in Tempo yet.</p>
          )}
        </section>
      </div>

      {/* Me and my stuff */}
      <section aria-label="Me" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/profile" className="rounded-3xl bg-white p-5 transition-transform hover:-translate-y-0.5">
          <p className="text-[13px] font-semibold text-inksoft">Profile</p>
          <p className="mt-1 text-[17px] font-bold text-ink">{user.name}</p>
          <p className="text-[13.5px] text-stone-600">{user.title || "Add your title"}{w.manager ? ` · reports to ${w.manager.name}` : ""}</p>
          <span className="mt-3 inline-block text-[13px] font-semibold underline decoration-2 underline-offset-4">Edit profile or password →</span>
        </Link>
        {w.apps.documents ? (
          <a href="https://document-center.dejoiy.com/docs/" target="_blank" rel="noopener noreferrer" className="rounded-3xl bg-white p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[13px] font-semibold text-inksoft">Document Center</p>
            <p className="mt-1 text-[17px] font-bold text-ink">Letters, payslips and invoices</p>
            <p className="text-[13.5px] text-stone-600">Make them on DEJOIY letterhead.</p>
            <span className="mt-3 inline-block text-[13px] font-semibold underline decoration-2 underline-offset-4">Open document-center.dejoiy.com →</span>
          </a>
        ) : (
          <Link href="/help" className="rounded-3xl bg-white p-5 transition-transform hover:-translate-y-0.5">
            <p className="text-[13px] font-semibold text-inksoft">Letters and payslips</p>
            <p className="mt-1 text-[17px] font-bold text-ink">Need an employment or salary letter?</p>
            <p className="text-[13.5px] text-stone-600">Ask HR from Get Help; ServiceDesk makes it in Document Center.</p>
            <span className="mt-3 inline-block text-[13px] font-semibold underline decoration-2 underline-offset-4">Request a letter →</span>
          </Link>
        )}
        <Link href="/policies" className="rounded-3xl bg-white p-5 transition-transform hover:-translate-y-0.5">
          <p className="text-[13px] font-semibold text-inksoft">Policies</p>
          <p className="mt-1 text-[17px] font-bold text-ink">Leave, shifts, conduct and more</p>
          <p className="text-[13.5px] text-stone-600">The latest version of each, from SharePoint.</p>
          <span className="mt-3 inline-block text-[13px] font-semibold underline decoration-2 underline-offset-4">Read →</span>
        </Link>
      </section>
    </div>
  );
}
