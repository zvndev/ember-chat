/**
 * Data-access layer. All SQL lives here so routes stay thin and the queries are
 * unit-testable against a mocked Sql function.
 *
 * neon-http returns TIMESTAMPTZ columns as ISO strings (not Date objects), so
 * every query that reads created_at converts it to epoch-ms here. Downstream
 * code (stats math, API responses) works with numbers, never raw strings.
 */
import type { Sql } from './db.js';

export interface Room {
  id: number;
  slug: string;
  name: string;
  createdAt: number;
}

export interface Message {
  id: number;
  roomId: number;
  authorName: string;
  body: string;
  createdAt: number;
}

/** Denormalized row used by the stats routes (carries room slug). */
export interface StatsMessageRow {
  id: number;
  roomSlug: string;
  authorName: string;
  createdAt: number;
}

/** Max message length accepted by POST. */
export const MAX_BODY_LENGTH = 2000;
/** Default + hard cap on page size for message listing. */
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

function toMs(value: unknown): number {
  // neon-http hands back TIMESTAMPTZ as a string; be defensive about Date too.
  if (value instanceof Date) return value.getTime();
  return new Date(String(value)).getTime();
}

export async function listRooms(sql: Sql): Promise<Room[]> {
  const rows = (await sql.query(
    'SELECT id, slug, name, created_at FROM rooms ORDER BY id',
  )) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    createdAt: toMs(r.created_at),
  }));
}

/** Resolve a room by numeric id or slug (the URL `:id` accepts either). */
export async function getRoom(sql: Sql, idOrSlug: string): Promise<Room | null> {
  const numeric = /^\d+$/.test(idOrSlug) ? Number(idOrSlug) : null;
  const rows = (await sql.query(
    'SELECT id, slug, name, created_at FROM rooms WHERE slug = $1 OR ($2::bigint IS NOT NULL AND id = $2::bigint) LIMIT 1',
    [idOrSlug, numeric],
  )) as Array<Record<string, unknown>>;
  const r = rows[0];
  if (!r) return null;
  return {
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    createdAt: toMs(r.created_at),
  };
}

export interface MessagePage {
  messages: Message[];
  /** Id to pass as `after` to fetch the next page, or null when exhausted. */
  nextCursor: number | null;
}

/**
 * Fetch a page of messages for a room in ascending id order, starting after
 * `afterId` (exclusive). Cursor pagination — stable under concurrent inserts.
 */
export async function getMessages(
  sql: Sql,
  roomId: number,
  opts: { afterId?: number; limit?: number } = {},
): Promise<MessagePage> {
  const afterId = opts.afterId ?? 0;
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const rows = (await sql.query(
    `SELECT id, room_id, author_name, body, created_at
       FROM messages
      WHERE room_id = $1 AND id > $2
      ORDER BY id ASC
      LIMIT $3`,
    [roomId, afterId, limit + 1],
  )) as Array<Record<string, unknown>>;

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit).map((r) => ({
    id: Number(r.id),
    roomId: Number(r.room_id),
    authorName: String(r.author_name),
    body: String(r.body),
    createdAt: toMs(r.created_at),
  }));
  const nextCursor = hasMore && page.length > 0 ? page[page.length - 1]!.id : null;
  return { messages: page, nextCursor };
}

export async function insertMessage(
  sql: Sql,
  roomId: number,
  authorName: string,
  body: string,
): Promise<Message> {
  const rows = (await sql.query(
    `INSERT INTO messages (room_id, author_name, body)
     VALUES ($1, $2, $3)
     RETURNING id, room_id, author_name, body, created_at`,
    [roomId, authorName, body],
  )) as Array<Record<string, unknown>>;
  const r = rows[0]!;
  return {
    id: Number(r.id),
    roomId: Number(r.room_id),
    authorName: String(r.author_name),
    body: String(r.body),
    createdAt: toMs(r.created_at),
  };
}

/**
 * Read messages for stats, joined to their room slug, in ascending id order.
 * `afterId` lets the hot route fetch only rows it has not folded in yet
 * (incremental); the cold route omits it to full-scan every request.
 */
export async function getStatsMessages(
  sql: Sql,
  afterId = 0,
): Promise<StatsMessageRow[]> {
  const rows = (await sql.query(
    `SELECT m.id, r.slug AS room_slug, m.author_name, m.created_at
       FROM messages m
       JOIN rooms r ON r.id = m.room_id
      WHERE m.id > $1
      ORDER BY m.id ASC`,
    [afterId],
  )) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    roomSlug: String(r.room_slug),
    authorName: String(r.author_name),
    createdAt: toMs(r.created_at),
  }));
}

/** Per-room unread helper for the SPA: latest message id per room. */
export async function getRoomHeads(sql: Sql): Promise<Array<{ roomId: number; maxId: number }>> {
  const rows = (await sql.query(
    'SELECT room_id, MAX(id) AS max_id FROM messages GROUP BY room_id',
  )) as Array<Record<string, unknown>>;
  return rows.map((r) => ({ roomId: Number(r.room_id), maxId: Number(r.max_id) }));
}
