/**
 * `/features` — static marketing page detailing Ember's four surfaces.
 */
import { emberStyles } from '../styles.js';
import { SiteHeader, SiteFooter } from '../components/Chrome.js';

export const page = {
  mode: 'static' as const,
  title: 'Features — Ember',
  styles: [emberStyles],
  meta: [
    {
      name: 'description',
      content:
        'How Ember uses every Vura surface: static pages, a serverless chat API with signed guest identity, and a hot in-memory analytics engine.',
    },
  ],
};

export default function FeaturesPage() {
  return (
    <div>
      <SiteHeader />

      <main class="wrap">
        <section class="hero" style="padding-bottom: 1.5rem;">
          <span class="eyebrow">What&apos;s inside</span>
          <h1>Every surface, doing what it&apos;s best at</h1>
          <p class="lede">
            Ember is a single Vura app that spans the whole deployment spectrum — the same codebase
            ships static HTML, serverless functions, and a stateful hot server.
          </p>
        </section>

        <section class="section">
          <div class="grid cols-2">
            <div class="card">
              <span class="pill static">static</span>
              <h3>Marketing that loads instantly</h3>
              <p>The landing and features pages are pre-rendered at build time to plain HTML with
                zero JavaScript. No cold starts, no hydration cost — just bytes from the CDN.</p>
            </div>
            <div class="card">
              <span class="pill serverless">serverless</span>
              <h3>Guest identity, signed not stored</h3>
              <p>Pick a display name and Ember mints an HMAC-signed, HttpOnly session cookie. No
                accounts, no password, no database row — the signature makes it tamper-evident.</p>
            </div>
            <div class="card">
              <span class="pill serverless">serverless</span>
              <h3>Rooms &amp; cursor pagination</h3>
              <p>Messages are fetched with after-id cursors so history stays stable while new
                messages stream in. Optimistic sends echo instantly, then reconcile with the DB.</p>
            </div>
            <div class="card">
              <span class="pill hot">hot</span>
              <h3>Analytics from memory</h3>
              <p>The hot <code>/api/stats</code> route keeps a rolling in-memory view of every
                message: totals, a 60-minute time series, active users, a per-room leaderboard, and
                its own response-latency histogram — answered without a query.</p>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title">Hot vs. cold, measured live</h2>
          <p class="section-sub">
            The same statistics are exposed two ways: <code>/api/stats</code> (hot, from memory) and
            <code>/api/stats-cold</code> (serverless, recomputed from Postgres every request). The
            stats page fetches both side by side and shows you the round-trip difference in real
            time.
          </p>
          <div class="hero-cta" style="justify-content: flex-start;">
            <a class="btn" href="/stats">Open the stats page →</a>
            <a class="btn ghost" href="/app">Go chat</a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
