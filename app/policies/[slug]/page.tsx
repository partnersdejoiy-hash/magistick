import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconArrowRight } from "@/components/icons";
import { photoUrl } from "@/lib/photos";
import { POLICY_BY_SLUG } from "@/lib/policies";
import { SHAREPOINT, policyUrl } from "@/lib/policyLink";
import { policyFeed } from "@/lib/sharepoint";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = (await policyFeed())?.find((x) => x.slug === params.slug) ?? POLICY_BY_SLUG[params.slug];
  return { title: p ? `${p.title} — Policy Center` : "Policy Center" };
}

/** A policy, read inside magistick. The text comes live from SharePoint, which stays one click away. */
export default async function PolicyPage({ params }: Props) {
  const feed = await policyFeed();
  const look = POLICY_BY_SLUG[params.slug];
  const i = feed ? feed.findIndex((p) => p.slug === params.slug) : -1;
  if (feed ? i < 0 : !look) notFound();
  const policy = feed?.[i];
  const title = policy?.title ?? look.title;
  const near = feed ? [feed[i - 1], feed[i + 1]] : [];
  // links written as /something in SharePoint must still open there
  const body = policy?.body.replaceAll('href="/', `href="${SHAREPOINT}/`);
  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb">
        <Link href="/policies" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-stone-600 hover:text-ink">
          <IconArrowRight size={14} className="rotate-180" /> All policies
        </Link>
      </nav>

      <header className="relative isolate overflow-hidden rounded-3xl text-white shadow-lift">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN photo, sized via URL */}
        <img src={photoUrl(look?.photo ?? "teamwork", 1800)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-nil via-nil/80 to-nil/20" />
        <div className="max-w-2xl px-7 py-10 sm:px-12 sm:py-14">
          <p className="w-fit rounded-full px-3 py-1 text-[12.5px] font-bold text-nil" style={{ background: look?.accent ?? "#D4FF3A" }}>
            {look?.group ?? "Policy"}
          </p>
          <h1 className="mt-4 text-[32px] font-semibold leading-[1.08] sm:text-[44px]">{title}</h1>
          {policy && (
            <p className="mt-3 text-[14px] text-white/85">
              Updated {new Date(policy.updated).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
            </p>
          )}
          <a href={policyUrl(params.slug)} target="_blank" rel="noopener" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-[14px] font-bold text-nil hover:bg-white">
            Open in SharePoint <IconArrowRight size={15} />
            <span className="sr-only">(new tab)</span>
          </a>
        </div>
      </header>

      {body ? (
        <article className="rounded-3xl border border-line bg-panel px-6 py-8 sm:px-12 sm:py-10">
          <div className="policy-body" dangerouslySetInnerHTML={{ __html: body }} />
        </article>
      ) : (
        <p role="status" className="rounded-3xl border border-line bg-panel px-6 py-10 text-center text-[15px] text-stone-600">
          The policy text couldn’t load just now. Refresh in a minute, or open it in SharePoint.
        </p>
      )}

      {near.some(Boolean) && (
        <nav aria-label="More policies" className="grid gap-4 sm:grid-cols-2">
          {near.map((p, n) =>
            p ? (
              <Link key={p.slug} href={`/policies/${p.slug}`} className={`glow-card rounded-2xl border border-line bg-panel p-4 ${n ? "sm:col-start-2 sm:text-right" : ""}`}>
                <span className="text-[12.5px] text-stone-600">{n ? "Next" : "Previous"}</span>
                <span className="block font-semibold text-ink">{p.title}</span>
              </Link>
            ) : null,
          )}
        </nav>
      )}
    </div>
  );
}
