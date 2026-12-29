import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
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
  PublicRoomSummary,
  RoomEmote,
  RoomSnapshot,
  ServerMessage,
} from './src/shared/protocol.ts';

const PORT = Number(process.env.PORT || 3000);
const BOT_NAMES = ['Arya', 'Kabir', 'Mei', 'Leo', 'Zara', 'Niko'];
const ALLOWED_EMOTES = new Set(['Nice!', 'Lucky 6!', 'Watch out!', 'Good game!', 'Hurry!', 'Oh no!']);
const ALLOWED_STAKES = new Set([0, 100, 250, 500]);
const ALLOWED_VARIANTS = new Set<LudoVariant>(['classic', 'quick', 'master', 'team']);
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;

interface ConnectedClient {
  ws: WebSocket;
  playerId: string;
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

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 18);
  return cleaned || 'Player';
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    let connectedPlayers = 0;
    for (const room of rooms.values()) {
      connectedPlayers += room.sockets.size;
    }
    res.json({ ok: true, rooms: rooms.size, players: connectedPlayers });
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
      roomCode: null,
    };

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
        case 'room:create': {
          // Cleanly leave previous room if any
          if (client.roomCode) handleDisconnect(client);

          const name = sanitizeName(msg.name);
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

          const name = sanitizeName(msg.name);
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

          // Reorder players clockwise matching board color order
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
      handleDisconnect(client);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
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
      app.get('*', (_req, res) => {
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
