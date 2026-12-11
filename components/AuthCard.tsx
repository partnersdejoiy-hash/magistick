import type { ReactNode } from "react";

/** The dark, glowing sign-in stage used by /forgot and /reset (same look as /login). */
export default function AuthCard({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <div className="login-stage fixed inset-0 z-40 overflow-y-auto overflow-x-hidden bg-[#0D0D0C] text-white">
      <span aria-hidden className="animate-drift-a pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-gold/25 blur-[110px]" />
      <span aria-hidden className="animate-drift-b pointer-events-none absolute -bottom-48 right-[-10rem] h-[38rem] w-[38rem] rounded-full bg-magenta/25 blur-[120px]" />
      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-5 py-10">
        <a href="/login" className="mb-8 font-display text-[40px] font-extrabold leading-none tracking-[-0.06em]">
          magi<span className="text-gold">stick</span><span className="text-magenta">.</span>
        </a>
        <section className="rounded-[2rem] bg-white p-7 text-ink shadow-[0_40px_120px_-30px_rgba(217,255,58,0.35)] sm:p-9">
          <h1 className="font-display text-[32px] font-extrabold leading-none tracking-[-0.04em]">{title}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-stone-600">{lede}</p>
          {children}
        </section>
        <p className="mt-5 text-center text-[12px] text-white/40">One magistick password opens every DEJOIY app.</p>
      </div>
    </div>
  );
}

export const fieldCls =
  "w-full rounded-2xl border-2 border-line bg-ground px-4 py-3.5 text-[15px] text-ink placeholder:text-stone-400 transition-colors focus:border-ink focus:bg-white focus:outline-none";
export const goCls =
  "btn-magic mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink px-6 text-[15.5px] font-bold text-white disabled:cursor-wait disabled:opacity-60";
