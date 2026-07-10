/**
 * Landing page `/` — static, pre-rendered at build time, zero JS.
 */
import { emberStyles } from '../styles.js';
import { SiteHeader, SiteFooter } from '../components/Chrome.js';

export const page = {
  mode: 'static' as const,
  title: 'Ember — chat that outgrew serverless',
  styles: [emberStyles],
  meta: [
    {
      name: 'description',
      content:
        'Ember is a real-time chat app built on the Vura meta-framework — static landing, a serverless API, and a hot in-memory stats engine, all in one deploy.',
    },
  ],
};

export default function HomePage() {
  return (
    <div>
      <SiteHeader />

      <main class="wrap">
        <section class="hero">
          <span class="eyebrow">🔥 One app · four surfaces</span>
          <h1>
            Chat that <span class="grad">outgrew serverless</span>
          </h1>
          <p class="lede">
            Ember is a live chat app on the Vura meta-framework. The marketing pages are static,
            the chat API is serverless, and the analytics engine is a hot, always-on server that
            answers from memory in under a millisecond.
          </p>
          <div class="hero-cta">
            <a class="btn" href="/app">Start chatting</a>
            <a class="btn ghost" href="/stats">See the speed →</a>
          </div>
        </section>

        <section class="section">
          <div class="grid cols-3">
            <div class="card">
              <div class="ic">💬</div>
              <div class="kicker">Serverless API</div>
              <h3>Rooms &amp; messages</h3>
              <p>Guest identity, optimistic sends, and cursor-paginated history over stateless
                functions that scale to zero.</p>
            </div>
            <div class="card">
              <div class="ic">⚡</div>
              <div class="kicker">Hot server</div>
              <h3>Live stats in ~1ms</h3>
              <p>A persistent process folds new messages into rolling in-memory aggregates and
                serves the dashboard without touching the database.</p>
            </div>
            <div class="card">
              <div class="ic">📄</div>
              <div class="kicker">Static</div>
              <h3>Instant marketing</h3>
              <p>This page is pre-rendered HTML with zero client JavaScript — served straight
                from the edge.</p>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title">The whole platform, in one repo</h2>
          <p class="section-sub">
            Every route declares where it runs. Vura reads the manifest and places static pages on
            the CDN, serverless functions at the edge, and hot routes on an always-on box.
          </p>
          <div class="surface-row">
            <span class="pill static">static</span>
            <div><code>/</code> &amp; <code>/features</code> — pre-rendered marketing pages.</div>
          </div>
          <div class="surface-row">
            <span class="pill serverless">serverless</span>
            <div><code>/api/rooms</code>, <code>/api/rooms/:id/messages</code>, <code>/api/me</code>,
              <code>/api/stats-cold</code> — stateless per-request functions.</div>
          </div>
          <div class="surface-row">
            <span class="pill hot">hot</span>
            <div><code>/api/stats</code> — a long-running server with in-memory aggregates and its
              own latency histogram.</div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
