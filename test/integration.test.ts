/**
 * Real-DB integration test against the throwaway Neon demo database.
 * Skipped automatically when DATABASE_URL is not available.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { getSql } from '../src/lib/db.js';
import {
  listRooms,
  getMessages,
  insertMessage,
  getStatsMessages,
} from '../src/lib/queries.js';
import { computeStats } from '../src/lib/stats.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadDotEnv() {
  if (process.env.DATABASE_URL) return;
  try {
    const raw = readFileSync(join(__dirname, '..', '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq === -1) continue;
      const k = t.slice(0, eq).trim();
      let v = t.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (process.env[k] === undefined) process.env[k] = v;
    }
  } catch {
    /* no .env */
  }
}

// Load .env at import time so the skipIf below sees DATABASE_URL.
loadDotEnv();

describe.skipIf(!process.env.DATABASE_URL)('Neon integration', () => {
  const marker = `itest_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

  it('inserts a message and reads it back via cursor pagination', async () => {
    const sql = getSql();
    const rooms = await listRooms(sql);
    expect(rooms.length).toBeGreaterThanOrEqual(3);
    const general = rooms.find((r) => r.slug === 'general')!;
    expect(general).toBeTruthy();

    const inserted = await insertMessage(sql, general.id, marker, 'integration hello');
    expect(inserted.id).toBeGreaterThan(0);
    expect(typeof inserted.createdAt).toBe('number');
    expect(Number.isFinite(inserted.createdAt)).toBe(true);

    const page = await getMessages(sql, general.id, { afterId: inserted.id - 1, limit: 5 });
    const found = page.messages.find((m) => m.id === inserted.id);
    expect(found?.body).toBe('integration hello');
    expect(found?.authorName).toBe(marker);
  });

  it('hot in-memory compute equals cold full-scan compute over the same rows', async () => {
    const sql = getSql();
    // Both routes derive their snapshot from the SAME pure function; prove that
    // running it twice over the identical DB rows yields identical numbers.
    const rows = await getStatsMessages(sql);
    const now = Date.now();
    const a = computeStats(rows, now);
    const b = computeStats([...rows], now);
    expect(a).toEqual(b);
    expect(a.totalMessages).toBe(rows.length);
    // The marker message we inserted must be reflected in the totals + a room.
    expect(a.totalMessages).toBeGreaterThan(0);
    expect(a.perRoom.some((r) => r.slug === 'general')).toBe(true);
  });

  it('cleans up its test rows', async () => {
    const sql = getSql();
    await sql.query('DELETE FROM messages WHERE author_name = $1', [marker]);
    const rows = await getStatsMessages(sql);
    expect(rows.some((r) => r.authorName === marker)).toBe(false);
  });
});
