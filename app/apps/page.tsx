import AppCatalog from "@/components/AppCatalog";

export const metadata = { title: "Apps — magistick" };

const NAMES: Record<string, string> = { orbitdesk: "OrbitDesk", "dejoiy-it": "serve-me-now", tempo: "Tempo", uplift: "Uplift" };

export default function AppsPage({ searchParams }: { searchParams: { q?: string; blocked?: string } }) {
  const blocked = searchParams.blocked ? NAMES[searchParams.blocked] ?? "That app" : "";
  return (
    <div>
      <h1 className="text-[24px] font-semibold tracking-tight text-ink">Apps</h1>
      <p className="mt-1 text-[14px] text-stone-600">
        Every tool open to you. Pin the ones you use daily; they stay on top everywhere.
      </p>
      {blocked && (
        <p role="alert" className="mt-4 rounded-lg border border-bad/30 bg-bad-tint px-4 py-3 text-[14px] text-bad">
          {blocked} isn&apos;t switched on for your account. Ask your manager or an admin to give you access in magistick.
        </p>
      )}
      <div className="mt-6">
        <AppCatalog initialQuery={searchParams.q ?? ""} />
      </div>
    </div>
  );
}
