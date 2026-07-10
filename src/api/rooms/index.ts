/**
 * GET /api/rooms — list all chat rooms.
 */
import type { CelsianRequest, CelsianReply } from '@celsian/vura-core';
import { getSql } from '../../lib/db.js';
import { listRooms } from '../../lib/queries.js';

export const route = { kind: 'serverless' as const };

export async function GET(_req: CelsianRequest, reply: CelsianReply) {
  const sql = getSql();
  const rooms = await listRooms(sql);
  return reply.status(200).json({ rooms });
}
