/**
 * Request-side glue between CelsianRequest and the pure session module.
 * Kept separate from session.ts so the crypto stays framework-agnostic and
 * easy to unit-test without a request object.
 */
import type { CelsianRequest } from '@celsian/vura-core';
import { readSessionCookie, verifySession, type SessionPayload } from './session.js';

/** Resolve the signed guest identity from a request, or null if unauthenticated. */
export function currentUser(req: CelsianRequest): SessionPayload | null {
  const secret = process.env.SESSION_SECRET ?? '';
  if (!secret) return null;
  // CelsianRequest extends the web Request, so headers is a Headers object.
  const cookieHeader = req.headers.get('cookie');
  const token = readSessionCookie(cookieHeader);
  return verifySession(token, secret);
}
