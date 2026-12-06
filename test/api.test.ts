import { describe, it, expect, vi, beforeAll, afterEach, beforeEach } from 'vitest';
import type { Sql } from '../src/lib/db.js';
import {
  signSession,
  createSession,
  SESSION_COOKIE,
} from '../src/lib/session.js';

// Mock the DB boundary so handlers run against a fake `sql`.
const h = vi.hoisted(() => ({ sql: null as unknown as Sql }));
vi.mock('../src/lib/db.js', () => ({ getSql: () => h.sql }));

const SECRET = 'api-test-secret';

function fakeSql(handler: (text: string, params: unknown[]) => unknown[]): Sql {
  const fn = (() => {
    throw new Error('template form unused');
  }) as unknown as Sql;
  (fn as any).query = async (text: string, params: unknown[] = []) => handler(text, params);
  return fn;
}

function mkReply() {
  const r: any = {
    statusCode: 200,
    body: undefined as unknown,
    cookies: [] as Array<{ name: string; val: string; opts: any }>,
    _headers: {} as Record<string, string>,
    status(c: number) {
      r.statusCode = c;
      return r;
    },
    header(k: string, v: string) {
      r._headers[k] = v;
      return r;
    },
    cookie(name: string, val: string, opts: any) {
      r.cookies.push({ name, val, opts });
      return r;
    },
    json(d: unknown) {
      r.body = d;
      return r;
    },
    send(d: unknown) {
      r.body = d;
      return r;
    },
  };
  return r;
}

function mkReq(opts: {
  cookie?: string;
  params?: Record<string, string>;
  query?: Record<string, string | string[]>;
  body?: unknown;
}) {
  const headers = new Headers();
  if (opts.cookie) headers.set('cookie', opts.cookie);
  return {
    headers,
    params: opts.params ?? {},
    query: opts.query ?? {},
    parsedBody: opts.body,
  } as any;
}

function signedCookie(name: string) {
  return `${SESSION_COOKIE}=${signSession(createSession(name), SECRET)}`;
}

beforeAll(() => {
  process.env.SESSION_SECRET = SECRET;
});
beforeEach(() => {
  h.sql = fakeSql(() => []);
});

describe('GET/POST /api/me', () => {
  it('reports unauthenticated with no cookie', async () => {
    const { GET } = await import('../src/api/me.js');
    const reply = mkReply();
    GET(mkReq({}), reply);
    expect(reply.body).toEqual({ authenticated: false });
  });

  it('reports the identity from a valid signed cookie', async () => {
    const { GET } = await import('../src/api/me.js');
    const reply = mkReply();
    GET(mkReq({ cookie: signedCookie('Ada') }), reply);
    expect(reply.body).toMatchObject({ authenticated: true, name: 'Ada' });
  });

  it('mints an HttpOnly cookie on POST with a valid name', async () => {
    const { POST } = await import('../src/api/me.js');
    const reply = mkReply();
    POST(mkReq({ body: { name: '  Grace  ' } }), reply);
    expect(reply.statusCode).toBe(200);
    expect(reply.body).toMatchObject({ authenticated: true, name: 'Grace' });
    expect(reply.cookies).toHaveLength(1);
    expect(reply.cookies[0].name).toBe(SESSION_COOKIE);
    expect(reply.cookies[0].opts.httpOnly).toBe(true);
  });

  it('rejects an empty name with 400', async () => {
    const { POST } = await import('../src/api/me.js');
    const reply = mkReply();
    POST(mkReq({ body: { name: '   ' } }), reply);
    expect(reply.statusCode).toBe(400);
  });

  it('fails loud with 500 when SESSION_SECRET is unset', async () => {
    const { POST } = await import('../src/api/me.js');
    const saved = process.env.SESSION_SECRET;
    delete process.env.SESSION_SECRET;
    const reply = mkReply();
    POST(mkReq({ body: { name: 'x' } }), reply);
    expect(reply.statusCode).toBe(500);
    process.env.SESSION_SECRET = saved;
  });
});

describe('GET /api/rooms', () => {
  it('returns the room list', async () => {
    h.sql = fakeSql(() => [{ id: '1', slug: 'general', name: '# general', created_at: new Date().toISOString() }]);
    const { GET } = await import('../src/api/rooms/index.js');
    const reply = mkReply();
    await GET(mkReq({}), reply);
    expect(reply.statusCode).toBe(200);
    expect(reply.body.rooms[0]).toMatchObject({ slug: 'general' });
  });
});

describe('GET/POST /api/rooms/:id/messages', () => {
  const roomRow = { id: '1', slug: 'general', name: '# general', created_at: new Date().toISOString() };

  it('404s for an unknown room', async () => {
    h.sql = fakeSql((text) => (text.includes('FROM rooms') ? [] : []));
    const { GET } = await import('../src/api/rooms/[id]/messages.js');
    const reply = mkReply();
    await GET(mkReq({ params: { id: 'ghost' } }), reply);
    expect(reply.statusCode).toBe(404);
  });

  it('lists messages for a known room', async () => {
    h.sql = fakeSql((text) => {
      if (text.includes('FROM rooms')) return [roomRow];
      return [{ id: '5', room_id: '1', author_name: 'ada', body: 'hi', created_at: new Date().toISOString() }];
    });
    const { GET } = await import('../src/api/rooms/[id]/messages.js');
    const reply = mkReply();
    await GET(mkReq({ params: { id: 'general' }, query: {} }), reply);
    expect(reply.statusCode).toBe(200);
    expect(reply.body.messages[0]).toMatchObject({ id: 5, body: 'hi' });
  });

  it('401s an unauthenticated POST', async () => {
    const { POST } = await import('../src/api/rooms/[id]/messages.js');
    const reply = mkReply();
    await POST(mkReq({ params: { id: 'general' }, body: { body: 'hi' } }), reply);
    expect(reply.statusCode).toBe(401);
  });

  it('inserts a message for an authenticated user (201)', async () => {
    h.sql = fakeSql((text) => {
      if (text.includes('FROM rooms')) return [roomRow];
      if (text.includes('INSERT INTO messages'))
        return [{ id: '9', room_id: '1', author_name: 'Ada', body: 'hello', created_at: new Date().toISOString() }];
      return [];
    });
    const { POST } = await import('../src/api/rooms/[id]/messages.js');
    const reply = mkReply();
    await POST(mkReq({ params: { id: 'general' }, cookie: signedCookie('Ada'), body: { body: 'hello' } }), reply);
    expect(reply.statusCode).toBe(201);
    expect(reply.body.message).toMatchObject({ id: 9, authorName: 'Ada', body: 'hello' });
  });

  it('400s an empty message body', async () => {
    const { POST } = await import('../src/api/rooms/[id]/messages.js');
    const reply = mkReply();
    await POST(mkReq({ params: { id: 'general' }, cookie: signedCookie('Ada'), body: { body: '   ' } }), reply);
    expect(reply.statusCode).toBe(400);
  });
});

describe('stats routes return matching numbers, different servedFrom', () => {
  afterEach(() => {
    const state = (globalThis as any).__emberHotStats;
    if (state?.timer) clearInterval(state.timer);
    delete (globalThis as any).__emberHotStats;
  });

  const rows = [
    { id: '1', room_slug: 'general', author_name: 'ada', created_at: new Date().toISOString() },
    { id: '2', room_slug: 'vura', author_name: 'grace', created_at: new Date().toISOString() },
  ];

  it('cold route serves from database with a full scan', async () => {
    h.sql = fakeSql(() => rows);
    const { GET } = await import('../src/api/stats-cold.js');
    const reply = mkReply();
    await GET(mkReq({}), reply);
    expect(reply.statusCode).toBe(200);
    expect(reply.body.servedFrom).toBe('database');
    expect(reply.body.totalMessages).toBe(2);
    expect(typeof reply.body.computeMs).toBe('number');
  });

  it('hot route serves from memory and matches the cold totals', async () => {
    h.sql = fakeSql(() => rows);
    const { GET } = await import('../src/api/stats.js');
    const reply = mkReply();
    await GET(mkReq({}), reply);
    expect(reply.statusCode).toBe(200);
    expect(reply.body.servedFrom).toBe('memory');
    expect(reply.body.totalMessages).toBe(2);
    expect(reply.body.hot.inMemoryMessages).toBe(2);
    expect(reply.body.hot.latency.count).toBeGreaterThan(0);
  });

  it('retries a failed initial load and shares the next load across callers', async () => {
    const read = vi.fn(() => rows).mockImplementationOnce(() => {
      throw new Error('database unavailable');
    });
    h.sql = fakeSql(read);
    const { GET } = await import('../src/api/stats.js');

    await expect(GET(mkReq({}), mkReply())).rejects.toThrow('database unavailable');
    const replies = [mkReply(), mkReply()];
    await Promise.all(replies.map(reply => GET(mkReq({}), reply)));

    for (const reply of replies) {
      expect(reply.body).toMatchObject({ servedFrom: 'memory', totalMessages: 2 });
    }
    expect(read).toHaveBeenCalledTimes(2);
  });
});
