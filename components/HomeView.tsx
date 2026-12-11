"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/roles";
import type { DeptId, LevelId } from "@/lib/rbac";
import AppRail from "./AppRail";
import FeaturedCarousel from "./FeaturedCarousel";
import PolicyHighlights from "./PolicyHighlights";
import MoreFromUs from "./MoreFromUs";
import { useGeoView } from "./GeoToggle";
import UpdatesFeed from "./UpdatesFeed";
import { Avatar, DeptTag, LevelTag } from "./Stamp";
import { IconArrowRight, IconTicket } from "./icons";

type Card = { id: string; name: string; title: string; level: LevelId; department: DeptId; reports: number };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomeView() {
  const { user } = useSession();
  const [manager, setManager] = useState<Card | null>(null);
  const [geo, setGeo] = useGeoView();

  useEffect(() => {
    if (!user) return;
    fetch("/api/directory", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setManager(d.chain?.length ? d.chain[d.chain.length - 1] : null);
      })
      .catch(() => {});
  }, [user]);

  return (
    <div className="space-y-8">
      <section aria-labelledby="hello" className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-8 text-white sm:px-10 sm:py-11">
          <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/30 blur-3xl" />
          <span aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-magenta/25 blur-3xl" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[12.5px] font-semibold text-white/80">
              <span className="h-2 w-2 rounded-full bg-gold shadow-[0_0_10px_#D9FF3A]" /> DEJOIY BPO · magistick
            </p>
            <h1 id="hello" className="mt-5 font-display text-[44px] font-extrabold leading-[0.92] tracking-[-0.045em] sm:text-[72px]">
              {greeting()}
              {user && (
                <>
                  ,<br />
                  <span className="text-gold">{user.name.split(" ")[0]}</span>
                  <span className="text-magenta">.</span>
                </>
              )}
            </h1>
            {user && (
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[13.5px] font-medium">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-1.5 py-1">
                  <LevelTag level={user.level} />
                  <DeptTag dept={user.department} />
                </span>
                {user.title && <span className="rounded-full bg-white/10 px-3 py-1 text-white/85">{user.title}</span>}
                {manager && (
                  <Link href={`/directory?id=${manager.id}`} className="rounded-full bg-white/10 px-3 py-1 text-white/85 hover:bg-white/20">
                    Reports to {manager.name}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[2rem] bg-gold p-6 sm:p-8">
          <span aria-hidden className="absolute right-5 top-5 rotate-12 rounded-full bg-ink px-3 py-1 font-display text-[12px] font-extrabold text-gold">
            that&apos;s you
          </span>
          {user ? (
            <span className="w-fit -rotate-3 rounded-[1.75rem] bg-white p-1.5 shadow-[0_18px_40px_-18px_rgba(17,17,17,0.45)]">
              <Avatar id={user.id} v={user.photo_at} name={user.name} dept={user.department} size={96} />
            </span>
          ) : (
            <span className="skeleton h-[104px] w-[104px] rounded-3xl" />
          )}
          <div>
            <p className="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink">Need something sorted?</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/help" className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[14.5px] font-semibold text-white transition-transform hover:-translate-y-0.5">
                <IconTicket size={17} className="text-gold" /> Raise a ticket
              </Link>
              <Link href="/profile" className="inline-flex items-center rounded-full bg-white/80 px-5 py-3 text-[14.5px] font-semibold text-ink hover:bg-white">
                Edit profile
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="apps-h">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 id="apps-h" className="font-display text-[28px] font-extrabold tracking-[-0.03em] text-ink">Your apps</h2>
          <Link href="/apps" className="flex items-center gap-1 text-[13px] font-medium text-ember hover:underline">
            All apps <IconArrowRight size={14} />
          </Link>
        </div>
        <AppRail />
      </section>

      <FeaturedCarousel view={geo} onView={setGeo} />

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section aria-labelledby="upd-h" className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="upd-h" className="font-display text-[28px] font-extrabold tracking-[-0.03em] text-ink">
              Latest updates
            </h2>
            <Link href="/updates" className="flex items-center gap-1 text-[13px] font-medium text-ember hover:underline">
              All updates <IconArrowRight size={14} />
            </Link>
          </div>
          <UpdatesFeed limit={6} geo={geo} />
        </section>

        <MoreFromUs geo={geo} />
      </div>

      <PolicyHighlights />
    </div>
  );
}
