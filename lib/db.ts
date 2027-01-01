import { randomUUID } from "crypto";
import { ARTICLES } from "./data";
import { DEFAULT_DESIGNATIONS, DEPARTMENTS, LEVEL_IDS } from "./rbac";
import { postImageUrl } from "./postImages";
import { sql } from "./sql-mysql";
export { sql };

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     email TEXT UNIQUE NOT NULL,
     name TEXT NOT NULL,
     password_hash TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'employee',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS apps (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     blurb TEXT NOT NULL DEFAULT '',
     category TEXT NOT NULL DEFAULT 'Tools',
     href TEXT NOT NULL DEFAULT '#',
     icon TEXT NOT NULL DEFAULT 'globe',
     color TEXT NOT NULL DEFAULT '#2563EB',
     sort_order INTEGER NOT NULL DEFAULT 0,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS app_permissions (
     app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
     role TEXT NOT NULL,
     allowed BOOLEAN NOT NULL DEFAULT TRUE,
     PRIMARY KEY (app_id, role)
   )`,
  `CREATE TABLE IF NOT EXISTS posts (
     id TEXT PRIMARY KEY,
     slug TEXT UNIQUE NOT NULL,
     title TEXT NOT NULL,
     excerpt TEXT NOT NULL DEFAULT '',
     category TEXT NOT NULL DEFAULT 'Announcements',
     author TEXT NOT NULL DEFAULT '',
     date TEXT NOT NULL,
     body TEXT NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // ---- phase 3: BPO hierarchy, departments, permission matrix, audit ----
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS department TEXT NOT NULL DEFAULT 'operations'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS manager_id TEXT REFERENCES users(id) ON DELETE SET NULL`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'`,
  // Profile photo: a small data-URL JPEG; photo_at (epoch ms, 0 = none) busts caches.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS photo TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_at BIGINT NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS role_permissions (
     role TEXT NOT NULL,
     permission TEXT NOT NULL,
     allowed BOOLEAN NOT NULL,
     PRIMARY KEY (role, permission)
   )`,
  `CREATE TABLE IF NOT EXISTS app_departments (
     app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
     department TEXT NOT NULL,
     PRIMARY KEY (app_id, department)
   )`,
  `ALTER TABLE posts ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'all'`,
  // Update banners: photo ('' = category default, 'lib:<key>', or an uploaded data URL) and geography.
  `ALTER TABLE posts ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE posts ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT 'global'`,
  `CREATE TABLE IF NOT EXISTS audit_log (
     id TEXT PRIMARY KEY,
     actor_id TEXT,
     actor_name TEXT NOT NULL DEFAULT '',
     action TEXT NOT NULL,
     target TEXT NOT NULL DEFAULT '',
     detail TEXT NOT NULL DEFAULT '',
     at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // Old 3-role model → BPO ladder (idempotent: only touches old ids).
  `UPDATE users SET role = 'team_leader' WHERE role = 'collaborator'`,
  `UPDATE users SET role = 'associate' WHERE role = 'employee'`,
  // Get Help: which magistick user raised which OrbitDesk ticket (ownership +
  // a cached status so "My tickets" loads without calling OrbitDesk each time).
  `CREATE TABLE IF NOT EXISTS helpdesk_tickets (
     orbit_id INTEGER PRIMARY KEY,
     ticket_number TEXT NOT NULL,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     category TEXT NOT NULL,
     subcategory TEXT NOT NULL,
     subject TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'open',
     priority TEXT NOT NULL DEFAULT 'medium',
     assignee TEXT NOT NULL DEFAULT '',
     department TEXT NOT NULL DEFAULT '',
     sla_deadline TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS helpdesk_tickets_user_idx ON helpdesk_tickets (user_id, created_at DESC)`,
  // Get Help: the employee's star rating once ServiceDesk resolves a ticket
  `ALTER TABLE helpdesk_tickets ADD COLUMN IF NOT EXISTS rating INTEGER`,
  // Policy Center: Draft until HR, Leadership, a Director, an Admin or the Super admin publishes it
  `CREATE TABLE IF NOT EXISTS policy_status (
     slug VARCHAR(80) PRIMARY KEY,
     status VARCHAR(20) NOT NULL,
     decided_by_name VARCHAR(120) NOT NULL,
     decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // One-minute, single-use codes for SharePoint sign-in and its policy list (lib/sharepoint.ts). Only hashes are kept.
  `CREATE TABLE IF NOT EXISTS mg_sharepoint_codes (
     code_hash VARCHAR(64) PRIMARY KEY,
     kind VARCHAR(10) NOT NULL,
     user_id VARCHAR(64) NOT NULL DEFAULT '',
     expires_at DATETIME NOT NULL
   )`,
  // set when an admin emails a temporary password; the person must choose their own at next sign-in
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE helpdesk_tickets ADD COLUMN IF NOT EXISTS rating_comment TEXT`,
  `ALTER TABLE helpdesk_tickets ADD COLUMN IF NOT EXISTS rated_at TIMESTAMPTZ`,
  // App access: carry each old role's choice to the levels that replaced it.
  `INSERT INTO app_permissions (app_id, role, allowed)
   SELECT p.app_id, m.level, p.allowed FROM app_permissions p
   JOIN (SELECT 'admin' AS old, 'super_admin' AS level UNION ALL SELECT 'collaborator', 'dept_head' UNION ALL SELECT 'collaborator', 'sr_manager' UNION ALL SELECT 'collaborator', 'ops_manager' UNION ALL SELECT 'collaborator', 'asst_manager' UNION ALL SELECT 'collaborator', 'team_leader' UNION ALL SELECT 'employee', 'specialist' UNION ALL SELECT 'employee', 'sr_associate' UNION ALL SELECT 'employee', 'associate' UNION ALL SELECT 'employee', 'trainee') m ON m.old = p.role
   ON CONFLICT (app_id, role) DO NOTHING`,
  `DELETE FROM app_permissions WHERE role IN ('collaborator', 'employee')`,
  // The app's own logo (https URL); empty = show the app's initial.
  `ALTER TABLE apps ADD COLUMN IF NOT EXISTS logo TEXT NOT NULL DEFAULT ''`,
  // DEJOIY IT moved to serve-me-now.dejoiy.com (only rewrites the old seeded link).
  `UPDATE apps SET href = 'https://serve-me-now.dejoiy.com' WHERE id = 'dejoiy-it' AND href = 'https://it.dejoiy.com'`,
  // DEJOIY IT tile became serve-me-now with one-click sign-in
  `UPDATE apps SET name = 'serve-me-now', blurb = 'IT, Admin, HR & Finance requests in one place', color = '#121212',
     href = '/api/sso/orbitdesk?to=serve-me-now', logo = 'https://orbitdesk.dejoiy.com/serve-me-now-mark.svg'
   WHERE id = 'dejoiy-it' AND href = 'https://serve-me-now.dejoiy.com'`,
  // Shared org structure for every app on the BPO database (no mg_ prefix on purpose).
  `CREATE TABLE IF NOT EXISTS org_departments (
     id VARCHAR(64) PRIMARY KEY,
     name VARCHAR(120) NOT NULL,
     dye VARCHAR(16) NOT NULL DEFAULT '',
     sort_order INT NOT NULL DEFAULT 0,
     active BOOLEAN NOT NULL DEFAULT TRUE
   )`,
  `CREATE TABLE IF NOT EXISTS org_designations (
     id SERIAL PRIMARY KEY,
     department VARCHAR(64) NOT NULL,
     title VARCHAR(120) NOT NULL,
     level VARCHAR(32) NOT NULL,
     sort_order INT NOT NULL DEFAULT 0,
     active BOOLEAN NOT NULL DEFAULT TRUE,
     UNIQUE (department, title)
   )`,
  // Per-person app access set in the access sheet; overrides the level/department rule. Shared by every BPO app.
  `CREATE TABLE IF NOT EXISTS org_app_access (
     user_id VARCHAR(64) NOT NULL,
     app_id VARCHAR(64) NOT NULL,
     allowed BOOLEAN NOT NULL,
     updated_by VARCHAR(64) NOT NULL DEFAULT '',
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (user_id, app_id)
   )`,
  // Password reset links (only the hash is kept; single use, 30 minutes).
  `CREATE TABLE IF NOT EXISTS org_password_resets (
     token_hash VARCHAR(64) PRIMARY KEY,
     user_id VARCHAR(64) NOT NULL,
     expires_at TIMESTAMPTZ NOT NULL,
     used_at TIMESTAMPTZ NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // Signing in again is required everywhere after a password change.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at BIGINT NOT NULL DEFAULT 0`,
  // Director / CEO level sees every app an Admin sees.
  `INSERT INTO app_permissions (app_id, role, allowed)
   SELECT app_id, 'director', allowed FROM app_permissions WHERE role = 'admin'
   ON CONFLICT (app_id, role) DO NOTHING`,
];


/** The real DEJOIY apps (Chronix, OrbitDesk from 2026-10-05; DMail, Shine, DEJOIY IT added 2026-10-22). */
const SEED_APPS = [
  {
    id: "document-center",
    name: "Document Center",
    blurb: "Letters, certificates, payslips and invoices on DEJOIY letterhead",
    category: "Work",
    href: "https://document-center.dejoiy.com/docs/",
    icon: "book",
    color: "#FFD23F",
    sort_order: 9,
    logo: "",
  },
  {
    id: "chronix",
    name: "Chronix",
    blurb: "Your Chronix workspace",
    category: "Work",
    href: "https://chronix.dejoiy.com",
    icon: "clock",
    color: "#2563EB",
    sort_order: 1,
    logo: "",
  },
  {
    id: "orbitdesk",
    name: "OrbitDesk",
    blurb: "Support tickets & help desk",
    category: "Support",
    href: "/api/sso/orbitdesk",
    icon: "ticket",
    color: "#7C3AED",
    sort_order: 2,
    logo: "https://orbitdesk.dejoiy.com/favicon.png",
  },
  {
    id: "dmail",
    name: "DMail",
    blurb: "Your DEJOIY company mail",
    category: "Work",
    href: "https://mail.dejoiy.com",
    icon: "mail",
    color: "#FF5FA2",
    sort_order: 3,
    logo: "https://mail.dejoiy.com/assets/icons/apple-touch-icon.png",
  },
  {
    id: "shine",
    name: "Shine",
    blurb: "Meetings, chat & team communication",
    category: "Comms",
    href: "https://app.shine.dejoiy.com",
    icon: "video",
    color: "#D61F69",
    sort_order: 4,
    logo: "https://app.shine.dejoiy.com/logo.svg",
  },
  {
    id: "dejoiy-it",
    name: "serve-me-now",
    blurb: "IT, Admin, HR & Finance requests in one place",
    category: "Support",
    href: "/api/sso/orbitdesk?to=serve-me-now",
    icon: "wrench",
    color: "#121212",
    sort_order: 5,
    logo: "https://orbitdesk.dejoiy.com/serve-me-now-mark.svg",
  },
  {
    id: "uplift",
    name: "Uplift",
    blurb: "Coaching logs, 1:1s, wellness & growth",
    category: "Work",
    href: "/api/sso/uplift",
    icon: "award",
    color: "#FF5FA2",
    sort_order: 6,
    logo: "https://uplift.dejoiy.com/icon.svg",
  },
  {
    id: "tempo",
    name: "Tempo",
    blurb: "Schedules, shift trades & time off",
    category: "Work",
    href: "/api/sso/tempo",
    icon: "clock",
    color: "#D61F69",
    sort_order: 7,
    logo: "https://tempo.dejoiy.com/icon.svg",
  },
];

let ready: Promise<void> | null = null;

/** Create tables + seed apps/permissions/posts. Idempotent — safe to call often. */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const db = sql();
      for (const stmt of SCHEMA_STATEMENTS) {
        await db.query(stmt);
      }
      // Document Center starts limited to HR, Finance and Leadership; after that the admin's department rule stands.
      const docsNew = ((await db`SELECT id FROM apps WHERE id = 'document-center'`) as unknown[]).length === 0;
      // Seed the two real apps (never overwrite an admin's edits).
      for (const a of SEED_APPS) {
        await db`
          INSERT INTO apps (id, name, blurb, category, href, icon, color, sort_order)
          VALUES (${a.id}, ${a.name}, ${a.blurb}, ${a.category}, ${a.href}, ${a.icon}, ${a.color}, ${a.sort_order})
          ON CONFLICT (id) DO NOTHING`;
        // Fill the logo once; an admin's own logo is never overwritten.
        if (a.logo) await db`UPDATE apps SET logo = ${a.logo} WHERE id = ${a.id} AND logo = ''`;
        for (const role of LEVEL_IDS) {
          await db`
            INSERT INTO app_permissions (app_id, role, allowed)
            VALUES (${a.id}, ${role}, TRUE)
            ON CONFLICT (app_id, role) DO NOTHING`;
        }
      }
      // Document Center is the live app at document-center.dejoiy.com, not a copy inside magistick
      await db`UPDATE apps SET href = 'https://document-center.dejoiy.com/docs/' WHERE id = 'document-center' AND href = '/documents'`;
      if (docsNew) {
        for (const d of ["hr", "payroll", "leadership"]) {
          await db`INSERT INTO app_departments (app_id, department) VALUES ('document-center', ${d}) ON CONFLICT (app_id, department) DO NOTHING`;
        }
      }
      // Shared departments follow the code list; designations are seeded once, then edited in admin.
      for (let i = 0; i < DEPARTMENTS.length; i++) {
        const d = DEPARTMENTS[i];
        await db`
          INSERT INTO org_departments (id, name, dye, sort_order, active) VALUES (${d.id}, ${d.label}, ${d.dye}, ${i}, TRUE)
          ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, dye = EXCLUDED.dye, sort_order = EXCLUDED.sort_order`;
        const titles = DEFAULT_DESIGNATIONS[d.id];
        for (let j = 0; j < titles.length; j++) {
          const [title, level] = titles[j];
          await db`
            INSERT INTO org_designations (department, title, level, sort_order) VALUES (${d.id}, ${title}, ${level}, ${j})
            ON CONFLICT (department, title) DO NOTHING`;
        }
      }
      // OrbitDesk tile: one-click sign-in instead of a bare link (only if an admin hasn't changed it).
      await db`UPDATE apps SET href = '/api/sso/orbitdesk' WHERE id = 'orbitdesk' AND href IN ('https://orbitdesk.dejoiy.com', 'https://orbitdesk.dejoiy.com/')`;
      // Exactly one owner: the ADMIN_EMAIL account (or the oldest admin) is Super Admin.
      const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
      await db`UPDATE users SET role = 'super_admin' WHERE role = 'admin' AND lower(email) = ${owner}`;
      await db`
        UPDATE users SET role = 'super_admin' WHERE id = (
          SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1
        ) AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'super_admin')`;
      // Seed bulletin posts once, from the curated article set.
      const count = (await db`SELECT COUNT(*)::int AS c FROM posts`) as { c: number }[];
      if (count[0].c === 0) {
        for (const a of ARTICLES) {
          await db`
            INSERT INTO posts (id, slug, title, excerpt, category, author, date, body)
            VALUES (${randomUUID()}, ${a.slug}, ${a.title}, ${a.excerpt}, ${a.category}, ${a.author}, ${a.date}, ${JSON.stringify(a.body)})
            ON CONFLICT (slug) DO NOTHING`;
        }
      }
      // Guide posts (added by slug, so they also reach a feed that's already seeded)
      const guidePosts = [
        { slug: "serve-me-now-or-orbitdesk", title: "serve-me-now or OrbitDesk? Where to raise what", excerpt: "One simple rule, a side-by-side table and a list of what goes where, with who handles it.", category: "Support", image: "/guides/office-floor.jpg", body: ["Two tools, one simple rule. If it's something you or your team need to do your job, like a laptop, an ID card, a cab, a letter from HR or a salary question, use serve-me-now. If it's work for a customer, a client or a DEJOIY process, like a verification request from our websites or a document request, it goes to OrbitDesk.", "serve-me-now is the self-service desk for every DEJOIY person. Pick from 89 ready-made requests across IT, Admin, Facilities, HR, Finance, Workforce and Learning, add them to the cart and send them together, for yourself, your team or someone else. Every reply reaches you by email from ServiceDesk and shows in My requests.", "OrbitDesk is where our operations run. Department queues pick up tickets, reply, meet their deadlines and close them, with automation and live reports for managers.", "Still in magistick? Get Help works too: tickets you raise there go to the same teams, and you can follow them in Get Help or in serve-me-now.", "The full guide below has a side-by-side table and a list of what to raise where, with who handles it.", "[Read the guide: serve-me-now or OrbitDesk?](/guides/which-desk)", "[serve-me-now article: what it's for and what to raise where](https://serve-me-now.dejoiy.com/it/knowledge/32)", "[OrbitDesk article: what it's for and what to raise where](https://orbitdesk.dejoiy.com/knowledge/33)"] },
        { slug: "meet-serve-me-now", title: "Meet serve-me-now: ask for anything you need at work", excerpt: "A shop-style catalog for IT, Admin, HR, Finance and more. Add to cart, send, and follow every reply.", category: "Announcements", image: "/guides/two-at-laptop.jpg", body: ["serve-me-now is live. It's the one place to ask IT, Admin, Facilities, HR, Finance, Workforce and Training for what you need at work, and to follow every reply until it's done.", "Browse the catalog like a shop: new or lost ID card, laptop, cab, salary slip, experience letter, shift swap, reimbursement and more. Add what you need to the cart and send it in one go. Choose who it's for: you, your team, or someone else, like a new joiner who isn't in the directory yet.", "Something broken? Use Report an issue. Stuck on something small? The knowledge base has quick fixes for slow laptops, VPN, headsets, lost ID cards, payslips and more.", "You sign in with your magistick account. The serve-me-now tile on your home page opens it with one click.", "[Open serve-me-now](/api/sso/orbitdesk?to=serve-me-now)", "[What to raise where: read the serve-me-now article](https://serve-me-now.dejoiy.com/it/knowledge/32)"] },
      ];
      for (const g of guidePosts) {
        await db`
          INSERT INTO posts (id, slug, title, excerpt, category, author, date, body, image)
          VALUES (${randomUUID()}, ${g.slug}, ${g.title}, ${g.excerpt}, ${g.category}, ${"DEJOIY Service Desk"}, ${"2026-12-10"}, ${JSON.stringify(g.body)}, ${g.image})
          ON CONFLICT (slug) DO NOTHING`;
      }
      // the old Get Help post described a separate IT tool; rewrite it only if nobody has edited it since
      await db`
        UPDATE posts SET body = ${JSON.stringify(["Get Help is the quickest way to raise a ticket without leaving magistick: HR, payroll, workforce management, transport, facilities, and anything about magistick itself. Pick a category, describe what you need, and follow the ticket right here with every reply and status change.", "For anything you can order or request, like a laptop, an ID card, a cab, a letter or access to a tool, use serve-me-now. It has a full catalog for IT, Admin, Facilities, HR, Finance, Workforce and Learning, a cart for several things at once, and a knowledge base. The serve-me-now card on the Get Help page signs you in with one click.", "Tickets from both places go to the same teams, and replies reach you by email with a button that brings you straight back to your ticket. If a resolved ticket's fix didn't stick, reply in the same thread rather than opening a duplicate.", "[Not sure where to raise it? Read the guide](/guides/which-desk)"])},
          title = ${"How Get Help and serve-me-now work together"},
          excerpt = ${"Quick tickets in Get Help, everything you can order in serve-me-now. Same teams, same replies."},
          updated_at = now()
        WHERE slug = 'how-get-help-works' AND body LIKE '%Submit IT Ticket button%'`;
    })().catch((err) => {
      ready = null; // let the next call retry
      throw err;
    });
  }
  return ready;
}

export type DbApp = {
  id: string;
  name: string;
  blurb: string;
  category: string;
  href: string;
  icon: string;
  logo: string;
  color: string;
  sort_order: number;
};

export type DbPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  date: string;
  body: string[];
  audience: string; // 'all' or a department id
  region: string; // 'global' or a location name
  imageUrl: string; // banner to show
  image: string; // '', 'lib:<key>' or 'data' (an upload)
};

/** Input shape for creating/updating a bulletin post. */
export type PostInput = {
  title: string;
  excerpt: string;
  category: string;
  author: string;
  date: string; // YYYY-MM-DD
  body: string[];
  audience: string; // 'all' or a department id
  region?: string; // 'global' (default) or a location name
  image?: string; // '', 'lib:<key>' or a data-URL JPEG
};

export function rowToPost(row: Record<string, unknown>): DbPost {
  let body: string[] = [];
  try {
    const parsed: unknown = JSON.parse(String(row.body ?? "[]"));
    if (Array.isArray(parsed)) body = parsed.filter((p): p is string => typeof p === "string");
  } catch {
    body = [];
  }
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    excerpt: String(row.excerpt ?? ""),
    category: String(row.category ?? "Announcements"),
    author: String(row.author ?? ""),
    date: String(row.date ?? ""),
    body,
    audience: String(row.audience ?? "all"),
    region: String(row.region ?? "global"),
    image: String(row.image ?? ""),
    imageUrl: postImageUrl(String(row.id), String(row.image ?? ""), String(row.category ?? "")),
  };
}

export async function logAudit(
  actor: { id: string; name: string },
  action: string,
  target: string,
  detail = "",
) {
  try {
    await sql()`
      INSERT INTO audit_log (id, actor_id, actor_name, action, target, detail)
      VALUES (${randomUUID()}, ${actor.id}, ${actor.name}, ${action}, ${target}, ${detail})`;
  } catch {
    /* audit must never block the action it records */
  }
}
