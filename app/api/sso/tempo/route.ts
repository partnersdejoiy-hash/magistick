import { NextResponse, type NextRequest } from "next/server";
import { here } from "@/lib/here";
import { SignJWT } from "jose";
import { getMe } from "@/lib/auth";
import { canOpenApp } from "@/lib/access";

export const dynamic = "force-dynamic";

const TEMPO = process.env.TEMPO_URL || "https://tempo.dejoiy.com";

/**
 * GET /api/sso/tempo → one-click into Tempo (DEJOIY's scheduling tool, a separate app).
 * Signs a one-minute token for the "tempo-handoff" audience with TEMPO_SECRET (shared with Tempo only);
 * Tempo swaps it for its own session. Signed out → magistick sign-in first, then back here.
 */
export async function GET(req: NextRequest) {
  const me = await getMe();
  const secret = process.env.TEMPO_SECRET;
  if (!secret) return NextResponse.redirect(`${TEMPO}/login`);
  const next = req.nextUrl.searchParams.get("next") ?? "";
  const land = /^\/[a-z-]*$/.test(next) ? next : "";
  if (!me) return NextResponse.redirect(here(req, `/login?next=${encodeURIComponent(`/api/sso/tempo${land ? `?next=${land}` : ""}`)}`));
  if (me?.mustChange) return NextResponse.redirect(here(req, "/change-password"));
  if (!(await canOpenApp(me, "tempo"))) return NextResponse.redirect(here(req, "/apps?blocked=tempo"));
  const t = await new SignJWT({ id: me.id })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("tempo-handoff")
    .setIssuedAt()
    .setExpirationTime("60s")
    .sign(new TextEncoder().encode(secret));
  return NextResponse.redirect(`${TEMPO}/sso?t=${encodeURIComponent(t)}${land ? `&next=${land}` : ""}`);
}
