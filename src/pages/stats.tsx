/**
 * `/stats` — the "outgrew serverless" pitch, made visible (client mode).
 *
 * Fetches /api/stats (hot, from memory) and /api/stats-cold (serverless,
 * recomputed from Postgres) side by side, times both round-trips, and renders
 * the hot snapshot with dependency-free SVG. Refreshes on an interval.
 */
import { useSignal, onMount, onCleanup } from 'what-framework';
import { emberStyles } from '../styles.js';
import { SiteHeader, SiteFooter } from '../components/Chrome.js';

export const page = {
  mode: 'client' as const,
  title: 'Stats — Ember',
  styles: [emberStyles],
};

interface MinuteBucket {
  minute: number;
  count: number;
}
interface RoomLeader {
  slug: string;
  count: number;
}
interface Latency {
  buckets: Array<{ leMs: number; count: number }>;
  overflow: number;
  count: number;
  p50Ms: number;
  p99Ms: number;
  maxMs: number;
}
interface Snapshot {
  totalMessages: number;
  messagesPerMinute: MinuteBucket[];
  activeUsers: number;
  activeUserNames: string[];
  perRoom: RoomLeader[];
  computeMs: number;
  servedFrom: string;
  hot?: {
    inMemoryMessages: number;
    refreshCount: number;
    refreshIntervalMs: number;
    uptimeMs: number;
    latency: Latency;
  };
}

const REFRESH_MS = 3000;

async function timedFetch(url: string): Promise<{ rtt: number; data: any }> {
  const t0 = performance.now();
  const res = await fetch(url, { credentials: 'same-origin' });
  const data = await res.json();
  const rtt = performance.now() - t0;
  return { rtt, data };
}

function fmt(n: number, digits = 2): string {
  return n.toFixed(digits);
}

export default function StatsPage() {
  const hot = useSignal<Snapshot | null>(null);
  const cold = useSignal<Snapshot | null>(null);
  const hotRtt = useSignal(0);
  const coldRtt = useSignal(0);
  const numbersMatch = useSignal(true);
  const error = useSignal('');
  let timer: ReturnType<typeof setInterval> | null = null;

  async function compare() {
    try {
      const [h, c] = await Promise.all([timedFetch('/api/stats'), timedFetch('/api/stats-cold')]);
      hot.set(h.data);
      cold.set(c.data);
      hotRtt.set(h.rtt);
      coldRtt.set(c.rtt);
      numbersMatch.set(
        h.data.totalMessages === c.data.totalMessages &&
          h.data.activeUsers === c.data.activeUsers &&
          JSON.stringify(h.data.perRoom) === JSON.stringify(c.data.perRoom),
      );
      error.set('');
    } catch {
      error.set('Could not reach the stats endpoints.');
    }
  }

  onMount(() => {
    void compare();
    timer = setInterval(() => void compare(), REFRESH_MS);
  });
  onCleanup(() => {
    if (timer) clearInterval(timer);
  });

  const speedup = () => {
    const h = hotRtt();
    const c = coldRtt();
    if (!h || !c) return 0;
    return c / h;
  };

  return (
    <div>
      <SiteHeader />
      <main class="wrap stats-page">
        <span class="eyebrow">Live · hot vs. cold</span>
        <h1 class="section-title" style="font-size:2.2rem">Outgrowing serverless, measured</h1>
        <p class="section-sub">
          Both endpoints return the exact same numbers. One recomputes them from Postgres on every
          request; the other keeps them in memory. Watch the round-trip times.
        </p>

        <div>{() => (error() ? <div class="panel" style="color:var(--ember-bright)">{error()}</div> : null)}</div>

        <div class="race">
          <div class="race-card hot">
            <div class="rc-head">
              <span class="rc-title">⚡ /api/stats</span>
              <span class="pill hot">hot · memory</span>
            </div>
            <div class="big-num">
              <span>{() => fmt(hotRtt())}</span>
              <span class="u">ms round-trip</span>
            </div>
            <div class="rc-note">
              <span>
                {() =>
                  hot()
                    ? `served from ${hot()!.servedFrom} · compute ${fmt(hot()!.computeMs, 3)}ms`
                    : 'measuring…'}
              </span>
            </div>
          </div>

          <div class="race-card">
            <div class="rc-head">
              <span class="rc-title">🐢 /api/stats-cold</span>
              <span class="pill serverless">serverless · db</span>
            </div>
            <div class="big-num">
              <span>{() => fmt(coldRtt())}</span>
              <span class="u">ms round-trip</span>
            </div>
            <div class="rc-note">
              <span>
                {() =>
                  cold()
                    ? `recomputed from ${cold()!.servedFrom} · compute ${fmt(cold()!.computeMs, 3)}ms`
                    : 'measuring…'}
              </span>
            </div>
          </div>
        </div>

        <div class="speedup">
          <span>
            {() =>
              speedup() > 1
                ? `Hot route answered `
                : 'Warming up…'}
          </span>
          <b>{() => (speedup() > 1 ? `${fmt(speedup(), 1)}× faster` : '')}</b>
          <span>{() => (speedup() > 1 && numbersMatch() ? ' — with identical numbers.' : '')}</span>
        </div>

        <div class="stat-tiles">
          <div class="tile">
            <div class="t-label">Total messages</div>
            <div class="t-value">{() => (hot() ? String(hot()!.totalMessages) : '—')}</div>
          </div>
          <div class="tile">
            <div class="t-label">Active users (5m)</div>
            <div class="t-value">{() => (hot() ? String(hot()!.activeUsers) : '—')}</div>
          </div>
          <div class="tile">
            <div class="t-label">Hot p99</div>
            <div class="t-value">{() => (hot()?.hot ? `${fmt(hot()!.hot!.latency.p99Ms, 2)}ms` : '—')}</div>
          </div>
          <div class="tile">
            <div class="t-label">In-memory refreshes</div>
            <div class="t-value">{() => (hot()?.hot ? String(hot()!.hot!.refreshCount) : '—')}</div>
          </div>
        </div>

        <div class="panel">
          <h3>📈 Messages / minute <span class="muted" style="font-weight:500">· last 60 min</span></h3>
          <div class="spark-wrap">{() => sparkline(hot()?.messagesPerMinute ?? [])}</div>
        </div>

        <div class="panel">
          <h3>🏆 Room leaderboard</h3>
          <div>{() => leaderboard(hot()?.perRoom ?? [])}</div>
        </div>

        <div class="panel">
          <h3>⏱️ Hot route response latency</h3>
          <div>{() => latencyBars(hot()?.hot?.latency ?? null)}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

// ── Dependency-free SVG helpers ──────────────────────────────────────────

function sparkline(series: MinuteBucket[]) {
  const W = 600;
  const H = 120;
  const pad = 6;
  if (series.length === 0) {
    return <div class="muted">No data yet.</div>;
  }
  const max = Math.max(1, ...series.map((b) => b.count));
  const n = series.length;
  const x = (i: number) => pad + (i * (W - pad * 2)) / Math.max(1, n - 1);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const line = series.map((b, i) => `${i === 0 ? 'M' : 'L'}${fmt(x(i), 1)},${fmt(y(b.count), 1)}`).join(' ');
  const area = `${line} L${fmt(x(n - 1), 1)},${H - pad} L${fmt(x(0), 1)},${H - pad} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="120" preserveAspectRatio="none" role="img" aria-label="Messages per minute">
      <defs>
        <linearGradient id="emberFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff6a3d" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#ff6a3d" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#emberFill)" />
      <path d={line} fill="none" stroke="#ff8a5c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
    </svg>
  );
}

function leaderboard(rooms: RoomLeader[]) {
  if (rooms.length === 0) return <div class="muted">No messages yet.</div>;
  const max = Math.max(1, ...rooms.map((r) => r.count));
  return (
    <div>
      {rooms.map((r) => (
        <div class="bar-row">
          <span class="bl">#{r.slug}</span>
          <div class="bar-track">
            <div class="bar-fill" style={`width:${fmt((r.count / max) * 100, 1)}%`}></div>
          </div>
          <span class="bv">{String(r.count)}</span>
        </div>
      ))}
    </div>
  );
}

function latencyBars(hist: Latency | null) {
  if (!hist || hist.count === 0) return <div class="muted">Collecting samples…</div>;
  const rows = hist.buckets.filter((b) => b.count > 0);
  if (rows.length === 0) return <div class="muted">Collecting samples…</div>;
  const max = Math.max(1, ...rows.map((b) => b.count));
  return (
    <div>
      {rows.map((b) => (
        <div class="bar-row">
          <span class="bl">≤ {String(b.leMs)}ms</span>
          <div class="bar-track">
            <div class="bar-fill" style={`width:${fmt((b.count / max) * 100, 1)}%`}></div>
          </div>
          <span class="bv">{String(b.count)}</span>
        </div>
      ))}
      <p class="muted" style="margin-top:0.8rem;font-size:0.86rem">
        p50 {fmt(hist.p50Ms, 2)}ms · p99 {fmt(hist.p99Ms, 2)}ms · max {fmt(hist.maxMs, 2)}ms · {String(hist.count)} samples
      </p>
    </div>
  );
}
