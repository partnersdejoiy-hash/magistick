import { NextResponse, type NextRequest } from "next/server";
import { createHash, randomBytes } from "crypto";
import { here } from "@/lib/here";
import { getMe } from "@/lib/auth";
import { sql } from "@/lib/db";
import { canOpenApp } from "@/lib/access";

export const dynamic = "force-dynamic";

const ORBITDESK = process.env.ORBITDESK_URL || "https://orbitdesk.dejoiy.com";
// serve-me-now is the same OrbitDesk app on its own host (sessions are per host)
const SERVE_ME_NOW = process.env.SERVE_ME_NOW_URL || "https://serve-me-now.dejoiy.com";

/**
 * GET /api/sso/orbitdesk → one-click into OrbitDesk (ticketing).
 * Both apps share the bpo database, so the handoff is a one-minute, single-use
 * token row in od_sso_handoffs (only its hash is stored); OrbitDesk swaps it for its own session.
 */
export async function GET(req: NextRequest) {
  const smn = req.nextUrl.searchParams.get("to") === "serve-me-now";
  const target = smn ? SERVE_ME_NOW : ORBITDESK;
  const me = await getMe();
  if (!me) return NextResponse.redirect(here(req, `/login?next=${encodeURIComponent(`/api/sso/orbitdesk${smn ? "?to=serve-me-now" : ""}`)}`));
  if (me?.mustChange) return NextResponse.redirect(here(req, "/change-password"));
  if (!(await canOpenApp(me, smn ? "dejoiy-it" : "orbitdesk"))) return NextResponse.redirect(here(req, `/apps?blocked=${smn ? "dejoiy-it" : "orbitdesk"}`));
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  try {
    await sql()`INSERT INTO od_sso_handoffs (token_hash, email, expires_at)
      VALUES (${hash}, ${me.email}, NOW() + INTERVAL 60 SECOND)`;
  } catch {
    return NextResponse.redirect(`${target}/`); // OrbitDesk not set up yet
  }
  return NextResponse.redirect(`${target}/api/auth/sso?t=${token}`);
}
