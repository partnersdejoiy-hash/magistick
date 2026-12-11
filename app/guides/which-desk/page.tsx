import Link from "next/link";
import { IconArrowRight } from "@/components/icons";

export const metadata = { title: "serve-me-now or OrbitDesk? — magistick" };

/* Same content as the two knowledge articles in serve-me-now and OrbitDesk. */
const DIFF: [string, string, string][] = [
  ["Who it's for", "Every DEJOIY person, for what they need to do their job", "The teams that run DEJOIY's operations: agents, team leads, managers and admins"],
  ["What you do there", "Ask for something, or report a problem, for yourself, your team or someone else", "Work through queues of tickets: pick up, reply, hit the deadline, escalate, report"],
  ["Typical requests", "Laptop, ID card, cab, salary slip, AC not working, shift swap", "Employment and background verifications from our websites, document requests, client and process issues"],
  ["How it starts", "Catalog (add to cart and send) or Report an issue", "New ticket, website forms, email, bulk upload"],
  ["Who works on it", "IT, Admin & Facilities, HR, Finance, Workforce and Training teams, in the Team console", "The department queue that owns the work"],
  ["How you hear back", "Email from ServiceDesk@serve-me-now.dejoiy.com, and My requests", "Inside OrbitDesk and its notifications"],
  ["Sign in", "Your magistick account, one click from magistick", "Your magistick account, one click from magistick"],
];

const WHERE: [string, string, string][] = [
  ["Laptop, headset, software or access", "serve-me-now → Catalog", "IT"],
  ["Laptop, VPN, email or a business app not working", "serve-me-now → Report an issue", "IT"],
  ["New, lost or damaged ID card, day pass, visitor pass", "serve-me-now → Catalog → Admin", "Admin & Facilities"],
  ["Cab, pickup address change, cab didn't come", "serve-me-now → Catalog → Admin", "Admin & Facilities"],
  ["AC, lights, washroom, pantry, furniture, something unsafe", "serve-me-now → Catalog → Facilities", "Admin & Facilities"],
  ["Experience letter, salary slip, NOC, update my details", "serve-me-now → Catalog → HR", "HR"],
  ["Reimbursement, allowance missing, salary question, PF", "serve-me-now → Catalog → Finance", "Finance"],
  ["Shift swap, week-off, overtime, login hours mismatch", "serve-me-now → Catalog → Workforce", "Workforce Management"],
  ["Training, course access, certification", "serve-me-now → Catalog → Learning", "Training & Development"],
  ["A quick HR, payroll, WFM or transport question while you're in magistick", "magistick → Get Help", "The same teams. Follow it in Get Help or serve-me-now"],
  ["A customer's employment or background verification", "Arrives from our websites into OrbitDesk → Employment / Background Verification", "The verification queue in OrbitDesk"],
  ["A document request for a client or customer", "OrbitDesk → Document Requests", "The owning department in OrbitDesk"],
  ["A client, process or system issue in your work queue", "OrbitDesk → New ticket", "The owning department in OrbitDesk"],
  ["A sexual harassment (POSH) complaint", "Not a ticket anywhere. Write to the Internal Committee", "Internal Committee"],
];

function Table({ head, rows, caption }: { head: [string, string, string]; rows: [string, string, string][]; caption: string }) {
  return (
    <>
    {/* phones: one card per row, each value labelled with its column */}
    <ul className="space-y-3 sm:hidden" aria-label={caption}>
      {rows.map(([a, b, c]) => (
        <li key={a} className="overflow-hidden rounded-2xl border-[1.5px] border-nil bg-panel">
          <p className="bg-nil px-4 py-2.5 text-[14px] font-semibold text-white">{a}</p>
          <dl className="divide-y divide-line text-[14px]">
            <div className="px-4 py-2.5"><dt className="text-[11.5px] font-bold text-stone-500">{head[1]}</dt><dd className="text-stone-800">{b}</dd></div>
            <div className="px-4 py-2.5"><dt className="text-[11.5px] font-bold text-stone-500">{head[2]}</dt><dd className="text-stone-800">{c}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto rounded-2xl border-[1.5px] border-nil bg-panel sm:block">
      <table className="w-full min-w-[620px] border-collapse text-left text-[14px] leading-relaxed">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-nil text-[12.5px] font-bold text-white">
          <tr>
            <th scope="col" className="px-4 py-3">{head[0]}</th>
            <th scope="col" className="px-4 py-3 text-gold">{head[1]}</th>
            <th scope="col" className="px-4 py-3 text-magenta">{head[2]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b, c]) => (
            <tr key={a} className="border-t border-line align-top">
              <th scope="row" className="w-[28%] bg-ground px-4 py-3 font-semibold text-ink">{a}</th>
              <td className="px-4 py-3 text-stone-700">{b}</td>
              <td className="px-4 py-3 text-stone-700">{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

function Shot({ src, alt }: { src: string; alt: string }) {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot */}
      <img src={src} alt={alt} loading="lazy" className="w-full rounded-2xl border-[1.5px] border-nil shadow-[6px_6px_0_#111]" />
      <figcaption className="mt-3 text-[13px] text-stone-500">{alt}</figcaption>
    </figure>
  );
}

export default function WhichDeskPage() {
  return (
    <div className="space-y-12">
      <section aria-labelledby="wd-h" className="relative isolate overflow-hidden rounded-3xl bg-nil text-white shadow-lift">
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative photo */}
        <img src="/guides/office-floor.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" />
        <div className="px-7 py-12 sm:px-12">
          <p className="w-fit rounded-full bg-gold px-3 py-1 text-[12.5px] font-bold text-nil">Guide</p>
          <h1 id="wd-h" className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.05] sm:text-[48px]">
            serve-me-now or <span className="text-gold">OrbitDesk?</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/85">
            <b className="text-white">Rule of thumb:</b> if it&rsquo;s something you or your team need to do your job, use serve-me-now.
            If it&rsquo;s work for a customer, a client or a DEJOIY process, it goes to OrbitDesk.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/api/sso/orbitdesk?to=serve-me-now" className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-[14px] font-bold text-nil hover:bg-white">
              Open serve-me-now <IconArrowRight size={15} />
            </a>
            <a href="/api/sso/orbitdesk" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[14px] font-semibold text-white ring-1 ring-white/25 hover:bg-white/20">
              Open OrbitDesk <IconArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="diff-h" className="space-y-4">
        <h2 id="diff-h" className="font-display text-[26px] font-semibold text-nil">Side by side</h2>
        <Table head={["", "serve-me-now", "OrbitDesk"]} rows={DIFF} caption="Differences between serve-me-now and OrbitDesk" />
      </section>

      <section aria-labelledby="where-h" className="space-y-4">
        <h2 id="where-h" className="font-display text-[26px] font-semibold text-nil">What to raise where, and who handles it</h2>
        <Table head={["What you need", "Raise it in", "Who handles it"]} rows={WHERE} caption="Where to raise each kind of request" />
      </section>

      <section aria-labelledby="smn-h" className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-start">
        <div>
          <h2 id="smn-h" className="font-display text-[26px] font-semibold text-nil">serve-me-now</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-stone-700">
            One place for what you need at work. Add things to the cart, choose who they&rsquo;re for (you, your team or someone else) and follow every reply. Updates come by email from ServiceDesk.
          </p>
          <Link href="/help" className="mt-4 inline-flex items-center gap-2 text-[14px] font-semibold text-ink underline decoration-gold decoration-2 underline-offset-4">
            Prefer to stay in magistick? Use Get Help <IconArrowRight size={14} />
          </Link>
        </div>
        <div className="space-y-6">
          <Shot src="/guides/smn-home.jpg" alt="serve-me-now home: search, report an issue, browse the catalog" />
          <Shot src="/guides/smn-catalog.jpg" alt="The catalog: add what you need to the cart and send it in one go" />
        </div>
      </section>

      <section aria-labelledby="od-h" className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-start">
        <div>
          <h2 id="od-h" className="font-display text-[26px] font-semibold text-nil">OrbitDesk</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-stone-700">
            Where DEJOIY&rsquo;s operations run: department queues, verifications from our websites, document requests, deadlines, automation and live reports for managers.
          </p>
        </div>
        <div className="space-y-6">
          <Shot src="/guides/orbitdesk-dashboard.jpg" alt="OrbitDesk dashboard: your queue and what needs attention today" />
          <Shot src="/guides/orbitdesk-tickets.jpg" alt="The ticket list: filter by status, priority, department and category" />
        </div>
      </section>

      <p className="text-[12.5px] text-stone-500">Photos: Unsplash. Screenshots: serve-me-now and OrbitDesk.</p>
    </div>
  );
}
