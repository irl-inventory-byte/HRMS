// One-time copy of the Supabase "public" schema + data into the Replit Postgres
// database (DATABASE_URL). Uses the Supabase REST API with the service ("secret")
// key, which is stored in the SUPABASE_DB_URL secret.
//
// - Table structure (columns, types, NOT NULL, defaults, primary keys, foreign keys)
//   is rebuilt from the PostgREST OpenAPI description.
// - All rows are copied with their original ids and timestamps.
// - auth.users (id, email) is exported into legacy_auth_users so profiles can be
//   re-keyed by email.
// Nothing in Supabase is modified.
//
// Usage: pnpm --filter @workspace/scripts run migrate-from-supabase
import pg from "pg";

const SUPABASE_URL = "https://diyhtjjkdpevmupdfiwh.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_KEY ?? process.env.SUPABASE_DB_URL;
if (!KEY || !KEY.startsWith("sb_secret_")) {
  throw new Error("Supabase secret key not found (expected SUPABASE_DB_URL / SUPABASE_SERVICE_KEY)");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}` };

type Prop = { format?: string; type?: string; default?: unknown; description?: string };
type Def = { required?: string[]; properties: Record<string, Prop> };

function q(id: string) {
  return `"${id.replace(/"/g, '""')}"`;
}

function sqlType(p: Prop): string {
  const f = p.format ?? "";
  if (f === "int32") return "integer";
  if (f === "int64") return "bigint";
  if (f === "int16") return "smallint";
  if (f === "boolean") return "boolean";
  if (f.endsWith("[]")) return f;
  return f || "text";
}

function sqlDefault(p: Prop): string | null {
  const d = p.default;
  if (d === undefined || d === null) return null;
  if (typeof d === "boolean" || typeof d === "number") return String(d);
  const s = String(d);
  if (/^(now\(\)|gen_random_uuid\(\)|CURRENT_DATE|CURRENT_TIMESTAMP)$/i.test(s)) return s;
  if (/^nextval\(/.test(s)) return s;
  if (["integer", "bigint", "smallint"].includes(sqlType(p)) && /^-?\d+$/.test(s)) return s;
  return `'${s.replace(/'/g, "''")}'`;
}

async function fetchJson(url: string, extra: Record<string, string> = {}) {
  const r = await fetch(url, { headers: { ...headers, ...extra } });
  if (!r.ok) throw new Error(`${r.status} ${url}: ${await r.text()}`);
  return r.json();
}

async function fetchAllRows(table: string, pk: string[]): Promise<any[]> {
  const rows: any[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const order = pk.map((c) => `${c}.asc`).join(",");
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=${encodeURIComponent(order)}`;
    const r = await fetch(url, {
      headers: { ...headers, Range: `${from}-${from + page - 1}`, "Range-Unit": "items", Prefer: "count=exact" },
    });
    if (!r.ok && r.status !== 206) throw new Error(`${r.status} ${table}: ${await r.text()}`);
    const batch = (await r.json()) as any[];
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return rows;
}

async function sourceCount(table: string): Promise<number> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&limit=1`, {
    headers: { ...headers, Prefer: "count=exact" },
  });
  const range = r.headers.get("content-range") ?? "";
  return Number(range.split("/")[1]);
}

async function main() {
  const spec = (await fetchJson(`${SUPABASE_URL}/rest/v1/`)) as { definitions: Record<string, Def> };
  const defs = spec.definitions;
  const tables = Object.keys(defs).sort();

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  const pks: Record<string, string[]> = {};
  const fks: string[] = [];

  try {
    await client.query("BEGIN");
    // 1) Tables (without FKs so load order doesn't matter)
    for (const t of tables) {
      const def = defs[t];
      const required = new Set(def.required ?? []);
      const cols: string[] = [];
      pks[t] = [];
      for (const [c, p] of Object.entries(def.properties)) {
        let line = `${q(c)} ${sqlType(p)}`;
        const d = sqlDefault(p);
        if (d) line += ` DEFAULT ${d}`;
        if (required.has(c)) line += " NOT NULL";
        cols.push(line);
        const desc = p.description ?? "";
        if (desc.includes("<pk/>")) pks[t].push(c);
        const m = desc.match(/<fk table='([^']+)' column='([^']+)'\/>/);
        if (m) {
          fks.push(
            `ALTER TABLE ${q(t)} ADD CONSTRAINT ${q(`${t}_${c}_fkey`)} FOREIGN KEY (${q(c)}) REFERENCES ${q(m[1])}(${q(m[2])})`,
          );
        }
      }
      if (pks[t].length) cols.push(`PRIMARY KEY (${pks[t].map(q).join(", ")})`);
      await client.query(`CREATE TABLE IF NOT EXISTS ${q(t)} (\n  ${cols.join(",\n  ")}\n)`);
    }

    // 2) Data
    for (const t of tables) {
      const existing = await client.query(`SELECT count(*)::int AS n FROM ${q(t)}`);
      if (existing.rows[0].n > 0) {
        console.log(`${t}: already has ${existing.rows[0].n} rows, skipping copy`);
        continue;
      }
      const rows = await fetchAllRows(t, pks[t].length ? pks[t] : Object.keys(defs[t].properties).slice(0, 1));
      const cols = Object.keys(defs[t].properties);
      for (const row of rows) {
        const vals = cols.map((c) => {
          const v = row[c];
          if (v !== null && typeof v === "object") return JSON.stringify(v);
          return v === undefined ? null : v;
        });
        await client.query(
          `INSERT INTO ${q(t)} (${cols.map(q).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
          vals,
        );
      }
      console.log(`${t}: copied ${rows.length} rows`);
    }

    // 3) Foreign keys (validated against the copied data)
    for (const fk of fks) {
      await client.query(`SAVEPOINT fk`);
      try {
        await client.query(fk);
        await client.query(`RELEASE SAVEPOINT fk`);
      } catch (e: any) {
        await client.query(`ROLLBACK TO SAVEPOINT fk`);
        if (!String(e.message).includes("already exists")) {
          console.warn(`FK failed: ${fk}: ${e.message}`);
        }
      }
    }

    // 4) Supabase auth users (id + email) for re-keying profiles by email
    await client.query(`CREATE TABLE IF NOT EXISTS legacy_auth_users (
      id uuid PRIMARY KEY,
      email text,
      created_at timestamptz,
      last_sign_in_at timestamptz
    )`);
    let users: any[] = [];
    for (let page = 1; ; page++) {
      const r = (await fetchJson(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=500`)) as {
        users: any[];
      };
      users.push(...r.users);
      if (r.users.length < 500) break;
    }
    for (const u of users) {
      await client.query(
        `INSERT INTO legacy_auth_users (id, email, created_at, last_sign_in_at) VALUES ($1,$2,$3,$4)
         ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, last_sign_in_at = EXCLUDED.last_sign_in_at`,
        [u.id, u.email?.toLowerCase() ?? null, u.created_at ?? null, u.last_sign_in_at ?? null],
      );
    }
    console.log(`legacy_auth_users: ${users.length} rows`);

    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }

  // 5) Verify counts
  console.log("\nTABLE | SUPABASE | REPLIT | MATCH");
  let allOk = true;
  for (const t of tables) {
    const src = await sourceCount(t);
    const dst = (await client.query(`SELECT count(*)::int AS n FROM ${q(t)}`)).rows[0].n;
    const ok = src === dst;
    allOk &&= ok;
    console.log(`${t} | ${src} | ${dst} | ${ok ? "yes" : "NO"}`);
  }
  client.release();
  await pool.end();
  if (!allOk) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
