import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeDisplayName, sanitizeProfileId } from './profileStore.ts';

export type ClubCategory = 'Family' | 'Friends' | 'Fun' | 'Party';

export interface StoredBuddyRequest {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  createdAt: number;
}

export interface StoredChatMessage {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  text: string;
  timestamp: number;
}

export interface StoredClub {
  id: string;
  name: string;
  region: string;
  category: ClubCategory;
  ownerProfileId: string;
  ownerName: string;
  followers: string[];
  accentHue: number;
  level: number;
  createdAt: number;
  updatedAt: number;
}

interface SocialDiskShape {
  buddies: Array<[string, string[]]>;
  requests: StoredBuddyRequest[];
  chats: Array<[string, StoredChatMessage[]]>;
  clubs: StoredClub[];
  recents: Array<[string, string[]]>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SOCIAL_FILE = path.join(DATA_DIR, 'social.json');

export const MAX_BUDDIES_PER_PLAYER = 25;
const MAX_CHAT_PER_THREAD = 60;
const MAX_CLUBS = 200;
const MAX_RECENTS_PER_PLAYER = 12;

export const ALLOWED_CLUB_REGIONS = new Set([
  'Bangladesh',
  'India',
  'Pakistan',
  'Saudi Arabia',
  'UK',
  'USA',
]);

export const ALLOWED_CLUB_CATEGORIES = new Set<ClubCategory>([
  'Family',
  'Friends',
  'Fun',
  'Party',
]);

const buddiesByProfile = new Map<string, Set<string>>();
let buddyRequests: StoredBuddyRequest[] = [];
const chatsByPair = new Map<string, StoredChatMessage[]>();
const clubsById = new Map<string, StoredClub>();
const recentsByProfile = new Map<string, string[]>();
let persistTimer: NodeJS.Timeout | null = null;

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export function sanitizeClubText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
}

export function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 300);
}

export function loadSocialFromDisk(): void {
  try {
    if (!fs.existsSync(SOCIAL_FILE)) return;
    const parsed = JSON.parse(fs.readFileSync(SOCIAL_FILE, 'utf8')) as Partial<SocialDiskShape>;

    if (Array.isArray(parsed.buddies)) {
      for (const entry of parsed.buddies) {
        if (!Array.isArray(entry) || entry.length !== 2) continue;
        const pid = sanitizeProfileId(entry[0]);
        if (!pid || !Array.isArray(entry[1])) continue;
        const set = new Set<string>();
        for (const bid of entry[1]) {
          const clean = sanitizeProfileId(bid);
          if (clean && clean !== pid) set.add(clean);
        }
        buddiesByProfile.set(pid, set);
      }
    }

    if (Array.isArray(parsed.requests)) {
      buddyRequests = parsed.requests
        .filter(
          (r): r is StoredBuddyRequest =>
            Boolean(
              r &&
                typeof r.id === 'string' &&
                sanitizeProfileId(r.fromProfileId) &&
                sanitizeProfileId(r.toProfileId),
            ),
        )
        .slice(-500);
    }

    if (Array.isArray(parsed.chats)) {
      for (const entry of parsed.chats) {
        if (!Array.isArray(entry) || entry.length !== 2) continue;
        const key = String(entry[0]);
        if (!Array.isArray(entry[1])) continue;
        chatsByPair.set(key, entry[1].slice(-MAX_CHAT_PER_THREAD));
      }
    }

    if (Array.isArray(parsed.clubs)) {
      for (const c of parsed.clubs.slice(0, MAX_CLUBS)) {
        if (!c || typeof c.id !== 'string' || !c.name) continue;
        const region = ALLOWED_CLUB_REGIONS.has(c.region) ? c.region : 'Bangladesh';
        const category: ClubCategory = ALLOWED_CLUB_CATEGORIES.has(c.category)
          ? c.category
          : 'Family';
        clubsById.set(c.id, {
          id: c.id,
          name: sanitizeClubText(c.name, 26),
          region,
          category,
          ownerProfileId: sanitizeProfileId(c.ownerProfileId),
          ownerName: sanitizeDisplayName(c.ownerName),
          followers: Array.isArray(c.followers)
            ? Array.from(new Set(c.followers.map(sanitizeProfileId).filter(Boolean)))
            : [],
          accentHue:
            typeof c.accentHue === 'number' && Number.isFinite(c.accentHue)
              ? Math.max(0, Math.min(359, Math.round(c.accentHue)))
              : 270,
          level:
            typeof c.level === 'number' && Number.isFinite(c.level)
              ? Math.max(1, Math.min(99, Math.round(c.level)))
              : 1,
          createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
          updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
        });
      }
    }

    if (Array.isArray(parsed.recents)) {
      for (const entry of parsed.recents) {
        if (!Array.isArray(entry) || entry.length !== 2) continue;
        const pid = sanitizeProfileId(entry[0]);
        if (!pid || !Array.isArray(entry[1])) continue;
        recentsByProfile.set(
          pid,
          entry[1].filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENTS_PER_PLAYER),
        );
      }
    }
  } catch {
    // Start cleanly on corrupt disk state
  }
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload: SocialDiskShape = {
        buddies: Array.from(buddiesByProfile.entries()).map(([k, set]) => [k, Array.from(set)]),
        requests: buddyRequests.slice(-500),
        chats: Array.from(chatsByPair.entries()),
        clubs: Array.from(clubsById.values()).slice(0, MAX_CLUBS),
        recents: Array.from(recentsByProfile.entries()),
      };
      const tmpFile = `${SOCIAL_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(payload), 'utf8');
      fs.renameSync(tmpFile, SOCIAL_FILE);
    } catch {
      // Ignore write failures in read-only runtimes
    }
  }, 500);
  persistTimer.unref();
}

export function getBuddyIds(profileId: string): string[] {
  const pid = sanitizeProfileId(profileId);
  return Array.from(buddiesByProfile.get(pid) ?? []);
}

export function areBuddies(a: string, b: string): boolean {
  const pa = sanitizeProfileId(a);
  const pb = sanitizeProfileId(b);
  if (!pa || !pb) return false;
  return Boolean(buddiesByProfile.get(pa)?.has(pb));
}

export function getBuddyRequestsFor(profileId: string): {
  incoming: StoredBuddyRequest[];
  outgoing: StoredBuddyRequest[];
} {
  const pid = sanitizeProfileId(profileId);
  return {
    incoming: buddyRequests.filter((r) => r.toProfileId === pid),
    outgoing: buddyRequests.filter((r) => r.fromProfileId === pid),
  };
}

export function createBuddyRequest(
  fromProfileId: string,
  toProfileId: string,
): { ok: true; request?: StoredBuddyRequest; autoAccepted?: boolean } | { ok: false; error: string } {
  const from = sanitizeProfileId(fromProfileId);
  const to = sanitizeProfileId(toProfileId);
  if (!from || !to) return { ok: false, error: 'Valid Player ID is required.' };
  if (from === to) return { ok: false, error: 'You cannot add yourself as a buddy.' };
  if (areBuddies(from, to)) return { ok: false, error: 'Already in your Game Buddies list.' };

  const fromCount = buddiesByProfile.get(from)?.size ?? 0;
  const toCount = buddiesByProfile.get(to)?.size ?? 0;
  if (fromCount >= MAX_BUDDIES_PER_PLAYER) {
    return { ok: false, error: `You can add a maximum of ${MAX_BUDDIES_PER_PLAYER} buddies.` };
  }
  if (toCount >= MAX_BUDDIES_PER_PLAYER) {
    return { ok: false, error: 'This player already has 25 buddies.' };
  }

  // If reverse request already exists, accept automatically
  const reverse = buddyRequests.find((r) => r.fromProfileId === to && r.toProfileId === from);
  if (reverse) {
    respondBuddyRequest(reverse.id, from, 'accept');
    return { ok: true, autoAccepted: true };
  }

  const existing = buddyRequests.find((r) => r.fromProfileId === from && r.toProfileId === to);
  if (existing) {
    return { ok: false, error: 'Friend request already sent.' };
  }

  const request: StoredBuddyRequest = {
    id: crypto.randomUUID(),
    fromProfileId: from,
    toProfileId: to,
    createdAt: Date.now(),
  };
  buddyRequests.push(request);
  schedulePersist();
  return { ok: true, request };
}

export function respondBuddyRequest(
  requestId: string,
  actorProfileId: string,
  action: 'accept' | 'reject',
): { ok: true; fromProfileId: string } | { ok: false; error: string } {
  const actor = sanitizeProfileId(actorProfileId);
  const idx = buddyRequests.findIndex((r) => r.id === requestId && r.toProfileId === actor);
  if (idx === -1) return { ok: false, error: 'Friend request not found.' };

  const req = buddyRequests[idx];
  buddyRequests.splice(idx, 1);

  if (action === 'accept') {
    const aSet = buddiesByProfile.get(req.fromProfileId) ?? new Set<string>();
    const bSet = buddiesByProfile.get(req.toProfileId) ?? new Set<string>();
    if (aSet.size >= MAX_BUDDIES_PER_PLAYER || bSet.size >= MAX_BUDDIES_PER_PLAYER) {
      schedulePersist();
      return { ok: false, error: `Maximum ${MAX_BUDDIES_PER_PLAYER} buddies limit reached.` };
    }
    aSet.add(req.toProfileId);
    bSet.add(req.fromProfileId);
    buddiesByProfile.set(req.fromProfileId, aSet);
    buddiesByProfile.set(req.toProfileId, bSet);
  }

  schedulePersist();
  return { ok: true, fromProfileId: req.fromProfileId };
}

export function removeBuddy(a: string, b: string): void {
  const pa = sanitizeProfileId(a);
  const pb = sanitizeProfileId(b);
  if (!pa || !pb) return;
  buddiesByProfile.get(pa)?.delete(pb);
  buddiesByProfile.get(pb)?.delete(pa);
  schedulePersist();
}

export function getChatHistory(a: string, b: string): StoredChatMessage[] {
  const pa = sanitizeProfileId(a);
  const pb = sanitizeProfileId(b);
  if (!pa || !pb) return [];
  return chatsByPair.get(pairKey(pa, pb)) ?? [];
}

export function appendChatMessage(
  fromProfileId: string,
  toProfileId: string,
  rawText: string,
): StoredChatMessage | null {
  const from = sanitizeProfileId(fromProfileId);
  const to = sanitizeProfileId(toProfileId);
  const text = sanitizeChatText(rawText);
  if (!from || !to || !text) return null;

  const key = pairKey(from, to);
  const list = chatsByPair.get(key) ?? [];
  const message: StoredChatMessage = {
    id: crypto.randomUUID(),
    fromProfileId: from,
    toProfileId: to,
    text,
    timestamp: Date.now(),
  };
  list.push(message);
  if (list.length > MAX_CHAT_PER_THREAD) {
    list.splice(0, list.length - MAX_CHAT_PER_THREAD);
  }
  chatsByPair.set(key, list);
  schedulePersist();
  return message;
}

export function listClubs(): StoredClub[] {
  return Array.from(clubsById.values());
}

export function getClubById(clubId: string): StoredClub | null {
  return clubsById.get(clubId) ?? null;
}

export function getRecentClubIds(profileId: string): string[] {
  return recentsByProfile.get(sanitizeProfileId(profileId)) ?? [];
}

export function createClub(input: {
  name: string;
  region: string;
  category: ClubCategory;
  ownerProfileId: string;
  ownerName: string;
}): { ok: true; club: StoredClub } | { ok: false; error: string } {
  const ownerId = sanitizeProfileId(input.ownerProfileId);
  const name = sanitizeClubText(input.name, 26);
  if (!ownerId) return { ok: false, error: 'Valid profile is required.' };
  if (name.length < 3) return { ok: false, error: 'Club name must be at least 3 characters.' };

  const ownedCount = Array.from(clubsById.values()).filter((c) => c.ownerProfileId === ownerId).length;
  if (ownedCount >= 3) {
    return { ok: false, error: 'You can create up to 3 clubs.' };
  }

  const region = ALLOWED_CLUB_REGIONS.has(input.region) ? input.region : 'Bangladesh';
  const category: ClubCategory = ALLOWED_CLUB_CATEGORIES.has(input.category)
    ? input.category
    : 'Family';
  const id = `club_${crypto.randomBytes(6).toString('hex')}`;
  const hash = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const club: StoredClub = {
    id,
    name,
    region,
    category,
    ownerProfileId: ownerId,
    ownerName: sanitizeDisplayName(input.ownerName),
    followers: [ownerId],
    accentHue: (hash * 37) % 360,
    level: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (clubsById.size >= MAX_CLUBS) {
    const oldest = Array.from(clubsById.values()).sort((a, b) => a.updatedAt - b.updatedAt)[0];
    if (oldest) clubsById.delete(oldest.id);
  }

  clubsById.set(id, club);
  recordClubVisit(ownerId, id);
  schedulePersist();
  return { ok: true, club };
}

export function toggleFollowClub(clubId: string, profileId: string): StoredClub | null {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(profileId);
  if (!club || !pid) return null;

  const idx = club.followers.indexOf(pid);
  if (idx >= 0) {
    club.followers.splice(idx, 1);
  } else {
    club.followers.push(pid);
  }
  club.updatedAt = Date.now();
  schedulePersist();
  return club;
}

export function recordClubVisit(profileId: string, clubId: string): void {
  const pid = sanitizeProfileId(profileId);
  if (!pid || !clubsById.has(clubId)) return;
  const current = (recentsByProfile.get(pid) ?? []).filter((id) => id !== clubId);
  current.unshift(clubId);
  recentsByProfile.set(pid, current.slice(0, MAX_RECENTS_PER_PLAYER));
  schedulePersist();
}
