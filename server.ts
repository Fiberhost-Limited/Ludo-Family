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
  ClientMessage,
  FriendEntry,
  FriendsApiResponse,
  PublicRoomSummary,
  RoomEmote,
  RoomSnapshot,
  ServerMessage,
} from './src/shared/protocol.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteFacebookSession,
  getFacebookSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  isSafeMetaAvatarUrl,
  renderOAuthCallbackHtml,
  saveFacebookSession,
} from './server/oauthHelpers.ts';
import {
  getProfileByFbId,
  getProfileById,
  loadProfilesFromDisk,
  sanitizeDisplayName,
  sanitizeProfileId,
  upsertProfile,
} from './server/profileStore.ts';

const PORT = Number(process.env['PORT'] || 3000);
const BOT_NAMES = ['Arya', 'Kabir', 'Mei', 'Leo', 'Zara', 'Niko'];
const ALLOWED_EMOTES = new Set(['Nice!', 'Lucky 6!', 'Watch out!', 'Good game!', 'Hurry!', 'Oh no!']);
const ALLOWED_STAKES = new Set([0, 100, 250, 500]);
const ALLOWED_VARIANTS = new Set<LudoVariant>(['classic', 'quick', 'master', 'team']);
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;

const FB_GRAPH_BASE = 'https://graph.facebook.com/v21.0';
const FB_AUTHORIZE_URL = 'https://www.facebook.com/v21.0/dialog/oauth';
const FB_SCOPE = 'public_profile,user_friends';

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
      // Only attach verified Facebook identity from server-side OAuth session
      ...(fbSession
        ? {
            verifiedFbId: fbSession.fbId,
            verifiedAvatarUrl: fbSession.avatarUrl,
          }
        : {}),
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
    const { state, nonce } = createOAuthState(profileId);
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

    const consumed = consumeOAuthState(state, stateNonce);
    if (error || !code || !consumed.ok) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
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
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Facebook OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Facebook sign-in failed'));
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

  // 6. Friends List (Online + All Facebook Friends who play Ludo Family)
  app.get('/api/friends', async (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getFacebookSession(sid);
    const configured = isFacebookConfigured();

    if (!session) {
      const payload: FriendsApiResponse = {
        facebookConfigured: configured,
        facebookConnected: false,
        currentUser: null,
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
      facebookConfigured: configured,
      facebookConnected: true,
      currentUser: {
        fbId: session.fbId,
        name: session.name,
        avatarUrl: session.avatarUrl,
      },
      onlineFriends,
      allFriends,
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
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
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
