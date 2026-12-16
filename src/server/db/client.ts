import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export function createDb(databaseUrl: string) {
  const sql = postgres(databaseUrl, { max: 5 });
  return { db: drizzle(sql), close: () => sql.end() };
}
