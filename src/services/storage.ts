import { DEFAULT_UNLOCKED_THEMES, type BoardThemeId } from './themes';
import type { DiceSkinId } from './diceSkins';
import { DEFAULT_UNLOCKED_AVATARS } from '../components/HumanAvatar';
import type { BotDifficulty, GameMode, LudoGameState, LudoVariant } from '../shared/ludoEngine';

export interface SavedOfflineMatch {
  game: LudoGameState;
  matchAvatarSeed: string;
  undoStack: LudoGameState[];
  savedAt: number;
}

export interface MatchHistoryItem {
  id: string;
  date: string;
  mode: GameMode;
  variant?: LudoVariant;
  rank: number;
  players: number;
  captures: number;
  coinsEarned: number;
  gemsEarned?: number;
}

export interface FacebookConnection {
  fbId: string;
  name: string;
  avatarUrl: string | null;
}

export interface GoogleConnection {
  googleId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

export interface PlayerProfile {
  playerId: string;
  name: string;
  avatarId: string;
  avatarUrl?: string | null;
  customPhotoDataUrl?: string | null;
  avatarMode?: 'photo' | 'emblem' | 'legend';
  facebook?: FacebookConnection | null;
  google?: GoogleConnection | null;
  authProvider?: 'guest' | 'facebook' | 'google';
  coins: number;
  gems: number;
  rerollTokens: number;
  unlockedThemes: BoardThemeId[];
  activeTheme: BoardThemeId;
  unlockedDiceSkins: DiceSkinId[];
  activeDiceSkin: DiceSkinId;
  unlockedAvatars: string[];
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  autoMoveDefault: boolean;
  colorScheme: 'dark' | 'light';
  brightThemeV2?: boolean;
  reducedMotion: boolean;
  aiDifficulty: BotDifficulty;
  hasSeenOnboarding: boolean;
  stats: {
    matchesPlayed: number;
    wins: number;
    captures: number;
    sixesRolled: number;
  };
  adStats: {
    dateKey: string;
    watchedToday: number;
    totalWatched: number;
  };
  dailyBonus: {
    lastClaimDate: string | null;
    streakDay: number;
  };
  matchHistory: MatchHistoryItem[];
}

export const DAILY_BONUS_REWARDS = [50, 75, 100, 125, 150, 200, 350];

const STORAGE_KEY = 'ludo_royale_profile_v1';

export function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function canClaimDailyBonus(profile: PlayerProfile): boolean {
  return profile.dailyBonus.lastClaimDate !== todayKey();
}

export function getNextStreakDay(profile: PlayerProfile): number {
  const today = todayKey();
  if (profile.dailyBonus.lastClaimDate === today) {
    return profile.dailyBonus.streakDay;
  }
  if (profile.dailyBonus.lastClaimDate === yesterdayKey()) {
    return profile.dailyBonus.streakDay >= 7 ? 1 : profile.dailyBonus.streakDay + 1;
  }
  return 1;
}

function generateLocalPlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lf_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `lf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getDefaultProfile(): PlayerProfile {
  return {
    playerId: generateLocalPlayerId(),
    name: 'Player 1',
    avatarId: 'crown',
    avatarUrl: null,
    customPhotoDataUrl: null,
    avatarMode: 'emblem',
    facebook: null,
    google: null,
    authProvider: 'guest',
    coins: 5000,
    gems: 50,
    rerollTokens: 1,
    unlockedThemes: [...DEFAULT_UNLOCKED_THEMES],
    activeTheme: 'classic',
    unlockedDiceSkins: ['ivory'],
    activeDiceSkin: 'ivory',
    unlockedAvatars: [...DEFAULT_UNLOCKED_AVATARS],
    soundEnabled: true,
    musicEnabled: false,
    hapticsEnabled: true,
    autoMoveDefault: true,
    colorScheme: 'light',
    brightThemeV2: true,
    reducedMotion: false,
    aiDifficulty: 'smart',
    hasSeenOnboarding: false,
    stats: {
      matchesPlayed: 0,
      wins: 0,
      captures: 0,
      sixesRolled: 0,
    },
    adStats: {
      dateKey: todayKey(),
      watchedToday: 0,
      totalWatched: 0,
    },
    dailyBonus: {
      lastClaimDate: null,
      streakDay: 0,
    },
    matchHistory: [],
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const defaults = getDefaultProfile();
    const currentDate = todayKey();
    const adStats = parsed.adStats;
    const syncedAdStats =
      adStats && adStats.dateKey === currentDate
        ? {
            dateKey: currentDate,
            watchedToday: Number(adStats.watchedToday) || 0,
            totalWatched: Number(adStats.totalWatched) || 0,
          }
        : {
            dateKey: currentDate,
            watchedToday: 0,
            totalWatched: Number(adStats?.totalWatched) || 0,
          };

    const unlockedThemes = Array.isArray(parsed.unlockedThemes)
      ? Array.from(
          new Set<BoardThemeId>([
            ...DEFAULT_UNLOCKED_THEMES,
            ...(parsed.unlockedThemes as BoardThemeId[]),
          ]),
        )
      : defaults.unlockedThemes;
    const activeTheme = unlockedThemes.includes(parsed.activeTheme as BoardThemeId)
      ? (parsed.activeTheme as BoardThemeId)
      : 'classic';

    const unlockedDiceSkins = Array.isArray(parsed.unlockedDiceSkins)
      ? Array.from(new Set<DiceSkinId>(['ivory', ...(parsed.unlockedDiceSkins as DiceSkinId[])]))
      : defaults.unlockedDiceSkins;
    const activeDiceSkin = unlockedDiceSkins.includes(parsed.activeDiceSkin as DiceSkinId)
      ? (parsed.activeDiceSkin as DiceSkinId)
      : 'ivory';

    const unlockedAvatars = Array.isArray(parsed.unlockedAvatars)
      ? Array.from(
          new Set<string>([
            ...DEFAULT_UNLOCKED_AVATARS,
            ...parsed.unlockedAvatars.filter((id): id is string => typeof id === 'string'),
          ]),
        )
      : defaults.unlockedAvatars;

    const aiDifficulty: BotDifficulty =
      parsed.aiDifficulty === 'easy' || parsed.aiDifficulty === 'normal' || parsed.aiDifficulty === 'smart'
        ? parsed.aiDifficulty
        : defaults.aiDifficulty;

    // One-time upgrade so returning sessions immediately switch to the brighter default look.
    const colorScheme: 'dark' | 'light' =
      parsed.brightThemeV2 ? (parsed.colorScheme === 'dark' ? 'dark' : 'light') : 'light';

    const safePlayerId =
      typeof parsed.playerId === 'string' && /^[a-zA-Z0-9_-]{6,64}$/.test(parsed.playerId)
        ? parsed.playerId
        : generateLocalPlayerId();
    const safeFb =
      parsed.facebook &&
      typeof parsed.facebook.fbId === 'string' &&
      /^\d{4,32}$/.test(parsed.facebook.fbId)
        ? {
            fbId: parsed.facebook.fbId,
            name: typeof parsed.facebook.name === 'string' ? parsed.facebook.name.slice(0, 18) : defaults.name,
            avatarUrl:
              typeof parsed.facebook.avatarUrl === 'string' &&
              parsed.facebook.avatarUrl.startsWith('https://')
                ? parsed.facebook.avatarUrl
                : null,
          }
        : null;
    const safeGoogle: GoogleConnection | null =
      parsed.google &&
      typeof parsed.google.googleId === 'string' &&
      /^[a-zA-Z0-9_-]{6,64}$/.test(parsed.google.googleId)
        ? {
            googleId: parsed.google.googleId,
            name:
              typeof parsed.google.name === 'string'
                ? parsed.google.name.slice(0, 18)
                : defaults.name,
            email:
              typeof parsed.google.email === 'string'
                ? parsed.google.email.slice(0, 120)
                : null,
            avatarUrl:
              typeof parsed.google.avatarUrl === 'string' &&
              parsed.google.avatarUrl.startsWith('https://')
                ? parsed.google.avatarUrl
                : null,
          }
        : null;
    const safeAuthProvider: 'guest' | 'facebook' | 'google' =
      parsed.authProvider === 'facebook' || parsed.authProvider === 'google'
        ? parsed.authProvider
        : safeFb
          ? 'facebook'
          : safeGoogle
            ? 'google'
            : 'guest';
    const safeAvatarUrl =
      typeof parsed.avatarUrl === 'string' && parsed.avatarUrl.startsWith('https://')
        ? parsed.avatarUrl
        : safeFb?.avatarUrl ?? safeGoogle?.avatarUrl ?? null;
    const safeCustomPhoto =
      typeof parsed.customPhotoDataUrl === 'string' &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(parsed.customPhotoDataUrl) &&
      parsed.customPhotoDataUrl.length <= 160_000
        ? parsed.customPhotoDataUrl
        : null;

    const safeAvatarMode: 'photo' | 'emblem' | 'legend' =
      parsed.avatarMode === 'photo' || parsed.avatarMode === 'emblem' || parsed.avatarMode === 'legend'
        ? parsed.avatarMode
        : safeCustomPhoto || safeAvatarUrl
          ? 'photo'
          : 'emblem';

    return {
      playerId: safePlayerId,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 18) : defaults.name,
      avatarId: typeof parsed.avatarId === 'string' ? parsed.avatarId : defaults.avatarId,
      avatarUrl: safeAvatarUrl,
      customPhotoDataUrl: safeCustomPhoto,
      avatarMode: safeAvatarMode,
      facebook: safeFb,
      google: safeGoogle,
      authProvider: safeAuthProvider,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.round(parsed.coins)) : defaults.coins,
      gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? Math.max(0, Math.round(parsed.gems)) : defaults.gems,
      rerollTokens: typeof parsed.rerollTokens === 'number' && Number.isFinite(parsed.rerollTokens) ? Math.max(0, Math.round(parsed.rerollTokens)) : defaults.rerollTokens,
      unlockedThemes,
      activeTheme,
      unlockedDiceSkins,
      activeDiceSkin,
      unlockedAvatars,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : defaults.musicEnabled,
      hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : defaults.hapticsEnabled,
      autoMoveDefault: typeof parsed.autoMoveDefault === 'boolean' ? parsed.autoMoveDefault : defaults.autoMoveDefault,
      colorScheme,
      brightThemeV2: true,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion,
      aiDifficulty,
      hasSeenOnboarding: typeof parsed.hasSeenOnboarding === 'boolean' ? parsed.hasSeenOnboarding : defaults.hasSeenOnboarding,
      stats: {
        matchesPlayed: Number(parsed.stats?.matchesPlayed) || 0,
        wins: Number(parsed.stats?.wins) || 0,
        captures: Number(parsed.stats?.captures) || 0,
        sixesRolled: Number(parsed.stats?.sixesRolled) || 0,
      },
      adStats: syncedAdStats,
      dailyBonus: {
        lastClaimDate: typeof parsed.dailyBonus?.lastClaimDate === 'string' ? parsed.dailyBonus.lastClaimDate : null,
        streakDay: Math.max(0, Math.min(7, Number(parsed.dailyBonus?.streakDay) || 0)),
      },
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 15) : [],
    };
  } catch {
    return getDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
}

export function saveOnlineSession(data: { code: string; playerId: string; token: string } | null): void {
  try {
    if (!data) {
      sessionStorage.removeItem('ludo_royale_session');
    } else {
      sessionStorage.setItem('ludo_royale_session', JSON.stringify(data));
    }
  } catch {
    // Ignore
  }
}

export function loadOnlineSession(): { code: string; playerId: string; token: string } | null {
  try {
    const raw = sessionStorage.getItem('ludo_royale_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: string; playerId?: string; token?: string };
    if (parsed.code && parsed.playerId && parsed.token) {
      return { code: parsed.code, playerId: parsed.playerId, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
}

const SAVED_OFFLINE_KEY = 'ludo_family_saved_game_v1';

export function saveOfflineMatch(data: SavedOfflineMatch | null): void {
  try {
    if (!data) {
      localStorage.removeItem(SAVED_OFFLINE_KEY);
    } else {
      localStorage.setItem(SAVED_OFFLINE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineMatch(): SavedOfflineMatch | null {
  try {
    const raw = localStorage.getItem(SAVED_OFFLINE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedOfflineMatch>;
    if (
      parsed.game &&
      parsed.game.status === 'playing' &&
      Array.isArray(parsed.game.players) &&
      parsed.game.players.length >= 2
    ) {
      return {
        game: parsed.game,
        matchAvatarSeed:
          typeof parsed.matchAvatarSeed === 'string' && parsed.matchAvatarSeed
            ? parsed.matchAvatarSeed
            : 'match-resumed',
        undoStack: Array.isArray(parsed.undoStack) ? parsed.undoStack.slice(-8) : [],
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearOfflineMatch(): void {
  saveOfflineMatch(null);
}
