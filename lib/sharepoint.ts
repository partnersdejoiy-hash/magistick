/**
 * Server side of the SharePoint (Dejoiy Hub) link.
 *
 * The two apps have separate databases and share no key. magistick makes a one-minute, single-use
 * code (only its hash is stored); SharePoint sends the code back to magistick over HTTPS to learn
 * who it belongs to. The same code, with kind "feed", lets magistick read the policy list.
 */
import { createHash, randomBytes } from "crypto";
import { ensureSchema, sql } from "./db";
import { SHAREPOINT } from "./policyLink";

export type CodeKind = "login" | "feed";
const hash = (code: string) => createHash("sha256").update(code).digest("hex");

export async function makeCode(kind: CodeKind, userId = ""): Promise<string> {
  await ensureSchema();
  const code = randomBytes(32).toString("hex");
  await sql()`DELETE FROM mg_sharepoint_codes WHERE expires_at < NOW()`;
  await sql()`INSERT INTO mg_sharepoint_codes (code_hash, kind, user_id, expires_at) VALUES (${hash(code)}, ${kind}, ${userId}, NOW() + INTERVAL 60 SECOND)`;
  return code;
}

/** Uses the code up: the row is deleted in the same statement that reads it, so it works once. */
export async function spendCode(code: string): Promise<{ kind: CodeKind; userId: string } | null> {
  if (!/^[a-f0-9]{64}$/.test(code)) return null;
  await ensureSchema();
  const rows = (await sql()`DELETE FROM mg_sharepoint_codes WHERE code_hash = ${hash(code)} AND expires_at > NOW() RETURNING kind, user_id`) as { kind: CodeKind; user_id: string }[];
  return rows[0] ? { kind: rows[0].kind, userId: String(rows[0].user_id) } : null;
}

export type PolicyItem = { slug: string; title: string; summary: string; updated: string };
/** body: HTML that SharePoint has already rebuilt from its short list of allowed tags. */
export type PolicyText = PolicyItem & { body: string };
let feed: { items: PolicyText[]; at: number } | null = null;

/** Published policies in SharePoint. Cached for a minute; null when SharePoint can't be reached and nothing is cached. */
export async function policyFeed(): Promise<PolicyText[] | null> {
  if (feed && Date.now() - feed.at < 60_000) return feed.items;
  try {
    const r = await fetch(`${SHAREPOINT}/policy_feed`, { headers: { "X-Handoff": await makeCode("feed") }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`SharePoint answered ${r.status}`);
    feed = { items: (await r.json()) as PolicyText[], at: Date.now() };
  } catch (e) {
    console.error("policy feed:", e);
  }
  return feed?.items ?? null;
}
