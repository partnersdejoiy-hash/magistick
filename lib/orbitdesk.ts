/**
 * Server-side OrbitDesk client for magistick (Get Help).
 *
 * Both apps share the bpo database, so OrbitDesk keeps a service key in
 * od_system_settings and magistick reads it from there: no env vars or
 * passwords to manage. Every call names the employee it acts for
 * (x-orbit-act-as), so tickets and replies belong to that employee in
 * OrbitDesk and serve-me-now as well. The browser never sees the key.
 */
import { sql } from "./sql-mysql";

const BASE = (process.env.ORBITDESK_BASE_URL || process.env.ORBITDESK_URL || "https://orbitdesk.dejoiy.com").replace(/\/$/, "");

export function orbitdeskConfigured(): boolean {
  return true;
}

let key: { value: string; at: number } | null = null;
async function serviceKey(): Promise<string> {
  if (key && Date.now() - key.at < 5 * 60_000) return key.value;
  const rows = (await sql()`SELECT value FROM od_system_settings WHERE \`key\` = 'service_key' LIMIT 1`) as { value: string }[];
  key = { value: String(rows[0]?.value ?? ""), at: Date.now() };
  return key.value;
}

export type ProxyResult = { status: number; body: string; contentType: string };

/** Forward one request to the OrbitDesk API as `actAs` (an active magistick email). `subPath` is the part after /api/. */
export async function proxyToOrbitDesk(
  subPath: string,
  init: { method?: string; body?: string; query?: string; actAs: string },
): Promise<ProxyResult> {
  const value = await serviceKey();
  if (!value) {
    return { status: 503, contentType: "application/json", body: JSON.stringify({ error: "OrbitDesk is not set up yet." }) };
  }
  const res = await fetch(`${BASE}/api/${subPath}${init.query ?? ""}`, {
    method: (init.method ?? "GET").toUpperCase(),
    headers: {
      "Content-Type": "application/json",
      "x-orbit-service-key": value,
      "x-orbit-act-as": init.actAs,
      Origin: BASE,
    },
    body: init.body,
    redirect: "manual",
  });
  if (res.status === 401) key = null; // key rotated: re-read next time
  return { status: res.status, body: await res.text(), contentType: res.headers.get("content-type") ?? "application/json" };
}
