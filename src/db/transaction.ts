import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

type Database = ReturnType<typeof connect>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

function connect(pool: Pool) {
  return drizzle(pool, { schema });
}

export async function inTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL manquant");
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    return await connect(pool).transaction(work);
  } finally {
    await pool.end();
  }
}
