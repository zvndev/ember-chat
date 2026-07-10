/**
 * GET  /api/rooms/:id/messages — list messages (cursor / after-id pagination).
 * POST /api/rooms/:id/messages — post a message (requires a signed identity).
 *
 * `:id` accepts either the room's numeric id or its slug, so the SPA can use
 * friendly slugs (#general → general) in its URLs.
 */
import type { CelsianRequest, CelsianReply } from '@celsian/vura-core';
import { getSql } from '../../../lib/db.js';
import {
  getRoom,
  getMessages,
  insertMessage,
  MAX_BODY_LENGTH,
  DEFAULT_PAGE_SIZE,
} from '../../../lib/queries.js';
import { currentUser } from '../../../lib/auth.js';

export const route = { kind: 'serverless' as const };

function firstQueryValue(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function parsePositiveInt(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

export async function GET(req: CelsianRequest, reply: CelsianReply) {
  const sql = getSql();
  const idOrSlug = req.params.id;
  if (!idOrSlug) return reply.status(404).json({ error: 'room not found' });
  const room = await getRoom(sql, idOrSlug);
  if (!room) return reply.status(404).json({ error: 'room not found' });

  const afterId = parsePositiveInt(firstQueryValue(req.query.after));
  const limit = parsePositiveInt(firstQueryValue(req.query.limit)) ?? DEFAULT_PAGE_SIZE;

  const { messages, nextCursor } = await getMessages(sql, room.id, { afterId, limit });
  return reply.status(200).json({
    room: { id: room.id, slug: room.slug, name: room.name },
    messages,
    nextCursor,
  });
}

export async function POST(req: CelsianRequest, reply: CelsianReply) {
  const user = currentUser(req);
  if (!user) return reply.status(401).json({ error: 'set a display name first (POST /api/me)' });

  const body = (req.parsedBody ?? {}) as { body?: unknown };
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) return reply.status(400).json({ error: 'message body is required' });
  if (text.length > MAX_BODY_LENGTH) {
    return reply.status(400).json({ error: `message too long (max ${MAX_BODY_LENGTH})` });
  }

  const idOrSlug = req.params.id;
  if (!idOrSlug) return reply.status(404).json({ error: 'room not found' });
  const sql = getSql();
  const room = await getRoom(sql, idOrSlug);
  if (!room) return reply.status(404).json({ error: 'room not found' });

  const message = await insertMessage(sql, room.id, user.name, text);
  return reply.status(201).json({ message });
}
