/**
 * `/app` — the chat SPA (client mode).
 *
 * Features: guest-identity gate, room-list sidebar with per-room unread counts,
 * message pane with optimistic sends, drafts preserved per room while switching,
 * and 2-second polling for new messages.
 *
 * What-framework reactivity — the load-bearing rule this file follows:
 * a reactive `() => …` thunk only stays live when it is a DIRECT child (or
 * attribute) of an INTRINSIC element (<div>, <span>, …). Thunks handed to a
 * component (including <Show>/<For>) render once and never update. So every
 * conditional and list here is an intrinsic-element child thunk, and thunks
 * return arrays (never Fragments). ARIA booleans are coerced to 'true'/'false'.
 * The composer input is rendered once with a fine-grained reactive `value`
 * binding, never re-rendered around, so focus/caret survive.
 */
import { useSignal, onMount, onCleanup } from 'what-framework';
import { emberStyles } from '../styles.js';
import { SiteHeader } from '../components/Chrome.js';

export const page = {
  mode: 'client' as const,
  title: 'Ember — chat',
  styles: [emberStyles],
};

interface Room {
  id: number;
  slug: string;
  name: string;
}
interface Msg {
  id: number;
  authorName: string;
  body: string;
  createdAt: number;
  pending?: boolean;
  failed?: boolean;
}
interface Me {
  id: string;
  name: string;
}

const POLL_MS = 2000;

export default function AppPage() {
  const ready = useSignal(false);
  const me = useSignal<Me | null>(null);

  onMount(async () => {
    try {
      const res = await fetch('/api/me', { credentials: 'same-origin' });
      const data = await res.json();
      if (data.authenticated) me.set({ id: data.id, name: data.name });
    } catch {
      /* offline / first run — fall through to the identity gate */
    }
    ready.set(true);
  });

  return (
    <div>
      <SiteHeader />
      <div class="app-root">
        {() =>
          !ready()
            ? [<div class="gate"><div class="card"><p class="muted">Loading…</p></div></div>]
            : me() === null
              ? [<IdentityGate ready={ready} onAuthed={(u: Me) => me.set(u)} />]
              : [<ChatApp me={me} />]
        }
      </div>
    </div>
  );
}

function IdentityGate(props: { ready: ReturnType<typeof useSignal<boolean>>; onAuthed: (u: Me) => void }) {
  const name = useSignal('');
  const error = useSignal('');
  const busy = useSignal(false);

  async function submit(e?: Event) {
    if (e) e.preventDefault();
    const value = name().trim();
    if (!value) {
      error.set('Please enter a display name.');
      return;
    }
    busy.set(true);
    error.set('');
    try {
      const res = await fetch('/api/me', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ name: value }),
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        error.set(data.error || 'Could not set your name.');
        busy.set(false);
        return;
      }
      props.onAuthed({ id: data.id, name: data.name });
    } catch {
      error.set('Network error — try again.');
      busy.set(false);
    }
  }

  return (
    <div class="gate">
      <div class="card">
        <div class="ic" style="font-size:2rem">🔥</div>
        <h1>Join Ember</h1>
        <p>Pick a display name to start chatting. No account, no password.</p>
        <form onSubmit={submit}>
          <input
            type="text"
            placeholder="Your display name"
            maxLength={32}
            value={() => name()}
            onInput={(e: any) => name.set(e.target.value)}
            aria-label="Display name"
          />
          <span class="err">{() => error()}</span>
          <button class="btn" type="submit" disabled={() => (busy() ? true : false)}>
            <span>{() => (busy() ? 'Joining…' : 'Enter chat')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

function ChatApp(props: { me: ReturnType<typeof useSignal<Me | null>> }) {
  const rooms = useSignal<Room[]>([]);
  const current = useSignal<string>('');
  const store = useSignal<Record<string, Msg[]>>({});
  const unread = useSignal<Record<string, number>>({});
  const drafts = useSignal<Record<string, string>>({});

  // Non-reactive bookkeeping.
  const lastId: Record<string, number> = {};
  let messagesEl: HTMLElement | null = null;
  let inputEl: HTMLInputElement | null = null;
  let poll: ReturnType<typeof setInterval> | null = null;

  const myName = () => props.me()?.name ?? '';

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  async function fetchNew(slug: string): Promise<Msg[]> {
    let after = lastId[slug] ?? 0;
    const collected: Msg[] = [];
    // Page through so a burst larger than one page is never missed.
    for (let i = 0; i < 20; i++) {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/messages?after=${after}&limit=200`, {
        credentials: 'same-origin',
      });
      if (!res.ok) break;
      const data = await res.json();
      const batch: Msg[] = data.messages ?? [];
      collected.push(...batch);
      if (batch.length > 0) after = batch[batch.length - 1]!.id;
      if (!data.nextCursor) break;
    }
    return collected;
  }

  function applyNew(slug: string, incoming: Msg[]) {
    if (incoming.length === 0) return;
    const maxId = incoming[incoming.length - 1]!.id;
    lastId[slug] = Math.max(lastId[slug] ?? 0, maxId);

    const existing = store()[slug] ?? [];
    // Merge confirmed rows by id (dedupe overlapping polls), keep optimistic
    // temp rows (negative ids) tacked on the end until their POST resolves.
    const byId = new Map<number, Msg>();
    for (const m of existing) if (m.id > 0) byId.set(m.id, m);
    for (const m of incoming) byId.set(m.id, m);
    const pendings = existing.filter((m) => m.id < 0);
    const merged = [...byId.values()].sort((a, b) => a.id - b.id).concat(pendings);
    store.set({ ...store(), [slug]: merged });

    if (slug === current()) {
      unread.set({ ...unread(), [slug]: 0 });
      scrollToBottom();
    } else {
      unread.set({ ...unread(), [slug]: (unread()[slug] ?? 0) + incoming.length });
    }
  }

  async function pollAll() {
    for (const room of rooms()) {
      try {
        applyNew(room.slug, await fetchNew(room.slug));
      } catch {
        /* transient — next tick retries */
      }
    }
  }

  function selectRoom(slug: string) {
    current.set(slug);
    unread.set({ ...unread(), [slug]: 0 });
    scrollToBottom();
    requestAnimationFrame(() => inputEl?.focus());
  }

  async function send() {
    const slug = current();
    if (!slug) return;
    const text = (drafts()[slug] ?? '').trim();
    if (!text) return;

    const tempId = -Date.now();
    const optimistic: Msg = { id: tempId, authorName: myName(), body: text, createdAt: Date.now(), pending: true };
    store.set({ ...store(), [slug]: [...(store()[slug] ?? []), optimistic] });
    drafts.set({ ...drafts(), [slug]: '' });
    scrollToBottom();

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(slug)}/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ body: text }),
      });
      if (!res.ok) throw new Error('post failed');
      const data = await res.json();
      const real: Msg = data.message;
      lastId[slug] = Math.max(lastId[slug] ?? 0, real.id);
      store.set({ ...store(), [slug]: (store()[slug] ?? []).map((m) => (m.id === tempId ? real : m)) });
    } catch {
      store.set({
        ...store(),
        [slug]: (store()[slug] ?? []).map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)),
      });
      drafts.set({ ...drafts(), [slug]: text });
    }
  }

  onMount(async () => {
    try {
      const res = await fetch('/api/rooms', { credentials: 'same-origin' });
      const data = await res.json();
      const list: Room[] = data.rooms ?? [];
      const initialUnread: Record<string, number> = {};
      for (const r of list) {
        lastId[r.slug] = 0;
        initialUnread[r.slug] = 0;
      }
      unread.set(initialUnread);
      rooms.set(list);
      if (list.length > 0) current.set(list[0]!.slug);

      await pollAll(); // prime every room so switching is instant
      scrollToBottom();
      poll = setInterval(pollAll, POLL_MS);
    } catch {
      /* leave the shell empty; polling never starts */
    }
  });

  onCleanup(() => {
    if (poll) clearInterval(poll);
  });

  const currentRoom = () => rooms().find((r) => r.slug === current());
  const currentMessages = () => store()[current()] ?? [];

  function roomItem(room: Room) {
    const count = unread()[room.slug] ?? 0;
    return (
      <li>
        <button
          class="room-item"
          aria-current={current() === room.slug ? 'true' : 'false'}
          onClick={() => selectRoom(room.slug)}
        >
          <span>{room.name}</span>
          {count > 0 ? [<span class="unread">{String(count)}</span>] : []}
        </button>
      </li>
    );
  }

  function messageRow(m: Msg) {
    const mine = m.authorName === myName();
    return (
      <div class={`msg ${mine ? 'mine' : ''} ${m.pending ? 'pending' : ''}`}>
        <div class="meta">
          <span class="author">{m.authorName}</span>
          {m.failed ? [<span> · failed to send</span>] : []}
        </div>
        <div class="bubble">{m.body}</div>
      </div>
    );
  }

  return (
    <div class="chat-shell">
      <aside class="chat-sidebar">
        <div class="side-head">
          <span class="label">Rooms</span>
        </div>
        <ul class="room-list">{() => rooms().map(roomItem)}</ul>
        <div class="side-foot">
          Signed in as <b>{() => myName()}</b>
        </div>
      </aside>

      <section class="chat-main">
        <div class="chat-topbar">
          <h2>
            <span>{() => currentRoom()?.name ?? 'Select a room'}</span>
          </h2>
          <span class="sub">
            <span>{() => `${currentMessages().length} messages`}</span>
          </span>
          <span class="spacer"></span>
          <a class="sub" href="/stats">live stats →</a>
        </div>

        <div class="messages" ref={(el: any) => (messagesEl = el)}>
          {() => {
            const msgs = currentMessages();
            if (msgs.length === 0) return [<div class="msg-empty">No messages yet — say hello 👋</div>];
            return msgs.map(messageRow);
          }}
        </div>

        <div class="composer">
          <input
            ref={(el: any) => (inputEl = el)}
            type="text"
            placeholder="Message…"
            maxLength={2000}
            value={() => drafts()[current()] ?? ''}
            onInput={(e: any) => drafts.set({ ...drafts(), [current()]: e.target.value })}
            onKeyDown={(e: any) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            aria-label="Message"
          />
          <button class="btn" onClick={() => void send()}>
            <span>Send</span>
          </button>
        </div>
      </section>
    </div>
  );
}
