import fs from 'node:fs';
import path from 'node:path';
import { isSafeSocialAvatarUrl } from './oauthHelpers.ts';

export interface StoredPlayerStats {
  matchesPlayed: number;
  wins: number;
  captures: number;
  sixesRolled: number;
}

export interface StoredPlayerProfile {
  profileId: string;
  name: string;
  avatarUrl: string | null;
  fbId: string | null;
  googleId: string | null;
  authProvider: 'guest' | 'facebook' | 'google';
  stats: StoredPlayerStats;
  updatedAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const MAX_PROFILES = 5000;

const profilesById = new Map<string, StoredPlayerProfile>();
const profileIdByFbId = new Map<string, string>();
const profileIdByGoogleId = new Map<string, string>();
let persistTimer: NodeJS.Timeout | null = null;

function clampStat(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1_000_000, Math.round(n));
}

export function sanitizeProfileId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 18);
  return cleaned || 'Player';
}

export function loadProfilesFromDisk(): void {
  try {
    if (!fs.existsSync(PROFILES_FILE)) return;
    const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<StoredPlayerProfile>;
      const profileId = sanitizeProfileId(rec.profileId);
      if (!profileId) continue;
      const fbId =
        typeof rec.fbId === 'string' && /^\d{4,32}$/.test(rec.fbId) ? rec.fbId : null;
      const googleId =
        typeof rec.googleId === 'string' && /^[a-zA-Z0-9_-]{6,64}$/.test(rec.googleId)
          ? rec.googleId
          : null;
      const authProvider: 'guest' | 'facebook' | 'google' =
        rec.authProvider === 'facebook' || rec.authProvider === 'google'
          ? rec.authProvider
          : fbId
            ? 'facebook'
            : googleId
              ? 'google'
              : 'guest';
      const normalized: StoredPlayerProfile = {
        profileId,
        name: sanitizeDisplayName(rec.name),
        avatarUrl: isSafeSocialAvatarUrl(rec.avatarUrl),
        fbId,
        googleId,
        authProvider,
        stats: {
          matchesPlayed: clampStat(rec.stats?.matchesPlayed),
          wins: clampStat(rec.stats?.wins),
          captures: clampStat(rec.stats?.captures),
          sixesRolled: clampStat(rec.stats?.sixesRolled),
        },
        updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : Date.now(),
      };
      profilesById.set(profileId, normalized);
      if (fbId) profileIdByFbId.set(fbId, profileId);
      if (googleId) profileIdByGoogleId.set(googleId, profileId);
    }
  } catch {
    // Ignore malformed disk cache and start cleanly
  }
}

function schedulePersistToDisk(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const entries = Array.from(profilesById.values())
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_PROFILES);
      const tmpFile = `${PROFILES_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(entries), 'utf8');
      fs.renameSync(tmpFile, PROFILES_FILE);
    } catch {
      // Ignore write failures in read-only runtimes
    }
  }, 500);
  persistTimer.unref();
}

export function upsertProfile(input: {
  profileId: string;
  name?: string;
  stats?: Partial<StoredPlayerStats>;
  verifiedFbId?: string | null;
  verifiedGoogleId?: string | null;
  verifiedAvatarUrl?: string | null;
  verifiedAuthProvider?: 'guest' | 'facebook' | 'google';
}): StoredPlayerProfile | null {
  const profileId = sanitizeProfileId(input.profileId);
  if (!profileId) return null;

  const existing = profilesById.get(profileId);
  const nextFbId =
    input.verifiedFbId !== undefined
      ? input.verifiedFbId && /^\d{4,32}$/.test(input.verifiedFbId)
        ? input.verifiedFbId
        : null
      : existing?.fbId ?? null;
  const nextGoogleId =
    input.verifiedGoogleId !== undefined
      ? input.verifiedGoogleId && /^[a-zA-Z0-9_-]{6,64}$/.test(input.verifiedGoogleId)
        ? input.verifiedGoogleId
        : null
      : existing?.googleId ?? null;
  const nextAvatarUrl =
    input.verifiedAvatarUrl !== undefined
      ? isSafeSocialAvatarUrl(input.verifiedAvatarUrl)
      : existing?.avatarUrl ?? null;
  const nextAuthProvider: 'guest' | 'facebook' | 'google' =
    input.verifiedAuthProvider ?? existing?.authProvider ?? (nextFbId ? 'facebook' : nextGoogleId ? 'google' : 'guest');

  const record: StoredPlayerProfile = {
    profileId,
    name: input.name !== undefined ? sanitizeDisplayName(input.name) : existing?.name ?? 'Player',
    avatarUrl: nextAvatarUrl,
    fbId: nextFbId,
    googleId: nextGoogleId,
    authProvider: nextAuthProvider,
    stats: {
      matchesPlayed:
        input.stats?.matchesPlayed !== undefined
          ? clampStat(input.stats.matchesPlayed)
          : existing?.stats.matchesPlayed ?? 0,
      wins:
        input.stats?.wins !== undefined
          ? clampStat(input.stats.wins)
          : existing?.stats.wins ?? 0,
      captures:
        input.stats?.captures !== undefined
          ? clampStat(input.stats.captures)
          : existing?.stats.captures ?? 0,
      sixesRolled:
        input.stats?.sixesRolled !== undefined
          ? clampStat(input.stats.sixesRolled)
          : existing?.stats.sixesRolled ?? 0,
    },
    updatedAt: Date.now(),
  };

  if (profilesById.size >= MAX_PROFILES && !existing) {
    const oldestKey = profilesById.keys().next().value;
    if (oldestKey) profilesById.delete(oldestKey);
  }

  profilesById.set(profileId, record);
  if (nextFbId) profileIdByFbId.set(nextFbId, profileId);
  if (nextGoogleId) profileIdByGoogleId.set(nextGoogleId, profileId);
  schedulePersistToDisk();
  return record;
}

export function getProfileById(profileId: string): StoredPlayerProfile | null {
  return profilesById.get(sanitizeProfileId(profileId)) ?? null;
}

export function getProfileByFbId(fbId: string): StoredPlayerProfile | null {
  const pid = profileIdByFbId.get(fbId);
  if (!pid) return null;
  return profilesById.get(pid) ?? null;
}

export function getProfileByGoogleId(googleId: string): StoredPlayerProfile | null {
  const pid = profileIdByGoogleId.get(googleId);
  if (!pid) return null;
  return profilesById.get(pid) ?? null;
}
