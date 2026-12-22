import "server-only";
import pg from "pg";

// Return values in the same shape supabase-js did, so the page code can keep
// treating dates as "YYYY-MM-DD" strings and timestamps as ISO strings.
// Postgres sends e.g. "2024-01-05 10:20:30.123+05:30" or "...+00".
function pgTimestampToIso(v: string): string {
  const normalized = v.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
}
pg.types.setTypeParser(1082, (v: string) => v); // date
pg.types.setTypeParser(1184, pgTimestampToIso); // timestamptz
pg.types.setTypeParser(1114, (v: string) => new Date(`${v.replace(" ", "T")}Z`).toISOString()); // timestamp
pg.types.setTypeParser(20, (v: string) => Number(v)); // int8 / count(*)
pg.types.setTypeParser(1700, (v: string) => Number(v)); // numeric

const globalForDb = globalThis as unknown as { hrmsPool?: pg.Pool };

function getPool() {
  if (!globalForDb.hrmsPool) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not set.");
    }
    globalForDb.hrmsPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  }
  return globalForDb.hrmsPool;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = any;

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
