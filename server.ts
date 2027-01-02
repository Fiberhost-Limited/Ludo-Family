import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import cookieParser from 'cookie-parser';
import { WebSocketServer, WebSocket } from 'ws';
import {
  applyDiceRoll,
  applyPawnMove,
  chooseBestBotMove,
  createInitialGameState,
  createPawns,
  generateRoomCode,
  getColorsForPlayerCount,
  getTeamForColor,
  type LudoGameState,
  type LudoVariant,
  type PlayerColor,
} from './src/shared/ludoEngine.ts';
import type {
  BuddyRequestEntry,
  BuddySummary,
  ClientMessage,
  ClubDetailResponse,
  ClubLiveGame,
  ClubsApiResponse,
  ClubSummary,
  FriendEntry,
  FriendsApiResponse,
  PublicRoomSummary,
  RoomChatMessage,
  RoomEmote,
  RoomInspectResponse,
  RoomSnapshot,
  ServerMessage,
  SocialOverviewResponse,
} from './src/shared/protocol.ts';
import {
  GOOGLE_SESSION_COOKIE_NAME,
  GOOGLE_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteFacebookSession,
  deleteGoogleSession,
  getFacebookSession,
  getGoogleSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  isSafeGoogleAvatarUrl,
  isSafeMetaAvatarUrl,
  renderOAuthCallbackHtml,
  saveFacebookSession,
  saveGoogleSession,
} from './server/oauthHelpers.ts';
import {
  getProfileByFbId,
  getProfileById,
  loadProfilesFromDisk,
  sanitizeDisplayName,
  sanitizeProfileId,
  upsertProfile,
} from './server/profileStore.ts';
import {
  ALLOWED_CLUB_CATEGORIES,
  ALLOWED_CLUB_REGIONS,
  appendChatMessage,
  appendClubChat,
  areBuddies,
  createBuddyRequest,
  createClub,
  createClubEvent,
  getBuddyIds,
  getBuddyRequestsFor,
  getChatHistory,
  getClubById,
  getClubInvitesForProfile,
  getRecentClubIds,
  invitePlayerToClub,
  isClubMember,
  listClubs,
  loadSocialFromDisk,
  recordClubVisit,
  removeBuddy,
  requestJoinClub,
  respondBuddyRequest,
  respondClubInvite,
  respondClubJoinRequest,
  sanitizeClubText,
  setClubMusicState,
  toggleClubEventRsvp,
  toggleFollowClub,
  type ClubCategory,
  type StoredClub,
} from './server/socialStore.ts';

const PORT = Number(process.env['PORT'] || 3000);
const BOT_NAMES = ['Arya', 'Kabir', 'Mei', 'Leo', 'Zara', 'Niko'];
const ALLOWED_EMOTES = new Set([
  // Classic quick phrases
  "Please don't kill",
  'Play Fast',
  'I will eat you',
  'You are good',
  'Well played',
  'Today is your day',
  'Hehehe',
  'Unlucky',
  'Thanks',
  'Yeah',
  'Sorry!',
  'Good game',
  'Oops',
  'Today is my day',
  'All the best',
  'Hi',
  'Hello',
  'Nice Move',
  // Playful quick phrases
  'Nice!',
  'Lucky 6!',
  'Watch out!',
  'Hurry!',
  'Oh no!',
  'Boom!',
  'GG!',
  'So close!',
  'No way!',
  'Run!',
  'Safe!',
  'My turn!',
  'Oopsie!',
  'Winner!',
  'Rematch?',
  'Respect!',
  'Haha!',
  "Let's go!",
  // Reaction emojis
  '😱',
  '😂',
  '😍',
  '😭',
  '😡',
  '👊',
  '😎',
  '😄',
  '🔥',
  '👑',
  '🎉',
  '🍀',
  '🥶',
  '🤔',
  '👏',
  '💔',
]);
const ALLOWED_STAKES = new Set([0, 100, 250, 500]);
const ALLOWED_VARIANTS = new Set<LudoVariant>(['classic', 'quick', 'master', 'team']);
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;

const FB_GRAPH_BASE = 'https://graph.facebook.com/v21.0';
const FB_AUTHORIZE_URL = 'https://www.facebook.com/v21.0/dialog/oauth';
const FB_SCOPE = 'public_profile,user_friends';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_SCOPE = 'openid profile email';

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const GOOGLE_STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/google/callback',
};

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
  profileId: string;
  fbId: string | null;
  roomCode: string | null;
}

interface RoomRecord {
  code: string;
  maxPlayers: number;
  stake: number;
  variant: LudoVariant;
  hostPlayerId: string;
  game: LudoGameState;
  tokens: Map<string, string>; // playerId -> secret rejoin token
  sockets: Map<string, WebSocket>; // playerId -> active ws
  lastEmote: RoomEmote | null;
  botTimer: NodeJS.Timeout | null;
  createdAt: number;
  updatedAt: number;
}

const rooms = new Map<string, RoomRecord>();
const activeClients = new Set<ConnectedClient>();

function isFacebookConfigured(): boolean {
  return Boolean(process.env['FACEBOOK_APP_ID'] && process.env['FACEBOOK_APP_SECRET']);
}

function isGoogleConfigured(): boolean {
  return Boolean(process.env['GOOGLE_CLIENT_ID'] && process.env['GOOGLE_CLIENT_SECRET']);
}

function sendToProfile(profileId: string, msg: ServerMessage): number {
  let count = 0;
  for (const c of activeClients) {
    if (c.ws.readyState === WebSocket.OPEN && c.profileId === profileId) {
      send(c.ws, msg);
      count++;
    }
  }
  return count;
}

function getOnlineStatusForProfile(profileId: string | null, fbId: string | null): {
  online: boolean;
  roomCode: string | null;
} {
  for (const c of activeClients) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const matchProfile = Boolean(profileId && c.profileId === profileId);
    const matchFb = Boolean(fbId && c.fbId === fbId);
    if (matchProfile || matchFb) {
      let openRoomCode: string | null = null;
      if (c.roomCode) {
        const room = rooms.get(c.roomCode);
        if (room && room.game.status === 'waiting' && room.game.players.length < room.maxPlayers) {
          openRoomCode = room.code;
        }
      }
      return { online: true, roomCode: openRoomCode };
    }
  }
  return { online: false, roomCode: null };
}

function sanitizeName(raw: unknown): string {
  return sanitizeDisplayName(raw);
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

function send(ws: WebSocket | undefined, msg: ServerMessage) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function countSpectators(room: RoomRecord): number {
  return Math.max(
    0,
    room.sockets.size - room.game.players.filter((p) => !p.isBot && p.connected).length,
  );
}

function buildSnapshot(room: RoomRecord, viewerPlayerId: string | null): RoomSnapshot {
  const viewer = viewerPlayerId
    ? room.game.players.find((p) => p.id === viewerPlayerId) ?? null
    : null;
  return {
    code: room.code,
    maxPlayers: room.maxPlayers,
    stake: room.stake,
    variant: room.variant,
    hostPlayerId: room.hostPlayerId,
    yourPlayerId: viewerPlayerId,
    yourColor: viewer ? viewer.color : null,
    spectatorCount: countSpectators(room),
    game: room.game,
    lastEmote: room.lastEmote,
  };
}

function broadcastState(room: RoomRecord) {
  room.updatedAt = Date.now();
  for (const [playerId, ws] of room.sockets.entries()) {
    send(ws, { type: 'room:state', snapshot: buildSnapshot(room, playerId) });
  }
}

function broadcastSound(
  room: RoomRecord,
  kind: 'roll' | 'move' | 'capture' | 'home' | 'triple_six' | 'no_move' | 'win',
) {
  for (const ws of room.sockets.values()) {
    send(ws, { type: 'game:sound', kind });
  }
}

function broadcastEmote(room: RoomRecord, emote: RoomEmote) {
  room.lastEmote = emote;
  for (const ws of room.sockets.values()) {
    send(ws, { type: 'game:emote', emote });
  }
}

function clearBotTimer(room: RoomRecord) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
}

function scheduleBotIfNeeded(room: RoomRecord) {
  clearBotTimer(room);
  if (room.game.status !== 'playing') return;
  const active = room.game.players[room.game.turnIndex];
  if (!active || !active.isBot) return;

  if (room.game.phase === 'roll') {
    room.botTimer = setTimeout(() => {
      if (!rooms.has(room.code)) return;
      if (room.game.status !== 'playing' || room.game.phase !== 'roll') return;
      const current = room.game.players[room.game.turnIndex];
      if (!current || !current.isBot) return;

      const roll = crypto.randomInt(1, 7);
      const outcome = applyDiceRoll(room.game, roll);
      room.game = outcome.state;
      broadcastSound(room, outcome.event);
      broadcastState(room);
      scheduleBotIfNeeded(room);
    }, 420);
  } else if (room.game.phase === 'move') {
    room.botTimer = setTimeout(() => {
      if (!rooms.has(room.code)) return;
      if (room.game.status !== 'playing' || room.game.phase !== 'move') return;
      const current = room.game.players[room.game.turnIndex];
      if (!current || !current.isBot) return;

      const pawnId = chooseBestBotMove(room.game);
      const outcome = applyPawnMove(room.game, pawnId);
      if (!outcome) return;
      room.game = outcome.state;
      if (outcome.playerFinished || outcome.gameOver) {
        broadcastSound(room, 'win');
      } else if (outcome.captured.length > 0) {
        broadcastSound(room, 'capture');
      } else if (outcome.reachedHome) {
        broadcastSound(room, 'home');
      } else {
        broadcastSound(room, 'move');
      }
      broadcastState(room);
      scheduleBotIfNeeded(room);
    }, 380);
  }
}

function getAvailableColors(room: RoomRecord): PlayerColor[] {
  const layout = getColorsForPlayerCount(room.maxPlayers);
  const used = new Set(room.game.players.map((p) => p.color));
  return layout.filter((c) => !used.has(c));
}

function pickBotName(room: RoomRecord): string {
  const used = new Set(room.game.players.map((p) => p.name));
  const candidate = BOT_NAMES.find((n) => !used.has(`${n} (Bot)`));
  return candidate ? `${candidate} (Bot)` : `Bot ${room.game.players.length + 1}`;
}

function createUniqueRoomCode(): string {
  let code = generateRoomCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = generateRoomCode();
    guard++;
  }
  return code;
}

function reassignHostIfNeeded(room: RoomRecord) {
  const currentHost = room.game.players.find((p) => p.id === room.hostPlayerId && !p.isBot);
  if (currentHost) return;
  const nextHuman = room.game.players.find((p) => !p.isBot && p.connected);
  const fallbackHuman = room.game.players.find((p) => !p.isBot);
  const newHost = nextHuman ?? fallbackHuman;
  if (newHost) {
    room.hostPlayerId = newHost.id;
    room.game = {
      ...room.game,
      players: room.game.players.map((p) => ({ ...p, isHost: p.id === newHost.id })),
    };
  }
}

function removeRoomIfEmpty(room: RoomRecord) {
  const hasHumans = room.game.players.some((p) => !p.isBot);
  if (!hasHumans || room.sockets.size === 0) {
    if (!hasHumans) {
      clearBotTimer(room);
      rooms.delete(room.code);
    }
  }
}

function handleDisconnect(client: ConnectedClient) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  if (!room) return;

  const currentWs = room.sockets.get(client.playerId);
  if (currentWs === client.ws) {
    room.sockets.delete(client.playerId);
  }

  room.game = {
    ...room.game,
    players: room.game.players.map((p) =>
      p.id === client.playerId ? { ...p, connected: false } : p,
    ),
  };

  reassignHostIfNeeded(room);
  broadcastState(room);
  removeRoomIfEmpty(room);
}

// Periodically prune stale rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const expired = now - room.updatedAt > ROOM_IDLE_TTL_MS;
    const abandoned = room.sockets.size === 0 && now - room.updatedAt > 15 * 60 * 1000;
    if (expired || abandoned) {
      clearBotTimer(room);
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000).unref();

async function fetchFacebookFriends(accessToken: string): Promise<FriendEntry[]> {
  try {
    const url = new URL(`${FB_GRAPH_BASE}/me/friends`);
    url.searchParams.set('fields', 'id,name,picture.type(normal)');
    url.searchParams.set('limit', '100');
    url.searchParams.set('access_token', accessToken);

    const resp = await fetch(url.toString(), { method: 'GET' });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        picture?: { data?: { url?: string } };
      }>;
    };
    if (!Array.isArray(data.data)) return [];

    return data.data
      .filter((item): item is { id: string; name?: string; picture?: { data?: { url?: string } } } =>
        Boolean(item.id && /^\d{4,32}$/.test(item.id)),
      )
      .map((item) => {
        const stored = getProfileByFbId(item.id);
        const status = getOnlineStatusForProfile(stored?.profileId ?? null, item.id);
        const graphAvatar = isSafeMetaAvatarUrl(item.picture?.data?.url);
        return {
          fbId: item.id,
          profileId: stored?.profileId ?? null,
          name: sanitizeDisplayName(stored?.name || item.name || 'Friend'),
          avatarUrl: stored?.avatarUrl ?? graphAvatar,
          online: status.online,
          roomCode: status.roomCode,
          stats: stored?.stats ?? null,
        };
      });
  } catch {
    return [];
  }
}

async function startServer() {
  loadProfilesFromDisk();
  loadSocialFromDisk();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    let connectedPlayers = 0;
    for (const room of rooms.values()) {
      connectedPlayers += room.sockets.size;
    }
    res.json({ ok: true, rooms: rooms.size, players: connectedPlayers });
  });

  // 1. Auto-created persistent player profile sync (for every user who opens the game)
  app.post('/api/profile/sync', (req, res) => {
    const body = req.body as {
      profileId?: unknown;
      name?: unknown;
      stats?: {
        matchesPlayed?: unknown;
        wins?: unknown;
        captures?: unknown;
        sixesRolled?: unknown;
      };
    };
    const profileId = sanitizeProfileId(body?.profileId);
    if (!profileId || profileId.length < 6) {
      res.status(400).json({ error: 'Valid profileId is required.' });
      return;
    }

    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const fbSession = getFacebookSession(sid);
    const gSid = req.cookies?.[GOOGLE_SESSION_COOKIE_NAME] as string | undefined;
    const googleSession = getGoogleSession(gSid);

    const verifiedAvatar = fbSession?.avatarUrl ?? googleSession?.avatarUrl;
    const verifiedProvider: 'guest' | 'facebook' | 'google' | undefined = fbSession
      ? 'facebook'
      : googleSession
        ? 'google'
        : undefined;

    const saved = upsertProfile({
      profileId,
      name: typeof body.name === 'string' ? body.name : undefined,
      stats: body.stats
        ? {
            matchesPlayed: Number(body.stats.matchesPlayed),
            wins: Number(body.stats.wins),
            captures: Number(body.stats.captures),
            sixesRolled: Number(body.stats.sixesRolled),
          }
        : undefined,
      // Only attach verified OAuth identities from server-side sessions
      ...(fbSession ? { verifiedFbId: fbSession.fbId } : {}),
      ...(googleSession ? { verifiedGoogleId: googleSession.googleId } : {}),
      ...(verifiedAvatar ? { verifiedAvatarUrl: verifiedAvatar } : {}),
      ...(verifiedProvider ? { verifiedAuthProvider: verifiedProvider } : {}),
    });

    if (!saved) {
      res.status(400).json({ error: 'Unable to save profile.' });
      return;
    }
    res.json({
      profile: {
        profileId: saved.profileId,
        name: saved.name,
        avatarUrl: saved.avatarUrl,
        fbId: saved.fbId,
        googleId: saved.googleId,
        authProvider: saved.authProvider,
        stats: saved.stats,
      },
    });
  });

  // 2. Facebook OAuth 2.0 Authorization URL (server-side APP_URL redirect + CSRF state)
  app.get('/api/auth/facebook/url', (req, res) => {
    const appId = process.env['FACEBOOK_APP_ID'];
    const appSecret = process.env['FACEBOOK_APP_SECRET'];
    if (!appId || !appSecret) {
      res.status(400).json({
        error: 'Facebook Login needs FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in Settings > Secrets.',
        configured: false,
      });
      return;
    }

    const profileId = sanitizeProfileId(req.query['profileId']);
    const { state, nonce } = createOAuthState(profileId, 'facebook');
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: getRedirectUri('/auth/callback'),
      response_type: 'code',
      scope: FB_SCOPE,
      state,
    });
    res.json({ url: `${FB_AUTHORIZE_URL}?${params.toString()}` });
  });

  // 3. Facebook OAuth 2.0 Callback handler (both with & without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

    const consumed = consumeOAuthState(state, stateNonce, 'facebook');
    if (error || !code || !consumed.ok) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state', 'facebook'));
      return;
    }

    try {
      const appId = process.env['FACEBOOK_APP_ID'] || '';
      const appSecret = process.env['FACEBOOK_APP_SECRET'] || '';
      const tokenUrl = new URL(`${FB_GRAPH_BASE}/oauth/access_token`);
      tokenUrl.searchParams.set('client_id', appId);
      tokenUrl.searchParams.set('client_secret', appSecret);
      tokenUrl.searchParams.set('redirect_uri', getRedirectUri('/auth/callback'));
      tokenUrl.searchParams.set('code', code);

      const tokenResp = await fetch(tokenUrl.toString(), { method: 'GET' });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: { message?: string };
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error?.message || 'Token exchange failed');
      }

      const meUrl = new URL(`${FB_GRAPH_BASE}/me`);
      meUrl.searchParams.set('fields', 'id,name,picture.type(large)');
      meUrl.searchParams.set('access_token', tokenData.access_token);
      const meResp = await fetch(meUrl.toString(), { method: 'GET' });
      const meData = (await meResp.json()) as {
        id?: string;
        name?: string;
        picture?: { data?: { url?: string } };
      };
      if (!meResp.ok || !meData.id) {
        throw new Error('Could not load Facebook profile');
      }

      const fbId = String(meData.id);
      const fbName = sanitizeDisplayName(meData.name || 'Player');
      const avatarUrl = isSafeMetaAvatarUrl(meData.picture?.data?.url);
      const profileId = consumed.profileId || `fb_${fbId}`;

      upsertProfile({
        profileId,
        name: fbName,
        verifiedFbId: fbId,
        verifiedAvatarUrl: avatarUrl,
        verifiedAuthProvider: 'facebook',
      });

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveFacebookSession(sessionId, {
        accessToken: tokenData.access_token,
        fbId,
        name: fbName,
        avatarUrl,
        profileId,
      });

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'facebook'));
    } catch (err) {
      console.error('Facebook OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Facebook sign-in failed', 'facebook'));
    }
  });

  // 4. Facebook Auth Status
  app.get('/api/auth/facebook/status', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getFacebookSession(sid);
    res.json({
      configured: isFacebookConfigured(),
      connected: Boolean(session),
      user: session
        ? {
            fbId: session.fbId,
            name: session.name,
            avatarUrl: session.avatarUrl,
          }
        : null,
    });
  });

  // 5. Facebook Logout (Origin-checked CSRF protection for SameSite=None cookie mutation)
  app.post('/api/auth/facebook/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteFacebookSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // 5b. Google OAuth 2.0 Authorization URL
  app.get('/api/auth/google/url', (req, res) => {
    const clientId = process.env['GOOGLE_CLIENT_ID'];
    const clientSecret = process.env['GOOGLE_CLIENT_SECRET'];
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'Google Login needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings > Secrets.',
        configured: false,
      });
      return;
    }

    const profileId = sanitizeProfileId(req.query['profileId']);
    const { state, nonce } = createOAuthState(profileId, 'google');
    res.cookie(GOOGLE_STATE_COOKIE_NAME, nonce, {
      ...GOOGLE_STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/google/callback'),
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      state,
      prompt: 'select_account',
    });
    res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
  });

  // 5c. Google OAuth 2.0 Callback handler (both with & without trailing slash)
  app.get(['/auth/google/callback', '/auth/google/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[GOOGLE_STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(GOOGLE_STATE_COOKIE_NAME, GOOGLE_STATE_COOKIE_OPTIONS);

    const consumed = consumeOAuthState(state, stateNonce, 'google');
    if (error || !code || !consumed.ok) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired Google OAuth state', 'google'));
      return;
    }

    try {
      const clientId = process.env['GOOGLE_CLIENT_ID'] || '';
      const clientSecret = process.env['GOOGLE_CLIENT_SECRET'] || '';
      const form = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getRedirectUri('/auth/google/callback'),
        grant_type: 'authorization_code',
      });

      const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'Google token exchange failed');
      }

      const infoResp = await fetch(GOOGLE_USERINFO_URL, {
        method: 'GET',
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const info = (await infoResp.json()) as {
        sub?: string;
        name?: string;
        email?: string;
        picture?: string;
      };
      if (!infoResp.ok || !info.sub) {
        throw new Error('Could not load Google account profile');
      }

      const googleId = sanitizeProfileId(String(info.sub));
      const googleName = sanitizeDisplayName(info.name || info.email?.split('@')[0] || 'Player');
      const email = typeof info.email === 'string' ? info.email.slice(0, 120) : null;
      const avatarUrl = isSafeGoogleAvatarUrl(info.picture);
      const profileId = consumed.profileId || `gg_${googleId}`;

      upsertProfile({
        profileId,
        name: googleName,
        verifiedGoogleId: googleId,
        verifiedAvatarUrl: avatarUrl,
        verifiedAuthProvider: 'google',
      });

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveGoogleSession(sessionId, {
        googleId,
        name: googleName,
        email,
        avatarUrl,
        profileId,
      });

      res.cookie(GOOGLE_SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'google'));
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Google sign-in failed', 'google'));
    }
  });

  // 5d. Google Auth Status
  app.get('/api/auth/google/status', (req, res) => {
    const gSid = req.cookies?.[GOOGLE_SESSION_COOKIE_NAME] as string | undefined;
    const session = getGoogleSession(gSid);
    res.json({
      configured: isGoogleConfigured(),
      connected: Boolean(session),
      user: session
        ? {
            googleId: session.googleId,
            name: session.name,
            email: session.email,
            avatarUrl: session.avatarUrl,
          }
        : null,
    });
  });

  // 5e. Google Logout (Origin-checked CSRF protection for SameSite=None cookie mutation)
  app.post('/api/auth/google/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const gSid = req.cookies?.[GOOGLE_SESSION_COOKIE_NAME] as string | undefined;
    deleteGoogleSession(gSid);
    res.clearCookie(GOOGLE_SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // 6. Friends List (Facebook + Google connection state + Online/All Facebook Friends)
  app.get('/api/friends', async (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getFacebookSession(sid);
    const fbConfigured = isFacebookConfigured();

    const gSid = req.cookies?.[GOOGLE_SESSION_COOKIE_NAME] as string | undefined;
    const gSession = getGoogleSession(gSid);
    const googleConfigured = isGoogleConfigured();

    const googleUser = gSession
      ? {
          googleId: gSession.googleId,
          name: gSession.name,
          email: gSession.email,
          avatarUrl: gSession.avatarUrl,
        }
      : null;

    if (!session) {
      const payload: FriendsApiResponse = {
        facebookConfigured: fbConfigured,
        facebookConnected: false,
        currentUser: null,
        googleConfigured,
        googleConnected: Boolean(gSession),
        googleUser,
        onlineFriends: [],
        allFriends: [],
      };
      res.json(payload);
      return;
    }

    const allFriends = await fetchFacebookFriends(session.accessToken);
    allFriends.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    const onlineFriends = allFriends.filter((f) => f.online);

    const payload: FriendsApiResponse = {
      facebookConfigured: fbConfigured,
      facebookConnected: true,
      currentUser: {
        fbId: session.fbId,
        name: session.name,
        avatarUrl: session.avatarUrl,
      },
      googleConfigured,
      googleConnected: Boolean(gSession),
      googleUser,
      onlineFriends,
      allFriends,
    };
    res.json(payload);
  });

  // 7. Social Overview: Game Buddies & Requests
  app.get('/api/social', (req, res) => {
    const profileId = sanitizeProfileId(req.query['profileId']);
    if (!profileId || profileId.length < 6) {
      const empty: SocialOverviewResponse = {
        buddies: [],
        incomingRequests: [],
        outgoingRequests: [],
      };
      res.json(empty);
      return;
    }

    const buddyIds = getBuddyIds(profileId);
    const buddies: BuddySummary[] = buddyIds.map((bid) => {
      const p = getProfileById(bid);
      const status = getOnlineStatusForProfile(bid, p?.fbId ?? null);
      return {
        profileId: bid,
        name: p?.name ?? 'Player',
        avatarUrl: p?.avatarUrl ?? null,
        authProvider: p?.authProvider ?? 'guest',
        online: status.online,
        roomCode: status.roomCode,
        stats: p?.stats ?? null,
      };
    });
    buddies.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    const { incoming, outgoing } = getBuddyRequestsFor(profileId);
    const mapReq = (r: { id: string; fromProfileId: string; toProfileId: string; createdAt: number }, otherId: string): BuddyRequestEntry => {
      const other = getProfileById(otherId);
      const status = getOnlineStatusForProfile(otherId, other?.fbId ?? null);
      return {
        id: r.id,
        fromProfileId: r.fromProfileId,
        toProfileId: r.toProfileId,
        otherName: other?.name ?? 'Player',
        otherAvatarUrl: other?.avatarUrl ?? null,
        otherOnline: status.online,
        createdAt: r.createdAt,
      };
    };

    const payload: SocialOverviewResponse = {
      buddies,
      incomingRequests: incoming.map((r) => mapReq(r, r.fromProfileId)),
      outgoingRequests: outgoing.map((r) => mapReq(r, r.toProfileId)),
    };
    res.json(payload);
  });

  app.post('/api/buddies/request', (req, res) => {
    const body = req.body as { fromProfileId?: unknown; toProfileId?: unknown };
    const fromId = sanitizeProfileId(body?.fromProfileId);
    const toId = sanitizeProfileId(body?.toProfileId);
    if (!fromId || fromId.length < 6 || !toId || toId.length < 6) {
      res.status(400).json({ error: 'Enter a valid Player ID.' });
      return;
    }
    const target = getProfileById(toId);
    if (!target) {
      res.status(404).json({ error: 'No player found with that Player ID yet.' });
      return;
    }
    const result = createBuddyRequest(fromId, toId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const sender = getProfileById(fromId);
    sendToProfile(toId, {
      type: 'buddy:request_notify',
      fromName: sender?.name ?? 'A player',
    });
    res.json({ ok: true, autoAccepted: Boolean(result.autoAccepted) });
  });

  app.post('/api/buddies/respond', (req, res) => {
    const body = req.body as {
      profileId?: unknown;
      requestId?: unknown;
      action?: unknown;
    };
    const profileId = sanitizeProfileId(body?.profileId);
    const requestId = typeof body?.requestId === 'string' ? body.requestId.trim() : '';
    const action = body?.action === 'accept' ? 'accept' : body?.action === 'reject' ? 'reject' : null;
    if (!profileId || !requestId || !action) {
      res.status(400).json({ error: 'Invalid request response.' });
      return;
    }
    const result = respondBuddyRequest(requestId, profileId, action);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/buddies/remove', (req, res) => {
    const body = req.body as { profileId?: unknown; buddyProfileId?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    const buddyProfileId = sanitizeProfileId(body?.buddyProfileId);
    if (!profileId || !buddyProfileId) {
      res.status(400).json({ error: 'Invalid buddy ID.' });
      return;
    }
    removeBuddy(profileId, buddyProfileId);
    res.json({ ok: true });
  });

  app.get('/api/chat/:peerId', (req, res) => {
    const profileId = sanitizeProfileId(req.query['profileId']);
    const peerId = sanitizeProfileId(req.params['peerId']);
    if (!profileId || !peerId) {
      res.status(400).json({ error: 'Valid profile and peer ID required.' });
      return;
    }
    if (!areBuddies(profileId, peerId)) {
      res.status(403).json({ error: 'You can only chat with accepted Game Buddies.' });
      return;
    }
    res.json({ messages: getChatHistory(profileId, peerId) });
  });

  // 8. Clubs API
  app.get('/api/clubs', (req, res) => {
    const profileId = sanitizeProfileId(req.query['profileId']);
    const mode = typeof req.query['mode'] === 'string' ? req.query['mode'] : 'explore';
    const region = typeof req.query['region'] === 'string' ? req.query['region'] : 'Global';
    const q = sanitizeClubText(req.query['q'], 26).toLowerCase();
    const mySub = typeof req.query['mySub'] === 'string' ? req.query['mySub'] : 'followed';

    const allStored = listClubs();
    const recentIds = profileId ? getRecentClubIds(profileId) : [];
    const recentRank = new Map<string, number>();
    recentIds.forEach((id, i) => recentRank.set(id, i));

    const buildClubSummary = (c: StoredClub): ClubSummary => {
      const onlineCount = c.members.filter((mid) => getOnlineStatusForProfile(mid, null).online).length;
      const isOwner = Boolean(profileId && c.ownerProfileId === profileId);
      const isMember = Boolean(profileId && isClubMember(c, profileId));
      return {
        id: c.id,
        name: c.name,
        region: c.region,
        category: c.category,
        ownerProfileId: c.ownerProfileId,
        ownerName: c.ownerName,
        followerCount: c.followers.length,
        memberCount: c.members.length,
        onlineCount,
        isFollowing: Boolean(profileId && c.followers.includes(profileId)),
        isMember,
        isOwner,
        hasPendingRequest: Boolean(profileId && c.pendingRequests.some((r) => r.profileId === profileId)),
        hasPendingInvite: Boolean(profileId && c.invites.some((i) => i.profileId === profileId)),
        pendingRequestCount: isOwner ? c.pendingRequests.length : 0,
        eventCount: c.events.length,
        musicPlaying: Boolean(c.musicPlaying),
        musicTrackId: c.musicTrackId,
        accentHue: c.accentHue,
        level: c.level,
        createdAt: c.createdAt,
      };
    };

    const summaries: ClubSummary[] = allStored.map(buildClubSummary);

    let filtered = summaries;
    if (region && region !== 'Global' && ALLOWED_CLUB_REGIONS.has(region)) {
      filtered = filtered.filter((c) => c.region === region);
    }
    if (q) {
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.ownerName.toLowerCase().includes(q) ||
          c.region.toLowerCase().includes(q),
      );
    }
    if (mode === 'my') {
      if (mySub === 'recents') {
        filtered = filtered
          .filter((c) => recentRank.has(c.id))
          .sort((a, b) => (recentRank.get(a.id) ?? 99) - (recentRank.get(b.id) ?? 99));
      } else {
        filtered = filtered.filter((c) => c.isFollowing || c.ownerProfileId === profileId);
      }
    } else if (mode === 'hot') {
      filtered = [...filtered].sort((a, b) => {
        const scoreA = a.onlineCount * 5 + a.followerCount;
        const scoreB = b.onlineCount * 5 + b.followerCount;
        return scoreB - scoreA || b.createdAt - a.createdAt;
      });
    } else {
      filtered = [...filtered].sort((a, b) => b.createdAt - a.createdAt);
    }

    const ownerMap = new Map<string, { profileId: string; name: string; avatarUrl: string | null; followers: number }>();
    for (const c of allStored) {
      const prev = ownerMap.get(c.ownerProfileId);
      const ownerProfile = getProfileById(c.ownerProfileId);
      if (prev) {
        prev.followers += c.followers.length;
      } else {
        ownerMap.set(c.ownerProfileId, {
          profileId: c.ownerProfileId,
          name: ownerProfile?.name ?? c.ownerName,
          avatarUrl: ownerProfile?.avatarUrl ?? null,
          followers: c.followers.length,
        });
      }
    }
    const topOwners = Array.from(ownerMap.values())
      .sort((a, b) => b.followers - a.followers)
      .slice(0, 6);

    const payload: ClubsApiResponse = {
      clubs: filtered.slice(0, 40),
      myInvites: profileId ? getClubInvitesForProfile(profileId) : [],
      topOwners,
    };
    res.json(payload);
  });

  app.post('/api/clubs', (req, res) => {
    const body = req.body as {
      profileId?: unknown;
      ownerName?: unknown;
      name?: unknown;
      region?: unknown;
      category?: unknown;
    };
    const ownerProfileId = sanitizeProfileId(body?.profileId);
    if (!ownerProfileId || ownerProfileId.length < 6) {
      res.status(400).json({ error: 'Valid profile ID is required.' });
      return;
    }
    const storedOwner = getProfileById(ownerProfileId);
    const ownerName = sanitizeDisplayName(body?.ownerName || storedOwner?.name || 'Player');
    const name = sanitizeClubText(body?.name, 26);
    const region = typeof body?.region === 'string' && ALLOWED_CLUB_REGIONS.has(body.region) ? body.region : 'Bangladesh';
    const rawCat = body?.category as ClubCategory;
    const category: ClubCategory = ALLOWED_CLUB_CATEGORIES.has(rawCat) ? rawCat : 'Family';

    const result = createClub({ name, region, category, ownerProfileId, ownerName });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, club: result.club });
  });

  app.post('/api/clubs/:id/follow', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    if (!clubId || !profileId) {
      res.status(400).json({ error: 'Invalid club or profile ID.' });
      return;
    }
    const updated = toggleFollowClub(clubId, profileId);
    if (!updated) {
      res.status(404).json({ error: 'Club not found.' });
      return;
    }
    res.json({
      ok: true,
      followerCount: updated.followers.length,
      isFollowing: updated.followers.includes(profileId),
    });
  });

  app.post('/api/clubs/:id/visit', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    if (!clubId || !profileId || !getClubById(clubId)) {
      res.status(404).json({ error: 'Club not found.' });
      return;
    }
    recordClubVisit(profileId, clubId);
    res.json({ ok: true });
  });

  app.get('/api/clubs/:id', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const profileId = sanitizeProfileId(req.query['profileId']);
    const club = getClubById(clubId);
    if (!club) {
      res.status(404).json({ error: 'Club not found.' });
      return;
    }
    const isOwner = Boolean(profileId && club.ownerProfileId === profileId);
    const isMember = Boolean(profileId && isClubMember(club, profileId));
    const liveGames: ClubLiveGame[] = [];
    for (const room of rooms.values()) {
      if (room.game.status === 'playing' || room.game.status === 'waiting') {
        const host = room.game.players.find((p) => p.id === room.hostPlayerId);
        liveGames.push({
          code: room.code,
          hostName: host?.name ?? 'Player',
          playerCount: room.game.players.length,
          maxPlayers: room.maxPlayers,
          stake: room.stake,
          variant: room.variant,
          status: room.game.status,
          turnNumber: room.game.turnNumber,
          spectatorCount: countSpectators(room),
          createdAt: room.createdAt,
        });
      }
    }
    liveGames.sort((a, b) => (a.status === 'playing' ? -1 : 1) - (b.status === 'playing' ? -1 : 1) || b.createdAt - a.createdAt);

    const myInv = profileId ? club.invites.find((i) => i.profileId === profileId) : null;
    const summary: ClubSummary = {
      id: club.id,
      name: club.name,
      region: club.region,
      category: club.category,
      ownerProfileId: club.ownerProfileId,
      ownerName: club.ownerName,
      followerCount: club.followers.length,
      memberCount: club.members.length,
      onlineCount: club.members.filter((mid) => getOnlineStatusForProfile(mid, null).online).length,
      isFollowing: Boolean(profileId && club.followers.includes(profileId)),
      isMember,
      isOwner,
      hasPendingRequest: Boolean(profileId && club.pendingRequests.some((r) => r.profileId === profileId)),
      hasPendingInvite: Boolean(myInv),
      pendingRequestCount: isOwner ? club.pendingRequests.length : 0,
      eventCount: club.events.length,
      musicPlaying: Boolean(club.musicPlaying),
      musicTrackId: club.musicTrackId,
      accentHue: club.accentHue,
      level: club.level,
      createdAt: club.createdAt,
    };

    const members = club.members.map((mid) => {
      const prof = getProfileById(mid);
      const isHost = mid === club.ownerProfileId;
      return {
        profileId: mid,
        name: prof?.name ?? (isHost ? club.ownerName : 'Club Member'),
        avatarUrl: prof?.avatarUrl ?? null,
        role: (isHost ? 'owner' : 'member') as 'owner' | 'member',
        online: getOnlineStatusForProfile(mid, null).online,
      };
    });

    const detail: ClubDetailResponse = {
      club: summary,
      members,
      pendingRequests: isOwner ? club.pendingRequests : [],
      myInvite: myInv
        ? { ...myInv, clubId: club.id, clubName: club.name }
        : null,
      chat: club.chat,
      events: club.events.map((e) => ({
        id: e.id,
        title: e.title,
        mode: e.mode,
        stake: e.stake,
        startTime: e.startTime,
        description: e.description,
        createdBy: e.createdBy,
        attendeeCount: e.attendees.length,
        isAttending: Boolean(profileId && e.attendees.includes(profileId)),
        createdAt: e.createdAt,
      })),
      liveGames: liveGames.slice(0, 16),
      musicTrackId: club.musicTrackId,
      musicPlaying: Boolean(club.musicPlaying),
    };
    res.json(detail);
  });

  app.post('/api/clubs/:id/join-request', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown; name?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    const stored = profileId ? getProfileById(profileId) : null;
    const playerName = sanitizeDisplayName(body?.name || stored?.name || 'Player');
    const result = requestJoinClub(clubId, profileId, playerName);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/clubs/:id/join-requests/:requestId/respond', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const requestId = typeof req.params['requestId'] === 'string' ? req.params['requestId'].trim() : '';
    const body = req.body as { profileId?: unknown; action?: unknown };
    const actorId = sanitizeProfileId(body?.profileId);
    const action = body?.action === 'reject' ? 'reject' : 'accept';
    const result = respondClubJoinRequest(clubId, actorId, requestId, action);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, memberName: result.memberName });
  });

  app.post('/api/clubs/:id/invite', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown; targetProfileId?: unknown; fromName?: unknown };
    const actorId = sanitizeProfileId(body?.profileId);
    const targetId = sanitizeProfileId(body?.targetProfileId);
    const targetProf = targetId ? getProfileById(targetId) : null;
    const actorProf = actorId ? getProfileById(actorId) : null;
    const result = invitePlayerToClub(
      clubId,
      actorId,
      targetId,
      targetProf?.name ?? `Player ${targetId.slice(-4)}`,
      sanitizeDisplayName(body?.fromName || actorProf?.name || 'Host'),
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, invite: result.invite });
  });

  app.post('/api/clubs/:id/invites/:inviteId/respond', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const inviteId = typeof req.params['inviteId'] === 'string' ? req.params['inviteId'].trim() : '';
    const body = req.body as { profileId?: unknown; action?: unknown };
    const actorId = sanitizeProfileId(body?.profileId);
    const action = body?.action === 'decline' ? 'decline' : 'accept';
    const result = respondClubInvite(clubId, actorId, inviteId, action);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/clubs/:id/chat', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown; name?: unknown; text?: unknown; emojiBundle?: unknown };
    const senderId = sanitizeProfileId(body?.profileId);
    const stored = senderId ? getProfileById(senderId) : null;
    const result = appendClubChat(
      clubId,
      senderId,
      sanitizeDisplayName(body?.name || stored?.name || 'Player'),
      typeof body?.text === 'string' ? body.text : '',
      body?.emojiBundle,
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, message: result.message });
  });

  app.post('/api/clubs/:id/events', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as {
      profileId?: unknown;
      name?: unknown;
      title?: unknown;
      mode?: unknown;
      stake?: unknown;
      startTime?: unknown;
      description?: unknown;
    };
    const actorId = sanitizeProfileId(body?.profileId);
    const stored = actorId ? getProfileById(actorId) : null;
    const result = createClubEvent(clubId, actorId, {
      title: typeof body?.title === 'string' ? body.title : '',
      mode: typeof body?.mode === 'string' ? body.mode : 'classic',
      stake: Number(body?.stake) || 0,
      startTime: typeof body?.startTime === 'string' ? body.startTime : '',
      description: typeof body?.description === 'string' ? body.description : '',
      createdBy: sanitizeDisplayName(body?.name || stored?.name || 'Host'),
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, event: result.event });
  });

  app.post('/api/clubs/:id/events/:eventId/rsvp', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const eventId = typeof req.params['eventId'] === 'string' ? req.params['eventId'].trim() : '';
    const body = req.body as { profileId?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    const result = toggleClubEventRsvp(clubId, profileId, eventId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      attendeeCount: result.event.attendees.length,
      isAttending: result.event.attendees.includes(profileId),
    });
  });

  app.post('/api/clubs/:id/music', (req, res) => {
    const clubId = typeof req.params['id'] === 'string' ? req.params['id'].trim() : '';
    const body = req.body as { profileId?: unknown; trackId?: unknown; playing?: unknown };
    const profileId = sanitizeProfileId(body?.profileId);
    const result = setClubMusicState(
      clubId,
      profileId,
      typeof body?.trackId === 'string' ? body.trackId : 'lofi_breeze',
      Boolean(body?.playing),
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/rooms/:code/inspect', (req, res) => {
    const code = typeof req.params['code'] === 'string' ? req.params['code'].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : '';
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room is no longer active.' });
      return;
    }
    const payload: RoomInspectResponse = {
      code: room.code,
      maxPlayers: room.maxPlayers,
      stake: room.stake,
      variant: room.variant,
      status: room.game.status,
      spectatorCount: countSpectators(room),
      game: room.game,
    };
    res.json(payload);
  });

  app.get('/api/rooms', (_req, res) => {
    const summaries: PublicRoomSummary[] = [];
    for (const room of rooms.values()) {
      if (room.game.status === 'waiting' && room.game.players.length < room.maxPlayers) {
        const host = room.game.players.find((p) => p.id === room.hostPlayerId);
        summaries.push({
          code: room.code,
          hostName: host?.name ?? 'Player',
          playerCount: room.game.players.length,
          maxPlayers: room.maxPlayers,
          stake: room.stake,
          variant: room.variant,
          status: room.game.status,
          createdAt: room.createdAt,
        });
      }
    }
    summaries.sort((a, b) => b.createdAt - a.createdAt);
    res.json({ rooms: summaries.slice(0, 12) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      playerId: '',
      profileId: '',
      fbId: null,
      roomCode: null,
    };
    activeClients.add(client);

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        send(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'presence:hello': {
          const pid = sanitizeProfileId(msg.profileId);
          if (pid) {
            client.profileId = pid;
            const stored = getProfileById(pid);
            client.fbId = stored?.fbId ?? null;
          }
          return;
        }

        case 'room:create': {
          if (client.roomCode) handleDisconnect(client);

          const pid = sanitizeProfileId(msg.profileId);
          if (pid) client.profileId = pid;
          const stored = client.profileId ? getProfileById(client.profileId) : null;
          if (stored?.fbId) client.fbId = stored.fbId;

          const name = sanitizeName(msg.name || stored?.name);
          const rawVariant = msg.variant as LudoVariant;
          const variant: LudoVariant = ALLOWED_VARIANTS.has(rawVariant) ? rawVariant : 'classic';
          const maxPlayers =
            variant === 'team' ? 4 : [2, 3, 4].includes(Number(msg.maxPlayers)) ? Number(msg.maxPlayers) : 4;
          const stake = ALLOWED_STAKES.has(Number(msg.stake)) ? Number(msg.stake) : 0;
          const code = createUniqueRoomCode();
          const playerId = crypto.randomUUID();
          const token = crypto.randomBytes(16).toString('hex');
          const colors = getColorsForPlayerCount(maxPlayers);

          const game = createInitialGameState(
            'online',
            [
              {
                id: playerId,
                name,
                color: colors[0],
                isBot: false,
                isHost: true,
                ready: true,
                connected: true,
                avatarUrl: stored?.avatarUrl ?? undefined,
                careerStats: stored?.stats ?? undefined,
              },
            ],
            stake,
            variant,
          );

          const room: RoomRecord = {
            code,
            maxPlayers,
            stake,
            variant,
            hostPlayerId: playerId,
            game,
            tokens: new Map([[playerId, token]]),
            sockets: new Map([[playerId, ws]]),
            lastEmote: null,
            botTimer: null,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          rooms.set(code, room);

          client.playerId = playerId;
          client.roomCode = code;

          send(ws, {
            type: 'room:joined',
            snapshot: buildSnapshot(room, playerId),
            token,
            playerId,
          });
          return;
        }

        case 'room:join': {
          const code = sanitizeCode(msg.code);
          const room = rooms.get(code);
          if (!room) {
            send(ws, { type: 'room:error', message: `Room ${code || '?'} was not found.` });
            return;
          }
          if (room.game.status !== 'waiting') {
            send(ws, { type: 'room:error', message: 'This match has already started.' });
            return;
          }
          const avail = getAvailableColors(room);
          if (avail.length === 0) {
            send(ws, { type: 'room:error', message: 'This room is already full.' });
            return;
          }

          if (client.roomCode) handleDisconnect(client);

          const pid = sanitizeProfileId(msg.profileId);
          if (pid) client.profileId = pid;
          const stored = client.profileId ? getProfileById(client.profileId) : null;
          if (stored?.fbId) client.fbId = stored.fbId;

          const name = sanitizeName(msg.name || stored?.name);
          const playerId = crypto.randomUUID();
          const token = crypto.randomBytes(16).toString('hex');
          const color = avail[0];

          room.game = {
            ...room.game,
            players: [
              ...room.game.players,
              {
                id: playerId,
                name,
                color,
                isBot: false,
                isHost: false,
                ready: true,
                connected: true,
                team: room.variant === 'team' ? getTeamForColor(color) : undefined,
                avatarUrl: stored?.avatarUrl ?? undefined,
                careerStats: stored?.stats ?? undefined,
                pawns: createPawns(color, room.variant),
                finishedRank: null,
                captures: 0,
                sixesRolled: 0,
              },
            ],
          };
          room.tokens.set(playerId, token);
          room.sockets.set(playerId, ws);

          client.playerId = playerId;
          client.roomCode = code;

          send(ws, {
            type: 'room:joined',
            snapshot: buildSnapshot(room, playerId),
            token,
            playerId,
          });
          broadcastState(room);
          return;
        }

        case 'room:rejoin': {
          const code = sanitizeCode(msg.code);
          const room = rooms.get(code);
          if (!room || typeof msg.playerId !== 'string' || typeof msg.token !== 'string') {
            send(ws, { type: 'room:error', message: 'Unable to rejoin room.' });
            return;
          }
          const expectedToken = room.tokens.get(msg.playerId);
          if (!expectedToken || expectedToken !== msg.token) {
            send(ws, { type: 'room:error', message: 'Session expired for this room.' });
            return;
          }
          const exists = room.game.players.some((p) => p.id === msg.playerId);
          if (!exists) {
            send(ws, { type: 'room:error', message: 'Player seat no longer exists.' });
            return;
          }

          room.sockets.set(msg.playerId, ws);
          room.game = {
            ...room.game,
            players: room.game.players.map((p) =>
              p.id === msg.playerId ? { ...p, connected: true } : p,
            ),
          };
          client.playerId = msg.playerId;
          client.roomCode = code;

          send(ws, {
            type: 'room:joined',
            snapshot: buildSnapshot(room, msg.playerId),
            token: expectedToken,
            playerId: msg.playerId,
          });
          broadcastState(room);
          return;
        }

        case 'room:toggle_ready': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'waiting') return;
          room.game = {
            ...room.game,
            players: room.game.players.map((p) =>
              p.id === client.playerId ? { ...p, ready: !p.ready } : p,
            ),
          };
          broadcastState(room);
          return;
        }

        case 'room:add_bot': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'waiting') return;
          if (room.hostPlayerId !== client.playerId) return;
          const avail = getAvailableColors(room);
          if (avail.length === 0) return;

          const color = avail[0];
          const botId = `bot-${crypto.randomUUID()}`;
          room.game = {
            ...room.game,
            players: [
              ...room.game.players,
              {
                id: botId,
                name: pickBotName(room),
                color,
                isBot: true,
                isHost: false,
                ready: true,
                connected: true,
                team: room.variant === 'team' ? getTeamForColor(color) : undefined,
                pawns: createPawns(color, room.variant),
                finishedRank: null,
                captures: 0,
                sixesRolled: 0,
              },
            ],
          };
          broadcastState(room);
          return;
        }

        case 'room:remove_bot': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'waiting') return;
          if (room.hostPlayerId !== client.playerId) return;
          room.game = {
            ...room.game,
            players: room.game.players.filter((p) => !(p.id === msg.playerId && p.isBot)),
          };
          broadcastState(room);
          return;
        }

        case 'room:start': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'waiting') return;
          if (room.hostPlayerId !== client.playerId) {
            send(ws, { type: 'room:error', message: 'Only the host can start the match.' });
            return;
          }
          if (room.game.players.length < 2) {
            send(ws, { type: 'room:error', message: 'Need at least 2 players or bots to start.' });
            return;
          }

          const order = getColorsForPlayerCount(4);
          const sorted = [...room.game.players].sort(
            (a, b) => order.indexOf(a.color) - order.indexOf(b.color),
          );

          room.game = {
            ...room.game,
            status: 'playing',
            players: sorted.map((p) => ({
              ...p,
              team: room.variant === 'team' ? getTeamForColor(p.color) : undefined,
              pawns: createPawns(p.color, room.variant),
              finishedRank: null,
              captures: 0,
              sixesRolled: 0,
            })),
            turnIndex: 0,
            phase: 'roll',
            diceValue: null,
            consecutiveSixes: 0,
            movablePawnIds: [],
            winners: [],
            winningTeam: null,
            turnNumber: 1,
            turnStartedAt: Date.now(),
            eventLog: [],
          };
          broadcastState(room);
          scheduleBotIfNeeded(room);
          return;
        }

        case 'game:roll': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'playing' || room.game.phase !== 'roll') return;
          const active = room.game.players[room.game.turnIndex];
          if (!active || active.id !== client.playerId) return;

          const roll = crypto.randomInt(1, 7);
          const outcome = applyDiceRoll(room.game, roll);
          room.game = outcome.state;
          broadcastSound(room, outcome.event);
          broadcastState(room);
          scheduleBotIfNeeded(room);
          return;
        }

        case 'game:move': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'playing' || room.game.phase !== 'move') return;
          const active = room.game.players[room.game.turnIndex];
          if (!active || active.id !== client.playerId) return;

          const pawnId = Number(msg.pawnId);
          const outcome = applyPawnMove(room.game, pawnId);
          if (!outcome) return;

          room.game = outcome.state;
          if (outcome.playerFinished || outcome.gameOver) {
            broadcastSound(room, 'win');
          } else if (outcome.captured.length > 0) {
            broadcastSound(room, 'capture');
          } else if (outcome.reachedHome) {
            broadcastSound(room, 'home');
          } else {
            broadcastSound(room, 'move');
          }
          broadcastState(room);
          scheduleBotIfNeeded(room);
          return;
        }

        case 'game:emote': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room) return;
          const sender = room.game.players.find((p) => p.id === client.playerId);
          if (!sender || typeof msg.text !== 'string') return;
          const text = msg.text.trim();
          if (!ALLOWED_EMOTES.has(text)) return;

          const emote: RoomEmote = {
            id: crypto.randomUUID(),
            color: sender.color,
            playerName: sender.name,
            text,
            timestamp: Date.now(),
          };
          broadcastEmote(room, emote);
          return;
        }

        case 'room:chat': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room) return;
          const sender = room.game.players.find((p) => p.id === client.playerId);
          if (!sender || typeof msg.text !== 'string') return;
          const text = msg.text.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 160);
          if (!text) return;

          const chatMessage: RoomChatMessage = {
            id: crypto.randomUUID(),
            color: sender.color,
            playerName: sender.name,
            text,
            timestamp: Date.now(),
          };
          for (const wsTarget of room.sockets.values()) {
            send(wsTarget, { type: 'room:chat', message: chatMessage });
          }
          return;
        }

        case 'chat:send': {
          if (!client.profileId) return;
          const toId = sanitizeProfileId(msg.toProfileId);
          if (!toId || !areBuddies(client.profileId, toId)) {
            send(ws, { type: 'room:error', message: 'You can only message accepted Game Buddies.' });
            return;
          }
          const savedMsg = appendChatMessage(client.profileId, toId, msg.text);
          if (!savedMsg) return;
          send(ws, { type: 'chat:message', message: savedMsg });
          if (toId !== client.profileId) {
            sendToProfile(toId, { type: 'chat:message', message: savedMsg });
          }
          return;
        }

        case 'buddy:challenge': {
          if (!client.profileId) return;
          const toId = sanitizeProfileId(msg.toProfileId);
          const code = sanitizeCode(msg.roomCode);
          if (!toId || !code || !rooms.has(code)) return;
          const sender = getProfileById(client.profileId);
          sendToProfile(toId, {
            type: 'buddy:challenge_notify',
            fromName: sender?.name ?? 'Your buddy',
            roomCode: code,
          });
          return;
        }

        case 'room:rematch': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (!room || room.game.status !== 'finished') return;
          clearBotTimer(room);

          room.game = {
            ...room.game,
            status: 'playing',
            players: room.game.players.map((p) => ({
              ...p,
              team: room.variant === 'team' ? getTeamForColor(p.color) : undefined,
              pawns: createPawns(p.color, room.variant),
              finishedRank: null,
              captures: 0,
              sixesRolled: 0,
            })),
            turnIndex: 0,
            phase: 'roll',
            diceValue: null,
            consecutiveSixes: 0,
            movablePawnIds: [],
            winners: [],
            winningTeam: null,
            turnNumber: 1,
            turnStartedAt: Date.now(),
            lastMove: undefined,
            eventLog: [],
          };
          broadcastState(room);
          scheduleBotIfNeeded(room);
          return;
        }

        case 'room:leave': {
          const room = client.roomCode ? rooms.get(client.roomCode) : null;
          if (room) {
            room.sockets.delete(client.playerId);
            room.tokens.delete(client.playerId);
            room.game = {
              ...room.game,
              players: room.game.players.filter((p) => p.id !== client.playerId),
            };
            reassignHostIfNeeded(room);
            broadcastState(room);
            removeRoomIfEmpty(room);
          }
          client.roomCode = null;
          client.playerId = '';
          send(ws, { type: 'room:left' });
          return;
        }
      }
    });

    ws.on('close', () => {
      activeClients.delete(client);
      handleDisconnect(client);
    });
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir) && fs.existsSync(distIndexPath)) {
      const baseHtml = fs.readFileSync(distIndexPath, 'utf8');
      const escapeAttr = (value: string) =>
        value
          .replace(/&/g, '&amp;')
          .replace(/"/g, '&quot;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      const injectSeoMeta = (rawHtml: string, req: express.Request): string => {
        const configuredOrigin = (process.env['APP_URL'] || '').trim().replace(/\/+$/, '');
        const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
        const safeHost = /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(rawHost) ? rawHost : '';
        const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
        const safeProto = rawProto === 'http' ? 'http' : 'https';
        const origin = /^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(configuredOrigin)
          ? configuredOrigin
          : safeHost
            ? `${safeProto}://${safeHost}`
            : '';
        if (!origin) return rawHtml;
        const safeOrigin = escapeAttr(origin);
        const ogImageUrl = escapeAttr(`${origin}/og-image.jpg`);
        return rawHtml
          .replace(
            '<!-- DYNAMIC_SEO_URLS -->',
            `<link rel="canonical" href="${safeOrigin}/" />\n    <meta property="og:url" content="${safeOrigin}/" />`,
          )
          .replaceAll('content="/og-image.jpg"', `content="${ogImageUrl}"`)
          .replace('"image": "/og-image.jpg"', `"image": "${origin}/og-image.jpg"`);
      };

      app.use(express.static(distDir, { index: false }));
      app.get(/.*/, (req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(injectSeoMeta(baseHtml, req));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ludo Family server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
