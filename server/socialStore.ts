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

export interface StoredClubJoinRequest {
  id: string;
  profileId: string;
  name: string;
  createdAt: number;
}

export interface StoredClubInvite {
  id: string;
  profileId: string;
  name: string;
  fromName: string;
  createdAt: number;
}

export interface StoredClubChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  emojiBundle?: string | null;
  timestamp: number;
}

export interface StoredClubEvent {
  id: string;
  title: string;
  mode: 'classic' | 'quick' | 'master' | 'team';
  stake: number;
  startTime: string;
  description: string;
  createdBy: string;
  attendees: string[];
  createdAt: number;
}

export interface StoredClub {
  id: string;
  name: string;
  region: string;
  category: ClubCategory;
  ownerProfileId: string;
  ownerName: string;
  followers: string[];
  members: string[];
  pendingRequests: StoredClubJoinRequest[];
  invites: StoredClubInvite[];
  chat: StoredClubChatMessage[];
  events: StoredClubEvent[];
  musicTrackId: string;
  musicPlaying: boolean;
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

const MAX_CHAT_PER_THREAD = 60;
const MAX_CLUB_CHAT = 80;
const MAX_CLUB_EVENTS = 16;
const MAX_CLUBS = 200;
const MAX_RECENTS_PER_PLAYER = 12;

export const ALLOWED_MUSIC_TRACKS = new Set([
  'lofi_breeze',
  'royal_table',
  'festive_beat',
  'midnight_tea',
]);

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

const ALLOWED_EVENT_MODES = new Set<StoredClubEvent['mode']>([
  'classic',
  'quick',
  'master',
  'team',
]);

const buddiesByProfile = new Map<string, Set<string>>();
let buddyRequests: StoredBuddyRequest[] = [];
const chatsByPair = new Map<string, StoredChatMessage[]>();
const clubsById = new Map<string, StoredClub>();
const recentsByProfile = new Map<string, string[]>();
let persistTimer: NodeJS.Timeout | null = null;

function buildDefaultEvents(ownerName: string, ownerId: string): StoredClubEvent[] {
  const now = Date.now();
  return [
    {
      id: `evt_classic_${crypto.randomBytes(3).toString('hex')}`,
      title: 'Weekend Classic Cup',
      mode: 'classic',
      stake: 100,
      startTime: 'Sat · 8:00 PM',
      description: 'Friendly 4-player classic Ludo knockout with bragging rights.',
      createdBy: ownerName,
      attendees: [ownerId],
      createdAt: now,
    },
    {
      id: `evt_team_${crypto.randomBytes(3).toString('hex')}`,
      title: '2v2 Family Night',
      mode: 'team',
      stake: 0,
      startTime: 'Sun · 9:00 PM',
      description: 'Pair up with a club buddy for free team-up matches.',
      createdBy: ownerName,
      attendees: [ownerId],
      createdAt: now - 1000,
    },
  ];
}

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
        const ownerProfileId = sanitizeProfileId(c.ownerProfileId);
        const ownerName = sanitizeDisplayName(c.ownerName);
        const members = Array.from(
          new Set(
            [
              ownerProfileId,
              ...(Array.isArray(c.members) ? c.members.map(sanitizeProfileId) : []),
            ].filter(Boolean),
          ),
        );
        const followers = Array.from(
          new Set(
            [
              ownerProfileId,
              ...(Array.isArray(c.followers) ? c.followers.map(sanitizeProfileId) : []),
            ].filter(Boolean),
          ),
        );
        clubsById.set(c.id, {
          id: c.id,
          name: sanitizeClubText(c.name, 26),
          region,
          category,
          ownerProfileId,
          ownerName,
          followers,
          members,
          pendingRequests: Array.isArray(c.pendingRequests)
            ? c.pendingRequests
                .filter((r) => r && typeof r.id === 'string' && sanitizeProfileId(r.profileId))
                .slice(-50)
            : [],
          invites: Array.isArray(c.invites)
            ? c.invites
                .filter((i) => i && typeof i.id === 'string' && sanitizeProfileId(i.profileId))
                .slice(-50)
            : [],
          chat: Array.isArray(c.chat)
            ? c.chat
                .filter((m) => m && typeof m.id === 'string' && typeof m.text === 'string')
                .slice(-MAX_CLUB_CHAT)
            : [],
          events:
            Array.isArray(c.events) && c.events.length > 0
              ? c.events
                  .filter((e) => e && typeof e.id === 'string' && typeof e.title === 'string')
                  .slice(0, MAX_CLUB_EVENTS)
              : buildDefaultEvents(ownerName, ownerProfileId),
          musicTrackId:
            typeof c.musicTrackId === 'string' && ALLOWED_MUSIC_TRACKS.has(c.musicTrackId)
              ? c.musicTrackId
              : 'lofi_breeze',
          musicPlaying: Boolean(c.musicPlaying),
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
  const ownerName = sanitizeDisplayName(input.ownerName);
  const id = `club_${crypto.randomBytes(6).toString('hex')}`;
  const hash = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const club: StoredClub = {
    id,
    name,
    region,
    category,
    ownerProfileId: ownerId,
    ownerName,
    followers: [ownerId],
    members: [ownerId],
    pendingRequests: [],
    invites: [],
    chat: [
      {
        id: crypto.randomUUID(),
        senderId: ownerId,
        senderName: ownerName,
        text: `Welcome to ${name}! Say hi, turn on music, and join our next event.`,
        timestamp: Date.now(),
      },
    ],
    events: buildDefaultEvents(ownerName, ownerId),
    musicTrackId: 'lofi_breeze',
    musicPlaying: false,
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

export function isClubMember(club: StoredClub, profileId: string): boolean {
  const pid = sanitizeProfileId(profileId);
  return Boolean(pid && (club.ownerProfileId === pid || club.members.includes(pid)));
}

export function requestJoinClub(
  clubId: string,
  profileId: string,
  playerName: string,
): { ok: true; club: StoredClub } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(profileId);
  if (!club || !pid) return { ok: false, error: 'Club not found.' };
  if (isClubMember(club, pid)) return { ok: false, error: 'You are already a club member.' };
  if (club.pendingRequests.some((r) => r.profileId === pid)) {
    return { ok: false, error: 'Join request already pending host approval.' };
  }
  club.pendingRequests.push({
    id: crypto.randomUUID(),
    profileId: pid,
    name: sanitizeDisplayName(playerName),
    createdAt: Date.now(),
  });
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, club };
}

export function respondClubJoinRequest(
  clubId: string,
  actorId: string,
  requestId: string,
  action: 'accept' | 'reject',
): { ok: true; club: StoredClub; memberName: string } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const actor = sanitizeProfileId(actorId);
  if (!club || !actor) return { ok: false, error: 'Club not found.' };
  if (club.ownerProfileId !== actor) {
    return { ok: false, error: 'Only the club host can approve or reject requests.' };
  }
  const idx = club.pendingRequests.findIndex((r) => r.id === requestId);
  if (idx === -1) return { ok: false, error: 'Join request not found.' };

  const req = club.pendingRequests[idx];
  club.pendingRequests.splice(idx, 1);
  if (action === 'accept') {
    if (!club.members.includes(req.profileId)) club.members.push(req.profileId);
    if (!club.followers.includes(req.profileId)) club.followers.push(req.profileId);
    club.chat.push({
      id: crypto.randomUUID(),
      senderId: actor,
      senderName: 'Club Notice',
      text: `${req.name} joined the club!`,
      timestamp: Date.now(),
    });
    if (club.chat.length > MAX_CLUB_CHAT) club.chat.splice(0, club.chat.length - MAX_CLUB_CHAT);
  }
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, club, memberName: req.name };
}

export function invitePlayerToClub(
  clubId: string,
  actorId: string,
  targetProfileId: string,
  targetName: string,
  fromName: string,
): { ok: true; club: StoredClub; invite: StoredClubInvite } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const actor = sanitizeProfileId(actorId);
  const target = sanitizeProfileId(targetProfileId);
  if (!club || !actor) return { ok: false, error: 'Club not found.' };
  if (!isClubMember(club, actor)) {
    return { ok: false, error: 'Only club members can send invitations.' };
  }
  if (!target || target.length < 6) {
    return { ok: false, error: 'Enter a valid Player ID (min 6 characters).' };
  }
  if (isClubMember(club, target)) {
    return { ok: false, error: 'This player is already in the club.' };
  }
  if (club.invites.some((i) => i.profileId === target)) {
    return { ok: false, error: 'Invitation already sent — waiting for player acceptance.' };
  }
  const invite: StoredClubInvite = {
    id: crypto.randomUUID(),
    profileId: target,
    name: sanitizeDisplayName(targetName),
    fromName: sanitizeDisplayName(fromName),
    createdAt: Date.now(),
  };
  club.invites.push(invite);
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, club, invite };
}

export function respondClubInvite(
  clubId: string,
  actorId: string,
  inviteId: string,
  action: 'accept' | 'decline',
): { ok: true; club: StoredClub } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const actor = sanitizeProfileId(actorId);
  if (!club || !actor) return { ok: false, error: 'Club not found.' };

  const idx = club.invites.findIndex((i) => i.id === inviteId && i.profileId === actor);
  if (idx === -1) return { ok: false, error: 'Invitation not found.' };

  const inv = club.invites[idx];
  club.invites.splice(idx, 1);

  if (action === 'accept') {
    if (!club.members.includes(actor)) club.members.push(actor);
    if (!club.followers.includes(actor)) club.followers.push(actor);
    club.pendingRequests = club.pendingRequests.filter((r) => r.profileId !== actor);
    club.chat.push({
      id: crypto.randomUUID(),
      senderId: actor,
      senderName: 'Club Notice',
      text: `${inv.name} accepted the invite and joined the club!`,
      timestamp: Date.now(),
    });
    if (club.chat.length > MAX_CLUB_CHAT) club.chat.splice(0, club.chat.length - MAX_CLUB_CHAT);
  }
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, club };
}

export function getClubInvitesForProfile(profileId: string): Array<{
  id: string;
  clubId: string;
  clubName: string;
  profileId: string;
  name: string;
  fromName: string;
  createdAt: number;
}> {
  const pid = sanitizeProfileId(profileId);
  if (!pid) return [];
  const results: Array<{
    id: string;
    clubId: string;
    clubName: string;
    profileId: string;
    name: string;
    fromName: string;
    createdAt: number;
  }> = [];
  for (const club of clubsById.values()) {
    for (const inv of club.invites) {
      if (inv.profileId === pid) {
        results.push({
          ...inv,
          clubId: club.id,
          clubName: club.name,
        });
      }
    }
  }
  return results.sort((a, b) => b.createdAt - a.createdAt);
}

export function appendClubChat(
  clubId: string,
  senderId: string,
  senderName: string,
  rawText: string,
  rawEmojiBundle?: unknown,
): { ok: true; message: StoredClubChatMessage } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(senderId);
  if (!club || !pid) return { ok: false, error: 'Club not found.' };
  if (!isClubMember(club, pid)) {
    return { ok: false, error: 'Join the club (via request/approval) to chat.' };
  }
  const text = sanitizeChatText(rawText);
  const emojiBundle =
    typeof rawEmojiBundle === 'string' && /^[a-z0-9_-]{2,24}$/i.test(rawEmojiBundle)
      ? rawEmojiBundle
      : null;
  if (!text) return { ok: false, error: 'Message cannot be empty.' };

  const message: StoredClubChatMessage = {
    id: crypto.randomUUID(),
    senderId: pid,
    senderName: sanitizeDisplayName(senderName),
    text,
    emojiBundle,
    timestamp: Date.now(),
  };
  club.chat.push(message);
  if (club.chat.length > MAX_CLUB_CHAT) {
    club.chat.splice(0, club.chat.length - MAX_CLUB_CHAT);
  }
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, message };
}

export function createClubEvent(
  clubId: string,
  actorId: string,
  input: {
    title: string;
    mode: string;
    stake: number;
    startTime: string;
    description: string;
    createdBy: string;
  },
): { ok: true; event: StoredClubEvent } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(actorId);
  if (!club || !pid) return { ok: false, error: 'Club not found.' };
  if (!isClubMember(club, pid)) {
    return { ok: false, error: 'Only club members can create events.' };
  }
  const title = sanitizeClubText(input.title, 40);
  if (title.length < 3) return { ok: false, error: 'Event title must be at least 3 characters.' };

  const mode: StoredClubEvent['mode'] = ALLOWED_EVENT_MODES.has(input.mode as StoredClubEvent['mode'])
    ? (input.mode as StoredClubEvent['mode'])
    : 'classic';
  const stake = [0, 100, 250, 500].includes(Number(input.stake)) ? Number(input.stake) : 0;
  const startTime = sanitizeClubText(input.startTime, 28) || 'Tonight · 9:00 PM';
  const description = sanitizeClubText(input.description, 120) || 'Friendly club event match.';

  const event: StoredClubEvent = {
    id: `evt_${crypto.randomBytes(4).toString('hex')}`,
    title,
    mode,
    stake,
    startTime,
    description,
    createdBy: sanitizeDisplayName(input.createdBy),
    attendees: [pid],
    createdAt: Date.now(),
  };
  club.events.unshift(event);
  if (club.events.length > MAX_CLUB_EVENTS) {
    club.events.splice(MAX_CLUB_EVENTS);
  }
  club.chat.push({
    id: crypto.randomUUID(),
    senderId: pid,
    senderName: 'Club Event',
    text: `New event: ${title} (${startTime})`,
    timestamp: Date.now(),
  });
  if (club.chat.length > MAX_CLUB_CHAT) club.chat.splice(0, club.chat.length - MAX_CLUB_CHAT);
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, event };
}

export function toggleClubEventRsvp(
  clubId: string,
  profileId: string,
  eventId: string,
): { ok: true; event: StoredClubEvent } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(profileId);
  if (!club || !pid) return { ok: false, error: 'Club not found.' };
  const event = club.events.find((e) => e.id === eventId);
  if (!event) return { ok: false, error: 'Event not found.' };

  const idx = event.attendees.indexOf(pid);
  if (idx >= 0) {
    event.attendees.splice(idx, 1);
  } else {
    event.attendees.push(pid);
  }
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, event };
}

export function setClubMusicState(
  clubId: string,
  actorId: string,
  trackId: string,
  playing: boolean,
): { ok: true; musicTrackId: string; musicPlaying: boolean } | { ok: false; error: string } {
  const club = clubsById.get(clubId);
  const pid = sanitizeProfileId(actorId);
  if (!club || !pid) return { ok: false, error: 'Club not found.' };
  const safeTrack = ALLOWED_MUSIC_TRACKS.has(trackId) ? trackId : 'lofi_breeze';
  club.musicTrackId = safeTrack;
  club.musicPlaying = Boolean(playing);
  club.updatedAt = Date.now();
  schedulePersist();
  return { ok: true, musicTrackId: club.musicTrackId, musicPlaying: club.musicPlaying };
}
