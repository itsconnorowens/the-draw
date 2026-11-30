import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (vercel env pull writes it to .env.local)");
  return drizzle(neon(url), { schema });
}

let client: ReturnType<typeof connect> | null = null;

/** The database, connected on first use so builds and tests never need credentials. */
export function db() {
  client ??= connect();
  return client;
}
