import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { sql, ensureSchema } from "@/lib/db";
import { mailPage, sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

const SAME = { ok: true, message: "If that email has a magistick account, a reset link is on its way. It works for 30 minutes." };

/**
 * POST /api/auth/forgot { email } → mails a one-time, 30-minute reset link from no-reply@magistick.dejoiy.com.
 * Always answers the same way, so it never tells anyone whether an email has an account.
 * Every DEJOIY app's "Forgot password?" lands here; one magistick password opens them all.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { email?: unknown };
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Enter your work email." }, { status: 400 });
  }
  await ensureSchema();
  const db = sql();
  const [u] = (await db`SELECT id, name, status FROM users WHERE lower(email) = ${email} LIMIT 1`) as { id: string; name: string; status: string }[];
  if (!u || u.status !== "active") return NextResponse.json(SAME);
  // at most 3 links an hour per person
  const [c] = (await db`SELECT COUNT(*) AS n FROM org_password_resets WHERE user_id = ${u.id} AND created_at > now() - INTERVAL 1 HOUR`) as { n: number | string }[];
  if (Number(c?.n ?? 0) >= 3) return NextResponse.json(SAME);
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  await db`INSERT INTO org_password_resets (token_hash, user_id, expires_at) VALUES (${hash}, ${u.id}, now() + INTERVAL 30 MINUTE)`;
  // fixed origin, never the request's Host header (a forged Host must not end up in the mail)
  const link = `${(process.env.MAGISTICK_URL || "https://magistick.dejoiy.com").replace(/\/$/, "")}/reset?t=${token}`;
  const first = u.name.trim().split(/\s+/)[0] || "there";
  try {
    await sendMail(
      email,
      "Reset your magistick password",
      mailPage({
        heading: `Hi ${first}, let's get you back in`,
        body: "Tap the button to choose a new password. It's the same password for magistick, OrbitDesk, serve-me-now, Tempo, Uplift and every DEJOIY app.",
        cta: "Choose a new password",
        href: link,
        foot: "This link works once, for 30 minutes. If you didn't ask for it, ignore this mail; your password stays the same.",
      }),
      `Hi ${first},\n\nChoose a new magistick password here (works once, for 30 minutes):\n${link}\n\nIf you didn't ask for this, ignore this mail.`,
    );
  } catch (err) {
    console.error("[forgot] mail not sent", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "We couldn't send the mail right now. Try again in a few minutes or ask HR." }, { status: 503 });
  }
  return NextResponse.json(SAME);
}
