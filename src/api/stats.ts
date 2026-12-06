/**
 * GET /api/stats — the HOT route. This is why the app "outgrew serverless".
 *
 * It maintains a rolling in-memory view of the message set inside the
 * persistent hot-server process:
 *   - bootstraps once with a full DB load,
 *   - then folds in ONLY new rows (id > lastSeenId) on a short interval —
 *     incremental, so the periodic work is proportional to new traffic,
 *   - answers every request from memory via the same pure computeStats() the
 *     cold route uses, in well under a millisecond,
 *   - tracks its own response-latency histogram.
 *
 * Because the answer comes from the identical pure function over the identical
 * data, the numbers match /api/stats-cold exactly — only the latency differs.
 *
 * State lives on globalThis so it survives module re-evaluation by the dev
 * server (Vite may re-import route modules); in the built hot server it is a
 * plain long-lived singleton.
 */
import type { CelsianRequest, CelsianReply } from '@celsian/vura-core';
import { getSql } from '../lib/db.js';
import { getStatsMessages, type StatsMessageRow } from '../lib/queries.js';
import { computeStats, LatencyRecorder } from '../lib/stats.js';

export const route = { kind: 'hot' as const };

interface HotState {
  messages: StatsMessageRow[];
  lastSeenId: number;
  bootstrapped: boolean;
  bootstrapPromise: Promise<void> | null;
  timer: ReturnType<typeof setInterval> | null;
  latency: LatencyRecorder;
  lastRefreshAt: number;
  refreshCount: number;
  refreshIntervalMs: number;
  startedAt: number;
}

const GLOBAL_KEY = '__emberHotStats';

function getState(): HotState {
  const g = globalThis as unknown as Record<string, HotState | undefined>;
  let state = g[GLOBAL_KEY];
  if (!state) {
    const intervalMs = Number(process.env.EMBER_STATS_REFRESH_MS ?? 1000) || 1000;
    state = {
      messages: [],
      lastSeenId: 0,
      bootstrapped: false,
      bootstrapPromise: null,
      timer: null,
      latency: new LatencyRecorder(),
      lastRefreshAt: 0,
      refreshCount: 0,
      refreshIntervalMs: intervalMs,
      startedAt: Date.now(),
    };
    g[GLOBAL_KEY] = state;
  }
  return state;
}

/** Fold in messages the aggregator has not seen yet (incremental). */
async function fold(state: HotState): Promise<void> {
  const sql = getSql();
  const fresh = await getStatsMessages(sql, state.lastSeenId);
  if (fresh.length > 0) {
    state.messages.push(...fresh);
    state.lastSeenId = fresh[fresh.length - 1]!.id;
  }
  state.lastRefreshAt = Date.now();
  state.refreshCount++;
}

/** Bootstrap once (full load) and start the periodic incremental refresh. */
function ensureStarted(state: HotState): Promise<void> {
  if (state.bootstrapped) return Promise.resolve();
  if (!state.bootstrapPromise) {
    state.bootstrapPromise = fold(state).then(() => {
      state.bootstrapped = true;
      state.timer = setInterval(() => {
        fold(state).catch(() => {
          /* transient DB hiccup — keep serving from memory, retry next tick */
        });
      }, state.refreshIntervalMs);
      // Do not keep the process alive solely for this timer.
      state.timer.unref?.();
    }).finally(() => {
      state.bootstrapPromise = null;
    });
  }
  return state.bootstrapPromise;
}

export async function GET(_req: CelsianRequest, reply: CelsianReply) {
  const state = getState();
  await ensureStarted(state); // one-time warmup; a no-op once bootstrapped

  // computeMs measures ONLY the from-memory answer — the steady-state cost.
  const start = performance.now();
  const now = Date.now();
  const snapshot = computeStats(state.messages, now);
  const computeMs = Math.round((performance.now() - start) * 1000) / 1000;
  state.latency.record(computeMs);

  return reply.status(200).json({
    ...snapshot,
    servedFrom: 'memory',
    computeMs,
    now,
    hot: {
      uptimeMs: now - state.startedAt,
      inMemoryMessages: state.messages.length,
      refreshCount: state.refreshCount,
      refreshIntervalMs: state.refreshIntervalMs,
      lastRefreshAgoMs: state.lastRefreshAt ? now - state.lastRefreshAt : null,
      latency: state.latency.snapshot(),
    },
  });
}
