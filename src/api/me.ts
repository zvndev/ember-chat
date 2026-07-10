/**
 * GET/POST /api/me — guest identity.
 *
 * POST { name } → mints a signed session, sets it as an HttpOnly cookie, and
 *   returns the identity. No accounts, no OAuth: the display name is the whole
 *   identity, made tamper-evident by an HMAC signature (see lib/session).
 * GET → reports the current identity from the cookie, if any.
 */
import type { CelsianRequest, CelsianReply } from '@celsian/vura-core';
import { currentUser } from '../lib/auth.js';
import {
  SESSION_COOKIE,
  createSession,
  normalizeName,
  signSession,
} from '../lib/session.js';

export const route = { kind: 'serverless' as const };

const COOKIE_MAX_AGE_S = 60 * 60 * 24 * 30; // 30 days

export function GET(req: CelsianRequest, reply: CelsianReply) {
  const user = currentUser(req);
  if (!user) return reply.status(200).json({ authenticated: false });
  return reply.status(200).json({ authenticated: true, id: user.id, name: user.name });
}

export function POST(req: CelsianRequest, reply: CelsianReply) {
  const secret = process.env.SESSION_SECRET ?? '';
  if (!secret) {
    // Never sign with an empty key — fail loud rather than issue forgeable cookies.
    return reply.status(500).json({ error: 'server misconfigured: SESSION_SECRET unset' });
  }

  const body = (req.parsedBody ?? {}) as { name?: unknown };
  const name = normalizeName(body.name);
  if (!name) {
    return reply.status(400).json({ error: 'name is required (1–32 characters)' });
  }

  const session = createSession(name);
  const token = signSession(session, secret);

  reply.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE_S,
    secure: process.env.NODE_ENV === 'production',
  });

  return reply.status(200).json({ authenticated: true, id: session.id, name: session.name });
}
