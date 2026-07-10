/**
 * Ember design system — one dark, warm, ember-orange theme shared by every
 * page via `page.styles`. Dependency-free, system fonts. Edit here to restyle
 * the whole app.
 */
export const emberStyles = `
:root {
  --bg: #0a0a0c;
  --bg-elev: #121216;
  --bg-elev-2: #17171d;
  --surface: #1c1c23;
  --border: #26262f;
  --border-strong: #33333f;
  --fg: #f4f2f0;
  --muted: #a1a1ad;
  --faint: #6f6f7b;

  /* Ember accent ramp */
  --ember: #ff6a3d;
  --ember-bright: #ff8a5c;
  --ember-deep: #e2431a;
  --amber: #ffb454;
  --ember-glow: rgba(255, 106, 61, 0.18);

  --ok: #4ade80;
  --radius: 12px;
  --radius-sm: 8px;
  --font: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji';
  --mono: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
  color-scheme: dark;
}

* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  font-family: var(--font);
  background:
    radial-gradient(1100px 620px at 78% -12%, rgba(255, 106, 61, 0.14), transparent 60%),
    radial-gradient(760px 520px at 8% 4%, rgba(255, 180, 84, 0.07), transparent 55%),
    var(--bg);
  color: var(--fg);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  min-height: 100vh;
}

a { color: var(--ember-bright); text-decoration: none; }
a:hover { color: var(--amber); }

h1, h2, h3 { letter-spacing: -0.02em; line-height: 1.12; margin: 0; }
p { margin: 0 0 1rem; }
code {
  font-family: var(--mono);
  font-size: 0.86em;
  background: var(--bg-elev-2);
  border: 1px solid var(--border);
  padding: 0.12em 0.42em;
  border-radius: 6px;
  color: var(--amber);
}

/* ── Layout shell ─────────────────────────────────────────────── */
.wrap { max-width: 1080px; margin: 0 auto; padding: 0 1.5rem; }

.site-header {
  position: sticky; top: 0; z-index: 20;
  backdrop-filter: blur(12px);
  background: color-mix(in srgb, var(--bg) 78%, transparent);
  border-bottom: 1px solid var(--border);
}
.site-header .wrap {
  display: flex; align-items: center; justify-content: space-between;
  height: 62px;
}
.brand { display: flex; align-items: center; gap: 0.6rem; font-weight: 700; font-size: 1.12rem; color: var(--fg); }
.brand:hover { color: var(--fg); }
.brand .flame {
  width: 26px; height: 26px; display: grid; place-items: center;
  border-radius: 8px;
  background: linear-gradient(160deg, var(--ember-bright), var(--ember-deep));
  box-shadow: 0 4px 16px var(--ember-glow);
  font-size: 15px;
}
.nav-links { display: flex; align-items: center; gap: 1.4rem; }
.nav-links a { color: var(--muted); font-weight: 500; font-size: 0.94rem; }
.nav-links a:hover { color: var(--fg); }

.btn {
  display: inline-flex; align-items: center; gap: 0.5rem;
  font: inherit; font-weight: 600; font-size: 0.95rem;
  color: #1a0e08;
  background: linear-gradient(165deg, var(--ember-bright), var(--ember));
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 0.6rem 1.15rem;
  cursor: pointer;
  transition: transform 80ms ease, box-shadow 160ms ease, filter 160ms ease;
  box-shadow: 0 6px 22px var(--ember-glow);
  text-decoration: none;
}
.btn:hover { transform: translateY(-1px); filter: brightness(1.05); color: #1a0e08; }
.btn:active { transform: translateY(0); }
.btn.ghost {
  background: var(--surface); color: var(--fg);
  border-color: var(--border-strong); box-shadow: none;
}
.btn.ghost:hover { border-color: var(--ember); color: var(--fg); }
.btn:focus-visible { outline: 2px solid var(--ember-bright); outline-offset: 2px; }

/* ── Hero ─────────────────────────────────────────────────────── */
.hero { padding: 5.5rem 0 3rem; text-align: center; }
.eyebrow {
  display: inline-flex; align-items: center; gap: 0.5rem;
  font-size: 0.78rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--amber);
  background: var(--ember-glow);
  border: 1px solid color-mix(in srgb, var(--ember) 34%, transparent);
  padding: 0.34rem 0.8rem; border-radius: 999px; margin-bottom: 1.6rem;
}
.hero h1 { font-size: clamp(2.4rem, 6vw, 4rem); font-weight: 800; margin-bottom: 1.1rem; }
.hero h1 .grad {
  background: linear-gradient(120deg, var(--amber), var(--ember), var(--ember-deep));
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.hero .lede { font-size: clamp(1.05rem, 2.4vw, 1.28rem); color: var(--muted); max-width: 40rem; margin: 0 auto 2rem; }
.hero-cta { display: flex; gap: 0.8rem; justify-content: center; flex-wrap: wrap; }

/* ── Surface cards / grids ────────────────────────────────────── */
.section { padding: 3.5rem 0; }
.section-title { font-size: 1.9rem; font-weight: 750; margin-bottom: 0.6rem; }
.section-sub { color: var(--muted); max-width: 42rem; margin-bottom: 2.2rem; }

.grid { display: grid; gap: 1.1rem; }
.grid.cols-2 { grid-template-columns: repeat(2, 1fr); }
.grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
.grid.cols-4 { grid-template-columns: repeat(4, 1fr); }
@media (max-width: 860px) { .grid.cols-3, .grid.cols-4 { grid-template-columns: 1fr 1fr; } }
@media (max-width: 560px) { .grid.cols-2, .grid.cols-3, .grid.cols-4 { grid-template-columns: 1fr; } }

.card {
  background: linear-gradient(180deg, var(--bg-elev), var(--bg-elev-2));
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.5rem;
  transition: border-color 160ms ease, transform 160ms ease;
}
.card:hover { border-color: var(--border-strong); transform: translateY(-2px); }
.card .kicker { font-size: 0.74rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ember); font-weight: 700; }
.card h3 { font-size: 1.16rem; margin: 0.5rem 0 0.5rem; }
.card p { color: var(--muted); margin: 0; font-size: 0.96rem; }
.card .ic { font-size: 1.5rem; }

.pill {
  display: inline-block; font-size: 0.72rem; font-weight: 700;
  padding: 0.16rem 0.55rem; border-radius: 999px;
  border: 1px solid var(--border-strong);
}
.pill.static { color: #8ab4ff; border-color: rgba(138,180,255,0.4); }
.pill.serverless { color: var(--amber); border-color: rgba(255,180,84,0.4); }
.pill.hot { color: var(--ember-bright); border-color: rgba(255,106,61,0.5); background: var(--ember-glow); }

.surface-row { display: grid; grid-template-columns: 120px 1fr; gap: 1rem; padding: 1rem 0; border-top: 1px solid var(--border); align-items: start; }
.surface-row code { white-space: nowrap; }

.site-footer { border-top: 1px solid var(--border); margin-top: 3rem; padding: 2.5rem 0; color: var(--faint); font-size: 0.9rem; }
.site-footer .wrap { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem; }

/* ── Chat app (/app) ──────────────────────────────────────────── */
.chat-shell { display: grid; grid-template-columns: 264px 1fr; height: calc(100vh - 62px); min-height: 0; }
@media (max-width: 720px) { .chat-shell { grid-template-columns: 1fr; } .chat-sidebar { display: none; } .chat-shell.show-rooms .chat-sidebar { display: flex; } .chat-shell.show-rooms .chat-main { display: none; } }

.chat-sidebar { background: var(--bg-elev); border-right: 1px solid var(--border); display: flex; flex-direction: column; min-height: 0; }
.chat-sidebar .side-head { padding: 1rem 1.1rem 0.6rem; }
.chat-sidebar .side-head .label { font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--faint); font-weight: 700; }
.room-list { list-style: none; margin: 0; padding: 0.4rem 0.6rem; overflow-y: auto; flex: 1; }
.room-item {
  display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
  width: 100%; text-align: left;
  padding: 0.55rem 0.7rem; border-radius: var(--radius-sm);
  color: var(--muted); font: inherit; font-weight: 550; font-size: 0.96rem;
  background: transparent; border: 1px solid transparent; cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}
.room-item:hover { background: var(--bg-elev-2); color: var(--fg); }
.room-item[aria-current="true"] { background: var(--ember-glow); color: var(--fg); border-color: color-mix(in srgb, var(--ember) 34%, transparent); }
.room-item .unread {
  min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
  background: var(--ember); color: #1a0e08; font-size: 0.72rem; font-weight: 800;
  display: inline-flex; align-items: center; justify-content: center;
}
.side-foot { padding: 0.9rem 1.1rem; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.86rem; }
.side-foot b { color: var(--fg); }

.chat-main { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.chat-topbar { display: flex; align-items: center; gap: 0.7rem; padding: 0.85rem 1.3rem; border-bottom: 1px solid var(--border); }
.chat-topbar h2 { font-size: 1.05rem; font-weight: 700; }
.chat-topbar .sub { color: var(--faint); font-size: 0.86rem; }
.chat-topbar .spacer { flex: 1; }

.messages { flex: 1; overflow-y: auto; padding: 1.2rem 1.3rem; display: flex; flex-direction: column; gap: 0.7rem; }
.msg { display: flex; flex-direction: column; gap: 0.15rem; max-width: 62ch; }
.msg .meta { font-size: 0.78rem; color: var(--faint); }
.msg .meta .author { color: var(--ember-bright); font-weight: 650; }
.msg .bubble {
  background: var(--surface); border: 1px solid var(--border);
  padding: 0.55rem 0.8rem; border-radius: 12px; border-top-left-radius: 4px;
  color: var(--fg); font-size: 0.96rem; white-space: pre-wrap; word-break: break-word;
}
.msg.mine { align-self: flex-end; align-items: flex-end; }
.msg.mine .bubble { background: linear-gradient(165deg, var(--ember), var(--ember-deep)); color: #fff; border-color: transparent; border-top-left-radius: 12px; border-top-right-radius: 4px; }
.msg.pending .bubble { opacity: 0.55; }
.msg-empty { color: var(--faint); text-align: center; margin: auto; }

.composer { display: flex; gap: 0.6rem; padding: 1rem 1.3rem; border-top: 1px solid var(--border); background: var(--bg-elev); }
.composer input {
  flex: 1; font: inherit; color: var(--fg); background: var(--surface);
  border: 1px solid var(--border-strong); border-radius: var(--radius-sm); padding: 0.65rem 0.9rem;
}
.composer input:focus { outline: 2px solid var(--ember); outline-offset: 1px; border-color: transparent; }

/* Identity gate */
.gate { display: grid; place-items: center; height: calc(100vh - 62px); padding: 1.5rem; }
.gate .card { max-width: 380px; width: 100%; text-align: center; }
.gate h1 { font-size: 1.6rem; margin-bottom: 0.4rem; }
.gate p { color: var(--muted); }
.gate form { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1.2rem; }
.gate input { font: inherit; color: var(--fg); background: var(--surface); border: 1px solid var(--border-strong); border-radius: var(--radius-sm); padding: 0.7rem 0.9rem; text-align: center; }
.gate input:focus { outline: 2px solid var(--ember); outline-offset: 1px; border-color: transparent; }
.gate .err { color: var(--ember-bright); font-size: 0.86rem; min-height: 1.1em; }

/* ── Stats page (/stats) ──────────────────────────────────────── */
.stats-page { padding: 2.5rem 0 4rem; }
.race { display: grid; grid-template-columns: 1fr 1fr; gap: 1.1rem; margin: 1.6rem 0 2.4rem; }
@media (max-width: 720px) { .race { grid-template-columns: 1fr; } }
.race-card { border-radius: var(--radius); border: 1px solid var(--border); padding: 1.4rem; background: linear-gradient(180deg, var(--bg-elev), var(--bg-elev-2)); }
.race-card.hot { border-color: color-mix(in srgb, var(--ember) 44%, transparent); box-shadow: 0 10px 40px var(--ember-glow); }
.race-card .rc-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.4rem; }
.race-card .rc-title { font-weight: 750; font-size: 1.05rem; }
.race-card .big-num { font-size: clamp(2.2rem, 6vw, 3.2rem); font-weight: 820; font-variant-numeric: tabular-nums; letter-spacing: -0.03em; }
.race-card .big-num .u { font-size: 1.1rem; color: var(--faint); font-weight: 600; margin-left: 0.3rem; }
.race-card.hot .big-num { color: var(--ember-bright); }
.race-card .rc-note { color: var(--muted); font-size: 0.88rem; margin-top: 0.3rem; }
.speedup { text-align: center; color: var(--amber); font-weight: 700; margin-bottom: 2rem; }
.speedup b { color: var(--ember-bright); }

.stat-tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem; }
@media (max-width: 720px) { .stat-tiles { grid-template-columns: 1fr 1fr; } }
.tile { background: var(--bg-elev); border: 1px solid var(--border); border-radius: var(--radius); padding: 1.1rem 1.2rem; }
.tile .t-label { color: var(--faint); font-size: 0.8rem; letter-spacing: 0.04em; text-transform: uppercase; font-weight: 650; }
.tile .t-value { font-size: 1.8rem; font-weight: 780; font-variant-numeric: tabular-nums; margin-top: 0.25rem; }

.panel { background: var(--bg-elev); border: 1px solid var(--border); border-radius: var(--radius); padding: 1.4rem; margin-bottom: 1.4rem; }
.panel h3 { font-size: 1.05rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.spark-wrap { width: 100%; overflow-x: auto; }
.bar-row { display: grid; grid-template-columns: 90px 1fr 44px; align-items: center; gap: 0.7rem; margin-bottom: 0.5rem; }
.bar-row .bl { color: var(--muted); font-size: 0.9rem; }
.bar-track { height: 12px; background: var(--bg-elev-2); border-radius: 999px; overflow: hidden; }
.bar-fill { height: 100%; background: linear-gradient(90deg, var(--ember-deep), var(--ember), var(--amber)); border-radius: 999px; }
.bar-row .bv { text-align: right; font-variant-numeric: tabular-nums; color: var(--fg); font-weight: 600; font-size: 0.9rem; }

.muted { color: var(--muted); }
.mono { font-family: var(--mono); }
.center { text-align: center; }
.mt-2 { margin-top: 2rem; }
`;
