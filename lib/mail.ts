/**
 * magistick's own mail (password resets and other account notices), through DEJOIY Swiss Mail.
 * Sent as "magistick" <no-reply@magistick.dejoiy.com>; the domain must be verified in Swiss Mail.
 * Needs SWISS_MAIL_API (a dsm_ key) in the environment.
 */
const API = (process.env.SWISS_MAIL_URL || "https://api-swiss.dejoiy.com").replace(/\/+$/, "");
const FROM = process.env.MAIL_FROM || "magistick <no-reply@magistick.dejoiy.com>";

export const mailReady = () => /dsm_[A-Za-z0-9_-]+/.test(process.env.SWISS_MAIL_API ?? "");

export async function sendMail(to: string, subject: string, html: string, text: string) {
  const key = /dsm_[A-Za-z0-9_-]+/.exec(process.env.SWISS_MAIL_API ?? "")?.[0];
  if (!key) throw new Error("SWISS_MAIL_API is not set");
  const r = await fetch(`${API}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text }),
  });
  if (!r.ok) throw new Error(`Swiss Mail ${r.status}: ${(await r.text()).slice(0, 160)}`);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The magistick mail look: dark band, lime button. */
export function mailPage(o: { heading: string; body: string; code?: string; cta: string; href: string; foot: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f1efe8;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:24px;overflow:hidden">
<tr><td style="background:#111;padding:20px 28px;color:#fff;font-weight:800;font-size:20px;letter-spacing:-0.03em"><span style="display:inline-block;background:#D9FF3A;color:#111;border-radius:999px;padding:2px 8px;margin-right:8px">:D</span>magistick</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:24px;letter-spacing:-0.03em">${esc(o.heading)}</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#44433f">${esc(o.body)}</p>
${o.code ? `<p style="margin:0 0 22px"><span style="display:inline-block;font:700 22px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:2px;background:#F3FFC2;border:1px solid #D9FF3A;padding:10px 14px;border-radius:12px;color:#111">${esc(o.code)}</span></p>` : ""}
<a href="${esc(o.href)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:999px">${esc(o.cta)} <span style="color:#D9FF3A">→</span></a>
<p style="margin:22px 0 0;font-size:12.5px;line-height:1.5;color:#8a8a80">${esc(o.foot)}</p>
</td></tr></table>
<p style="font-size:11px;color:#8a8a80;margin:14px 0 0">DEJOIY India Private Limited · internal use only</p>
</td></tr></table></body></html>`;
}
