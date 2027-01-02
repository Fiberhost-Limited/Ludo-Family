import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Copy,
  Crown,
  Globe,
  LogOut,
  Mail,
  MessageCircle,
  Play,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { LUDO_VARIANTS, type LudoVariant } from '../shared/ludoEngine';
import type {
  BuddySummary,
  ChatMessageItem,
  FriendEntry,
  FriendsApiResponse,
  PublicRoomSummary,
  SocialOverviewResponse,
} from '../shared/protocol';
import { HumanAvatar, pickHumanAvatarIndex } from '../components/HumanAvatar';

interface OnlineHubPageProps {
  initialTab: 'online' | 'friends';
  initialVariant?: LudoVariant;
  profileId: string;
  playerName: string;
  authProvider: 'guest' | 'facebook' | 'google';
  coins: number;
  openRooms: PublicRoomSummary[];
  loadingRooms: boolean;
  wsError: string | null;
  friendsData: FriendsApiResponse | null;
  loadingFriends: boolean;
  socialData: SocialOverviewResponse | null;
  chatMessages: Record<string, ChatMessageItem[]>;
  activeChatPeerId: string | null;
  onSelectChatPeer: (peerId: string) => void;
  onSendChat: (peerId: string, text: string) => void;
  onRefreshFriends: () => void;
  onRefreshSocial: () => void;
  onFacebookConnected: () => void;
  onFacebookDisconnected: () => void;
  onGoogleConnected: () => void;
  onGoogleDisconnected: () => void;
  onPlayAsGuest: () => void;
  onChallengeBuddy: (buddy: BuddySummary) => void;
  onNameChange: (name: string) => void;
  onCreateRoom: (maxPlayers: number, stake: number, variant: LudoVariant) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onOpenRoomsPage?: () => void;
  onToast: (message: string) => void;
  onBack: () => void;
}

const BUDDIES_PER_PAGE = 25;

const STAKE_TIERS = [
  { stake: 0, label: 'Free', prize: 'Fun', accent: 'from-slate-400/35 to-slate-600/25', ring: 'border-white/30' },
  { stake: 100, label: 'Bronze', prize: '300', accent: 'from-amber-600/45 to-orange-800/35', ring: 'border-amber-400/60' },
  { stake: 250, label: 'Silver', prize: '750', accent: 'from-sky-300/35 to-indigo-600/30', ring: 'border-sky-300/60' },
  { stake: 500, label: 'Gold', prize: '1,500', accent: 'from-yellow-300/45 to-amber-600/35', ring: 'border-yellow-300/75' },
];

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.9h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
  </svg>
);

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.27a12 12 0 0 0 0 10.76l4-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1c.95-2.85 3.6-4.95 6.73-4.95Z"
    />
  </svg>
);

export const OnlineHubPage: React.FC<OnlineHubPageProps> = ({
  initialTab,
  initialVariant = 'classic',
  profileId,
  playerName,
  authProvider,
  coins,
  openRooms,
  loadingRooms,
  wsError,
  friendsData,
  loadingFriends,
  socialData,
  chatMessages,
  activeChatPeerId,
  onSelectChatPeer,
  onSendChat,
  onRefreshFriends,
  onRefreshSocial,
  onFacebookConnected,
  onFacebookDisconnected,
  onGoogleConnected,
  onGoogleDisconnected,
  onPlayAsGuest,
  onChallengeBuddy,
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onOpenRoomsPage,
  onToast,
  onBack,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [socialTab, setSocialTab] = useState<'connect' | 'buddies' | 'requests' | 'chat'>('connect');
  const [friendsTab, setFriendsTab] = useState<'online' | 'all'>('online');
  const [variant, setVariant] = useState<LudoVariant>(initialVariant);
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [stake, setStake] = useState(0);
  const [roomCode, setRoomCode] = useState('');

  const [fbConnecting, setFbConnecting] = useState(false);
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingOutProvider, setLoggingOutProvider] = useState<'facebook' | 'google' | null>(null);

  const [addBuddyId, setAddBuddyId] = useState('');
  const [addingBuddy, setAddingBuddy] = useState(false);
  const [buddiesPage, setBuddiesPage] = useState(1);
  const [chatDraft, setChatDraft] = useState('');

  const popupRef = useRef<Window | null>(null);
  const popupProviderRef = useRef<'facebook' | 'google' | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      const provider: 'facebook' | 'google' =
        event.data?.provider === 'google' || popupProviderRef.current === 'google'
          ? 'google'
          : 'facebook';

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        popupProviderRef.current = null;
        setFbConnecting(false);
        setGoogleConnecting(false);
        setAuthError(null);
        if (provider === 'google') onGoogleConnected();
        else onFacebookConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        popupProviderRef.current = null;
        setFbConnecting(false);
        setGoogleConnecting(false);
        setAuthError(
          typeof event.data.error === 'string'
            ? event.data.error
            : `${provider === 'google' ? 'Google' : 'Facebook'} login failed.`,
        );
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onFacebookConnected, onGoogleConnected]);

  useEffect(() => {
    setVariant(initialVariant);
    if (initialVariant === 'team') setMaxPlayers(4);
  }, [initialVariant]);

  useEffect(() => {
    if (socialTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [socialTab, activeChatPeerId, chatMessages]);

  const startOAuthFlow = async (provider: 'facebook' | 'google') => {
    setAuthError(null);
    if (provider === 'google') setGoogleConnecting(true);
    else setFbConnecting(true);

    try {
      const endpoint =
        provider === 'google'
          ? `/api/auth/google/url?profileId=${encodeURIComponent(profileId)}`
          : `/api/auth/facebook/url?profileId=${encodeURIComponent(profileId)}`;
      const resp = await fetch(endpoint, { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setFbConnecting(false);
        setGoogleConnecting(false);
        setAuthError(
          data.error ||
            `${provider === 'google' ? 'Google' : 'Facebook'} Login is not configured yet.`,
        );
        return;
      }

      const popup = window.open(
        data.url,
        provider === 'google' ? 'google_oauth_popup' : 'fb_oauth_popup',
        'width=540,height=680',
      );
      if (!popup) {
        setFbConnecting(false);
        setGoogleConnecting(false);
        setAuthError(
          `Please allow popups to sign in with ${provider === 'google' ? 'Google' : 'Facebook'}.`,
        );
        return;
      }

      popupRef.current = popup;
      popupProviderRef.current = provider;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        popupProviderRef.current = null;
        setFbConnecting(false);
        setGoogleConnecting(false);
        try {
          const statusUrl =
            provider === 'google' ? '/api/auth/google/status' : '/api/auth/facebook/status';
          const statusRes = await fetch(statusUrl, { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) {
              if (provider === 'google') onGoogleConnected();
              else onFacebookConnected();
            }
          }
        } catch {
          // Ignore transient status failure after closing popup
        }
      }, 500);
    } catch (err) {
      setFbConnecting(false);
      setGoogleConnecting(false);
      setAuthError(
        err instanceof Error
          ? err.message
          : `Unable to start ${provider === 'google' ? 'Google' : 'Facebook'} Login.`,
      );
    }
  };

  const handleDisconnect = async (provider: 'facebook' | 'google') => {
    setLoggingOutProvider(provider);
    setAuthError(null);
    try {
      const resp = await fetch(
        provider === 'google' ? '/api/auth/google/logout' : '/api/auth/facebook/logout',
        { method: 'POST', credentials: 'include' },
      );
      if (resp.ok) {
        if (provider === 'google') onGoogleDisconnected();
        else onFacebookDisconnected();
      }
    } catch {
      setAuthError(`Could not disconnect ${provider === 'google' ? 'Google' : 'Facebook'} right now.`);
    } finally {
      setLoggingOutProvider(null);
    }
  };

  const handleAddBuddy = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = addBuddyId.trim();
    if (targetId.length < 6) {
      onToast('Enter a valid Player ID (at least 6 characters).');
      return;
    }
    setAddingBuddy(true);
    try {
      const resp = await fetch('/api/buddies/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromProfileId: profileId, toProfileId: targetId }),
      });
      const json = (await resp.json()) as { ok?: boolean; autoAccepted?: boolean; error?: string };
      if (!resp.ok || !json.ok) {
        onToast(json.error || 'Could not send request.');
        return;
      }
      setAddBuddyId('');
      onToast(json.autoAccepted ? 'Buddy request accepted automatically!' : 'Buddy request sent!');
      onRefreshSocial();
    } catch {
      onToast('Network error while sending request.');
    } finally {
      setAddingBuddy(false);
    }
  };

  const handleRespondRequest = async (requestId: string, action: 'accept' | 'reject') => {
    try {
      const resp = await fetch('/api/buddies/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, requestId, action }),
      });
      const json = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !json.ok) {
        onToast(json.error || 'Could not update request.');
        return;
      }
      onToast(action === 'accept' ? 'Added to Game Buddies!' : 'Request removed.');
      onRefreshSocial();
    } catch {
      onToast('Could not respond to request.');
    }
  };

  const handleRemoveBuddy = async (buddyProfileId: string) => {
    try {
      await fetch('/api/buddies/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, buddyProfileId }),
      });
      onToast('Buddy removed.');
      onRefreshSocial();
    } catch {
      onToast('Could not remove buddy.');
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast(`${label} copied!`);
    } catch {
      onToast(`Share this: ${value}`);
    }
  };

  const shareInviteUrl = () => {
    const origin = window.location.origin.replace('//ais-dev-', '//ais-pre-');
    return `${origin}/?add=${encodeURIComponent(profileId)}`;
  };
  const shareInviteText = () =>
    `Join me on Ludo Family! Roll the dice in Classic, Quick & 2v2 Team Ludo. Add me (ID: ${profileId}): ${shareInviteUrl()}`;

  const handleVariantChange = (next: LudoVariant) => {
    setVariant(next);
    if (next === 'team') setMaxPlayers(4);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (cleaned.length >= 4) onJoinRoom(cleaned);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text || !activeChatPeerId) return;
    onSendChat(activeChatPeerId, text);
    setChatDraft('');
  };

  const fbConnected = Boolean(friendsData?.facebookConnected);
  const fbConfigured = friendsData?.facebookConfigured ?? true;
  const googleConnected = Boolean(friendsData?.googleConnected);
  const googleConfigured = friendsData?.googleConfigured ?? true;
  const onlineFriends = friendsData?.onlineFriends ?? [];
  const allFriends = friendsData?.allFriends ?? [];
  const displayedFriends: FriendEntry[] = friendsTab === 'online' ? onlineFriends : allFriends;

  const buddies = socialData?.buddies ?? [];
  const onlineBuddiesCount = buddies.filter((b) => b.online).length;
  const totalBuddyPages = Math.max(1, Math.ceil(buddies.length / BUDDIES_PER_PAGE));
  const safeBuddyPage = Math.min(buddiesPage, totalBuddyPages);
  const buddyStartIdx = (safeBuddyPage - 1) * BUDDIES_PER_PAGE;
  const pagedBuddies = buddies.slice(buddyStartIdx, buddyStartIdx + BUDDIES_PER_PAGE);
  const incomingRequests = socialData?.incomingRequests ?? [];
  const outgoingRequests = socialData?.outgoingRequests ?? [];
  const activePeer = buddies.find((b) => b.profileId === activeChatPeerId) ?? buddies[0] ?? null;
  const activeMessages = activePeer ? chatMessages[activePeer.profileId] ?? [] : [];

  return (
    <div className="mx-auto w-full max-w-4xl px-3 pb-28 pt-3 sm:px-6 lg:pb-12 lg:pt-5">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex min-h-[38px] cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/85 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{initialTab === 'online' ? 'Back to Friends Hub' : 'Back to Home'}</span>
      </button>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
            {initialTab === 'friends' ? <Users className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
            <span>{initialTab === 'friends' ? 'Facebook · Google · Guest' : 'Online Multiplayer'}</span>
          </p>
          <h1 className="font-display mt-0.5 text-3xl font-bold text-white">
            {initialTab === 'friends' ? 'Friends Hub' : 'Rooms'}
          </h1>
        </div>

        {initialTab === 'friends' ? (
          <button
            type="button"
            onClick={() => onOpenRoomsPage?.()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-4 text-xs font-extrabold text-[#261103] shadow-lg ring-1 ring-white/40 transition hover:brightness-105 active:scale-95"
          >
            <Globe className="h-4 w-4" />
            <span>Rooms</span>
            {openRooms.length > 0 && (
              <span className="rounded-full bg-[#261103]/20 px-1.5 py-0.5 font-mono-num text-[10px] font-black">
                {openRooms.length}
              </span>
            )}
          </button>
        ) : (
          <div className="inline-flex gap-1 rounded-xl bg-black/30 p-1">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`min-h-[36px] cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
                tab === 'create' ? 'bg-amber-400 text-[#1a130b]' : 'text-[#d6cec0]/80 hover:text-white'
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`min-h-[36px] cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
                tab === 'join' ? 'bg-amber-400 text-[#1a130b]' : 'text-[#d6cec0]/80 hover:text-white'
              }`}
            >
              Join Room
            </button>
          </div>
        )}
      </div>

      {/* ===== FRIENDS 4-SUBTAB SOCIAL HUB ===== */}
      {initialTab === 'friends' && (
        <section className="panel-glass mt-4 overflow-hidden rounded-3xl border border-white/18 shadow-xl">
          {/* 4 Sub-tabs strip */}
          <div className="grid grid-cols-4 border-b border-white/15 bg-black/25">
            {[
              { id: 'connect' as const, label: 'Connect', icon: UserCheck },
              { id: 'buddies' as const, label: 'Buddies', icon: Users, badge: buddies.length > 0 ? buddies.length : 0 },
              { id: 'requests' as const, label: 'Requests', icon: Mail, badge: incomingRequests.length },
              { id: 'chat' as const, label: 'Chat', icon: MessageCircle },
            ].map(({ id, label, icon: Icon, badge }) => {
              const active = socialTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSocialTab(id);
                    if (id === 'buddies' || id === 'requests') onRefreshSocial();
                    if (id === 'chat' && !activeChatPeerId && buddies[0]) {
                      onSelectChatPeer(buddies[0].profileId);
                    }
                  }}
                  className={`relative flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-bold transition ${
                    active
                      ? 'bg-gradient-to-b from-fuchsia-500/45 to-purple-700/35 text-amber-100 shadow-[inset_0_-2px_0_#fbbf24]'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="relative">
                    <Icon className="h-4 w-4" />
                    {Boolean(badge && badge > 0) && (
                      <span
                        className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono-num text-[9px] font-black ${
                          id === 'requests'
                            ? 'bg-rose-500 text-white'
                            : 'bg-emerald-400 text-[#052418]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            {authError && (
              <div className="mb-4 rounded-xl border border-amber-300/40 bg-amber-500/20 px-3.5 py-2.5 text-xs font-medium text-amber-100">
                {authError}
              </div>
            )}

            {/* TAB 1: CONNECT (Facebook Login, Google Login, Guest Playing) */}
            {socialTab === 'connect' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Choose How to Play with Friends
                  </h2>
                  <p className="mt-0.5 text-xs text-white/70">
                    Sign in with Facebook or Google, or continue playing right away as a Guest.
                  </p>
                </div>

                {/* 3 Explicit Sign-In / Play Options */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {/* Option 1: Facebook Login */}
                  <div className="flex flex-col justify-between rounded-2xl border border-[#1877F2]/45 bg-[#1877F2]/18 p-4">
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow">
                        <FacebookIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Facebook Login</div>
                        <p className="text-[11px] leading-snug text-white/75">
                          {fbConnected && friendsData?.currentUser
                            ? `Connected as ${friendsData.currentUser.name}`
                            : fbConfigured
                              ? 'Sync photo & Facebook friends.'
                              : 'Add FACEBOOK_APP_ID & SECRET in Secrets.'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {fbConnected ? (
                        <>
                          <button
                            type="button"
                            onClick={onRefreshFriends}
                            disabled={loadingFriends}
                            className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-white/15 px-3 text-xs font-bold text-white hover:bg-white/25"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${loadingFriends ? 'animate-spin' : ''}`} />
                            <span>Sync</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDisconnect('facebook')}
                            disabled={loggingOutProvider === 'facebook'}
                            aria-label="Logout Facebook"
                            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-white/10 px-3 text-white/85 hover:bg-rose-500/70"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startOAuthFlow('facebook')}
                          disabled={fbConnecting}
                          className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-3 text-xs font-bold text-white shadow-md transition hover:brightness-110 active:scale-95 disabled:opacity-60"
                        >
                          <FacebookIcon className="h-4 w-4" />
                          <span>{fbConnecting ? 'Connecting...' : 'Facebook Login'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Option 2: Google Login */}
                  <div className="flex flex-col justify-between rounded-2xl border border-white/30 bg-white/12 p-4">
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow">
                        <GoogleIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Google Login</div>
                        <p className="text-[11px] leading-snug text-white/75">
                          {googleConnected && friendsData?.googleUser
                            ? `Connected as ${friendsData.googleUser.name}`
                            : googleConfigured
                              ? 'Sync Google name & profile photo.'
                              : 'Add GOOGLE_CLIENT_ID & SECRET in Secrets.'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {googleConnected ? (
                        <>
                          <div className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-400/20 px-2 text-xs font-bold text-emerald-200">
                            <Check className="h-3.5 w-3.5" />
                            <span>Connected</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDisconnect('google')}
                            disabled={loggingOutProvider === 'google'}
                            aria-label="Logout Google"
                            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-white/10 px-3 text-white/85 hover:bg-rose-500/70"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startOAuthFlow('google')}
                          disabled={googleConnecting}
                          className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-3 text-xs font-bold text-[#1f1f1f] shadow-md transition hover:brightness-95 active:scale-95 disabled:opacity-60"
                        >
                          <GoogleIcon className="h-4 w-4" />
                          <span>{googleConnecting ? 'Connecting...' : 'Google Login'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Option 3: Guest Playing */}
                  <div className="flex flex-col justify-between rounded-2xl border border-amber-300/40 bg-amber-400/15 p-4">
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#261103] shadow">
                        <Play className="h-5 w-5 fill-current" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">Guest Playing</div>
                        <p className="text-[11px] leading-snug text-white/75">
                          {authProvider === 'guest' && !fbConnected && !googleConnected
                            ? `Active as ${playerName || 'Player'} — no login needed.`
                            : 'Play instantly with room codes & Player ID.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPlayAsGuest();
                        setSocialTab('buddies');
                      }}
                      className="mt-3 inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-3 text-xs font-extrabold text-[#261103] shadow-md transition hover:brightness-105 active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Play as Guest</span>
                    </button>
                  </div>
                </div>

                {/* Facebook Friends Online/All List */}
                <div className="border-t border-white/15 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex gap-1 rounded-xl bg-black/25 p-1">
                      <button
                        type="button"
                        onClick={() => setFriendsTab('online')}
                        className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                          friendsTab === 'online'
                            ? 'bg-emerald-400 text-[#07261c]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full bg-current opacity-90" />
                        <span>FB Online ({onlineFriends.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFriendsTab('all')}
                        className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                          friendsTab === 'all'
                            ? 'bg-amber-400 text-[#1a130b]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>FB All ({allFriends.length})</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-3">
                    {!fbConnected ? (
                      <div className="rounded-2xl bg-black/20 px-4 py-5 text-center text-xs text-white/75">
                        Sign in with Facebook above to see friends automatically, or switch to{' '}
                        <button
                          type="button"
                          onClick={() => setSocialTab('buddies')}
                          className="cursor-pointer font-bold text-amber-200 underline"
                        >
                          Buddies
                        </button>{' '}
                        to add anyone using their Player ID.
                      </div>
                    ) : loadingFriends && displayedFriends.length === 0 ? (
                      <div className="rounded-2xl bg-black/20 px-4 py-5 text-center text-xs text-white/75">
                        Loading your Facebook friends...
                      </div>
                    ) : displayedFriends.length === 0 ? (
                      <div className="rounded-2xl bg-black/20 px-4 py-5 text-center text-xs text-white/80">
                        {friendsTab === 'online'
                          ? 'No Facebook friends are online right now.'
                          : 'None of your Facebook friends have joined Ludo Family yet.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-white/10 rounded-2xl bg-black/18 px-3">
                        {displayedFriends.map((friend) => (
                          <div
                            key={friend.fbId}
                            className="flex items-center justify-between gap-3 py-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="relative h-10 w-10 shrink-0">
                                <div className="h-full w-full overflow-hidden rounded-full ring-2 ring-white/40">
                                  <HumanAvatar
                                    index={pickHumanAvatarIndex(friend.fbId)}
                                    imageUrl={friend.avatarUrl}
                                    alt={friend.name}
                                    className="h-full w-full"
                                  />
                                </div>
                                <span
                                  className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[#2f1d59] ${
                                    friend.online ? 'bg-emerald-400' : 'bg-white/40'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-white">
                                  {friend.name}
                                </div>
                                <div className="font-mono-num text-[11px] text-white/70">
                                  {friend.online
                                    ? friend.roomCode
                                      ? `In room ${friend.roomCode}`
                                      : 'Online now'
                                    : 'Offline'}
                                </div>
                              </div>
                            </div>
                            {friend.roomCode ? (
                              <button
                                type="button"
                                onClick={() => onJoinRoom(friend.roomCode!)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 text-xs font-bold text-[#07261c]"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                <span>Join</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onCreateRoom(2, 0, 'classic')}
                                className="inline-flex min-h-[34px] cursor-pointer items-center rounded-xl bg-white/15 px-3 text-xs font-semibold text-white hover:bg-amber-400 hover:text-[#1a130b]"
                              >
                                Invite
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: GAME BUDDIES (unlimited, paginated 25 per page) */}
            {socialTab === 'buddies' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-white/80">
                    Game Buddies:{' '}
                    <span className="font-mono-num font-bold text-amber-200">
                      {buddies.length}
                    </span>
                    {onlineBuddiesCount > 0 && (
                      <>
                        {' · '}
                        <span className="font-mono-num font-bold text-emerald-300">
                          {onlineBuddiesCount} online
                        </span>
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copyText(profileId, 'Your Player ID')}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-2.5 font-mono-num text-[11px] font-semibold text-white hover:bg-white/22"
                  >
                    <Copy className="h-3 w-3" />
                    <span>ID: {profileId}</span>
                  </button>
                </div>

                {/* Invite & Share Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/22 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Share2 className="h-4 w-4 text-amber-200" />
                    <span>Invite Family & Friends</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(shareInviteText())}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366] text-white shadow transition hover:brightness-110"
                      aria-label="Share on WhatsApp"
                      title="Share on WhatsApp"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareInviteUrl())}&quote=${encodeURIComponent(`Join me on Ludo Family! Add my Player ID: ${profileId}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow transition hover:brightness-110"
                      aria-label="Share on Facebook"
                      title="Share on Facebook"
                    >
                      <FacebookIcon className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyText(shareInviteUrl(), 'Invite link')}
                      className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-bold text-[#1a130b] shadow transition hover:bg-amber-300"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>

                {/* Add Buddy by Player ID */}
                <form onSubmit={handleAddBuddy} className="flex gap-2">
                  <input
                    type="text"
                    value={addBuddyId}
                    onChange={(e) => setAddBuddyId(e.target.value)}
                    placeholder="Paste friend's Player ID (e.g. lf_...)"
                    className="min-h-[42px] flex-1 rounded-xl border border-white/18 bg-black/25 px-3 text-xs text-white placeholder:text-white/45 outline-none focus:border-amber-300"
                  />
                  <button
                    type="submit"
                    disabled={addingBuddy}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 text-xs font-extrabold text-[#062417] shadow transition hover:brightness-105 active:scale-95 disabled:opacity-60"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                {buddies.length === 0 ? (
                  <div className="rounded-2xl bg-black/20 px-4 py-7 text-center">
                    <p className="text-xs font-semibold text-white/90">No Game Buddies added yet.</p>
                    <p className="mt-1 text-[11px] text-white/65">
                      Share your Player ID above or paste a friend&apos;s ID to add them.
                    </p>
                  </div>
                ) : (
                  <>
                  <div className="divide-y divide-white/10 rounded-2xl bg-black/20 px-3">
                    {pagedBuddies.map((b) => (
                      <div key={b.profileId} className="flex items-center justify-between gap-2 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative h-10 w-10 shrink-0">
                            <div className="h-full w-full overflow-hidden rounded-full ring-2 ring-white/40">
                              <HumanAvatar
                                index={pickHumanAvatarIndex(b.profileId)}
                                imageUrl={b.avatarUrl}
                                alt={b.name}
                                className="h-full w-full"
                              />
                            </div>
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[#2f1d59] ${
                                b.online ? 'bg-emerald-400' : 'bg-white/40'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-white">{b.name}</div>
                            <div className="font-mono-num text-[10px] text-white/65">
                              {b.online ? (b.roomCode ? `Room ${b.roomCode}` : 'Online') : 'Offline'}
                              {b.stats && ` · ${b.stats.wins}W/${b.stats.matchesPlayed}M`}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectChatPeer(b.profileId);
                              setSocialTab('chat');
                            }}
                            aria-label={`Chat with ${b.name}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/12 text-white hover:bg-sky-500/70"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </button>
                          {b.roomCode ? (
                            <button
                              type="button"
                              onClick={() => onJoinRoom(b.roomCode!)}
                              className="inline-flex h-8 cursor-pointer items-center rounded-xl bg-emerald-400 px-3 text-xs font-extrabold text-[#062417]"
                            >
                              Join
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onChallengeBuddy(b)}
                              className="inline-flex h-8 cursor-pointer items-center rounded-xl bg-gradient-to-b from-lime-400 to-emerald-600 px-3 text-xs font-extrabold text-[#07210f] shadow"
                            >
                              Challenge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleRemoveBuddy(b.profileId)}
                            aria-label={`Remove ${b.name}`}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/8 text-white/60 hover:bg-rose-500/60 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {totalBuddyPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/20 px-3 py-2 text-xs text-white/80">
                      <span className="font-mono-num text-[11px] text-white/70">
                        Showing {buddyStartIdx + 1}–{Math.min(buddyStartIdx + BUDDIES_PER_PAGE, buddies.length)} of {buddies.length} · Page {safeBuddyPage}/{totalBuddyPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeBuddyPage <= 1}
                          onClick={() => setBuddiesPage((p) => Math.max(1, p - 1))}
                          className="min-h-[32px] cursor-pointer rounded-xl bg-white/12 px-3 text-[11px] font-bold text-white transition hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={safeBuddyPage >= totalBuddyPages}
                          onClick={() => setBuddiesPage((p) => Math.min(totalBuddyPages, p + 1))}
                          className="min-h-[32px] cursor-pointer rounded-xl bg-amber-400 px-3 text-[11px] font-bold text-[#1a130b] transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                  </>
                )}
              </div>
            )}

            {/* TAB 3: BUDDY REQUESTS */}
            {socialTab === 'requests' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                    Incoming Requests ({incomingRequests.length})
                  </h2>
                  {incomingRequests.length === 0 ? (
                    <div className="mt-2 rounded-2xl bg-black/20 px-4 py-6 text-center text-xs text-white/75">
                      No pending buddy requests right now.
                    </div>
                  ) : (
                    <div className="mt-2 divide-y divide-white/10 rounded-2xl bg-black/20 px-3">
                      {incomingRequests.map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-2 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-white/35">
                              <HumanAvatar
                                index={pickHumanAvatarIndex(r.fromProfileId)}
                                imageUrl={r.otherAvatarUrl}
                                alt={r.otherName}
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-white">{r.otherName}</div>
                              <div className="text-[10px] text-white/65">
                                {r.otherOnline ? 'Online now' : 'Wants to be your buddy'}
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleRespondRequest(r.id, 'accept')}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 text-xs font-extrabold text-[#062417]"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRespondRequest(r.id, 'reject')}
                              aria-label="Reject request"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/12 text-white/80 hover:bg-rose-500/70"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {outgoingRequests.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/65">
                      Sent Requests ({outgoingRequests.length})
                    </h3>
                    <div className="mt-2 divide-y divide-white/10 rounded-2xl bg-black/15 px-3">
                      {outgoingRequests.map((r) => (
                        <div key={r.id} className="flex items-center justify-between py-2.5 text-xs text-white/80">
                          <span className="truncate font-semibold">{r.otherName}</span>
                          <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] text-amber-200">
                            Pending
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: REAL-TIME FRIEND CHAT */}
            {socialTab === 'chat' && (
              <div className="space-y-3">
                {buddies.length === 0 ? (
                  <div className="rounded-2xl bg-black/20 px-4 py-8 text-center">
                    <p className="text-xs font-semibold text-white/90">
                      Add a Game Buddy first to start chatting in real time.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSocialTab('buddies')}
                      className="mt-3 cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-[#1a130b]"
                    >
                      Go to Buddies
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {buddies.map((b) => (
                        <button
                          key={b.profileId}
                          type="button"
                          onClick={() => onSelectChatPeer(b.profileId)}
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            activePeer?.profileId === b.profileId
                              ? 'bg-amber-400 text-[#1a130b]'
                              : 'bg-white/12 text-white/85 hover:bg-white/20'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${b.online ? 'bg-emerald-500' : 'bg-white/40'}`}
                          />
                          <span>{b.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex h-[220px] flex-col gap-2 overflow-y-auto rounded-2xl bg-black/28 p-3">
                      {activeMessages.length === 0 ? (
                        <p className="m-auto text-center text-xs text-white/55">
                          No messages with {activePeer?.name ?? 'this buddy'} yet. Say hello!
                        </p>
                      ) : (
                        activeMessages.map((m) => {
                          const mine = m.fromProfileId === profileId;
                          return (
                            <div
                              key={m.id}
                              className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                                mine
                                  ? 'self-end bg-amber-400 font-medium text-[#1a130b]'
                                  : 'self-start bg-white/15 text-white'
                              }`}
                            >
                              <div>{m.text}</div>
                            </div>
                          );
                        })
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <form onSubmit={handleSendChatSubmit} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={300}
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        placeholder={`Message ${activePeer?.name ?? 'buddy'}...`}
                        className="min-h-[42px] flex-1 rounded-xl border border-white/18 bg-black/25 px-3 text-xs text-white placeholder:text-white/45 outline-none focus:border-amber-300"
                      />
                      <button
                        type="submit"
                        disabled={!chatDraft.trim()}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-4 text-[#1a130b] shadow transition hover:bg-amber-300 disabled:opacity-45"
                        aria-label="Send message"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Bottom quick-connect strip on non-Connect tabs */}
          {socialTab !== 'connect' && !fbConnected && !googleConnected && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-gradient-to-r from-pink-600/35 to-purple-700/35 px-4 py-3">
              <span className="text-xs font-semibold text-white">
                Sync your profile with Facebook or Google
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void startOAuthFlow('facebook')}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#1877F2] px-3 text-xs font-bold text-white shadow"
                >
                  <FacebookIcon className="h-3.5 w-3.5" />
                  <span>FB</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startOAuthFlow('google')}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#1f1f1f] shadow"
                >
                  <GoogleIcon className="h-3.5 w-3.5" />
                  <span>Google</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===== HOST A TABLE (TIERED ARENA SELECTOR) & OPEN ROOMS (Dedicated Rooms Page) ===== */}
      {initialTab === 'online' && (
      <>
      {wsError && (
        <div className="mt-4 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-100">
          {wsError}
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="panel-glass rounded-3xl border border-white/14 p-5 sm:p-6 lg:col-span-6">
          {tab === 'create' ? (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Host a Table</h2>
                <p className="mt-0.5 text-xs text-white/70">
                  Pick a mode, stake tier, and create a room code to play live.
                </p>
              </div>

              <div>
                <label htmlFor="online-name" className="block text-xs font-medium text-white/80">
                  Display Name
                </label>
                <input
                  id="online-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-white/18 bg-black/25 px-3.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              {/* Mode Tabs */}
              <div>
                <span className="block text-xs font-medium text-white/80">Mode</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {LUDO_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleVariantChange(v.id)}
                      className={`min-h-[50px] cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                        variant === v.id
                          ? 'border-amber-400/80 bg-amber-400/20 text-amber-100 shadow-inner'
                          : 'border-white/12 bg-black/20 text-white/80 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.name}</div>
                      <div className="mt-0.5 text-[10px] opacity-75">{v.shortDesc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Player Count */}
              <div>
                <span className="block text-xs font-medium text-white/80">Players</span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {[2, 3, 4].map((count) => {
                    const locked = variant === 'team' && count !== 4;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={locked}
                        onClick={() => setMaxPlayers(count)}
                        className={`min-h-[40px] rounded-xl font-mono-num text-sm font-bold transition ${
                          maxPlayers === count
                            ? 'cursor-pointer bg-white text-[#3b1e78] shadow-md'
                            : locked
                              ? 'cursor-not-allowed bg-white/5 text-white/25'
                              : 'cursor-pointer bg-white/10 text-white/85 hover:bg-white/18'
                        }`}
                      >
                        {count}P
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tiered Stake Cards */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white/80">Arena Tier & Prize</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-200">
                    <Coins className="h-3.5 w-3.5" />
                    <span className="font-mono-num">{coins.toLocaleString()}</span>
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {STAKE_TIERS.map((tier) => {
                    const ok = coins >= tier.stake;
                    const active = stake === tier.stake;
                    return (
                      <button
                        key={tier.stake}
                        type="button"
                        disabled={!ok}
                        onClick={() => setStake(tier.stake)}
                        className={`flex flex-col items-center justify-center rounded-2xl border bg-gradient-to-b px-2 py-2.5 text-center transition ${tier.accent} ${
                          active
                            ? `${tier.ring} scale-[1.03] shadow-lg ring-2 ring-amber-300/75`
                            : ok
                              ? 'cursor-pointer border-white/15 opacity-90 hover:opacity-100'
                              : 'cursor-not-allowed border-white/10 opacity-40'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-amber-100">
                          {tier.stake > 0 ? <Crown className="h-3 w-3" /> : <Trophy className="h-3 w-3" />}
                          {tier.label}
                        </span>
                        <span className="font-mono-num mt-0.5 text-xs font-extrabold text-white">
                          {tier.stake === 0 ? 'Free' : tier.stake}
                        </span>
                        <span className="font-mono-num text-[9px] text-emerald-200">
                          {tier.stake === 0 ? 'Friendly' : `Win ${tier.prize}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCreateRoom(maxPlayers, stake, variant)}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-5 text-sm font-extrabold text-[#261103] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
              >
                Create {LUDO_VARIANTS.find((x) => x.id === variant)?.name} Room
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Join with Code</h2>
                <p className="mt-0.5 text-xs text-white/70">
                  Enter the 5-letter room code shared by your host.
                </p>
              </div>
              <div>
                <label htmlFor="join-name" className="block text-xs font-medium text-white/80">
                  Display Name
                </label>
                <input
                  id="join-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-white/18 bg-black/25 px-3.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label htmlFor="join-code" className="block text-xs font-medium text-white/80">
                  Room Code
                </label>
                <input
                  id="join-code"
                  type="text"
                  maxLength={5}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="e.g. K7M4P"
                  className="font-mono-num mt-1 min-h-[52px] w-full rounded-xl border border-white/18 bg-black/30 px-4 text-center text-2xl font-bold tracking-[0.26em] text-amber-200 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-white/40 outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={roomCode.length < 4}
                className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 text-sm font-extrabold transition ${
                  roomCode.length >= 4
                    ? 'cursor-pointer bg-amber-400 text-[#1a130b] shadow-lg hover:bg-amber-300'
                    : 'cursor-not-allowed bg-white/10 text-white/40'
                }`}
              >
                Join Table
              </button>
            </form>
          )}
        </div>

        {/* Open Rooms List */}
        <div className="panel-glass rounded-3xl border border-white/14 p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-display text-lg font-bold text-white">Open Rooms</h2>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-white/80 hover:text-amber-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {openRooms.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-white/90">No open rooms yet</p>
              <p className="mt-1 text-xs text-white/65">
                Host a table on the left and share the room code with your family.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {openRooms.map((r) => (
                <div key={r.code} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-amber-200">{r.code}</span>
                      <span className="text-white/25" aria-hidden="true">·</span>
                      <span className="truncate text-sm font-medium text-white">{r.hostName}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-white/70">
                      <span className="capitalize">{r.variant}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-mono-num">{r.playerCount}/{r.maxPlayers}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-mono-num">{r.stake > 0 ? `${r.stake} coins` : 'Free'}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.code)}
                    className="min-h-[38px] cursor-pointer rounded-xl bg-white/15 px-4 text-xs font-bold text-white transition hover:bg-amber-400 hover:text-[#1a130b]"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
};
