/**
 * Shared site chrome (header + footer) for the marketing pages.
 * Plain presentational components — rendered to HTML at build time on the
 * static pages, so they ship zero JS.
 */

export function SiteHeader() {
  return (
    <header class="site-header">
      <div class="wrap">
        <a class="brand" href="/">
          <span class="flame">🔥</span>
          <span>Ember</span>
        </a>
        <nav class="nav-links">
          <a href="/features">Features</a>
          <a href="/stats">Stats</a>
          <a class="btn" href="/app">Open chat</a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer class="site-footer">
      <div class="wrap">
        <span>Ember — built on the Vura meta-framework.</span>
        <span>Static · Serverless · Hot — one app, four surfaces.</span>
      </div>
    </footer>
  );
}
