import crypto from 'node:crypto';

export type OAuthProvider = 'facebook' | 'google';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  nonceHash: string;
  profileId: string;
  provider: OAuthProvider;
  expiresAt: number;
}

export interface FacebookSessionEntry {
  accessToken: string;
  fbId: string;
  name: string;
  avatarUrl: string | null;
  profileId: string;
  expiresAt: number;
}

export interface GoogleSessionEntry {
  googleId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  profileId: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __ludoOAuthPendingStates?: Map<string, PendingStateEntry>;
  __ludoFacebookSessions?: Map<string, FacebookSessionEntry>;
  __ludoGoogleSessions?: Map<string, GoogleSessionEntry>;
};

const pendingStates = (globalStore.__ludoOAuthPendingStates ??= new Map());
const fbSessions = (globalStore.__ludoFacebookSessions ??= new Map());
const googleSessions = (globalStore.__ludoGoogleSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const GOOGLE_STATE_COOKIE_NAME = 'google_oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';
export const GOOGLE_SESSION_COOKIE_NAME = 'google_oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isSafeMetaAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'graph.facebook.com' ||
      host.endsWith('.fbcdn.net') ||
      host.endsWith('.fbsbx.com') ||
      host === 'platform-lookaside.fbsbx.com';
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function isSafeGoogleAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'lh3.googleusercontent.com' ||
      host.endsWith('.googleusercontent.com');
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function isSafeSocialAvatarUrl(raw: unknown): string | null {
  return isSafeMetaAvatarUrl(raw) || isSafeGoogleAvatarUrl(raw);
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  profileId: string,
  provider: OAuthProvider = 'facebook',
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    profileId,
    provider,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  expectedProvider: OAuthProvider = 'facebook',
): { ok: true; profileId: string } | { ok: false } {
  if (!incomingState || !cookieNonce) return { ok: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { ok: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { ok: false };
  if (entry.provider !== expectedProvider) return { ok: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return { ok: false };
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return { ok: false };
  return { ok: true, profileId: entry.profileId };
}

export function saveFacebookSession(
  sessionId: string,
  entry: Omit<FacebookSessionEntry, 'expiresAt'>,
): void {
  const now = Date.now();
  for (const [key, existing] of fbSessions.entries()) {
    if (existing.expiresAt <= now) fbSessions.delete(key);
  }
  while (fbSessions.size >= MAX_SESSIONS) {
    const oldestKey = fbSessions.keys().next().value;
    if (!oldestKey) break;
    fbSessions.delete(oldestKey);
  }
  fbSessions.set(sessionId, { ...entry, expiresAt: now + SESSION_TTL_MS });
}

export function getFacebookSession(sessionId: string | undefined): FacebookSessionEntry | null {
  if (!sessionId) return null;
  const entry = fbSessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    fbSessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteFacebookSession(sessionId: string | undefined): void {
  if (sessionId) fbSessions.delete(sessionId);
}

export function saveGoogleSession(
  sessionId: string,
  entry: Omit<GoogleSessionEntry, 'expiresAt'>,
): void {
  const now = Date.now();
  for (const [key, existing] of googleSessions.entries()) {
    if (existing.expiresAt <= now) googleSessions.delete(key);
  }
  while (googleSessions.size >= MAX_SESSIONS) {
    const oldestKey = googleSessions.keys().next().value;
    if (!oldestKey) break;
    googleSessions.delete(oldestKey);
  }
  googleSessions.set(sessionId, { ...entry, expiresAt: now + SESSION_TTL_MS });
}

export function getGoogleSession(sessionId: string | undefined): GoogleSessionEntry | null {
  if (!sessionId) return null;
  const entry = googleSessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    googleSessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteGoogleSession(sessionId: string | undefined): void {
  if (sessionId) googleSessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
  provider: OAuthProvider = 'facebook',
): string {
  const label = provider === 'google' ? 'Google' : 'Facebook';
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: errorMessage || `${label} authentication failed`,
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${label} connected successfully. This window will close automatically.`
    : `${label} connection could not be completed. You can close this window and try again.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Ludo Family — ${label} Login</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 2rem; text-align: center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
