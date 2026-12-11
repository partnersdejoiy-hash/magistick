import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { requireMe, hashPassword } from "@/lib/auth";
import { sql, logAudit } from "@/lib/db";
import { loadPeople, mayManage } from "@/lib/people";
import { mailPage, mailReady, sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // no 0/O, 1/l/I look-alikes
const tempPassword = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/**
 * POST /api/admin/users/:id/temp-password — emails the person a temporary password from no-reply@magistick.dejoiy.com,
 * signs them out everywhere, and makes them choose their own password at next sign-in. The admin never sees it.
 */
export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const g = await requireMe(["manage_users_team", "manage_users_dept", "manage_users_all"]);
  if ("error" in g) return g.error;
  const people = await loadPeople();
  const byId = new Map(people.map((p) => [p.id, p]));
  const target = byId.get(ctx.params.id);
  if (!target) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (target.id === g.me.id) return NextResponse.json({ error: "Change your own password from your profile." }, { status: 400 });
  if (!mayManage(g.me, target, byId)) return NextResponse.json({ error: "That person is outside your scope." }, { status: 403 });
  if (target.status !== "active") return NextResponse.json({ error: "Activate the account first." }, { status: 409 });
  if (!mailReady()) return NextResponse.json({ error: "Mail is not set up (SWISS_MAIL_API), so the password can't be sent." }, { status: 503 });

  const temp = tempPassword();
  const origin = process.env.MAGISTICK_URL || "https://magistick.dejoiy.com";
  const html = mailPage({
    heading: "Your temporary password",
    body: `Hi ${target.name.split(" ")[0]}, ${g.me.name} has reset your magistick password. Sign in with this temporary password; magistick will then ask you to choose your own.`,
    code: temp,
    cta: "Sign in to magistick",
    href: `${origin}/login`,
    foot: "Didn't expect this? Tell your manager or IT straight away.",
  });
  // send first: if the mail fails, the old password keeps working
  try {
    await sendMail(target.email, "Your temporary magistick password", html, `Your temporary magistick password: ${temp}\nSign in at ${origin}/login and choose a new password.`);
  } catch {
    return NextResponse.json({ error: "The email could not be sent. Nothing was changed." }, { status: 502 });
  }
  // +1: a session signed in this same second must end too (sessions count whole seconds)
  const now = Math.floor(Date.now() / 1000) + 1;
  await sql()`UPDATE users SET password_hash = ${await hashPassword(temp)}, must_change_password = 1, password_changed_at = ${now} WHERE id = ${target.id}`;
  await logAudit(g.me, "user.temp_password", target.name, `emailed to ${target.email}`);
  return NextResponse.json({ ok: true, sentTo: target.email });
}
