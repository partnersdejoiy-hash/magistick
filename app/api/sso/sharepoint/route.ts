import { NextResponse, type NextRequest } from "next/server";
import { getMe } from "@/lib/auth";
import { here } from "@/lib/here";
import { SHAREPOINT } from "@/lib/policyLink";
import { makeCode } from "@/lib/sharepoint";

export const dynamic = "force-dynamic";

/**
 * GET /api/sso/sharepoint?state= → one-click into SharePoint. SharePoint starts this and checks that
 * the same state comes back. Signed out → magistick sign-in first, then back here.
 * Every active employee may use it: policies are for everyone.
 */
export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state") ?? "";
  if (!/^[a-f0-9]{32}$/.test(state)) return NextResponse.redirect(`${SHAREPOINT}/sso_start`);
  const me = await getMe();
  if (!me) return NextResponse.redirect(here(req, `/login?next=${encodeURIComponent(`/api/sso/sharepoint?state=${state}`)}`));
  if (me.mustChange) return NextResponse.redirect(here(req, "/change-password"));
  return NextResponse.redirect(`${SHAREPOINT}/sso?code=${await makeCode("login", me.id)}&state=${state}`);
}
