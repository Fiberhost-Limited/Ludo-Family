/**
 * Pure, deterministic Ludo game engine shared by both the React client
 * and the authoritative WebSocket multiplayer server.
 * Supports Classic, Quick, Master, and 2v2 Team Up rule variants.
 */

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
export type TurnPhase = 'roll' | 'move' | 'finished';
export type GameMode = 'ai' | 'local' | 'online';
export type LudoVariant = 'classic' | 'quick' | 'master' | 'team';

export interface VariantInfo {
  id: LudoVariant;
  name: string;
  shortDesc: string;
}

export const LUDO_VARIANTS: VariantInfo[] = [
  { id: 'classic', name: 'Classic', shortDesc: 'All 4 tokens home' },
  { id: 'quick', name: 'Quick', shortDesc: '1 out · 2 to win' },
  { id: 'master', name: 'Master', shortDesc: 'Capture to enter home' },
  { id: 'team', name: '2v2 Team', shortDesc: 'Red+Yellow vs Green+Blue' },
];

export function getVariantGoalCount(variant: LudoVariant): number {
  return variant === 'quick' ? 2 : 4;
}

export function getTeamForColor(color: PlayerColor): 'A' | 'B' {
  return color === 'red' || color === 'yellow' ? 'A' : 'B';
}

export interface GridCoord {
  row: number;
  col: number;
}

export interface PawnState {
  id: number; // 0..3
  color: PlayerColor;
  /**
   * -1: resting inside home yard
   * 0..50: on MAIN_TRACK relative to player's start square
   * 51..55: inside player's colored home stretch
   * 56: finished inside center home triangle
   */
  step: number;
}

export interface PlayerCareerStats {
  matchesPlayed: number;
  wins: number;
  captures: number;
  sixesRolled: number;
}

export interface PlayerSeat {
  id: string;
  name: string;
  color: PlayerColor;
  isBot: boolean;
  isHost?: boolean;
  ready?: boolean;
  connected?: boolean;
  team?: 'A' | 'B';
  avatarUrl?: string;
  careerStats?: PlayerCareerStats;
  pawns: PawnState[];
  finishedRank: number | null; // 1..4
  captures: number;
  sixesRolled: number;
}

export interface GameEventLog {
  id: string;
  kind: 'roll' | 'move' | 'capture' | 'home' | 'triple_six' | 'no_move' | 'win' | 'reroll';
  color: PlayerColor;
  playerName: string;
  message: string;
  dice?: number;
  timestamp: number;
}

export interface LudoGameState {
  mode: GameMode;
  variant: LudoVariant;
  status: 'waiting' | 'playing' | 'finished';
  players: PlayerSeat[];
  turnIndex: number;
  phase: TurnPhase;
  diceValue: number | null;
  lastRollId: number;
  lastRollColor?: PlayerColor;
  consecutiveSixes: number;
  movablePawnIds: number[];
  winners: PlayerColor[];
  winningTeam?: 'A' | 'B' | null;
  turnNumber: number;
  turnStartedAt: number;
  stake: number;
  lastMove?: {
    color: PlayerColor;
    pawnId: number;
    fromStep: number;
    toStep: number;
    captured: Array<{ color: PlayerColor; pawnId: number }>;
    reachedHome: boolean;
  };
  eventLog: GameEventLog[];
}

export const ALL_COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Red',
  green: 'Green',
  yellow: 'Yellow',
  blue: 'Blue',
};

export const COLOR_PALETTE: Record<
  PlayerColor,
  {
    main: string;
    dark: string;
    light: string;
    soft: string;
    ring: string;
    textOnLight: string;
  }
> = {
  red: {
    main: '#c8282b',
    dark: '#8d171a',
    light: '#eb5757',
    soft: '#fce8e8',
    ring: '#ff6b6b',
    textOnLight: '#991b1b',
  },
  green: {
    main: '#15803d',
    dark: '#0e572a',
    light: '#2bb05c',
    soft: '#e3f7ea',
    ring: '#4ade80',
    textOnLight: '#166534',
  },
  yellow: {
    main: '#d97706',
    dark: '#92400e',
    light: '#f5b025',
    soft: '#fef3d2',
    ring: '#fbbf24',
    textOnLight: '#92400e',
  },
  blue: {
    main: '#1d4ed8',
    dark: '#153494',
    light: '#447bf5',
    soft: '#e1ecfe',
    ring: '#60a5fa',
    textOnLight: '#1e40af',
  },
};

export const START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * 52-square clockwise outer track mapped on a 15x15 grid (row 0..14, col 0..14).
 */
export const MAIN_TRACK: GridCoord[] = [
  { row: 6, col: 1 }, { row: 6, col: 2 }, { row: 6, col: 3 }, { row: 6, col: 4 }, { row: 6, col: 5 },
  { row: 5, col: 6 }, { row: 4, col: 6 }, { row: 3, col: 6 }, { row: 2, col: 6 }, { row: 1, col: 6 }, { row: 0, col: 6 },
  { row: 0, col: 7 }, { row: 0, col: 8 },
  { row: 1, col: 8 }, { row: 2, col: 8 }, { row: 3, col: 8 }, { row: 4, col: 8 }, { row: 5, col: 8 },
  { row: 6, col: 9 }, { row: 6, col: 10 }, { row: 6, col: 11 }, { row: 6, col: 12 }, { row: 6, col: 13 }, { row: 6, col: 14 },
  { row: 7, col: 14 }, { row: 8, col: 14 },
  { row: 8, col: 13 }, { row: 8, col: 12 }, { row: 8, col: 11 }, { row: 8, col: 10 }, { row: 8, col: 9 },
  { row: 9, col: 8 }, { row: 10, col: 8 }, { row: 11, col: 8 }, { row: 12, col: 8 }, { row: 13, col: 8 }, { row: 14, col: 8 },
  { row: 14, col: 7 }, { row: 14, col: 6 },
  { row: 13, col: 6 }, { row: 12, col: 6 }, { row: 11, col: 6 }, { row: 10, col: 6 }, { row: 9, col: 6 },
  { row: 8, col: 5 }, { row: 8, col: 4 }, { row: 8, col: 3 }, { row: 8, col: 2 }, { row: 8, col: 1 }, { row: 8, col: 0 },
  { row: 7, col: 0 }, { row: 6, col: 0 },
];

export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const HOME_LANES: Record<PlayerColor, GridCoord[]> = {
  red: [
    { row: 7, col: 1 }, { row: 7, col: 2 }, { row: 7, col: 3 }, { row: 7, col: 4 }, { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 }, { row: 2, col: 7 }, { row: 3, col: 7 }, { row: 4, col: 7 }, { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 }, { row: 7, col: 12 }, { row: 7, col: 11 }, { row: 7, col: 10 }, { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 }, { row: 12, col: 7 }, { row: 11, col: 7 }, { row: 10, col: 7 }, { row: 9, col: 7 },
  ],
};

export const YARD_SPOTS: Record<PlayerColor, GridCoord[]> = {
  red: [
    { row: 1.9, col: 1.9 }, { row: 1.9, col: 4.1 }, { row: 4.1, col: 1.9 }, { row: 4.1, col: 4.1 },
  ],
  green: [
    { row: 1.9, col: 10.9 }, { row: 1.9, col: 13.1 }, { row: 4.1, col: 10.9 }, { row: 4.1, col: 13.1 },
  ],
  yellow: [
    { row: 10.9, col: 10.9 }, { row: 10.9, col: 13.1 }, { row: 13.1, col: 10.9 }, { row: 13.1, col: 13.1 },
  ],
  blue: [
    { row: 10.9, col: 1.9 }, { row: 10.9, col: 4.1 }, { row: 13.1, col: 1.9 }, { row: 13.1, col: 4.1 },
  ],
};

export const GOAL_SPOTS: Record<PlayerColor, GridCoord[]> = {
  red: [
    { row: 7.15, col: 6.45 }, { row: 7.85, col: 6.45 }, { row: 7.15, col: 6.95 }, { row: 7.85, col: 6.95 },
  ],
  green: [
    { row: 6.45, col: 7.15 }, { row: 6.45, col: 7.85 }, { row: 6.95, col: 7.15 }, { row: 6.95, col: 7.85 },
  ],
  yellow: [
    { row: 7.15, col: 8.55 }, { row: 7.85, col: 8.55 }, { row: 7.15, col: 8.05 }, { row: 7.85, col: 8.05 },
  ],
  blue: [
    { row: 8.55, col: 7.15 }, { row: 8.55, col: 7.85 }, { row: 8.05, col: 7.15 }, { row: 8.05, col: 7.85 },
  ],
};

export const FINAL_STEP = 56;
export const MAIN_TRACK_MAX_STEP = 50;

export function getColorsForPlayerCount(count: number): PlayerColor[] {
  if (count === 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

export function createPawns(color: PlayerColor, variant: LudoVariant = 'classic'): PawnState[] {
  return [0, 1, 2, 3].map((id) => ({
    id,
    color,
    step: variant === 'quick' && id === 0 ? 0 : -1,
  }));
}

export function getGlobalTrackIndex(color: PlayerColor, step: number): number | null {
  if (step < 0 || step > MAIN_TRACK_MAX_STEP) return null;
  return (START_INDEX[color] + step) % 52;
}

export function isSafeStep(color: PlayerColor, step: number): boolean {
  if (step < 0 || step > MAIN_TRACK_MAX_STEP) return true;
  const idx = getGlobalTrackIndex(color, step);
  return idx !== null && SAFE_TRACK_INDICES.has(idx);
}

export function canEnterHomeLane(player: PlayerSeat, variant: LudoVariant): boolean {
  if (variant !== 'master') return true;
  return player.captures > 0;
}

export function computeTargetStep(
  player: PlayerSeat,
  fromStep: number,
  dice: number,
  variant: LudoVariant,
): number | null {
  if (fromStep === FINAL_STEP) return null;
  if (fromStep === -1) {
    return dice === 6 ? 0 : null;
  }

  const candidate = fromStep + dice;

  // Master rule: must capture at least 1 opponent before entering the home lane.
  if (variant === 'master' && !canEnterHomeLane(player, variant) && candidate > MAIN_TRACK_MAX_STEP) {
    return candidate % (MAIN_TRACK_MAX_STEP + 1);
  }

  if (candidate > FINAL_STEP) return null;
  return candidate;
}

export function getPawnCenter(pawn: PawnState): GridCoord {
  if (pawn.step === -1) {
    return YARD_SPOTS[pawn.color][pawn.id];
  }
  if (pawn.step === FINAL_STEP) {
    return GOAL_SPOTS[pawn.color][pawn.id];
  }
  if (pawn.step <= MAIN_TRACK_MAX_STEP) {
    const idx = getGlobalTrackIndex(pawn.color, pawn.step)!;
    const cell = MAIN_TRACK[idx];
    return { row: cell.row + 0.5, col: cell.col + 0.5 };
  }
  const laneIdx = pawn.step - 51;
  const cell = HOME_LANES[pawn.color][laneIdx];
  return { row: cell.row + 0.5, col: cell.col + 0.5 };
}

export function getMovablePawnIds(
  player: PlayerSeat,
  dice: number,
  variant: LudoVariant = 'classic',
): number[] {
  const movable: number[] = [];
  for (const pawn of player.pawns) {
    const target = computeTargetStep(player, pawn.step, dice, variant);
    if (target !== null) movable.push(pawn.id);
  }
  return movable;
}

export function createInitialGameState(
  mode: GameMode,
  seats: Array<{
    id: string;
    name: string;
    color: PlayerColor;
    isBot: boolean;
    isHost?: boolean;
    ready?: boolean;
    connected?: boolean;
    avatarUrl?: string;
    careerStats?: PlayerCareerStats;
  }>,
  stake = 0,
  variant: LudoVariant = 'classic',
): LudoGameState {
  return {
    mode,
    variant,
    status: mode === 'online' ? 'waiting' : 'playing',
    players: seats.map((s) => ({
      ...s,
      team: variant === 'team' ? getTeamForColor(s.color) : undefined,
      pawns: createPawns(s.color, variant),
      finishedRank: null,
      captures: 0,
      sixesRolled: 0,
    })),
    turnIndex: 0,
    phase: 'roll',
    diceValue: null,
    lastRollId: 0,
    consecutiveSixes: 0,
    movablePawnIds: [],
    winners: [],
    winningTeam: null,
    turnNumber: 1,
    turnStartedAt: Date.now(),
    stake,
    eventLog: [],
  };
}

function appendLog(
  state: LudoGameState,
  entry: Omit<GameEventLog, 'id' | 'timestamp'>,
): GameEventLog[] {
  const item: GameEventLog = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  return [item, ...state.eventLog].slice(0, 18);
}

export function getNextActiveTurnIndex(players: PlayerSeat[], currentIndex: number): number {
  const n = players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (currentIndex + offset) % n;
    if (players[idx].finishedRank === null) return idx;
  }
  return currentIndex;
}

function finalizeWinnersIfNeeded(
  players: PlayerSeat[],
  winners: PlayerColor[],
  variant: LudoVariant,
): {
  players: PlayerSeat[];
  winners: PlayerColor[];
  winningTeam: 'A' | 'B' | null;
  finished: boolean;
} {
  if (variant === 'team') {
    const teamADone = players
      .filter((p) => p.team === 'A')
      .every((p) => p.finishedRank !== null);
    const teamBDone = players
      .filter((p) => p.team === 'B')
      .every((p) => p.finishedRank !== null);

    if (teamADone || teamBDone) {
      const winningTeam: 'A' | 'B' = teamADone ? 'A' : 'B';
      const updatedPlayers = players.map((p) => ({
        ...p,
        finishedRank: p.team === winningTeam ? 1 : 2,
      }));
      return {
        players: updatedPlayers,
        winners: updatedPlayers.filter((p) => p.team === winningTeam).map((p) => p.color),
        winningTeam,
        finished: true,
      };
    }
    return { players, winners, winningTeam: null, finished: false };
  }

  // Quick mode ends immediately when the first player brings 2 tokens home.
  if (variant === 'quick' && winners.length >= 1) {
    const ranked = [...players].sort((a, b) => {
      if (a.finishedRank !== null && b.finishedRank !== null) return a.finishedRank - b.finishedRank;
      if (a.finishedRank !== null) return -1;
      if (b.finishedRank !== null) return 1;
      const aHome = a.pawns.filter((t) => t.step === FINAL_STEP).length;
      const bHome = b.pawns.filter((t) => t.step === FINAL_STEP).length;
      if (bHome !== aHome) return bHome - aHome;
      const aProg = a.pawns.reduce((sum, t) => sum + Math.max(0, t.step), 0);
      const bProg = b.pawns.reduce((sum, t) => sum + Math.max(0, t.step), 0);
      return bProg - aProg;
    });
    const rankMap = new Map<PlayerColor, number>();
    ranked.forEach((p, idx) => rankMap.set(p.color, idx + 1));
    return {
      players: players.map((p) => ({ ...p, finishedRank: rankMap.get(p.color) ?? p.finishedRank })),
      winners: ranked.map((p) => p.color),
      winningTeam: null,
      finished: true,
    };
  }

  const unfinished = players.filter((p) => p.finishedRank === null);
  if (unfinished.length === 1) {
    const last = unfinished[0];
    const nextRank = winners.length + 1;
    const updatedPlayers = players.map((p) =>
      p.color === last.color ? { ...p, finishedRank: nextRank } : p,
    );
    return {
      players: updatedPlayers,
      winners: [...winners, last.color],
      winningTeam: null,
      finished: true,
    };
  }
  return {
    players,
    winners,
    winningTeam: null,
    finished: unfinished.length === 0,
  };
}

export interface RollOutcome {
  state: LudoGameState;
  event: 'roll' | 'triple_six' | 'no_move';
}

export function applyDiceRoll(state: LudoGameState, dice: number): RollOutcome {
  if (state.status !== 'playing' || state.phase !== 'roll') {
    return { state, event: 'roll' };
  }

  const clampedDice = Math.max(1, Math.min(6, Math.round(dice)));
  const current = state.players[state.turnIndex];
  const nextSixes = clampedDice === 6 ? state.consecutiveSixes + 1 : 0;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.turnIndex
      ? { ...p, sixesRolled: clampedDice === 6 ? p.sixesRolled + 1 : p.sixesRolled }
      : p,
  );

  if (nextSixes >= 3) {
    const nextTurn = getNextActiveTurnIndex(updatedPlayers, state.turnIndex);
    const nextState: LudoGameState = {
      ...state,
      players: updatedPlayers,
      diceValue: clampedDice,
      lastRollId: state.lastRollId + 1,
      lastRollColor: current.color,
      consecutiveSixes: 0,
      movablePawnIds: [],
      phase: 'roll',
      turnIndex: nextTurn,
      turnNumber: state.turnNumber + 1,
      turnStartedAt: Date.now(),
      eventLog: appendLog(state, {
        kind: 'triple_six',
        color: current.color,
        playerName: current.name,
        dice: clampedDice,
        message: `${current.name} rolled three 6s — turn skipped.`,
      }),
    };
    return { state: nextState, event: 'triple_six' };
  }

  const movable = getMovablePawnIds(current, clampedDice, state.variant);

  if (movable.length === 0) {
    const nextTurn = getNextActiveTurnIndex(updatedPlayers, state.turnIndex);
    const nextState: LudoGameState = {
      ...state,
      players: updatedPlayers,
      diceValue: clampedDice,
      lastRollId: state.lastRollId + 1,
      lastRollColor: current.color,
      consecutiveSixes: 0,
      movablePawnIds: [],
      phase: 'roll',
      turnIndex: nextTurn,
      turnNumber: state.turnNumber + 1,
      turnStartedAt: Date.now(),
      eventLog: appendLog(state, {
        kind: 'no_move',
        color: current.color,
        playerName: current.name,
        dice: clampedDice,
        message: `${current.name} rolled ${clampedDice} — no valid moves.`,
      }),
    };
    return { state: nextState, event: 'no_move' };
  }

  const nextState: LudoGameState = {
    ...state,
    players: updatedPlayers,
    diceValue: clampedDice,
    lastRollId: state.lastRollId + 1,
    lastRollColor: current.color,
    consecutiveSixes: nextSixes,
    movablePawnIds: movable,
    phase: 'move',
    turnStartedAt: Date.now(),
    eventLog: appendLog(state, {
      kind: 'roll',
      color: current.color,
      playerName: current.name,
      dice: clampedDice,
      message: `${current.name} rolled a ${clampedDice}${clampedDice === 6 ? ' — bonus roll!' : '.'}`,
    }),
  };
  return { state: nextState, event: 'roll' };
}

export interface MoveOutcome {
  state: LudoGameState;
  captured: Array<{ color: PlayerColor; pawnId: number }>;
  reachedHome: boolean;
  playerFinished: boolean;
  bonusTurn: boolean;
  gameOver: boolean;
}

export function applyPawnMove(state: LudoGameState, pawnId: number): MoveOutcome | null {
  if (state.status !== 'playing' || state.phase !== 'move' || state.diceValue === null) {
    return null;
  }
  if (!state.movablePawnIds.includes(pawnId)) {
    return null;
  }

  const dice = state.diceValue;
  const current = state.players[state.turnIndex];
  const pawn = current.pawns.find((p) => p.id === pawnId);
  if (!pawn) return null;

  const fromStep = pawn.step;
  const toStep = computeTargetStep(current, fromStep, dice, state.variant);
  if (toStep === null) return null;

  const reachedHome = toStep === FINAL_STEP;
  const targetGlobal = getGlobalTrackIndex(current.color, toStep);
  const landingIsSafe = isSafeStep(current.color, toStep);
  const captured: Array<{ color: PlayerColor; pawnId: number }> = [];

  let updatedPlayers: PlayerSeat[] = state.players.map((player) => {
    if (player.color === current.color) {
      return {
        ...player,
        pawns: player.pawns.map((p) => (p.id === pawnId ? { ...p, step: toStep } : p)),
      };
    }

    // In 2v2 Team mode, teammates never capture each other.
    if (state.variant === 'team' && player.team && current.team && player.team === current.team) {
      return player;
    }

    if (targetGlobal !== null && !landingIsSafe) {
      const nextPawns = player.pawns.map((p) => {
        const oppGlobal = getGlobalTrackIndex(player.color, p.step);
        if (oppGlobal === targetGlobal) {
          captured.push({ color: player.color, pawnId: p.id });
          return { ...p, step: -1 };
        }
        return p;
      });
      return { ...player, pawns: nextPawns };
    }

    return player;
  });

  if (captured.length > 0) {
    updatedPlayers = updatedPlayers.map((p) =>
      p.color === current.color ? { ...p, captures: p.captures + captured.length } : p,
    );
  }

  const goalCount = getVariantGoalCount(state.variant);
  let updatedWinners = [...state.winners];
  let playerFinished = false;
  const updatedCurrent = updatedPlayers[state.turnIndex];
  const homeCount = updatedCurrent.pawns.filter((p) => p.step === FINAL_STEP).length;

  if (homeCount >= goalCount && updatedCurrent.finishedRank === null) {
    playerFinished = true;
    const rank = updatedWinners.length + 1;
    updatedWinners.push(current.color);
    updatedPlayers = updatedPlayers.map((p) =>
      p.color === current.color ? { ...p, finishedRank: rank } : p,
    );
  }

  const finalCheck = finalizeWinnersIfNeeded(updatedPlayers, updatedWinners, state.variant);
  updatedPlayers = finalCheck.players;
  updatedWinners = finalCheck.winners;
  const gameOver = finalCheck.finished;

  const bonusTurn = !gameOver && !playerFinished && (dice === 6 || captured.length > 0 || reachedHome);
  const nextTurnIndex = gameOver
    ? state.turnIndex
    : bonusTurn
      ? state.turnIndex
      : getNextActiveTurnIndex(updatedPlayers, state.turnIndex);

  let message = `${current.name} moved token ${pawnId + 1} ${fromStep === -1 ? 'out of yard' : `forward ${dice}`}.`;
  let kind: GameEventLog['kind'] = 'move';
  if (gameOver && state.variant === 'team' && finalCheck.winningTeam) {
    message = `Team ${finalCheck.winningTeam} wins the match!`;
    kind = 'win';
  } else if (playerFinished) {
    const rank = updatedPlayers[state.turnIndex].finishedRank ?? updatedWinners.length;
    const ord = rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : '4th';
    message = `${current.name} finished in ${ord} place!`;
    kind = 'win';
  } else if (captured.length > 0) {
    message =
      state.variant === 'master' && current.captures === 0
        ? `${current.name} captured & unlocked home entry!`
        : `${current.name} captured ${captured.length > 1 ? `${captured.length} tokens` : 'a token'} — bonus roll!`;
    kind = 'capture';
  } else if (reachedHome) {
    message = `${current.name} brought a token home — bonus roll!`;
    kind = 'home';
  }

  const nextState: LudoGameState = {
    ...state,
    status: gameOver ? 'finished' : 'playing',
    players: updatedPlayers,
    turnIndex: nextTurnIndex,
    phase: gameOver ? 'finished' : 'roll',
    diceValue: dice,
    consecutiveSixes: bonusTurn && dice === 6 ? state.consecutiveSixes : 0,
    movablePawnIds: [],
    winners: updatedWinners,
    winningTeam: finalCheck.winningTeam,
    turnNumber: bonusTurn ? state.turnNumber : state.turnNumber + 1,
    turnStartedAt: Date.now(),
    lastMove: {
      color: current.color,
      pawnId,
      fromStep,
      toStep,
      captured,
      reachedHome,
    },
    eventLog: appendLog(state, {
      kind,
      color: current.color,
      playerName: current.name,
      dice,
      message,
    }),
  };

  return {
    state: nextState,
    captured,
    reachedHome,
    playerFinished,
    bonusTurn,
    gameOver,
  };
}

export function resetTurnForReroll(state: LudoGameState): LudoGameState {
  if (state.status !== 'playing' || state.phase !== 'move') return state;
  const current = state.players[state.turnIndex];
  return {
    ...state,
    phase: 'roll',
    diceValue: null,
    movablePawnIds: [],
    turnStartedAt: Date.now(),
    eventLog: appendLog(state, {
      kind: 'reroll',
      color: current.color,
      playerName: current.name,
      message: `${current.name} used a Lucky Re-roll!`,
    }),
  };
}

export type BotDifficulty = 'easy' | 'normal' | 'smart';

export function chooseBestBotMove(
  state: LudoGameState,
  difficulty: BotDifficulty = 'smart',
): number {
  const current = state.players[state.turnIndex];
  const dice = state.diceValue;
  if (!dice || state.movablePawnIds.length === 0) return state.movablePawnIds[0] ?? 0;
  if (state.movablePawnIds.length === 1) return state.movablePawnIds[0];

  // Easy AI plays casually and picks a random legal move roughly half the time.
  if (difficulty === 'easy' && Math.random() < 0.52) {
    return state.movablePawnIds[Math.floor(Math.random() * state.movablePawnIds.length)];
  }

  const isThreatened = (color: PlayerColor, step: number): boolean => {
    if (step < 0 || step > MAIN_TRACK_MAX_STEP) return false;
    if (isSafeStep(color, step)) return false;
    const myGlobal = getGlobalTrackIndex(color, step);
    if (myGlobal === null) return false;
    for (const opp of state.players) {
      if (opp.color === color) continue;
      if (state.variant === 'team' && opp.team && current.team && opp.team === current.team) continue;
      for (const p of opp.pawns) {
        const oppGlobal = getGlobalTrackIndex(opp.color, p.step);
        if (oppGlobal === null) continue;
        const dist = (myGlobal - oppGlobal + 52) % 52;
        if (dist >= 1 && dist <= 6) return true;
      }
    }
    return false;
  };

  let bestId = state.movablePawnIds[0];
  let bestScore = -9999;
  const noiseScale = difficulty === 'easy' ? 75 : difficulty === 'normal' ? 32 : 6;

  for (const pawnId of state.movablePawnIds) {
    const pawn = current.pawns.find((p) => p.id === pawnId);
    if (!pawn) continue;

    const fromStep = pawn.step;
    const toStep = computeTargetStep(current, fromStep, dice, state.variant);
    if (toStep === null) continue;

    let score = 0;
    if (toStep === FINAL_STEP) score += 220;
    if (fromStep === -1 && toStep === 0) score += 110;
    if (fromStep <= MAIN_TRACK_MAX_STEP && toStep > MAIN_TRACK_MAX_STEP) score += 90;

    const targetGlobal = getGlobalTrackIndex(current.color, toStep);
    const landingSafe = isSafeStep(current.color, toStep);
    if (targetGlobal !== null && !landingSafe) {
      for (const opp of state.players) {
        if (opp.color === current.color) continue;
        if (state.variant === 'team' && opp.team && current.team && opp.team === current.team) continue;
        if (opp.pawns.some((p) => getGlobalTrackIndex(opp.color, p.step) === targetGlobal)) {
          score += state.variant === 'master' && current.captures === 0 ? 280 : 175;
        }
      }
    }

    if (landingSafe && toStep >= 0 && toStep <= MAIN_TRACK_MAX_STEP) {
      score += difficulty === 'smart' ? 50 : 28;
    }

    if (difficulty !== 'easy') {
      const threatenedBefore = isThreatened(current.color, fromStep);
      const threatenedAfter = isThreatened(current.color, toStep);
      if (threatenedBefore && !threatenedAfter) score += difficulty === 'smart' ? 75 : 42;
      if (!threatenedBefore && threatenedAfter) score -= difficulty === 'smart' ? 45 : 22;
    }

    score += Math.max(0, toStep) * 0.6 + Math.random() * noiseScale;

    if (score > bestScore) {
      bestScore = score;
      bestId = pawnId;
    }
  }

  return bestId;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
