/**
 * Pure stats aggregation.
 *
 * This is the heart of the "outgrew serverless" pitch: the SAME function
 * computes the snapshot for both routes.
 *   - /api/stats-cold (serverless) calls computeStats(allMessagesFromDb, now)
 *     on every request — a full scan + full recompute.
 *   - /api/stats (hot) keeps the message set in memory, folds in only new rows
 *     on an interval, and calls computeStats(inMemoryMessages, now) to answer.
 * Because both paths run the identical pure function over the identical data,
 * they return identical numbers — only the work (and latency) differs.
 *
 * Keeping this pure (no DB, no clock of its own) makes the aggregation math
 * trivially unit-testable and guarantees the two routes cannot drift.
 */
import type { StatsMessageRow } from './queries.js';

export const SERIES_MINUTES = 60;
export const ACTIVE_WINDOW_MS = 5 * 60_000;
const MINUTE_MS = 60_000;

export interface MinuteBucket {
  /** Epoch-minute index (floor(ms / 60000)). */
  minute: number;
  count: number;
}

export interface RoomLeader {
  slug: string;
  count: number;
}

export interface StatsSnapshot {
  totalMessages: number;
  /** Fixed 60-entry series, oldest → newest, ending at the current minute. */
  messagesPerMinute: MinuteBucket[];
  /** Distinct authors seen in the last ACTIVE_WINDOW_MS. */
  activeUsers: number;
  activeUserNames: string[];
  /** Per-room leaderboard, most active first. */
  perRoom: RoomLeader[];
}

/**
 * Compute the full stats snapshot from a set of messages at time `now`.
 * Deterministic in (messages, now).
 */
export function computeStats(messages: StatsMessageRow[], now: number): StatsSnapshot {
  const nowMinute = Math.floor(now / MINUTE_MS);
  const startMinute = nowMinute - (SERIES_MINUTES - 1);

  // Fixed-width minute series so the sparkline x-axis is stable.
  const minuteCounts = new Map<number, number>();
  for (let m = startMinute; m <= nowMinute; m++) minuteCounts.set(m, 0);

  const roomCounts = new Map<string, number>();
  const activeSince = now - ACTIVE_WINDOW_MS;
  const activeNames = new Set<string>();

  for (const msg of messages) {
    const minute = Math.floor(msg.createdAt / MINUTE_MS);
    if (minute >= startMinute && minute <= nowMinute) {
      minuteCounts.set(minute, (minuteCounts.get(minute) ?? 0) + 1);
    }
    roomCounts.set(msg.roomSlug, (roomCounts.get(msg.roomSlug) ?? 0) + 1);
    if (msg.createdAt >= activeSince) activeNames.add(msg.authorName);
  }

  const messagesPerMinute: MinuteBucket[] = [];
  for (let m = startMinute; m <= nowMinute; m++) {
    messagesPerMinute.push({ minute: m, count: minuteCounts.get(m) ?? 0 });
  }

  const perRoom: RoomLeader[] = [...roomCounts.entries()]
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));

  const activeUserNames = [...activeNames].sort((a, b) => a.localeCompare(b));

  return {
    totalMessages: messages.length,
    messagesPerMinute,
    activeUsers: activeUserNames.length,
    activeUserNames,
    perRoom,
  };
}

// ── Response-latency histogram (used by the hot route) ────────────────────
// Pure bucketing so it can be unit-tested; the running tallies live in the
// hot route module.

export const LATENCY_BUCKETS_MS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100] as const;

export interface LatencyHistogram {
  /** Upper-bound label (ms) → count of samples at or below it. */
  buckets: Array<{ leMs: number; count: number }>;
  /** Samples above the largest bucket. */
  overflow: number;
  count: number;
  p50Ms: number;
  p99Ms: number;
  maxMs: number;
}

/** Index of the first bucket whose upper bound is >= sample, or -1 for overflow. */
export function latencyBucketIndex(ms: number): number {
  for (let i = 0; i < LATENCY_BUCKETS_MS.length; i++) {
    if (ms <= LATENCY_BUCKETS_MS[i]!) return i;
  }
  return -1;
}

/**
 * A tiny fixed-bucket latency recorder. Keeps a bounded ring of recent samples
 * so percentiles reflect current behavior rather than all-time history.
 */
export class LatencyRecorder {
  private readonly counts: number[];
  private overflow = 0;
  private readonly ring: number[] = [];
  private ringPos = 0;
  private max = 0;

  constructor(private readonly ringSize = 512) {
    this.counts = new Array(LATENCY_BUCKETS_MS.length).fill(0);
  }

  record(ms: number): void {
    const idx = latencyBucketIndex(ms);
    if (idx === -1) this.overflow++;
    else this.counts[idx]!++;
    if (ms > this.max) this.max = ms;
    if (this.ring.length < this.ringSize) this.ring.push(ms);
    else {
      this.ring[this.ringPos] = ms;
      this.ringPos = (this.ringPos + 1) % this.ringSize;
    }
  }

  private percentile(p: number): number {
    if (this.ring.length === 0) return 0;
    const sorted = [...this.ring].sort((a, b) => a - b);
    const rank = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[rank]!;
  }

  snapshot(): LatencyHistogram {
    return {
      buckets: LATENCY_BUCKETS_MS.map((leMs, i) => ({ leMs, count: this.counts[i]! })),
      overflow: this.overflow,
      count: this.ring.length,
      p50Ms: round3(this.percentile(50)),
      p99Ms: round3(this.percentile(99)),
      maxMs: round3(this.max),
    };
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
