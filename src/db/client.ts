import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const withSchema = (sql: NeonQueryFunction<false, false>) => drizzle(sql, { schema });

let raw: NeonQueryFunction<false, false> | null = null;
let client: ReturnType<typeof withSchema> | null = null;

/** Neon's SQL function, for the few statements Drizzle can't express (an advisory-lock transaction). */
export function sqlClient() {
  if (!raw) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set (vercel env pull writes it to .env.local)");
    raw = neon(url);
  }
  return raw;
}

/** The database, connected on first use so builds and tests never need credentials. */
export function db() {
  return (client ??= withSchema(sqlClient()));
}
