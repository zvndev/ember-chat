/**
 * Guest identity sessions — a stateless, HMAC-signed cookie payload.
 *
 * No accounts, no DB: a guest POSTs a display name and gets back a signed
 * token they present as an HttpOnly cookie. The signature (HMAC-SHA256 over
 * the payload, keyed by SESSION_SECRET) is what makes the identity
 * tamper-evident — a client cannot change their name or id without the secret.
 *
 * Token format:  base64url(JSON payload) + "." + base64url(HMAC)
 * This mirrors the compact shape of a JWT without pulling in a JWT dependency.
 */
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

export interface SessionPayload {
  /** Stable guest id (uuid), minted once per identity. */
  id: string;
  /** Display name the guest chose. */
  name: string;
  /** Issued-at, epoch ms. */
  iat: number;
}

export const SESSION_COOKIE = 'ember_session';

/** Max accepted display-name length. Keeps payloads (and the UI) sane. */
export const MAX_NAME_LENGTH = 32;

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function hmac(data: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(data).digest();
}

/**
 * Normalize + validate a display name. Returns the cleaned name, or null if it
 * is empty / too long after trimming.
 */
export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

/** Create a fresh session payload for a newly-named guest. */
export function createSession(name: string, now: number = Date.now()): SessionPayload {
  return { id: randomUUID(), name, iat: now };
}

/** Sign a payload into a cookie token. */
export function signSession(payload: SessionPayload, secret: string): string {
  if (!secret) throw new Error('SESSION_SECRET is required to sign sessions');
  const body = base64url(JSON.stringify(payload));
  const sig = base64url(hmac(body, secret));
  return `${body}.${sig}`;
}

/**
 * Verify + decode a token. Returns the payload, or null if the token is
 * malformed, the signature does not match, or the payload is not well-formed.
 * Constant-time signature comparison avoids leaking match position via timing.
 */
export function verifySession(token: unknown, secret: string): SessionPayload | null {
  if (typeof token !== 'string' || !secret) return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) return null;

  const body = token.slice(0, dot);
  const providedSig = token.slice(dot + 1);

  let providedBuf: Buffer;
  try {
    providedBuf = Buffer.from(providedSig, 'base64url');
  } catch {
    return null;
  }
  const expectedBuf = hmac(body, secret);
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (
      payload &&
      typeof payload.id === 'string' &&
      typeof payload.name === 'string' &&
      typeof payload.iat === 'number'
    ) {
      return payload;
    }
    return null;
  } catch {
    return null;
  }
}

/** Extract the raw session token from a Cookie header, if present. */
export function readSessionCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === SESSION_COOKIE) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}
