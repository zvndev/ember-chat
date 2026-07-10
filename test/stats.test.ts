import { describe, it, expect } from 'vitest';
import {
  computeStats,
  latencyBucketIndex,
  LatencyRecorder,
  SERIES_MINUTES,
  ACTIVE_WINDOW_MS,
  LATENCY_BUCKETS_MS,
} from '../src/lib/stats.js';
import type { StatsMessageRow } from '../src/lib/queries.js';

const MIN = 60_000;

function msg(id: number, roomSlug: string, authorName: string, createdAt: number): StatsMessageRow {
  return { id, roomSlug, authorName, createdAt };
}

describe('computeStats', () => {
  const now = 100 * MIN; // aligned to a minute boundary for predictable buckets

  it('counts total messages and produces a fixed 60-minute series', () => {
    const rows = [
      msg(1, 'general', 'ada', now - 1 * MIN),
      msg(2, 'general', 'ada', now - 1 * MIN),
      msg(3, 'vura', 'grace', now - 30 * MIN),
    ];
    const s = computeStats(rows, now);
    expect(s.totalMessages).toBe(3);
    expect(s.messagesPerMinute).toHaveLength(SERIES_MINUTES);
    // last-minute bucket (index 58, minute = nowMinute-1) should have 2
    const nowMinute = Math.floor(now / MIN);
    const oneAgo = s.messagesPerMinute.find((b) => b.minute === nowMinute - 1);
    expect(oneAgo?.count).toBe(2);
    const thirtyAgo = s.messagesPerMinute.find((b) => b.minute === nowMinute - 30);
    expect(thirtyAgo?.count).toBe(1);
  });

  it('drops messages older than the 60-minute window from the series but keeps totals', () => {
    const rows = [msg(1, 'general', 'ada', now - 90 * MIN)];
    const s = computeStats(rows, now);
    expect(s.totalMessages).toBe(1); // still counted in total
    expect(s.messagesPerMinute.every((b) => b.count === 0)).toBe(true); // outside window
  });

  it('counts active users only within the 5-minute window, distinct by name', () => {
    const rows = [
      msg(1, 'general', 'ada', now - 1 * MIN),
      msg(2, 'general', 'ada', now - 2 * MIN), // same user, still 1
      msg(3, 'general', 'grace', now - 4 * MIN),
      msg(4, 'general', 'stale', now - (ACTIVE_WINDOW_MS + MIN)), // outside window
    ];
    const s = computeStats(rows, now);
    expect(s.activeUsers).toBe(2);
    expect(s.activeUserNames).toEqual(['ada', 'grace']);
  });

  it('builds a per-room leaderboard sorted by count desc then slug', () => {
    const rows = [
      msg(1, 'vura', 'a', now),
      msg(2, 'vura', 'b', now),
      msg(3, 'general', 'a', now),
      msg(4, 'random', 'a', now),
      msg(5, 'random', 'a', now),
    ];
    const s = computeStats(rows, now);
    expect(s.perRoom).toEqual([
      { slug: 'random', count: 2 },
      { slug: 'vura', count: 2 },
      { slug: 'general', count: 1 },
    ]);
  });

  it('is deterministic and empty-safe', () => {
    const s = computeStats([], now);
    expect(s.totalMessages).toBe(0);
    expect(s.activeUsers).toBe(0);
    expect(s.perRoom).toEqual([]);
    expect(s.messagesPerMinute).toHaveLength(SERIES_MINUTES);
  });
});

describe('latency histogram', () => {
  it('buckets samples by upper bound, overflow above the max bucket', () => {
    expect(latencyBucketIndex(0.05)).toBe(0); // <= 0.1
    expect(latencyBucketIndex(0.1)).toBe(0);
    expect(latencyBucketIndex(1)).toBe(LATENCY_BUCKETS_MS.indexOf(1 as any));
    expect(latencyBucketIndex(9999)).toBe(-1); // overflow
  });

  it('records counts and computes percentiles from recent samples', () => {
    const rec = new LatencyRecorder(100);
    for (let i = 0; i < 100; i++) rec.record(0.2); // all in the 0.25 bucket
    rec.record(5000); // overflow
    const snap = rec.snapshot();
    expect(snap.overflow).toBe(1);
    expect(snap.count).toBe(100); // ring size cap
    expect(snap.p50Ms).toBeGreaterThan(0);
    expect(snap.maxMs).toBe(5000);
    const bucket025 = snap.buckets.find((b) => b.leMs === 0.25);
    expect(bucket025?.count).toBe(100);
  });
});
