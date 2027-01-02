import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Copy,
  Crown,
  Eye,
  Gem,
  Home,
  List,
  MessageCircle,
  Palette,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Star,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  COLOR_PALETTE,
  FINAL_STEP,
  applyDiceRoll,
  applyPawnMove,
  chooseBestBotMove,
  createInitialGameState,
  getColorsForPlayerCount,
  getVariantGoalCount,
  resetTurnForReroll,
  type LudoGameState,
  type LudoVariant,
  type PlayerSeat,
} from './shared/ludoEngine';
import type {
  BuddySummary,
  ChatMessageItem,
  ClientMessage,
  FriendsApiResponse,
  PublicRoomSummary,
  RoomChatMessage,
  RoomEmote,
  RoomSnapshot,
  ServerMessage,
  SocialOverviewResponse,
} from './shared/protocol';
import { LudoBoard } from './components/LudoBoard';
import { CornerPlayerPod } from './components/CornerPlayerPod';
import { BoardEmotePanel } from './components/BoardEmotePanel';
import {
  HumanAvatar,
  getAvatarFrameClass,
  getHumanPresetById,
  pickHumanAvatarIndex,
} from './components/HumanAvatar';
import { OnlineRoomLobby } from './components/OnlineRoomLobby';
import { RewardedAdModal } from './components/RewardedAdModal';
import { VictoryModal } from './components/VictoryModal';
import { SplashScreen } from './components/SplashScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { HomePage } from './pages/HomePage';
import { OnlineHubPage } from './pages/OnlineHubPage';
import { LocalSetupPage } from './pages/LocalSetupPage';
import { ShopPage, type ShopTabId } from './pages/ShopPage';
import { ClubsPage } from './pages/ClubsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { AboutPage } from './pages/AboutPage';
import { getThemeById, type BoardThemeId } from './services/themes';
import { getDiceSkinById, type DiceSkinId } from './services/diceSkins';
import { getAvatarById } from './services/avatars';
import {
  DAILY_BONUS_REWARDS,
  canClaimDailyBonus,
  clearOfflineMatch,
  getNextStreakDay,
  loadOfflineMatch,
  loadOnlineSession,
  loadProfile,
  saveOfflineMatch,
  saveOnlineSession,
  saveProfile,
  todayKey,
  type PlayerProfile,
  type SavedOfflineMatch,
} from './services/storage';
import { configureFeedback, sfx } from './services/sound';
import {
  DAILY_REWARDED_AD_LIMIT,
  getAdMobConfig,
  hideNativeBanner,
  initializeAdMob,
  showNativeBanner,
  showNativeInterstitialAfterMatch,
  showNativeRewardedAd,
  type AdRewardRequest,
} from './services/admob';
import { useOnlineStatus } from './hooks/useOnlineStatus';

type Page =
  | 'home'
  | 'online'
  | 'friends'
  | 'clubs'
  | 'setup_ai'
  | 'setup_local'
  | 'shop'
  | 'profile'
  | 'settings'
  | 'privacy'
  | 'about'
  | 'online_wait'
  | 'game';

const QUICK_EMOTES = ['Nice!', 'Lucky 6!', 'Watch out!', 'Good game!', 'Hurry!', 'Oh no!'];

const NAV_ITEMS: Array<{
  id: 'shop' | 'friends' | 'home' | 'clubs' | 'profile';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'shop', label: 'Shop', icon: ShoppingBag },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'home', label: 'Home', icon: Home },
  { id: 'clubs', label: 'Clubs', icon: Crown },
  { id: 'profile', label: 'Profile', icon: User },
];

function formatCompactCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return value.toLocaleString();
}

function calculateMatchPrizes(playerCount: number, stake: number, variant: LudoVariant) {
  const firstGems = variant === 'quick' ? 2 : 4;
  const secondGems = 1;
  if (stake > 0) {
    const totalPrize = stake * playerCount;
    const firstPrize = playerCount >= 3 ? Math.round(totalPrize * 0.7) : totalPrize;
    const secondPrize = playerCount >= 3 ? totalPrize - firstPrize : 0;
    return { totalPrize, firstPrize, secondPrize, firstGems, secondGems };
  }
  const firstPrize = 200;
  const secondPrize = 80;
  return {
    totalPrize: firstPrize + secondPrize,
    firstPrize,
    secondPrize,
    firstGems,
    secondGems,
  };
}

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [page, setPage] = useState<Page>('home');
  const [shopInitialTab, setShopInitialTab] = useState<ShopTabId>('avatars');
  const [onlineInitialVariant, setOnlineInitialVariant] = useState<LudoVariant>('classic');
  const [localGame, setLocalGame] = useState<LudoGameState | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<RoomSnapshot | null>(null);
  const [openRooms, setOpenRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [friendsData, setFriendsData] = useState<FriendsApiResponse | null>(null);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [socialData, setSocialData] = useState<SocialOverviewResponse | null>(null);
  const [chatMessages, setChatMessages] = useState<Record<string, ChatMessageItem[]>>({});
  const [activeChatPeerId, setActiveChatPeerId] = useState<string | null>(null);
  const [incomingChallenge, setIncomingChallenge] = useState<{
    fromName: string;
    roomCode: string;
  } | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<RoomEmote | null>(null);
  const [showEmotePicker, setShowEmotePicker] = useState(false);
  const [showRoomChat, setShowRoomChat] = useState(false);
  const [roomChatMessages, setRoomChatMessages] = useState<RoomChatMessage[]>([]);
  const [roomChatDraft, setRoomChatDraft] = useState('');
  const [unreadRoomChat, setUnreadRoomChat] = useState(false);
  const [showGameMenuPopover, setShowGameMenuPopover] = useState(false);
  const [showWinPrizePopover, setShowWinPrizePopover] = useState(false);
  const [showSpectatorPopover, setShowSpectatorPopover] = useState(false);
  const [showGemPopover, setShowGemPopover] = useState(false);
  const [pendingAd, setPendingAd] = useState<AdRewardRequest | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const UNDO_GEM_COST = 2;
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(false);
  const [matchAvatarSeed, setMatchAvatarSeed] = useState(() => `match-${Date.now()}`);
  const [savedOffline, setSavedOffline] = useState<SavedOfflineMatch | null>(() => loadOfflineMatch());
  const [undoStack, setUndoStack] = useState<LudoGameState[]>([]);
  const [selectedStatsSeat, setSelectedStatsSeat] = useState<{
    seat: PlayerSeat;
    avatarIndex: number;
    isYou: boolean;
  } | null>(null);

  const [lastMatchReward, setLastMatchReward] = useState<{ coins: number; gems: number; doubled: boolean }>({
    coins: 0,
    gems: 0,
    doubled: false,
  });
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(15);
  const TURN_DURATION_SEC = 15;
  const rewardedGameRef = useRef<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const handoffTimerRef = useRef<number | null>(null);
  const sfxDelayTimerRef = useRef<number | null>(null);
  const pendingRollHandoffRef = useRef(false);
  const [pendingRollHandoff, setPendingRollHandoff] = useState(false);
  const isOnline = useOnlineStatus();

  const activeGame: LudoGameState | null =
    onlineRoom && (page === 'online_wait' || page === 'game') ? onlineRoom.game : localGame;
  const activeTheme = getThemeById(profile.activeTheme);
  const activeDiceSkin = getDiceSkinById(profile.activeDiceSkin);
  const adsRemainingToday = Math.max(0, DAILY_REWARDED_AD_LIMIT - profile.adStats.watchedToday);
  const isFullScreenPlay = page === 'game' || page === 'online_wait';

  useEffect(() => {
    saveProfile(profile);
    configureFeedback(profile.soundEnabled, profile.hapticsEnabled, profile.musicEnabled);
    document.documentElement.dataset.colorScheme = profile.colorScheme;
    document.documentElement.dataset.reducedMotion = String(profile.reducedMotion);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', profile.colorScheme === 'dark' ? '#6b2468' : '#7f57d8');
    }
  }, [profile]);

  // Automatically sync every user's auto-created profile & game record to the server
  useEffect(() => {
    if (!isOnline) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/profile/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: profile.playerId,
          name: profile.name,
          stats: profile.stats,
        }),
      }).catch(() => {
        // Ignore transient offline sync errors
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [isOnline, profile.playerId, profile.name, profile.stats]);

  // Auto-save unfinished offline matches so leaving or reloading resumes from the exact spot
  useEffect(() => {
    if (!localGame || onlineRoom || pendingRollHandoff) return;
    if (localGame.status === 'playing') {
      const payload: SavedOfflineMatch = {
        game: localGame,
        matchAvatarSeed,
        undoStack: undoStack.slice(-8),
        savedAt: Date.now(),
      };
      saveOfflineMatch(payload);
      setSavedOffline(payload);
    } else if (localGame.status === 'finished') {
      clearOfflineMatch();
      setSavedOffline(null);
      setUndoStack([]);
    }
  }, [localGame, onlineRoom, pendingRollHandoff, matchAvatarSeed, undoStack]);

  useEffect(() => {
    initializeAdMob().catch(() => {});
  }, []);

  // Show AdMob banner strictly on non-gameplay Home screen; hide during matches
  useEffect(() => {
    if (page === 'home' && !showSplash) {
      showNativeBanner().catch(() => {});
    } else {
      hideNativeBanner().catch(() => {});
    }
  }, [page, showSplash]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const navigate = useCallback((target: Page) => {
    sfx.click();
    setWsError(null);
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
        setOpenRooms(Array.isArray(data.rooms) ? data.rooms : []);
      }
    } catch {
      // Offline gracefully
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    fetchOpenRooms();
  }, [fetchOpenRooms]);

  const clearLocalBotTimer = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const clearRollHandoff = useCallback(() => {
    if (handoffTimerRef.current !== null) {
      window.clearTimeout(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
    if (sfxDelayTimerRef.current !== null) {
      window.clearTimeout(sfxDelayTimerRef.current);
      sfxDelayTimerRef.current = null;
    }
    pendingRollHandoffRef.current = false;
    setPendingRollHandoff(false);
  }, []);

  const executeLocalRoll = useCallback(
    (baseState: LudoGameState, saveUndo: boolean) => {
      if (baseState.status !== 'playing' || baseState.phase !== 'roll') return;
      if (pendingRollHandoffRef.current) return;

      const roll = Math.floor(Math.random() * 6) + 1;
      const outcome = applyDiceRoll(baseState, roll);

      if (saveUndo) {
        setUndoStack((prev) => [...prev.slice(-7), baseState]);
      }

      // Always play the realistic dice roll sound right as the cube begins tumbling
      sfx.roll();

      if (outcome.event === 'no_move' || outcome.event === 'triple_six') {
        // Keep the dice on the rolling player so the full 950ms tumble & landed number are clearly visible
        clearRollHandoff();
        pendingRollHandoffRef.current = true;
        setPendingRollHandoff(true);

        const revealState: LudoGameState = {
          ...outcome.state,
          turnIndex: baseState.turnIndex,
          turnNumber: baseState.turnNumber,
          phase: 'move',
          movablePawnIds: [],
          turnStartedAt: Date.now(),
        };
        setLocalGame(revealState);

        sfxDelayTimerRef.current = window.setTimeout(() => {
          sfxDelayTimerRef.current = null;
          if (outcome.event === 'triple_six') sfx.tripleSix();
          else sfx.noMove();
        }, 930);

        handoffTimerRef.current = window.setTimeout(() => {
          handoffTimerRef.current = null;
          pendingRollHandoffRef.current = false;
          setPendingRollHandoff(false);
          setLocalGame({ ...outcome.state, turnStartedAt: Date.now() });
        }, 1520);
      } else {
        setLocalGame(outcome.state);
      }
    },
    [clearRollHandoff],
  );

  const executeLocalMove = useCallback(
    (baseState: LudoGameState, pawnId: number, saveUndo: boolean) => {
      if (baseState.status !== 'playing' || baseState.phase !== 'move') return;
      if (pendingRollHandoffRef.current) return;

      const outcome = applyPawnMove(baseState, pawnId);
      if (!outcome) return;

      if (saveUndo) {
        setUndoStack((prev) => [...prev.slice(-7), baseState]);
      }

      const moveInfo = outcome.state.lastMove;
      const steps = moveInfo
        ? moveInfo.fromStep === -1
          ? 1
          : Math.max(1, moveInfo.toStep - moveInfo.fromStep)
        : 1;
      const landMs = steps * 235;
      const handoffMs = landMs + 260;

      // Hold captured opponent pawns on their square until the moving pawn actually lands
      const capturedSet = new Set(outcome.captured.map((c) => `${c.color}-${c.pawnId}`));
      const movingPlayers =
        capturedSet.size > 0
          ? outcome.state.players.map((p) => {
              const prevSeat = baseState.players.find((bp) => bp.color === p.color);
              if (!prevSeat) return p;
              return {
                ...p,
                pawns: p.pawns.map((pawn) => {
                  const key = `${pawn.color}-${pawn.id}`;
                  if (!capturedSet.has(key)) return pawn;
                  const prevPawn = prevSeat.pawns.find((pp) => pp.id === pawn.id);
                  return prevPawn ? { ...pawn, step: prevPawn.step } : pawn;
                }),
              };
            })
          : outcome.state.players;

      clearRollHandoff();
      pendingRollHandoffRef.current = true;
      setPendingRollHandoff(true);

      // Start the first hop sound immediately; special arrival sounds play right on landing
      sfx.move();
      if (outcome.playerFinished || outcome.gameOver || outcome.captured.length > 0 || outcome.reachedHome) {
        sfxDelayTimerRef.current = window.setTimeout(() => {
          sfxDelayTimerRef.current = null;
          if (outcome.playerFinished || outcome.gameOver) sfx.win();
          else if (outcome.captured.length > 0) sfx.capture();
          else if (outcome.reachedHome) sfx.home();
        }, landMs);
      }

      const movingState: LudoGameState = {
        ...outcome.state,
        players: movingPlayers,
        status: 'playing',
        turnIndex: baseState.turnIndex,
        turnNumber: baseState.turnNumber,
        phase: 'move',
        movablePawnIds: [],
        turnStartedAt: Date.now(),
      };
      setLocalGame(movingState);

      handoffTimerRef.current = window.setTimeout(() => {
        handoffTimerRef.current = null;
        pendingRollHandoffRef.current = false;
        setPendingRollHandoff(false);
        setLocalGame({ ...outcome.state, turnStartedAt: Date.now() });
      }, handoffMs);
    },
    [clearRollHandoff],
  );

  useEffect(
    () => () => {
      clearLocalBotTimer();
      clearRollHandoff();
    },
    [clearLocalBotTimer, clearRollHandoff],
  );

  const ensureSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      const existing = wsRef.current;
      if (existing && existing.readyState === WebSocket.OPEN) {
        resolve(existing);
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      const originalOnOpen = ws.onopen;
      ws.addEventListener('open', () => {
        try {
          ws.send(JSON.stringify({ type: 'presence:hello', profileId: profile.playerId }));
        } catch {
          // Ignore
        }
      });
      void originalOnOpen;

      const onOpen = () => {
        ws.removeEventListener('error', onError);
        resolve(ws);
      };
      const onError = () => {
        ws.removeEventListener('open', onOpen);
        reject(new Error('Could not connect to multiplayer server.'));
      };

      ws.addEventListener('open', onOpen);
      ws.addEventListener('error', onError);

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:joined': {
            setWsError(null);
            setLocalGame(null);
            setOnlineRoom(msg.snapshot);
            saveOnlineSession({
              code: msg.snapshot.code,
              playerId: msg.playerId,
              token: msg.token,
            });
            rewardedGameRef.current = null;
            setLastMatchReward({ coins: 0, gems: 0, doubled: false });
            setPage(msg.snapshot.game.status === 'waiting' ? 'online_wait' : 'game');
            break;
          }
          case 'room:state': {
            setOnlineRoom(msg.snapshot);
            setPage((prev) => {
              if (prev !== 'online_wait' && prev !== 'game') return prev;
              return msg.snapshot.game.status === 'waiting' ? 'online_wait' : 'game';
            });
            break;
          }
          case 'room:error': {
            setWsError(msg.message);
            showToast(msg.message);
            break;
          }
          case 'room:left': {
            setOnlineRoom(null);
            saveOnlineSession(null);
            setPage('home');
            fetchOpenRooms();
            break;
          }
          case 'game:emote': {
            setActiveEmote(msg.emote);
            window.setTimeout(() => {
              setActiveEmote((prev) => (prev?.id === msg.emote.id ? null : prev));
            }, 2600);
            break;
          }
          case 'room:chat': {
            setRoomChatMessages((prev) => [...prev.slice(-39), msg.message]);
            setShowRoomChat((open) => {
              if (!open) setUnreadRoomChat(true);
              return open;
            });
            break;
          }
          case 'game:sound': {
            if (msg.kind === 'roll') sfx.roll();
            else if (msg.kind === 'capture') sfx.capture();
            else if (msg.kind === 'home') sfx.home();
            else if (msg.kind === 'triple_six') sfx.tripleSix();
            else if (msg.kind === 'no_move') sfx.noMove();
            else if (msg.kind === 'win') sfx.win();
            else sfx.move();
            break;
          }
          case 'chat:message': {
            const incoming = msg.message;
            const peer =
              incoming.fromProfileId === profile.playerId
                ? incoming.toProfileId
                : incoming.fromProfileId;
            setChatMessages((prev) => {
              const list = prev[peer] ?? [];
              if (list.some((m) => m.id === incoming.id)) return prev;
              return { ...prev, [peer]: [...list.slice(-59), incoming] };
            });
            if (incoming.fromProfileId !== profile.playerId) {
              showToast('New message from your Game Buddy!');
            }
            break;
          }
          case 'buddy:request_notify': {
            showToast(`${msg.fromName} sent you a Buddy request!`);
            break;
          }
          case 'buddy:challenge_notify': {
            setIncomingChallenge({ fromName: msg.fromName, roomCode: msg.roomCode });
            showToast(`${msg.fromName} challenged you to room ${msg.roomCode}!`);
            break;
          }
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
      };
    });
  }, [fetchOpenRooms, profile.playerId, showToast]);

  const fetchSocial = useCallback(async () => {
    try {
      const resp = await fetch(`/api/social?profileId=${encodeURIComponent(profile.playerId)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as SocialOverviewResponse;
      setSocialData(data);
    } catch {
      // Ignore transient network errors
    }
  }, [profile.playerId]);

  const fetchChatHistory = useCallback(
    async (peerId: string) => {
      try {
        const resp = await fetch(
          `/api/chat/${encodeURIComponent(peerId)}?profileId=${encodeURIComponent(profile.playerId)}`,
        );
        if (!resp.ok) return;
        const data = (await resp.json()) as { messages?: ChatMessageItem[] };
        if (Array.isArray(data.messages)) {
          setChatMessages((prev) => ({ ...prev, [peerId]: data.messages! }));
        }
      } catch {
        // Ignore transient errors
      }
    },
    [profile.playerId],
  );

  const fetchFriends = useCallback(async () => {
    setLoadingFriends(true);
    try {
      const resp = await fetch('/api/friends', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as FriendsApiResponse;
      setFriendsData(data);
      if (data.facebookConnected && data.currentUser) {
        const fbUser = data.currentUser;
        setProfile((prev) => {
          const sameFb =
            prev.facebook?.fbId === fbUser.fbId &&
            prev.facebook?.avatarUrl === fbUser.avatarUrl &&
            prev.authProvider === 'facebook';
          if (sameFb) return prev;
          return {
            ...prev,
            name: prev.name === 'Player 1' || !prev.name.trim() ? fbUser.name.slice(0, 18) : prev.name,
            avatarUrl: fbUser.avatarUrl ?? prev.avatarUrl,
            authProvider: 'facebook',
            facebook: {
              fbId: fbUser.fbId,
              name: fbUser.name.slice(0, 18),
              avatarUrl: fbUser.avatarUrl,
            },
          };
        });
      } else if (data.googleConnected && data.googleUser) {
        const gUser = data.googleUser;
        setProfile((prev) => {
          const sameGoogle =
            prev.google?.googleId === gUser.googleId &&
            prev.google?.avatarUrl === gUser.avatarUrl &&
            prev.authProvider === 'google';
          if (sameGoogle) return prev;
          return {
            ...prev,
            name: prev.name === 'Player 1' || !prev.name.trim() ? gUser.name.slice(0, 18) : prev.name,
            avatarUrl: gUser.avatarUrl ?? prev.avatarUrl,
            authProvider: 'google',
            google: {
              googleId: gUser.googleId,
              name: gUser.name.slice(0, 18),
              email: gUser.email,
              avatarUrl: gUser.avatarUrl,
            },
          };
        });
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingFriends(false);
    }
  }, []);

  // Load social/auth status on startup and refresh whenever visiting Friends page
  useEffect(() => {
    if (!isOnline) return;
    void fetchFriends();
    void fetchSocial();
  }, [isOnline, fetchFriends, fetchSocial]);

  useEffect(() => {
    if (page !== 'friends' || !isOnline) return;
    void fetchFriends();
    void fetchSocial();
    const timer = window.setInterval(() => {
      void fetchFriends();
      void fetchSocial();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [page, isOnline, fetchFriends, fetchSocial]);

  useEffect(() => {
    if (!activeChatPeerId || !isOnline) return;
    void fetchChatHistory(activeChatPeerId);
  }, [activeChatPeerId, isOnline, fetchChatHistory]);

  const sendWs = useCallback(
    async (payload: ClientMessage) => {
      try {
        const ws = await ensureSocket();
        ws.send(JSON.stringify(payload));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Network connection error.';
        setWsError(message);
        showToast(message);
      }
    },
    [ensureSocket, showToast],
  );

  // Automatic rejoin or ?room=CODE invite deep link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const saved = loadOnlineSession();

    if (saved && (!inviteCode || inviteCode === saved.code)) {
      sendWs({
        type: 'room:rejoin',
        code: saved.code,
        playerId: saved.playerId,
        token: saved.token,
      }).catch(() => {});
    } else if (inviteCode && inviteCode.length === 5) {
      sendWs({
        type: 'room:join',
        code: inviteCode,
        name: profile.name || 'Player',
      }).catch(() => {});
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Local AI Bot automatic turns
  useEffect(() => {
    clearLocalBotTimer();
    if (
      page !== 'game' ||
      onlineRoom ||
      !localGame ||
      localGame.status !== 'playing' ||
      pendingRollHandoff
    ) {
      return;
    }
    const active = localGame.players[localGame.turnIndex];
    if (!active || !active.isBot) return;

    if (localGame.phase === 'roll') {
      // Full pawn hop animation has already completed before handoff, so wait only a brief natural beat
      botTimerRef.current = window.setTimeout(() => {
        executeLocalRoll(localGame, false);
      }, 480);
    } else if (localGame.phase === 'move' && localGame.movablePawnIds.length > 0) {
      botTimerRef.current = window.setTimeout(() => {
        const pawnId = chooseBestBotMove(localGame, profile.aiDifficulty);
        executeLocalMove(localGame, pawnId, false);
      }, 1020);
    }
  }, [page, onlineRoom, localGame, pendingRollHandoff, profile.aiDifficulty, clearLocalBotTimer, executeLocalRoll, executeLocalMove]);

  // Persist stats, coins & match history once when a match ends
  useEffect(() => {
    if (!activeGame || activeGame.status !== 'finished') return;
    const key = onlineRoom
      ? `online-${onlineRoom.code}-${activeGame.turnNumber}`
      : `local-${activeGame.turnNumber}-${activeGame.winners.join('')}`;
    if (rewardedGameRef.current === key) return;
    rewardedGameRef.current = key;

    const mySeat = onlineRoom
      ? activeGame.players.find((p) => p.id === onlineRoom.yourPlayerId)
      : activeGame.players[0];

    const myRank = mySeat?.finishedRank ?? activeGame.players.length;
    const matchStake = onlineRoom && onlineRoom.stake > 0 ? onlineRoom.stake : 0;
    const prizes = calculateMatchPrizes(activeGame.players.length, matchStake, activeGame.variant);
    const baseReward =
      myRank === 1
        ? prizes.firstPrize
        : myRank === 2
          ? prizes.secondPrize
          : matchStake > 0
            ? 0
            : 40;
    const gemsEarned =
      myRank === 1 ? prizes.firstGems : myRank === 2 ? prizes.secondGems : 0;

    setLastMatchReward({ coins: baseReward, gems: gemsEarned, doubled: false });
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + baseReward,
      gems: prev.gems + gemsEarned,
      stats: {
        matchesPlayed: prev.stats.matchesPlayed + 1,
        wins: prev.stats.wins + (myRank === 1 ? 1 : 0),
        captures: prev.stats.captures + (mySeat?.captures ?? 0),
        sixesRolled: prev.stats.sixesRolled + (mySeat?.sixesRolled ?? 0),
      },
      matchHistory: [
        {
          id: `${Date.now()}`,
          date: todayKey(),
          mode: activeGame.mode,
          variant: activeGame.variant,
          rank: myRank,
          players: activeGame.players.length,
          captures: mySeat?.captures ?? 0,
          coinsEarned: baseReward,
          gemsEarned,
        },
        ...prev.matchHistory,
      ].slice(0, 15),
    }));
  }, [activeGame, onlineRoom]);

  const handleStartLocalMatch = (mode: 'ai' | 'local', playerNames: string[], variant: LudoVariant) => {
    sfx.click();
    clearLocalBotTimer();
    clearRollHandoff();
    setWsError(null);
    setOnlineRoom(null);
    setAutoPlayEnabled(false);
    setUndoStack([]);
    setSelectedStatsSeat(null);
    clearOfflineMatch();
    setSavedOffline(null);
    setMatchAvatarSeed(`match-${Date.now()}-${Math.floor(Math.random() * 9999)}`);
    rewardedGameRef.current = null;
    setLastMatchReward({ coins: 0, gems: 0, doubled: false });
    const colors = getColorsForPlayerCount(playerNames.length);
    const chosenLegend = getHumanPresetById(profile.avatarId);
    const localPlayerPhoto = profile.customPhotoDataUrl
      ? profile.customPhotoDataUrl
      : profile.avatarMode === 'legend' && chosenLegend
        ? chosenLegend.src
        : profile.avatarMode === 'emblem'
          ? null
          : profile.avatarUrl || null;
    const seats = colors.map((color, idx) => ({
      id: mode === 'ai' && idx > 0 ? `bot-${idx}` : `local-${idx}`,
      name: playerNames[idx] || `Player ${idx + 1}`,
      color,
      isBot: mode === 'ai' && idx > 0,
      ...(idx === 0 && localPlayerPhoto ? { avatarUrl: localPlayerPhoto } : {}),
      ...(idx === 0 ? { careerStats: profile.stats } : {}),
    }));
    setLocalGame(createInitialGameState(mode, seats, 0, variant));
    setPage('game');
  };

  const handleResumeSavedMatch = () => {
    if (!savedOffline) return;
    sfx.click();
    clearLocalBotTimer();
    clearRollHandoff();
    setWsError(null);
    setOnlineRoom(null);
    setAutoPlayEnabled(false);
    setSelectedStatsSeat(null);
    rewardedGameRef.current = null;
    setLastMatchReward({ coins: 0, gems: 0, doubled: false });
    setMatchAvatarSeed(savedOffline.matchAvatarSeed);
    setUndoStack(savedOffline.undoStack.slice(-8));
    setLocalGame(savedOffline.game);
    setPage('game');
  };

  const handleDiscardSavedMatch = () => {
    sfx.click();
    clearOfflineMatch();
    setSavedOffline(null);
    setUndoStack([]);
    showToast('Saved match cleared.');
  };

  const handleCreateOnline = (maxPlayers: number, stake: number, variant: LudoVariant) => {
    sfx.click();
    setWsError(null);
    if (stake > profile.coins) {
      showToast('Not enough coins for that stake.');
      return;
    }
    sendWs({
      type: 'room:create',
      name: profile.name.trim() || 'Player',
      maxPlayers,
      stake,
      variant,
      profileId: profile.playerId,
    });
  };

  const handleJoinOnline = (code: string) => {
    sfx.click();
    setWsError(null);
    sendWs({
      type: 'room:join',
      code,
      name: profile.name.trim() || 'Player',
      profileId: profile.playerId,
    });
  };

  const handleRoll = useCallback(() => {
    if (!activeGame || activeGame.status !== 'playing' || activeGame.phase !== 'roll') return;
    if (onlineRoom) {
      const active = onlineRoom.game.players[onlineRoom.game.turnIndex];
      if (!active || active.id !== onlineRoom.yourPlayerId) return;
      sendWs({ type: 'game:roll' });
      return;
    }
    if (pendingRollHandoffRef.current) return;
    const active = activeGame.players[activeGame.turnIndex];
    if (!active || active.isBot) return;

    executeLocalRoll(activeGame, true);
  }, [activeGame, onlineRoom, sendWs, executeLocalRoll]);

  const handleMovePawn = useCallback(
    (pawnId: number) => {
      if (!activeGame || activeGame.status !== 'playing' || activeGame.phase !== 'move') return;
      if (onlineRoom) {
        const active = onlineRoom.game.players[onlineRoom.game.turnIndex];
        if (!active || active.id !== onlineRoom.yourPlayerId) return;
        sendWs({ type: 'game:move', pawnId });
        return;
      }
      if (pendingRollHandoffRef.current) return;
      const active = activeGame.players[activeGame.turnIndex];
      if (!active || active.isBot) return;

      executeLocalMove(activeGame, pawnId, true);
    },
    [activeGame, onlineRoom, sendWs, executeLocalMove],
  );

  // Full AUTO play: automatically rolls and picks best move for the human player when toggled ON
  useEffect(() => {
    if (
      !autoPlayEnabled ||
      page !== 'game' ||
      pendingAd ||
      pendingRollHandoff ||
      !activeGame ||
      activeGame.status !== 'playing'
    ) {
      return;
    }
    const seat = activeGame.players[activeGame.turnIndex];
    if (!seat || seat.isBot) return;
    if (onlineRoom && seat.id !== onlineRoom.yourPlayerId) return;

    const autoDelayMs = activeGame.phase === 'roll' ? 460 : 1020;

    const timer = window.setTimeout(() => {
      if (activeGame.phase === 'roll') {
        handleRoll();
      } else if (activeGame.phase === 'move' && activeGame.movablePawnIds.length > 0) {
        handleMovePawn(chooseBestBotMove(activeGame, profile.aiDifficulty));
      }
    }, autoDelayMs);

    return () => window.clearTimeout(timer);
  }, [autoPlayEnabled, page, pendingAd, pendingRollHandoff, activeGame, onlineRoom, profile.aiDifficulty, handleRoll, handleMovePawn]);

  // Fast play: auto-move single forced token right after 3D die settles
  useEffect(() => {
    if (
      autoPlayEnabled ||
      !profile.autoMoveDefault ||
      page !== 'game' ||
      pendingRollHandoff ||
      !activeGame ||
      activeGame.status !== 'playing'
    ) {
      return;
    }
    if (activeGame.phase !== 'move' || activeGame.movablePawnIds.length !== 1) return;
    const seat = activeGame.players[activeGame.turnIndex];
    if (!seat || seat.isBot) return;
    if (onlineRoom && seat.id !== onlineRoom.yourPlayerId) return;

    const forcedPawnId = activeGame.movablePawnIds[0];
    const timer = window.setTimeout(() => {
      handleMovePawn(forcedPawnId);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoPlayEnabled, profile.autoMoveDefault, page, pendingRollHandoff, activeGame, onlineRoom, handleMovePawn]);

  // 15-second turn countdown timer (auto-plays if your turn times out)
  useEffect(() => {
    if (page !== 'game' || !activeGame || activeGame.status !== 'playing' || pendingRollHandoff) {
      if (!pendingRollHandoff) setTurnSecondsLeft(TURN_DURATION_SEC);
      return;
    }

    const activePlayer = activeGame.players[activeGame.turnIndex];
    const isMyTurn = onlineRoom
      ? Boolean(activePlayer && activePlayer.id === onlineRoom.yourPlayerId)
      : Boolean(activePlayer && !activePlayer.isBot);

    let fired = false;
    const tick = () => {
      const elapsed = Math.floor((Date.now() - (activeGame.turnStartedAt || Date.now())) / 1000);
      const remaining = Math.max(0, TURN_DURATION_SEC - elapsed);
      setTurnSecondsLeft(remaining);

      if (remaining === 0 && isMyTurn && !fired && !pendingAd) {
        fired = true;
        if (activeGame.phase === 'roll') {
          handleRoll();
        } else if (activeGame.phase === 'move' && activeGame.movablePawnIds.length > 0) {
          handleMovePawn(chooseBestBotMove(activeGame));
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [page, activeGame, onlineRoom, pendingAd, handleRoll, handleMovePawn]);

  // Desktop Space shortcut to roll
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || page !== 'game' || pendingAd) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (activeGame?.phase === 'roll') {
        e.preventDefault();
        handleRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, pendingAd, activeGame?.phase, handleRoll]);

  const handleUseRerollToken = () => {
    if (!localGame || onlineRoom || profile.rerollTokens <= 0) return;
    sfx.coin();
    setProfile((prev) => ({ ...prev, rerollTokens: Math.max(0, prev.rerollTokens - 1) }));
    setLocalGame(resetTurnForReroll(localGame));
    showToast('Used 1 Lucky Re-roll token!');
  };

  const handleClaimDailyBonus = () => {
    if (!canClaimDailyBonus(profile)) return;
    const day = getNextStreakDay(profile);
    const amount = DAILY_BONUS_REWARDS[day - 1] ?? 50;
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + amount,
      dailyBonus: {
        lastClaimDate: todayKey(),
        streakDay: day,
      },
    }));
    showToast(`Day ${day} Bonus claimed! +${amount} coins`);
  };

  const triggerRewardedAd = async (request: AdRewardRequest) => {
    if (adsRemainingToday <= 0) {
      showToast('Daily rewarded ad limit reached. Come back tomorrow!');
      return;
    }
    const nativeResult = await showNativeRewardedAd();
    if (nativeResult === 'granted') {
      completeAdReward(request);
    } else if (nativeResult === 'cancelled') {
      showToast('Ad closed before finishing — no reward granted.');
    } else {
      setPendingAd(request);
    }
  };

  const completeAdReward = (request: AdRewardRequest) => {
    setPendingAd(null);
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + request.coinsAwarded,
      gems: prev.gems + (request.gemsAwarded ?? 0),
      rerollTokens: prev.rerollTokens + request.rerollTokensAwarded,
      adStats: {
        ...prev.adStats,
        watchedToday: prev.adStats.watchedToday + 1,
        totalWatched: prev.adStats.totalWatched + 1,
      },
    }));

    if (request.reason === 'double_win') {
      setLastMatchReward((prev) => ({ ...prev, doubled: true }));
      showToast(`2× Reward claimed! +${request.coinsAwarded} coins`);
    } else if (request.reason === 'reroll_token' && localGame && !onlineRoom && page === 'game') {
      setLocalGame(resetTurnForReroll(localGame));
      showToast('Lucky Re-roll unlocked — roll again!');
    } else {
      showToast(`Claimed ${request.rewardLabel}!`);
    }
  };

  const handleUndoOffline = () => {
    if (!localGame || onlineRoom) return;
    if (undoStack.length === 0) {
      showToast('Make a roll or move first to use Undo.');
      return;
    }
    if (profile.gems < UNDO_GEM_COST) {
      showToast(`Need ${UNDO_GEM_COST} Gems to Undo — watch an optional video for +5 Gems!`);
      triggerRewardedAd({
        reason: 'free_gems',
        title: 'Earn +5 Gems for Undo',
        rewardLabel: '+5 Gems',
        coinsAwarded: 0,
        gemsAwarded: 5,
        rerollTokensAwarded: 0,
      });
      return;
    }
    clearRollHandoff();
    const prevSnapshot = undoStack[undoStack.length - 1];
    setAutoPlayEnabled(false);
    setUndoStack((prev) => prev.slice(0, -1));
    setProfile((prev) => ({
      ...prev,
      gems: Math.max(0, prev.gems - UNDO_GEM_COST),
    }));
    sfx.click();
    setLocalGame(prevSnapshot);
    showToast(`Undo used (-${UNDO_GEM_COST} Gems)`);
  };

  const handleSendBoardEmote = (text: string) => {
    sfx.click();
    setShowEmotePicker(false);
    if (onlineRoom) {
      void sendWs({ type: 'game:emote', text });
      return;
    }
    if (!activeGame) return;
    const sender = activeGame.players[activeGame.turnIndex] ?? activeGame.players[0];
    if (!sender) return;
    const localEmote: RoomEmote = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: sender.color,
      playerName: sender.name,
      text,
      timestamp: Date.now(),
    };
    setActiveEmote(localEmote);
    window.setTimeout(() => {
      setActiveEmote((prev) => (prev?.id === localEmote.id ? null : prev));
    }, 2600);
  };

  const handleSendRoomChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = roomChatDraft.trim();
    if (!text) return;
    setRoomChatDraft('');
    if (onlineRoom) {
      void sendWs({ type: 'room:chat', text });
      return;
    }
    const localSender = activeGame?.players[0];
    const msg: RoomChatMessage = {
      id: `lchat-${Date.now()}`,
      color: localSender?.color ?? 'red',
      playerName: profile.name || localSender?.name || 'You',
      text: text.slice(0, 160),
      timestamp: Date.now(),
    };
    setRoomChatMessages((prev) => [...prev.slice(-39), msg]);
  };

  const handleBackToHome = () => {
    const finishedMatch = activeGame?.status === 'finished';
    clearLocalBotTimer();
    clearRollHandoff();
    setAutoPlayEnabled(false);
    setSelectedStatsSeat(null);
    if (onlineRoom) {
      sendWs({ type: 'room:leave' });
    } else {
      // Unfinished offline match remains auto-saved in localStorage so Resume brings it right back
      setLocalGame(null);
      setPage('home');
      fetchOpenRooms();
    }
    if (finishedMatch) {
      showNativeInterstitialAfterMatch().catch(() => {});
    }
  };

  const handleRematch = () => {
    sfx.click();
    clearLocalBotTimer();
    clearRollHandoff();
    rewardedGameRef.current = null;
    setSelectedStatsSeat(null);
    setAutoPlayEnabled(false);
    setLastMatchReward({ coins: 0, gems: 0, doubled: false });
    if (onlineRoom) {
      sendWs({ type: 'room:rematch' });
    } else if (localGame) {
      setUndoStack([]);
      clearOfflineMatch();
      setSavedOffline(null);
      setLocalGame(
        createInitialGameState(
          localGame.mode,
          localGame.players.map((p) => ({
            id: p.id,
            name: p.name,
            color: p.color,
            isBot: p.isBot,
          })),
          0,
          localGame.variant,
        ),
      );
      showToast('Match restarted!');
    }
  };

  const handleBuyTheme = (id: BoardThemeId, price: number) => {
    if (profile.coins < price) return;
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins - price,
      unlockedThemes: prev.unlockedThemes.includes(id)
        ? prev.unlockedThemes
        : [...prev.unlockedThemes, id],
      activeTheme: id,
    }));
    showToast('Theme unlocked and equipped!');
  };

  const handleBuyDiceSkin = (id: DiceSkinId, priceGems: number) => {
    if (profile.gems < priceGems) return;
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      gems: prev.gems - priceGems,
      unlockedDiceSkins: prev.unlockedDiceSkins.includes(id)
        ? prev.unlockedDiceSkins
        : [...prev.unlockedDiceSkins, id],
      activeDiceSkin: id,
    }));
    showToast('3D Dice skin unlocked and equipped!');
  };

  const handleBuyRerollPack = (tokens: number, price: number) => {
    if (profile.coins < price) return;
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins - price,
      rerollTokens: prev.rerollTokens + tokens,
    }));
    showToast(`Purchased +${tokens} Lucky Re-roll token${tokens > 1 ? 's' : ''}!`);
  };

  const handleBuyAvatar = (id: string, currency: 'coins' | 'gems', price: number) => {
    if (currency === 'gems' ? profile.gems < price : profile.coins < price) {
      showToast(currency === 'gems' ? 'Not enough gems!' : 'Not enough coins!');
      return;
    }
    sfx.coin();
    setProfile((prev) => ({
      ...prev,
      coins: currency === 'coins' ? prev.coins - price : prev.coins,
      gems: currency === 'gems' ? prev.gems - price : prev.gems,
      unlockedAvatars: prev.unlockedAvatars.includes(id)
        ? prev.unlockedAvatars
        : [...prev.unlockedAvatars, id],
      avatarId: id,
      avatarMode: 'legend',
      customPhotoDataUrl: null,
    }));
    showToast('Avatar unlocked and equipped!');
  };

  const handleSelectShopAvatar = (id: string) => {
    sfx.click();
    setProfile((prev) => ({
      ...prev,
      avatarId: id,
      avatarMode: 'legend',
      customPhotoDataUrl: null,
    }));
    showToast('Avatar equipped!');
  };

  const activeSeat = activeGame ? activeGame.players[activeGame.turnIndex] : null;
  const isYourOnlineTurn = onlineRoom
    ? Boolean(activeSeat && activeSeat.id === onlineRoom.yourPlayerId)
    : true;
  const canRoll = Boolean(
    activeGame &&
      activeGame.status === 'playing' &&
      activeGame.phase === 'roll' &&
      !pendingRollHandoff &&
      activeSeat &&
      !activeSeat.isBot &&
      isYourOnlineTurn,
  );

  const activeNavId: 'shop' | 'friends' | 'home' | 'clubs' | 'profile' | 'settings' =
    page === 'setup_ai' || page === 'setup_local' || page === 'online'
      ? 'home'
      : page === 'privacy' || page === 'about'
        ? 'settings'
        : page === 'game' || page === 'online_wait'
          ? 'home'
          : page;

  const avatar = getAvatarById(profile.avatarId);
  const AvatarIcon = avatar.icon;
  const activeLegendPreset = getHumanPresetById(profile.avatarId);
  const headerAvatarFrameClass =
    !profile.customPhotoDataUrl && profile.avatarMode === 'legend' && activeLegendPreset
      ? getAvatarFrameClass(activeLegendPreset.animation)
      : '';
  const headerProfilePhoto = profile.customPhotoDataUrl
    ? profile.customPhotoDataUrl
    : profile.avatarMode === 'legend' && activeLegendPreset
      ? activeLegendPreset.src
      : profile.avatarMode === 'emblem'
        ? null
        : profile.avatarUrl || null;
  const totalXp = profile.stats.wins * 120 + profile.stats.matchesPlayed * 35 + profile.stats.captures * 15;
  const playerLevel = 1 + Math.floor(totalXp / 300);
  const levelProgressXp = totalXp % 300;

  return (
    <div className={`min-h-dvh ${activeTheme.tableClass} text-white transition-colors duration-300`}>
      {/* Global hub top bar (hidden during live match so the board arena gets the exact clean full-screen layout) */}
      {page !== 'game' && (
      <header className="sticky top-0 z-30 border-b border-white/25 bg-white/10 backdrop-blur-2xl backdrop-saturate-180 pt-safe">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          {/* Left: Circular Player Avatar Medallion + Star Level Chip */}
          <button
            type="button"
            onClick={() => (isFullScreenPlay ? handleBackToHome() : navigate('profile'))}
            aria-label={isFullScreenPlay ? 'Back to Home' : 'Open Player Profile'}
            className="group relative flex shrink-0 cursor-pointer items-center gap-2 pr-1"
          >
            <div
              className={`relative flex h-11 w-11 items-center justify-center rounded-full p-[2px] shadow-[0_6px_18px_rgba(24,14,58,0.34)] transition group-hover:scale-105 ${
                headerAvatarFrameClass ? headerAvatarFrameClass : 'ring-2 ring-amber-300/90'
              }`}
            >
              <div
                className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full text-white shadow-inner ${
                  headerAvatarFrameClass ? 'avatar-sheen ring-1 ring-white/50' : ''
                }`}
                style={{ background: avatar.bg }}
              >
                {headerProfilePhoto ? (
                  <img
                    src={headerProfilePhoto}
                    alt={profile.name || 'Player'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <AvatarIcon className="h-5 w-5 drop-shadow-sm" />
                )}
              </div>
              <span className="absolute -bottom-1.5 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/60 bg-[#3a1f6e]/90 px-1.5 py-[1px] font-mono-num text-[9px] font-bold text-amber-200 shadow-sm whitespace-nowrap">
                <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                {playerLevel}
              </span>
            </div>
            <div className="hidden min-w-0 flex-col items-start text-left sm:flex">
              <span className="max-w-[110px] truncate text-xs font-bold leading-tight text-white drop-shadow-sm">
                {profile.name || 'Player'}
              </span>
              <span className="font-mono-num text-[10px] leading-tight text-white/75">
                {levelProgressXp}/300 XP
              </span>
            </div>
          </button>

          {/* Center: Desktop Multi-Page Glass Segmented Nav */}
          <nav className="hidden items-center gap-1 rounded-2xl border border-white/25 bg-white/12 p-1 backdrop-blur-xl md:flex">
            {NAV_ITEMS.map(({ id, label }) => {
              const isCurrent = activeNavId === id && !isFullScreenPlay;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => (isFullScreenPlay ? handleBackToHome() : navigate(id))}
                  className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-white/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]'
                      : 'text-white/75 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Right: Currency Pills (Re-roll Tokens, Coins, Gems) + Settings Gear */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            {/* Re-roll Tokens pill */}
            <button
              type="button"
              onClick={() => navigate('shop')}
              aria-label="Re-roll tokens"
              className="ios-glass flex h-8 cursor-pointer items-center gap-1 rounded-full pl-1 pr-2 text-[11px] font-bold text-white transition hover:bg-white/30 active:scale-95 whitespace-nowrap shrink-0 sm:h-9 sm:gap-1.5 sm:pl-1.5 sm:pr-2.5 sm:text-xs"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-white shadow-inner">
                <RefreshCw className="h-3 w-3" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 ring-1 ring-white">
                  <Plus className="h-2 w-2 stroke-[3]" />
                </span>
              </span>
              <span className="font-mono-num">{profile.rerollTokens}</span>
            </button>

            {/* Coins pill */}
            <button
              type="button"
              onClick={() => navigate('shop')}
              aria-label="Coins balance — open shop"
              className="ios-glass flex h-8 cursor-pointer items-center gap-1 rounded-full pl-1 pr-2 text-[11px] font-bold text-amber-100 transition hover:bg-white/30 active:scale-95 whitespace-nowrap shrink-0 sm:h-9 sm:gap-1.5 sm:pl-1.5 sm:pr-2.5 sm:text-xs"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-inner">
                <Coins className="h-3.5 w-3.5" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 ring-1 ring-white">
                  <Plus className="h-2 w-2 stroke-[3]" />
                </span>
              </span>
              <span className="font-mono-num">{formatCompactCount(profile.coins)}</span>
            </button>

            {/* Gems pill */}
            <button
              type="button"
              onClick={() => navigate('shop')}
              aria-label="Gems balance — open shop"
              className="ios-glass flex h-8 cursor-pointer items-center gap-1 rounded-full pl-1 pr-2 text-[11px] font-bold text-emerald-100 transition hover:bg-white/30 active:scale-95 whitespace-nowrap shrink-0 sm:h-9 sm:gap-1.5 sm:pl-1.5 sm:pr-2.5 sm:text-xs"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 to-teal-500 text-white shadow-inner">
                <Gem className="h-3.5 w-3.5" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 ring-1 ring-white">
                  <Plus className="h-2 w-2 stroke-[3]" />
                </span>
              </span>
              <span className="font-mono-num">{profile.gems}</span>
            </button>

            {/* Settings Gear Button */}
            <button
              type="button"
              onClick={() => (isFullScreenPlay ? handleBackToHome() : navigate('settings'))}
              aria-label="Settings"
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition active:scale-95 ${
                activeNavId === 'settings' && !isFullScreenPlay
                  ? 'ios-glass-gold text-white'
                  : 'ios-glass text-white hover:bg-white/35'
              }`}
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Main Routed Pages */}
      <main>
        {page === 'home' && (
          <>
            <HomePage
              profile={profile}
              theme={activeTheme}
              adsRemainingToday={adsRemainingToday}
              savedMatch={
                savedOffline
                  ? {
                      variant: savedOffline.game.variant,
                      mode: savedOffline.game.mode === 'ai' ? 'ai' : 'local',
                      turnNumber: savedOffline.game.turnNumber,
                      playerCount: savedOffline.game.players.length,
                    }
                  : null
              }
              onResumeMatch={handleResumeSavedMatch}
              onDiscardSavedMatch={handleDiscardSavedMatch}
              onSelectMode={(mode, variant) => {
                setOnlineInitialVariant(variant ?? 'classic');
                if (mode === 'online') navigate('online');
                else if (mode === 'friends') navigate('friends');
                else if (mode === 'ai') navigate('setup_ai');
                else navigate('setup_local');
              }}
              onQuickStartMatch={(playerCount) =>
                handleStartLocalMatch(
                  'local',
                  playerCount === 2
                    ? [profile.name || 'Player 1', 'Player 2']
                    : [profile.name || 'Player 1', 'Player 2', 'Player 3', 'Player 4'],
                  playerCount === 2 ? 'quick' : 'classic',
                )
              }
              onClaimDailyBonus={handleClaimDailyBonus}
              onWatchAdForCoins={() =>
                triggerRewardedAd({
                  reason: 'free_coins',
                  title: 'Free Coins Reward',
                  rewardLabel: '+150 Coins',
                  coinsAwarded: 150,
                  rerollTokensAwarded: 0,
                })
              }
              onWatchAdForGems={() =>
                triggerRewardedAd({
                  reason: 'free_gems',
                  title: 'Free Gems Reward',
                  rewardLabel: '+5 Gems',
                  coinsAwarded: 0,
                  gemsAwarded: 5,
                  rerollTokensAwarded: 0,
                })
              }
              onOpenShop={() => navigate('shop')}
              onOpenProfile={() => navigate('profile')}
            />
            {/* Non-gameplay AdMob Banner slot (never displayed during matches) */}
            <div className="mx-auto max-w-2xl px-3 pb-28 pt-2 sm:px-5 lg:pb-8">
              <div className="ios-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-[11px] text-white/80">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-300/25 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-100 ring-1 ring-amber-200/40">
                    TEST AD
                  </span>
                  <span>Google AdMob Banner slot ({getAdMobConfig().bannerUnitId.split('/').pop()})</span>
                </div>
                <div className="flex items-center gap-3 font-medium">
                  <button
                    type="button"
                    onClick={() => navigate('privacy')}
                    className="cursor-pointer hover:text-white"
                  >
                    Privacy
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('about')}
                    className="cursor-pointer hover:text-white"
                  >
                    About
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {(page === 'online' || page === 'friends') && (
          <OnlineHubPage
            initialTab={page}
            initialVariant={onlineInitialVariant}
            profileId={profile.playerId}
            playerName={profile.name}
            authProvider={profile.authProvider ?? 'guest'}
            coins={profile.coins}
            openRooms={openRooms}
            loadingRooms={loadingRooms}
            wsError={wsError}
            friendsData={friendsData}
            loadingFriends={loadingFriends}
            socialData={socialData}
            chatMessages={chatMessages}
            activeChatPeerId={activeChatPeerId}
            onSelectChatPeer={(peerId) => setActiveChatPeerId(peerId)}
            onSendChat={(toProfileId, text) => {
              void sendWs({ type: 'chat:send', toProfileId, text });
            }}
            onRefreshFriends={() => {
              void fetchFriends();
            }}
            onRefreshSocial={() => {
              void fetchSocial();
            }}
            onFacebookConnected={() => {
              showToast('Facebook connected! Profile photo synced.');
              void fetchFriends();
            }}
            onFacebookDisconnected={() => {
              setProfile((prev) => ({
                ...prev,
                avatarUrl: prev.google?.avatarUrl ?? null,
                facebook: null,
                authProvider: prev.google ? 'google' : 'guest',
              }));
              setFriendsData((prev) =>
                prev
                  ? {
                      ...prev,
                      facebookConnected: false,
                      currentUser: null,
                      onlineFriends: [],
                      allFriends: [],
                    }
                  : null,
              );
              showToast('Facebook disconnected.');
            }}
            onGoogleConnected={() => {
              showToast('Google connected! Profile photo synced.');
              void fetchFriends();
            }}
            onGoogleDisconnected={() => {
              setProfile((prev) => ({
                ...prev,
                avatarUrl: prev.facebook?.avatarUrl ?? null,
                google: null,
                authProvider: prev.facebook ? 'facebook' : 'guest',
              }));
              setFriendsData((prev) =>
                prev
                  ? {
                      ...prev,
                      googleConnected: false,
                      googleUser: null,
                    }
                  : null,
              );
              showToast('Google disconnected.');
            }}
            onPlayAsGuest={() => {
              setProfile((prev) => ({ ...prev, authProvider: 'guest' }));
              showToast(`Playing as Guest (${profile.name || 'Player'}).`);
            }}
            onChallengeBuddy={(buddy: BuddySummary) => {
              if (onlineRoom?.code) {
                void sendWs({
                  type: 'buddy:challenge',
                  toProfileId: buddy.profileId,
                  roomCode: onlineRoom.code,
                });
                showToast(`Challenge sent to ${buddy.name}!`);
              } else {
                handleCreateOnline(2, 0, 'classic');
                showToast(`Created a table! Share the room code with ${buddy.name}.`);
              }
            }}
            onNameChange={(name) => setProfile((prev) => ({ ...prev, name }))}
            onCreateRoom={handleCreateOnline}
            onJoinRoom={handleJoinOnline}
            onRefreshRooms={fetchOpenRooms}
            onOpenRoomsPage={() => navigate('online')}
            onToast={showToast}
            onBack={() => navigate(page === 'online' ? 'friends' : 'home')}
          />
        )}

        {page === 'clubs' && (
          <ClubsPage
            profileId={profile.playerId}
            playerName={profile.name}
            onOpenShop={() => navigate('shop')}
            onOpenOnline={(variant) => {
              setOnlineInitialVariant(variant ?? 'classic');
              navigate('online');
            }}
            onCreateTable={handleCreateOnline}
            onToast={showToast}
          />
        )}

        {(page === 'setup_ai' || page === 'setup_local') && (
          <LocalSetupPage
            mode={page === 'setup_ai' ? 'ai' : 'local'}
            defaultPlayerName={profile.name}
            aiDifficulty={profile.aiDifficulty}
            onChangeDifficulty={(aiDifficulty) =>
              setProfile((prev) => ({ ...prev, aiDifficulty }))
            }
            theme={activeTheme}
            autoMoveDefault={profile.autoMoveDefault}
            onToggleAutoMove={() =>
              setProfile((prev) => ({ ...prev, autoMoveDefault: !prev.autoMoveDefault }))
            }
            onStartMatch={handleStartLocalMatch}
            onBack={() => navigate('home')}
          />
        )}

        {page === 'shop' && (
          <ShopPage
            initialTab={shopInitialTab}
            coins={profile.coins}
            gems={profile.gems}
            rerollTokens={profile.rerollTokens}
            unlockedThemes={profile.unlockedThemes}
            activeTheme={profile.activeTheme}
            unlockedDiceSkins={profile.unlockedDiceSkins}
            activeDiceSkin={profile.activeDiceSkin}
            unlockedAvatars={profile.unlockedAvatars}
            activeAvatarId={profile.avatarId}
            activeAvatarMode={profile.avatarMode}
            hasCustomPhoto={Boolean(profile.customPhotoDataUrl)}
            adsWatchedToday={profile.adStats.watchedToday}
            onSelectTheme={(id) => {
              sfx.click();
              setProfile((prev) => ({ ...prev, activeTheme: id }));
              showToast('Board theme equipped!');
            }}
            onBuyTheme={handleBuyTheme}
            onSelectDiceSkin={(id) => {
              sfx.click();
              setProfile((prev) => ({ ...prev, activeDiceSkin: id }));
              showToast('3D Dice skin equipped!');
            }}
            onBuyDiceSkin={handleBuyDiceSkin}
            onSelectAvatar={handleSelectShopAvatar}
            onBuyAvatar={handleBuyAvatar}
            onBuyRerollPack={handleBuyRerollPack}
            onWatchAdForCoins={() =>
              triggerRewardedAd({
                reason: 'free_coins',
                title: 'Free Coins Reward',
                rewardLabel: '+150 Coins',
                coinsAwarded: 150,
                rerollTokensAwarded: 0,
              })
            }
            onWatchAdForGems={() =>
              triggerRewardedAd({
                reason: 'free_gems',
                title: 'Free Gems Reward',
                rewardLabel: '+5 Gems',
                coinsAwarded: 0,
                gemsAwarded: 5,
                rerollTokensAwarded: 0,
              })
            }
            onWatchAdForReroll={() =>
              triggerRewardedAd({
                reason: 'reroll_token',
                title: 'Free Re-roll Token',
                rewardLabel: '+1 Re-roll Token',
                coinsAwarded: 0,
                rerollTokensAwarded: 1,
              })
            }
          />
        )}

        {page === 'profile' && (
          <ProfilePage
            profile={profile}
            onUpdateName={(name) => setProfile((prev) => ({ ...prev, name }))}
            onSelectAvatar={(avatarId) => {
              sfx.click();
              setProfile((prev) => ({
                ...prev,
                avatarId,
                customPhotoDataUrl: null,
                avatarMode: 'emblem',
              }));
              showToast('Avatar icon updated!');
            }}
            onSelectLegend={(legendId) => {
              sfx.click();
              setProfile((prev) => ({
                ...prev,
                avatarId: legendId,
                customPhotoDataUrl: null,
                avatarMode: 'legend',
              }));
              showToast('Avatar selected!');
            }}
            onOpenShopAvatars={() => {
              setShopInitialTab('avatars');
              navigate('shop');
            }}
            onUseFacebookPhoto={() => {
              sfx.click();
              setProfile((prev) => ({
                ...prev,
                customPhotoDataUrl: null,
                avatarMode: 'photo',
              }));
              showToast('Switched back to Facebook photo.');
            }}
            onUploadPhoto={(customPhotoDataUrl) => {
              sfx.click();
              setProfile((prev) => ({
                ...prev,
                customPhotoDataUrl,
                avatarMode: 'photo',
              }));
              showToast('Profile photo updated!');
            }}
            onRemovePhoto={() => {
              sfx.click();
              setProfile((prev) => ({
                ...prev,
                customPhotoDataUrl: null,
                avatarMode: prev.avatarUrl ? 'photo' : 'emblem',
              }));
              showToast('Profile photo removed.');
            }}
            onClaimDailyBonus={handleClaimDailyBonus}
          />
        )}

        {page === 'settings' && (
          <SettingsPage
            profile={profile}
            onToggleSound={() =>
              setProfile((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            onToggleMusic={() =>
              setProfile((prev) => ({ ...prev, musicEnabled: !prev.musicEnabled }))
            }
            onToggleHaptics={() =>
              setProfile((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }))
            }
            onToggleAutoMove={() =>
              setProfile((prev) => ({ ...prev, autoMoveDefault: !prev.autoMoveDefault }))
            }
            onToggleColorScheme={() =>
              setProfile((prev) => ({
                ...prev,
                colorScheme: prev.colorScheme === 'light' ? 'dark' : 'light',
              }))
            }
            onToggleReducedMotion={() =>
              setProfile((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion }))
            }
            onReplayOnboarding={() => setShowOnboarding(true)}
            onOpenPrivacy={() => navigate('privacy')}
            onOpenAbout={() => navigate('about')}
            onTriggerTestAd={() =>
              triggerRewardedAd({
                reason: 'free_coins',
                title: 'AdMob Test Reward',
                rewardLabel: '+150 Coins',
                coinsAwarded: 150,
                rerollTokensAwarded: 0,
              })
            }
          />
        )}

        {page === 'privacy' && (
          <PrivacyPolicyPage onBack={() => navigate('settings')} />
        )}

        {page === 'about' && (
          <AboutPage
            onBack={() => navigate('settings')}
            onOpenPrivacy={() => navigate('privacy')}
          />
        )}

        {page === 'online_wait' && onlineRoom && (
          <OnlineRoomLobby
            room={onlineRoom}
            onAddBot={() => sendWs({ type: 'room:add_bot' })}
            onRemoveBot={(playerId) => sendWs({ type: 'room:remove_bot', playerId })}
            onToggleReady={() => sendWs({ type: 'room:toggle_ready' })}
            onStartGame={() => sendWs({ type: 'room:start' })}
            onLeave={handleBackToHome}
          />
        )}

        {page === 'game' && activeGame && activeSeat && (() => {
          const goalCount = getVariantGoalCount(activeGame.variant);

          // Always orient the board so Player 1 (or your online seat) sits at the bottom-left corner
          const bottomLeftColor = onlineRoom?.yourColor ?? activeGame.players[0]?.color ?? 'red';
          const ORIENTATION: Record<
            'red' | 'green' | 'yellow' | 'blue',
            {
              rotationDeg: 0 | 90 | 180 | 270;
              tl: 'red' | 'green' | 'yellow' | 'blue';
              tr: 'red' | 'green' | 'yellow' | 'blue';
              bl: 'red' | 'green' | 'yellow' | 'blue';
              br: 'red' | 'green' | 'yellow' | 'blue';
            }
          > = {
            blue: { rotationDeg: 0, tl: 'red', tr: 'green', bl: 'blue', br: 'yellow' },
            red: { rotationDeg: 270, tl: 'green', tr: 'yellow', bl: 'red', br: 'blue' },
            green: { rotationDeg: 180, tl: 'yellow', tr: 'blue', bl: 'green', br: 'red' },
            yellow: { rotationDeg: 90, tl: 'blue', tr: 'red', bl: 'yellow', br: 'green' },
          };
          const layout = ORIENTATION[bottomLeftColor];

          const renderSeat = (
            color: 'red' | 'green' | 'blue' | 'yellow',
            align: 'left' | 'right',
            position: 'top' | 'bottom',
            isBottomLeftPlayer = false,
          ) => {
            const seat = activeGame.players.find((p) => p.color === color) ?? null;
            const seatIdx = activeGame.players.findIndex((p) => p.color === color);
            const avatarSeed = onlineRoom ? `room-${onlineRoom.code}` : matchAvatarSeed;
            const seatAvatarIndex = seatIdx >= 0 ? pickHumanAvatarIndex(avatarSeed, seatIdx) : undefined;
            const isSeatActive = Boolean(
              seat && activeSeat.color === seat.color && activeGame.status === 'playing',
            );
            const isYouSeat = Boolean(
              seat && (onlineRoom ? seat.id === onlineRoom.yourPlayerId : seatIdx === 0),
            );
            const showAuto = isBottomLeftPlayer && Boolean(seat && !seat.isBot);
            return (
              <CornerPlayerPod
                seat={seat}
                variant={activeGame.variant}
                isActive={isSeatActive}
                isYou={Boolean(onlineRoom && isYouSeat)}
                turnSecondsLeft={turnSecondsLeft}
                turnDurationSec={TURN_DURATION_SEC}
                align={align}
                position={position}
                diceValue={activeGame.diceValue}
                diceRollId={activeGame.lastRollId}
                lastRollColor={activeGame.lastRollColor}
                diceSkin={activeDiceSkin}
                canRoll={canRoll && isSeatActive}
                isWaitingForMove={activeGame.phase === 'move'}
                onRoll={handleRoll}
                showAutoToggle={showAuto}
                autoActive={autoPlayEnabled}
                onToggleAuto={() => {
                  sfx.click();
                  setAutoPlayEnabled((prev) => !prev);
                }}
                showUndo={!onlineRoom && isSeatActive && !seat?.isBot}
                undoAvailable={undoStack.length > 0}
                undoCostGems={UNDO_GEM_COST}
                gemsBalance={profile.gems}
                onUndo={handleUndoOffline}
                onAvatarClick={
                  seat && seatAvatarIndex !== undefined
                    ? () => {
                        sfx.click();
                        setSelectedStatsSeat({
                          seat,
                          avatarIndex: seatAvatarIndex,
                          isYou: isYouSeat,
                        });
                      }
                    : undefined
                }
                avatarIndex={seatAvatarIndex}
              />
            );
          };

          return (
            <div className="pt-safe pb-safe mx-auto flex min-h-screen w-full max-w-[540px] flex-col justify-between gap-2 px-2.5 py-2 sm:px-4 sm:py-3">
              {/* Compact Top Game Utility Bar with Rules/Menu & WIN Prize popovers */}
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWinPrizePopover(false);
                      setShowGameMenuPopover((v) => !v);
                    }}
                    aria-label="Match menu and rules"
                    className="ios-glass flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition hover:bg-white/30 active:scale-95"
                  >
                    <List className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                    }
                    aria-label={profile.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                    className="ios-glass flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition hover:bg-white/30 active:scale-95"
                  >
                    {profile.soundEnabled ? (
                      <Volume2 className="h-[18px] w-[18px]" />
                    ) : (
                      <VolumeX className="h-[18px] w-[18px] text-white/50" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((prev) => {
                        const nextIdx =
                          (prev.unlockedThemes.indexOf(prev.activeTheme) + 1) %
                          prev.unlockedThemes.length;
                        return { ...prev, activeTheme: prev.unlockedThemes[nextIdx] };
                      })
                    }
                    aria-label="Cycle board theme"
                    className="ios-glass flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition hover:bg-white/30 active:scale-95"
                  >
                    <Palette className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGameMenuPopover(false);
                      setShowSpectatorPopover(false);
                      setShowGemPopover(false);
                      setShowWinPrizePopover((v) => !v);
                    }}
                    className="ios-glass flex h-9 cursor-pointer items-center gap-1 rounded-xl px-2 text-[11px] font-extrabold text-amber-200 transition hover:bg-white/30 active:scale-95"
                    title="View match prizes"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-300" />
                    <span>WIN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGameMenuPopover(false);
                      setShowWinPrizePopover(false);
                      setShowGemPopover(false);
                      setShowSpectatorPopover((v) => !v);
                    }}
                    aria-label="Live spectators"
                    title="Spectators"
                    className="ios-glass relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition hover:bg-white/30 active:scale-95"
                  >
                    <Eye className="h-[18px] w-[18px]" />
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono-num text-[9px] font-black text-white shadow ring-1 ring-white/60">
                      {onlineRoom?.spectatorCount ?? 0}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="ios-glass hidden h-9 items-center gap-1.5 rounded-full pl-1.5 pr-2.5 text-xs font-bold text-white sm:flex">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-sky-300 to-indigo-500">
                      <RefreshCw className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono-num">{profile.rerollTokens}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGameMenuPopover(false);
                      setShowWinPrizePopover(false);
                      setShowSpectatorPopover(false);
                      setShowGemPopover((v) => !v);
                    }}
                    aria-label="Gems balance — get more gems"
                    className="ios-glass flex h-9 cursor-pointer items-center gap-1.5 rounded-full pl-1.5 pr-3 text-xs font-bold text-emerald-100 transition hover:bg-white/30 active:scale-95"
                  >
                    <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 to-teal-500 shadow-inner">
                      <Gem className="h-3.5 w-3.5 text-white" />
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-white ring-1 ring-white">
                        <Plus className="h-2.5 w-2.5 stroke-[3.2]" />
                      </span>
                    </span>
                    <span className="font-mono-num">{profile.gems}</span>
                  </button>
                </div>

                {/* 👁 Spectator Popover */}
                {showSpectatorPopover && (
                  <div className="animate-toast-in ios-glass-modal absolute left-1/2 top-11 z-30 w-60 -translate-x-1/2 rounded-2xl p-3 text-xs text-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold">
                        <Eye className="h-4 w-4 text-sky-200" />
                        Spectators
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSpectatorPopover(false)}
                        className="cursor-pointer rounded-full bg-white/15 p-1 hover:bg-white/25"
                        aria-label="Close spectators"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-[11px] leading-relaxed text-white/80">
                      {onlineRoom
                        ? `${onlineRoom.spectatorCount} viewer${onlineRoom.spectatorCount === 1 ? '' : 's'} watching room ${onlineRoom.code}.`
                        : 'Spectators appear during live online matches.'}
                    </p>
                    {onlineRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(onlineRoom.code)}`;
                          navigator.clipboard?.writeText(shareUrl).catch(() => {});
                          setShowSpectatorPopover(false);
                          showToast(`Room ${onlineRoom.code} link copied!`);
                        }}
                        className="mt-2.5 flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 text-xs font-extrabold text-[#1f1003] hover:bg-amber-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Room Link</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 💎 Gem Quick-Get Popover */}
                {showGemPopover && (
                  <div className="animate-toast-in ios-glass-modal absolute right-0 top-11 z-30 w-60 rounded-2xl p-3.5 text-xs text-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-emerald-200">
                        <Gem className="h-4 w-4" />
                        {profile.gems} Gems
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowGemPopover(false)}
                        className="cursor-pointer rounded-full bg-white/15 p-1 hover:bg-white/25"
                        aria-label="Close gems menu"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowGemPopover(false);
                          void triggerRewardedAd({
                            reason: 'free_gems',
                            title: 'Free Gems Reward',
                            rewardLabel: '+5 Gems',
                            coinsAwarded: 0,
                            gemsAwarded: 5,
                            rerollTokensAwarded: 0,
                          });
                        }}
                        className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-300 to-teal-500 px-3 text-xs font-extrabold text-[#052418] shadow transition hover:brightness-105 active:scale-95"
                      >
                        <Gem className="h-3.5 w-3.5" />
                        <span>Get +5 Free Gems ({adsRemainingToday} left)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowGemPopover(false);
                          if (!onlineRoom) {
                            setLocalGame(null);
                            navigate('shop');
                          } else {
                            showToast('Finish or leave the online match to open Shop.');
                          }
                        }}
                        className="flex min-h-[34px] cursor-pointer items-center justify-center rounded-xl bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25"
                      >
                        Open Shop (Match Auto-Saved)
                      </button>
                    </div>
                  </div>
                )}

                {/* ≡ Match Menu & Rules Popover */}
                {showGameMenuPopover && (
                  <div className="animate-toast-in ios-glass-modal absolute left-0 top-11 z-30 w-60 rounded-2xl p-3 text-xs text-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="font-display text-sm font-bold">Match Info</span>
                      <button
                        type="button"
                        onClick={() => setShowGameMenuPopover(false)}
                        className="cursor-pointer rounded-full bg-white/15 p-1 hover:bg-white/25"
                        aria-label="Close menu"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-2 space-y-1.5 text-[11px] text-white/85">
                      <div className="flex justify-between">
                        <span className="text-white/65">Variation</span>
                        <span className="font-bold capitalize text-amber-200">{activeGame.variant}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/65">Team Up</span>
                        <span className="font-bold">{activeGame.variant === 'team' ? '2v2 ON' : 'OFF'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/65">Goal Tokens</span>
                        <span className="font-mono-num font-bold">{goalCount}</span>
                      </div>
                      {onlineRoom && (
                        <div className="flex justify-between">
                          <span className="text-white/65">Room Code</span>
                          <span className="font-mono-num font-bold text-emerald-200">{onlineRoom.code}</span>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex flex-col gap-1.5 border-t border-white/15 pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfile((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
                        }}
                        className="flex min-h-[34px] cursor-pointer items-center justify-between rounded-xl bg-white/12 px-3 font-semibold hover:bg-white/22"
                      >
                        <span>Sound</span>
                        <span>{profile.soundEnabled ? 'ON' : 'OFF'}</span>
                      </button>
                      {!onlineRoom && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowGameMenuPopover(false);
                            handleRematch();
                          }}
                          className="flex min-h-[34px] cursor-pointer items-center justify-center rounded-xl bg-white/12 px-3 font-semibold hover:bg-white/22"
                        >
                          Restart Match
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowGameMenuPopover(false);
                          handleBackToHome();
                        }}
                        className="flex min-h-[34px] cursor-pointer items-center justify-center rounded-xl bg-rose-500/80 px-3 font-bold text-white hover:bg-rose-500"
                      >
                        {onlineRoom ? 'Leave Room' : 'Save & Exit Home'}
                      </button>
                    </div>
                  </div>
                )}

                {/* WIN Trophy Prize Popover */}
                {showWinPrizePopover && (() => {
                  const matchStake = onlineRoom && onlineRoom.stake > 0 ? onlineRoom.stake : 0;
                  const prizes = calculateMatchPrizes(
                    activeGame.players.length,
                    matchStake,
                    activeGame.variant,
                  );
                  return (
                    <div className="animate-toast-in ios-glass-modal absolute left-1/2 top-11 z-30 w-64 -translate-x-1/2 rounded-2xl p-3.5 text-white shadow-2xl">
                      <div className="flex items-center justify-between border-b border-white/15 pb-2">
                        <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold capitalize">
                          <Trophy className="h-4 w-4 text-amber-300" />
                          {activeGame.variant} Prizes
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowWinPrizePopover(false)}
                          className="cursor-pointer rounded-full bg-white/15 p-1 hover:bg-white/25"
                          aria-label="Close prizes"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-2.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5">
                          <span className="font-bold text-amber-100">Total Prize</span>
                          <span className="inline-flex items-center gap-1 font-mono-num font-extrabold text-amber-200">
                            <Coins className="h-3.5 w-3.5 text-amber-300" />
                            {prizes.totalPrize.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-amber-500/35 to-purple-700/40 px-3 py-2">
                          <span className="font-extrabold text-amber-200">1st Place</span>
                          <span className="inline-flex items-center gap-2 font-mono-num font-extrabold text-white">
                            <span className="inline-flex items-center gap-1">
                              <Coins className="h-3.5 w-3.5 text-amber-300" />
                              {prizes.firstPrize.toLocaleString()}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-200">
                              <Gem className="h-3 w-3" />
                              {prizes.firstGems}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-white/12 px-3 py-2">
                          <span className="font-bold text-slate-200">2nd Place</span>
                          <span className="inline-flex items-center gap-2 font-mono-num font-bold text-white/95">
                            <span className="inline-flex items-center gap-1">
                              <Coins className="h-3.5 w-3.5 text-amber-200" />
                              {prizes.secondPrize.toLocaleString()}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-200">
                              <Gem className="h-3 w-3" />
                              {prizes.secondGems}
                            </span>
                          </span>
                        </div>
                        {matchStake === 0 && activeGame.players.length >= 3 && (
                          <p className="pt-0.5 text-center text-[10px] text-white/65">
                            3rd+ players also earn 40 coins for finishing.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Total Winning Prize Money badge above top players */}
              <div className="flex justify-center">
                {(() => {
                  const matchStake = onlineRoom && onlineRoom.stake > 0 ? onlineRoom.stake : 0;
                  const prizes = calculateMatchPrizes(
                    activeGame.players.length,
                    matchStake,
                    activeGame.variant,
                  );
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setShowGameMenuPopover(false);
                        setShowSpectatorPopover(false);
                        setShowGemPopover(false);
                        setShowWinPrizePopover((v) => !v);
                      }}
                      title="Total winning prize money — tap for 1st & 2nd breakdown"
                      aria-label={`Total prize ${prizes.totalPrize} coins. Tap for prize breakdown.`}
                      className="ios-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 font-mono-num text-[11px] font-extrabold text-amber-200 shadow-sm transition hover:bg-white/25 active:scale-95"
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#2a1704]">
                        <Coins className="h-2.5 w-2.5 stroke-[2.6]" />
                      </span>
                      <span>{prizes.totalPrize.toLocaleString()}</span>
                      <span className="text-[10px] font-semibold text-white/75">
                        {onlineRoom ? `Prize · ${onlineRoom.code}` : 'Prize'}
                      </span>
                    </button>
                  );
                })()}
              </div>

              {/* Core Board Arena: Top Row → Board → Bottom Row */}
              <div className="my-auto flex w-full flex-col gap-1.5">
                {/* Top Seats */}
                <div className="grid grid-cols-2 items-end gap-2 px-0.5">
                  {renderSeat(layout.tl, 'left', 'top')}
                  {renderSeat(layout.tr, 'right', 'top')}
                </div>

                {/* Square Ludo Board (rotated so Player 1 sits bottom-left) */}
                <div className="relative w-full">
                  <LudoBoard
                    game={activeGame}
                    theme={activeTheme}
                    onPawnClick={handleMovePawn}
                    interactiveColor={onlineRoom ? onlineRoom.yourColor : null}
                    rotationDeg={layout.rotationDeg}
                  />
                  {activeEmote && (
                    <div
                      className="animate-toast-in ios-glass-modal pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-xl"
                      style={{ borderColor: COLOR_PALETTE[activeEmote.color].light }}
                    >
                      <span className="text-amber-200">{activeEmote.playerName}:</span> {activeEmote.text}
                    </div>
                  )}
                </div>

                {/* Bottom Seats (Player 1 is always Bottom-Left with AUTO toggle) */}
                <div className="grid grid-cols-2 items-start gap-2 px-0.5">
                  {renderSeat(layout.bl, 'left', 'bottom', true)}
                  {renderSeat(layout.br, 'right', 'bottom')}
                </div>
              </div>

              {/* Bottom Bar: Rich EMOJI Quick-Phrase Panel + Live CHAT Drawer (Online Matches Only) */}
              {onlineRoom && (
              <div className="relative flex min-h-[40px] items-center justify-between gap-2">
                {showEmotePicker && <BoardEmotePanel onSend={handleSendBoardEmote} />}

                {showRoomChat && (
                  <div
                    role="dialog"
                    aria-label="Match chat"
                    className="animate-toast-in absolute bottom-12 left-0 z-30 flex w-[min(340px,calc(100vw-20px))] flex-col overflow-hidden rounded-3xl border-2 border-fuchsia-300/45 bg-gradient-to-b from-[#5d2466]/96 to-[#34113d]/98 p-3 text-white shadow-[0_18px_48px_rgba(12,4,26,0.72)] backdrop-blur-xl"
                  >
                    <div className="mb-2 flex items-center justify-between border-b border-white/15 pb-1.5">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold">
                        <MessageCircle className="h-4 w-4 text-sky-200" />
                        {onlineRoom ? `Room ${onlineRoom.code} Chat` : 'Table Chat'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRoomChat(false)}
                        className="cursor-pointer rounded-full bg-white/15 p-1 hover:bg-white/25"
                        aria-label="Close chat"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex h-40 flex-col gap-1.5 overflow-y-auto rounded-2xl bg-black/28 p-2.5 text-xs">
                      {roomChatMessages.length === 0 ? (
                        <p className="m-auto text-center text-[11px] text-white/55">
                          {onlineRoom
                            ? 'Send a message to everyone at this table!'
                            : 'Write a note or use EMOJI for quick reactions.'}
                        </p>
                      ) : (
                        roomChatMessages.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-xl bg-white/12 px-2.5 py-1.5 leading-snug"
                          >
                            <span
                              className="mr-1.5 font-extrabold"
                              style={{ color: COLOR_PALETTE[m.color].light }}
                            >
                              {m.playerName}:
                            </span>
                            <span className="text-white/95">{m.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={handleSendRoomChat} className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        maxLength={160}
                        value={roomChatDraft}
                        onChange={(e) => setRoomChatDraft(e.target.value)}
                        placeholder="Type message..."
                        className="min-h-[38px] flex-1 rounded-xl border border-white/20 bg-black/30 px-3 text-xs text-white placeholder:text-white/45 outline-none focus:border-amber-300"
                      />
                      <button
                        type="submit"
                        disabled={!roomChatDraft.trim()}
                        aria-label="Send chat message"
                        className="flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-3.5 text-[#1f1003] shadow transition hover:bg-amber-300 disabled:opacity-45"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRoomChat(false);
                      setShowEmotePicker((v) => !v);
                    }}
                    aria-label={showEmotePicker ? 'Close emoji panel' : 'Open emoji and quick phrases'}
                    className={`ios-glass inline-flex h-9 min-w-[74px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold tracking-wide text-white transition active:scale-95 ${
                      showEmotePicker ? 'bg-white/30 ring-1 ring-amber-300/70' : 'hover:bg-white/30'
                    }`}
                  >
                    {showEmotePicker ? (
                      <X className="h-4 w-4 stroke-[2.8]" />
                    ) : (
                      <>
                        <Smile className="h-3.5 w-3.5 text-amber-200" />
                        <span>EMOJI</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowEmotePicker(false);
                      setShowRoomChat((v) => {
                        const next = !v;
                        if (next) setUnreadRoomChat(false);
                        return next;
                      });
                    }}
                    aria-label="Open table chat"
                    className={`ios-glass relative inline-flex h-9 min-w-[74px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold tracking-wide text-white transition active:scale-95 ${
                      showRoomChat ? 'bg-white/30 ring-1 ring-sky-300/70' : 'hover:bg-white/30'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-sky-200" />
                    <span>CHAT</span>
                    {unreadRoomChat && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#301242]" />
                    )}
                  </button>
                </div>
              </div>
              )}
            </div>
          );
        })()}
      </main>

      {/* Elevated iPhone Liquid Glass Bottom Dock with Raised Center Home Tab */}
      {!isFullScreenPlay && (
        <nav
          aria-label="Primary navigation"
          className="ios-glass-dock pb-safe fixed bottom-0 left-0 right-0 z-30 md:hidden"
        >
          <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-end px-2 pb-1.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isCurrent = activeNavId === id;
              const isCenter = id === 'home';

              if (isCenter) {
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(id)}
                    aria-label={label}
                    className="group relative -mt-6 flex cursor-pointer flex-col items-center justify-end gap-0.5 pb-0.5 transition active:scale-95"
                  >
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl transition ${
                        isCurrent
                          ? 'ios-glass-gold text-white shadow-[0_12px_28px_rgba(180,96,12,0.45)]'
                          : 'ios-glass-strong text-white group-hover:brightness-110'
                      }`}
                    >
                      <Icon className="h-7 w-7 drop-shadow-sm" />
                    </span>
                    <span
                      className={`text-[10px] font-bold tracking-wide ${
                        isCurrent ? 'text-amber-100' : 'text-white/85'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 ${
                    isCurrent
                      ? 'bg-white/20 text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Rewarded Ad Preview Modal */}
      <RewardedAdModal
        request={pendingAd}
        onComplete={completeAdReward}
        onCancel={() => {
          setPendingAd(null);
          showToast('Ad skipped — reward not granted.');
        }}
      />

      {/* Victory Podium */}
      {page === 'game' && activeGame && (
        <VictoryModal
          game={activeGame}
          coinsEarned={lastMatchReward.coins}
          gemsEarned={lastMatchReward.gems}
          doubled={lastMatchReward.doubled}
          canDoubleWithAd={adsRemainingToday > 0}
          onDoubleWithAd={() =>
            triggerRewardedAd({
              reason: 'double_win',
              title: 'Double Your Match Reward',
              rewardLabel: `+${lastMatchReward.coins} Bonus Coins`,
              coinsAwarded: lastMatchReward.coins,
              rerollTokensAwarded: 0,
            })
          }
          onRematch={handleRematch}
          onBackToLobby={handleBackToHome}
        />
      )}

      {/* Tappable In-Match Player Profile & Statistics Card */}
      {selectedStatsSeat && activeGame && (() => {
        const s = selectedStatsSeat.seat;
        const pal = COLOR_PALETTE[s.color];
        const homeCount = s.pawns.filter((p) => p.step === FINAL_STEP).length;
        const goalCount = getVariantGoalCount(activeGame.variant);
        const careerStats = selectedStatsSeat.isYou ? profile.stats : s.careerStats ?? null;
        const careerWinRate =
          careerStats && careerStats.matchesPlayed > 0
            ? Math.round((careerStats.wins / careerStats.matchesPlayed) * 100)
            : 0;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${s.name} player profile`}
            onClick={() => setSelectedStatsSeat(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ios-glass-modal relative w-full max-w-[290px] rounded-3xl p-4 text-white shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedStatsSeat(null)}
                aria-label="Close profile card"
                className="absolute right-3 top-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white/90 transition hover:bg-white/30"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center gap-3 pr-6">
                <div
                  className="h-14 w-14 shrink-0 overflow-hidden rounded-full shadow-lg ring-2"
                  style={{ borderColor: pal.light, boxShadow: `0 0 0 2px ${pal.light}` }}
                >
                  <HumanAvatar
                    index={selectedStatsSeat.avatarIndex}
                    imageUrl={s.avatarUrl}
                    alt={s.name}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display truncate text-base font-bold leading-tight text-white">
                    {s.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    <span
                      className="rounded-full px-2 py-0.5 uppercase tracking-wide text-white"
                      style={{ backgroundColor: pal.main }}
                    >
                      {s.color}
                    </span>
                    {s.isBot && (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-white/85">AI</span>
                    )}
                    {s.team && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/30 px-2 py-0.5 text-sky-100">
                        <Shield className="h-2.5 w-2.5" />
                        T{s.team}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="font-mono-num text-sm font-bold">{homeCount}/{goalCount}</div>
                  <div className="text-[9px] text-white/70">Home</div>
                </div>
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="font-mono-num text-sm font-bold text-rose-200">{s.captures}</div>
                  <div className="text-[9px] text-white/70">KO</div>
                </div>
                <div className="rounded-2xl bg-white/12 py-2">
                  <div className="font-mono-num text-sm font-bold text-emerald-200">{s.sixesRolled}</div>
                  <div className="text-[9px] text-white/70">Sixes</div>
                </div>
              </div>

              {careerStats && (
                <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-white/15 pt-2.5 text-center">
                  <div className="rounded-xl bg-white/10 py-1.5">
                    <div className="font-mono-num text-xs font-bold">{careerStats.matchesPlayed}</div>
                    <div className="text-[9px] text-white/65">Played</div>
                  </div>
                  <div className="rounded-xl bg-white/10 py-1.5">
                    <div className="font-mono-num text-xs font-bold text-amber-200">{careerStats.wins}</div>
                    <div className="text-[9px] text-white/65">Wins</div>
                  </div>
                  <div className="rounded-xl bg-white/10 py-1.5">
                    <div className="font-mono-num text-xs font-bold text-emerald-200">{careerWinRate}%</div>
                    <div className="text-[9px] text-white/65">Rate</div>
                  </div>
                  <div className="rounded-xl bg-white/10 py-1.5">
                    <div className="font-mono-num text-xs font-bold">{careerStats.captures}</div>
                    <div className="text-[9px] text-white/65">KO</div>
                  </div>
                </div>
              )}

              {selectedStatsSeat.isYou && !onlineRoom && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatsSeat(null);
                    setLocalGame(null);
                    setPage('profile');
                  }}
                  className="mt-3 flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-xs font-extrabold text-[#2a1704] shadow-md transition hover:brightness-105 active:scale-[0.98]"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Full Profile</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {incomingChallenge && (
        <div className="animate-toast-in ios-glass-modal fixed left-1/2 top-28 z-50 flex w-[92%] max-w-sm -translate-x-1/2 items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-white shadow-2xl">
          <div className="min-w-0">
            <div className="truncate font-bold text-amber-200">
              {incomingChallenge.fromName} challenged you!
            </div>
            <div className="font-mono-num text-[11px] text-white/80">
              Room {incomingChallenge.roomCode}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const code = incomingChallenge.roomCode;
                setIncomingChallenge(null);
                handleJoinOnline(code);
              }}
              className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-[#062417]"
            >
              Join
            </button>
            <button
              type="button"
              onClick={() => setIncomingChallenge(null)}
              aria-label="Dismiss challenge"
              className="cursor-pointer rounded-xl bg-white/15 p-1.5 text-white hover:bg-white/25"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="animate-toast-in ios-glass-modal fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full px-5 py-2 text-xs font-semibold text-amber-100"
        >
          {toast}
        </div>
      )}

      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#1a130b] shadow-lg md:bottom-4">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline — Pass & Play and vs Computer available</span>
        </div>
      )}

      {showSplash && (
        <SplashScreen
          onDone={() => {
            setShowSplash(false);
            if (!profile.hasSeenOnboarding) {
              setShowOnboarding(true);
            }
          }}
        />
      )}

      <OnboardingModal
        open={showOnboarding}
        onFinish={() => {
          setShowOnboarding(false);
          setProfile((prev) => ({ ...prev, hasSeenOnboarding: true }));
        }}
      />
    </div>
  );
}
