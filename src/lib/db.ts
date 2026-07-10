/**
 * Neon HTTP client factory.
 *
 * Serverless routes run per-request with no persistent connection, so we use
 * the fetch-based neon-http driver. IMPORTANT: neon-http does NOT support
 * db.transaction() — every call is its own HTTP round-trip. Multi-step writes
 * must be expressed as single statements or explicit compensations.
 *
 * The client is created lazily and cached per connection string so repeated
 * calls in the same process (dev server, hot route) reuse one instance.
 */
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type Sql = NeonQueryFunction<false, false>;

let cached: { url: string; sql: Sql } | null = null;

export function getSql(databaseUrl: string = process.env.DATABASE_URL ?? ''): Sql {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }
  if (cached && cached.url === databaseUrl) return cached.sql;
  const sql = neon(databaseUrl) as Sql;
  cached = { url: databaseUrl, sql };
  return sql;
}
