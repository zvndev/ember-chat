import { describe, it, expect } from 'vitest';
import {
  createSession,
  signSession,
  verifySession,
  normalizeName,
  readSessionCookie,
  SESSION_COOKIE,
  MAX_NAME_LENGTH,
} from '../src/lib/session.js';

const SECRET = 'test-secret-please-ignore';

describe('normalizeName', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeName('  Ada   Lovelace ')).toBe('Ada Lovelace');
  });
  it('rejects empty and whitespace-only names', () => {
    expect(normalizeName('')).toBeNull();
    expect(normalizeName('   ')).toBeNull();
  });
  it('rejects non-strings', () => {
    expect(normalizeName(42 as unknown)).toBeNull();
    expect(normalizeName(null)).toBeNull();
  });
  it('rejects names over the length cap', () => {
    expect(normalizeName('x'.repeat(MAX_NAME_LENGTH + 1))).toBeNull();
    expect(normalizeName('x'.repeat(MAX_NAME_LENGTH))).toBe('x'.repeat(MAX_NAME_LENGTH));
  });
});

describe('session sign / verify', () => {
  it('round-trips a payload', () => {
    const session = createSession('Grace', 1000);
    const token = signSession(session, SECRET);
    const decoded = verifySession(token, SECRET);
    expect(decoded).toEqual(session);
  });

  it('rejects a tampered payload', () => {
    const token = signSession(createSession('Grace'), SECRET);
    const [body, sig] = token.split('.');
    // Flip the payload to a different name but keep the old signature.
    const forgedBody = Buffer.from(JSON.stringify({ id: 'x', name: 'Mallory', iat: 1 })).toString(
      'base64url',
    );
    expect(verifySession(`${forgedBody}.${sig}`, SECRET)).toBeNull();
    // sanity: original still verifies
    expect(verifySession(`${body}.${sig}`, SECRET)).not.toBeNull();
  });

  it('rejects a token signed with a different secret', () => {
    const token = signSession(createSession('Grace'), SECRET);
    expect(verifySession(token, 'other-secret')).toBeNull();
  });

  it('rejects malformed tokens and empty secret', () => {
    expect(verifySession('', SECRET)).toBeNull();
    expect(verifySession('nodot', SECRET)).toBeNull();
    expect(verifySession('a.', SECRET)).toBeNull();
    expect(verifySession('.b', SECRET)).toBeNull();
    expect(verifySession(signSession(createSession('x'), SECRET), '')).toBeNull();
  });

  it('refuses to sign with an empty secret', () => {
    expect(() => signSession(createSession('x'), '')).toThrow();
  });
});

describe('readSessionCookie', () => {
  it('extracts the ember_session cookie among others', () => {
    const header = `theme=dark; ${SESSION_COOKIE}=abc.def; other=1`;
    expect(readSessionCookie(header)).toBe('abc.def');
  });
  it('returns null when absent or header missing', () => {
    expect(readSessionCookie('theme=dark')).toBeNull();
    expect(readSessionCookie(null)).toBeNull();
    expect(readSessionCookie(undefined)).toBeNull();
  });
});
