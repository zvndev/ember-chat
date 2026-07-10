#!/usr/bin/env node
/**
 * Apply db/schema.sql and seed the three default rooms.
 *
 * Idempotent: the schema uses IF NOT EXISTS and the seed is an upsert, so this
 * is safe to run repeatedly. Uses the neon-http (fetch) driver — the same one
 * the serverless routes use — so there are no separate connection semantics.
 *
 * Usage: node db/migrate.mjs   (loads DATABASE_URL from .env / the environment)
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { neon } from '@neondatabase/serverless';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function loadEnv() {
  if (process.env.DATABASE_URL) return;
  try {
    const raw = await readFile(join(__dirname, '..', '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    /* no .env — rely on the ambient environment */
  }
}

const SEED_ROOMS = [
  { slug: 'general', name: '# general' },
  { slug: 'vura', name: '# vura' },
  { slug: 'random', name: '# random' },
];

async function main() {
  await loadEnv();
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set (checked environment and .env).');
    process.exit(1);
  }

  const sql = neon(process.env.DATABASE_URL);

  const schema = await readFile(join(__dirname, 'schema.sql'), 'utf8');
  // neon-http cannot run multiple statements in one call; split on ';'.
  const statements = schema
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const stmt of statements) {
    await sql.query(stmt);
  }
  console.log(`Applied ${statements.length} schema statements.`);

  for (const room of SEED_ROOMS) {
    await sql.query(
      `INSERT INTO rooms (slug, name) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name`,
      [room.slug, room.name],
    );
  }
  console.log(`Seeded ${SEED_ROOMS.length} rooms: ${SEED_ROOMS.map((r) => r.slug).join(', ')}.`);

  const rows = await sql.query('SELECT slug, name FROM rooms ORDER BY id');
  console.log('Rooms now in DB:', rows.map((r) => r.slug).join(', '));
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
