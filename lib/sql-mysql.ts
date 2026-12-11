import mysql from "mysql2/promise";
import { existsSync } from "fs";

/**
 * MySQL (Hostinger "bpo" database) behind the same sql() shape the app used with Postgres:
 * sql()`SELECT ... WHERE id = ${id}` and sql().query(text, params), both resolving to rows.
 * translate() rewrites the Postgres bits this codebase uses, so the queries elsewhere stay as written.
 * magistick's tables are stored as mg_* so they never clash with other tables in the shared BPO database.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rows = Record<string, any>[];
type Sql = {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<Rows>;
  query(text: string, params?: unknown[]): Promise<Rows>;
};

const LONG = /^(ack_note|action_items|agenda|blurb|body|comment|detail|excerpt|notes?|reason|remarks|text|decision_note|photo|image|logo|items|scores|segments|extras)$/i;
const JSON_COLS = new Set(["extras", "segments", "items", "scores"]);
// A plain regex literal: the production minifier mangled the escapes of a new RegExp(`...`) version.
const TABLE_RE = /\b(FROM|JOIN|INTO|UPDATE|EXISTS|REFERENCES|TABLE|ON)(\s+)(users|apps|app_permissions|app_departments|posts|role_permissions|helpdesk_tickets|audit_log|policy_status)\b(?!\s*\.)/gi;

function toChar(s: string): string {
  let out = "";
  let i = 0;
  const re = /to_char\(/gi;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    let depth = 1, j = m.index + m[0].length, comma = -1;
    for (; j < s.length && depth; j++) {
      if (s[j] === "(") depth++;
      else if (s[j] === ")") depth--;
      else if (s[j] === "," && depth === 1) comma = j;
    }
    if (comma < 0) continue;
    const expr = s.slice(m.index + m[0].length, comma);
    const fmt = s.slice(comma + 1, j - 1).trim()
      .replace(/HH24/g, "%H").replace(/YYYY/g, "%Y").replace(/MI/g, "%i").replace(/SS/g, "%s").replace(/MM/g, "%m").replace(/DD/g, "%d");
    out += s.slice(i, m.index) + `DATE_FORMAT(${expr}, ${fmt})`;
    i = j;
    re.lastIndex = j;
  }
  return out + s.slice(i);
}

export function translate(text: string): string {
  let s = text.replace(TABLE_RE, (_, kw, sp, t) => `${kw}${sp}mg_${t}`);
  if (/^\s*(CREATE TABLE|ALTER TABLE)/i.test(s)) {
    s = s
      .replace(/\bSERIAL PRIMARY KEY/gi, "INT AUTO_INCREMENT PRIMARY KEY")
      .replace(/\bTIMESTAMPTZ\b/gi, "DATETIME")
      .replace(/\bJSONB\b/gi, "LONGTEXT")
      .replace(/\bBYTEA\b/gi, "LONGBLOB")
      // No foreign keys: the shared BPO database's other tables and Hostinger's MariaDB reject some of them (errno 150).
      // shortcut: cascades are done in code where it matters (app delete); add FKs back if orphan rows ever show up.
      .replace(/\s+REFERENCES\s+[a-z_]+\s*\([a-z_]+\)(\s+ON DELETE (CASCADE|SET NULL|RESTRICT|NO ACTION))?/gi, "")
      .replace(/\b([a-z_]+)(\s+)TEXT\b/gi, (_, col, sp) => `${col}${sp}${LONG.test(col) ? "MEDIUMTEXT" : "VARCHAR(255)"}`);
    if (/^\s*CREATE TABLE/i.test(s)) s += " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
    return s;
  }
  let ignore = false;
  s = s.replace(/ON CONFLICT\s*(\([^)]*\))?\s*DO NOTHING/gi, () => { ignore = true; return ""; });
  if (ignore) s = s.replace(/^(\s*)INSERT\s+INTO/i, "$1INSERT IGNORE INTO");
  s = s
    .replace(/ON CONFLICT\s*\([^)]*\)\s*DO UPDATE SET/gi, "ON DUPLICATE KEY UPDATE")
    .replace(/\bEXCLUDED\.([a-z_]+)/gi, "VALUES($1)")
    .replace(/interval\s+'(\d+)\s+([a-z]+?)s?'/gi, (_, n, u) => `INTERVAL ${n} ${u.toUpperCase()}`)
    .replace(/([a-z_][a-z_0-9.]*)\s+AT TIME ZONE\s+'Asia\/Kolkata'/gi, "CONVERT_TZ($1, '+00:00', '+05:30')")
    .replace(/([a-z_][a-z_0-9.]*)::text\b/gi, "CAST($1 AS CHAR)")
    .replace(/::(int|integer|float|bigint|numeric|date)\b/gi, "")
    .replace(/=\s*ANY\(\s*\$(\d+)\s*\)/gi, "IN (§$1§)");
  return toChar(s);
}

/** $1-style placeholders (reusable, any order) to mysql "?" with a matching params list; ANY($n) arrays expand. */
export function bind(text: string, params: unknown[]): [string, unknown[]] {
  const out: unknown[] = [];
  const sql = text.replace(/§(\d+)§|\$(\d+)/g, (_, arr, one) => {
    if (arr) {
      const list = (params[Number(arr) - 1] as unknown[]) ?? [];
      if (!list.length) return "NULL";
      out.push(...list);
      return list.map(() => "?").join(", ");
    }
    out.push(params[Number(one) - 1]);
    return "?";
  });
  return [sql, out];
}

let _pool: mysql.Pool | null = null;
let _sql: Sql | null = null;

function pool(): mysql.Pool {
  if (_pool) return _pool;
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
  if (!DB_NAME || !DB_USER || !DB_PASSWORD) throw new Error("Database not configured: set DB_NAME, DB_USER and DB_PASSWORD in the Hostinger environment variables.");
  // Hostinger grants some DB users only for "localhost" (the unix socket), so use the socket when it exists.
  const socketPath = [process.env.DB_SOCKET, "/var/lib/mysql/mysql.sock", "/run/mysqld/mysqld.sock", "/var/run/mysqld/mysqld.sock", "/tmp/mysql.sock"]
    .find((f) => !!f && existsSync(f));
  _pool = mysql.createPool({
    ...(socketPath && !process.env.DB_FORCE_TCP ? { socketPath } : { host: DB_HOST || "127.0.0.1", port: Number(DB_PORT || 3306) }),
    database: DB_NAME,
    user: DB_USER,
    password: DB_PASSWORD,
    connectionLimit: 4,
    timezone: "Z",
    decimalNumbers: true,
    supportBigNumbers: true,
    charset: "utf8mb4",
    typeCast(field, next) {
      if (field.type === "TINY" && field.length === 1) {
        const v = field.string();
        return v === null ? null : v === "1";
      }
      return next();
    },
  });
  // Postgres-style quoting and || concat, UTC session clock, no strict-mode surprises.
  _pool.on("connection", (c) => {
    (c as unknown as { query: (q: string) => void }).query(
      "SET SESSION sql_mode = 'ANSI_QUOTES,PIPES_AS_CONCAT,NO_ENGINE_SUBSTITUTION', time_zone = '+00:00'",
    );
  });
  return _pool;
}

export function sql(): Sql {
  if (!_sql) {
    const query = async (text: string, params: unknown[] = []) => {
      const [q, p] = bind(translate(text), params);
      const [res] = await pool().query(q, p);
      if (!Array.isArray(res)) return [] as Rows;
      for (const row of res as Rows) {
        for (const k of Object.keys(row)) {
          const v = row[k];
          if (JSON_COLS.has(k) && typeof v === "string") {
            try { row[k] = JSON.parse(v); } catch { /* keep text */ }
          }
        }
      }
      return res as Rows;
    };
    const tag = ((strings: TemplateStringsArray, ...values: unknown[]) =>
      query(strings.reduce((text, part, i) => `${text}$${i}${part}`), values)) as Sql;
    tag.query = query;
    _sql = tag;
  }
  return _sql;
}

/** For INSERT ... that needs the new AUTO_INCREMENT id (Postgres used RETURNING id). */
export async function insertId(text: string, params: unknown[] = []): Promise<number> {
  const [q, p] = bind(translate(text), params);
  const [res] = await pool().query(q, p);
  return Number((res as mysql.ResultSetHeader).insertId);
}

/** Tagged-template INSERT that returns the new id: await insert`INSERT INTO t (a) VALUES (${a})`. */
export const insert = (strings: TemplateStringsArray, ...values: unknown[]) =>
  insertId(strings.reduce((text, part, i) => `${text}$${i}${part}`), values);
