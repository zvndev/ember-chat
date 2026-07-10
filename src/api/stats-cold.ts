/**
 * GET /api/stats-cold — the serverless comparison endpoint.
 *
 * Computes the EXACT same snapshot as the hot /api/stats route, but from
 * scratch on every request: a full message scan out of Postgres followed by a
 * full recompute. No memory between requests. This is the "before" in the
 * outgrew-serverless story — correct, stateless, and paying the full cost each
 * time.
 */
import type { CelsianRequest, CelsianReply } from '@celsian/vura-core';
import { getSql } from '../lib/db.js';
import { getStatsMessages } from '../lib/queries.js';
import { computeStats } from '../lib/stats.js';

export const route = { kind: 'serverless' as const };

export async function GET(_req: CelsianRequest, reply: CelsianReply) {
  const start = performance.now();
  const sql = getSql();
  const messages = await getStatsMessages(sql); // full scan, every request
  const now = Date.now();
  const snapshot = computeStats(messages, now);
  const computeMs = Math.round((performance.now() - start) * 1000) / 1000;

  return reply.status(200).json({
    ...snapshot,
    servedFrom: 'database',
    computeMs,
    now,
    scannedMessages: messages.length,
  });
}
