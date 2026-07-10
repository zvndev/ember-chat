import { describe, it, expect } from 'vitest';
import {
  listRooms,
  getRoom,
  getMessages,
  insertMessage,
  getStatsMessages,
  MAX_PAGE_SIZE,
} from '../src/lib/queries.js';
import type { Sql } from '../src/lib/db.js';

/** A fake neon-http `sql` — a callable with a `.query(text, params)` method. */
function fakeSql(handler: (text: string, params: unknown[]) => unknown[]) {
  const calls: Array<{ text: string; params: unknown[] }> = [];
  const fn = (() => {
    throw new Error('template-tag form not used in queries');
  }) as unknown as Sql & { calls: typeof calls };
  (fn as any).query = async (text: string, params: unknown[] = []) => {
    calls.push({ text, params });
    return handler(text, params);
  };
  (fn as any).calls = calls;
  return fn as Sql & { calls: typeof calls };
}

const ISO = '2026-07-09T12:00:00.000Z';
const ISO_MS = Date.parse(ISO);

describe('listRooms', () => {
  it('maps rows and converts timestamptz strings to epoch ms', async () => {
    const sql = fakeSql(() => [{ id: '1', slug: 'general', name: '# general', created_at: ISO }]);
    const rooms = await listRooms(sql);
    expect(rooms).toEqual([{ id: 1, slug: 'general', name: '# general', createdAt: ISO_MS }]);
  });
});

describe('getRoom', () => {
  it('passes numeric id when the param is all digits', async () => {
    const sql = fakeSql((_t, params) => {
      expect(params[0]).toBe('42');
      expect(params[1]).toBe(42);
      return [{ id: '42', slug: 'vura', name: '# vura', created_at: ISO }];
    });
    const room = await getRoom(sql, '42');
    expect(room?.slug).toBe('vura');
  });
  it('passes null numeric when the param is a slug', async () => {
    const sql = fakeSql((_t, params) => {
      expect(params[0]).toBe('general');
      expect(params[1]).toBeNull();
      return [{ id: '1', slug: 'general', name: '# general', created_at: ISO }];
    });
    expect((await getRoom(sql, 'general'))?.id).toBe(1);
  });
  it('returns null when no room matches', async () => {
    const sql = fakeSql(() => []);
    expect(await getRoom(sql, 'nope')).toBeNull();
  });
});

describe('getMessages — cursor pagination', () => {
  function row(id: number) {
    return { id: String(id), room_id: '1', author_name: 'ada', body: `m${id}`, created_at: ISO };
  }

  it('requests limit+1 and reports nextCursor when more rows exist', async () => {
    const sql = fakeSql((_t, params) => {
      expect(params[0]).toBe(1); // roomId
      expect(params[1]).toBe(10); // afterId
      expect(params[2]).toBe(3); // limit(2) + 1
      return [row(11), row(12), row(13)]; // one extra → hasMore
    });
    const page = await getMessages(sql, 1, { afterId: 10, limit: 2 });
    expect(page.messages.map((m) => m.id)).toEqual([11, 12]);
    expect(page.nextCursor).toBe(12);
    expect(page.messages[0]!.createdAt).toBe(ISO_MS);
  });

  it('returns nextCursor=null when the page is not full', async () => {
    const sql = fakeSql(() => [row(1), row(2)]); // fewer than limit+1
    const page = await getMessages(sql, 1, { afterId: 0, limit: 5 });
    expect(page.messages).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
  });

  it('clamps the limit to MAX_PAGE_SIZE', async () => {
    const sql = fakeSql((_t, params) => {
      expect(params[2]).toBe(MAX_PAGE_SIZE + 1);
      return [];
    });
    await getMessages(sql, 1, { limit: 99999 });
  });
});

describe('insertMessage', () => {
  it('returns the inserted row mapped', async () => {
    const sql = fakeSql((text, params) => {
      expect(text).toContain('INSERT INTO messages');
      expect(params).toEqual([1, 'ada', 'hello']);
      return [{ id: '7', room_id: '1', author_name: 'ada', body: 'hello', created_at: ISO }];
    });
    const m = await insertMessage(sql, 1, 'ada', 'hello');
    expect(m).toEqual({ id: 7, roomId: 1, authorName: 'ada', body: 'hello', createdAt: ISO_MS });
  });
});

describe('getStatsMessages', () => {
  it('maps denormalized rows and forwards afterId', async () => {
    const sql = fakeSql((_t, params) => {
      expect(params[0]).toBe(5);
      return [{ id: '6', room_slug: 'general', author_name: 'ada', created_at: ISO }];
    });
    const rows = await getStatsMessages(sql, 5);
    expect(rows).toEqual([{ id: 6, roomSlug: 'general', authorName: 'ada', createdAt: ISO_MS }]);
  });
});
