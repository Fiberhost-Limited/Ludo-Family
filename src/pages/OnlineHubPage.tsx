import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Globe,
  LogOut,
  Play,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import { LUDO_VARIANTS, type LudoVariant } from '../shared/ludoEngine';
import type { FriendEntry, FriendsApiResponse, PublicRoomSummary } from '../shared/protocol';
import { HumanAvatar, pickHumanAvatarIndex } from '../components/HumanAvatar';

interface OnlineHubPageProps {
  initialTab: 'online' | 'friends';
  initialVariant?: LudoVariant;
  profileId: string;
  playerName: string;
  coins: number;
  openRooms: PublicRoomSummary[];
  loadingRooms: boolean;
  wsError: string | null;
  friendsData: FriendsApiResponse | null;
  loadingFriends: boolean;
  onRefreshFriends: () => void;
  onFacebookConnected: () => void;
  onFacebookDisconnected: () => void;
  onNameChange: (name: string) => void;
  onCreateRoom: (maxPlayers: number, stake: number, variant: LudoVariant) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onBack: () => void;
}

const STAKES = [0, 100, 250, 500];

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.9h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
  </svg>
);

export const OnlineHubPage: React.FC<OnlineHubPageProps> = ({
  initialTab,
  initialVariant = 'classic',
  profileId,
  playerName,
  coins,
  openRooms,
  loadingRooms,
  wsError,
  friendsData,
  loadingFriends,
  onRefreshFriends,
  onFacebookConnected,
  onFacebookDisconnected,
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onBack,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab === 'friends' ? 'create' : 'create');
  const [friendsTab, setFriendsTab] = useState<'online' | 'all'>('online');
  const [variant, setVariant] = useState<LudoVariant>(initialVariant);
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [stake, setStake] = useState(0);
  const [roomCode, setRoomCode] = useState('');
  const [fbConnecting, setFbConnecting] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [fbLoggingOut, setFbLoggingOut] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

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
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setFbConnecting(false);
        setFbError(null);
        onFacebookConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setFbConnecting(false);
        setFbError(typeof event.data.error === 'string' ? event.data.error : 'Facebook login failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onFacebookConnected]);

  useEffect(() => {
    setTab(initialTab === 'friends' ? 'create' : 'create');
  }, [initialTab]);

  useEffect(() => {
    setVariant(initialVariant);
    if (initialVariant === 'team') setMaxPlayers(4);
  }, [initialVariant]);

  const handleVariantChange = (next: LudoVariant) => {
    setVariant(next);
    if (next === 'team') setMaxPlayers(4);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (cleaned.length >= 4) onJoinRoom(cleaned);
  };

  const handleConnectFacebook = async () => {
    setFbError(null);
    setFbConnecting(true);
    try {
      const resp = await fetch(
        `/api/auth/facebook/url?profileId=${encodeURIComponent(profileId)}`,
        { credentials: 'include' },
      );
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setFbConnecting(false);
        setFbError(data.error || 'Facebook Login is not configured yet.');
        return;
      }

      const popup = window.open(data.url, 'fb_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setFbConnecting(false);
        setFbError('Please allow popups to sign in with Facebook.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setFbConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/facebook/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) onFacebookConnected();
          }
        } catch {
          // Ignore transient check failure after manual popup close
        }
      }, 500);
    } catch (err) {
      setFbConnecting(false);
      setFbError(err instanceof Error ? err.message : 'Unable to start Facebook Login.');
    }
  };

  const handleDisconnectFacebook = async () => {
    setFbLoggingOut(true);
    setFbError(null);
    try {
      const resp = await fetch('/api/auth/facebook/logout', {
        method: 'POST',
        credentials: 'include',
      });
      if (resp.ok) onFacebookDisconnected();
    } catch {
      setFbError('Could not disconnect Facebook right now.');
    } finally {
      setFbLoggingOut(false);
    }
  };

  const fbConnected = Boolean(friendsData?.facebookConnected);
  const fbConfigured = friendsData?.facebookConfigured ?? true;
  const onlineFriends = friendsData?.onlineFriends ?? [];
  const allFriends = friendsData?.allFriends ?? [];
  const displayedFriends: FriendEntry[] = friendsTab === 'online' ? onlineFriends : allFriends;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/80 transition hover:text-[#f5f0e6]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Home</span>
      </button>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
            {initialTab === 'friends' ? <UserPlus className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
            <span>{initialTab === 'friends' ? 'Facebook & Private Rooms' : 'Online Multiplayer'}</span>
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">
            {initialTab === 'friends' ? 'Play with Friends' : 'Online Tables'}
          </h1>
        </div>

        <div className="inline-flex gap-1 rounded-xl bg-black/30 p-1">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`min-h-[38px] cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
              tab === 'create' ? 'bg-amber-400 text-[#1a130b]' : 'text-[#d6cec0]/80 hover:text-[#f5f0e6]'
            }`}
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`min-h-[38px] cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
              tab === 'join' ? 'bg-amber-400 text-[#1a130b]' : 'text-[#d6cec0]/80 hover:text-[#f5f0e6]'
            }`}
          >
            Join Room
          </button>
        </div>
      </div>

      {/* Facebook Friends Connect & Online / All Friends Tabs (Friends Page) */}
      {initialTab === 'friends' && (
        <section className="panel-glass mt-5 rounded-3xl border border-white/15 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {fbConnected && friendsData?.currentUser ? (
                <>
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-[#1877F2]/80">
                    <HumanAvatar
                      index={pickHumanAvatarIndex(friendsData.currentUser.fbId)}
                      imageUrl={friendsData.currentUser.avatarUrl}
                      alt={friendsData.currentUser.name}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">
                      {friendsData.currentUser.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-200">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      <span>Facebook Connected · Profile photo synced</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1877F2] text-white shadow-lg ring-1 ring-white/40">
                    <FacebookIcon className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-white">
                      Facebook Friends
                    </h2>
                    <p className="text-[11px] text-white/75">
                      Sign in with Facebook to sync your profile photo and challenge friends.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {fbConnected ? (
                <>
                  <button
                    type="button"
                    onClick={onRefreshFriends}
                    disabled={loadingFriends}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-white/25"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingFriends ? 'animate-spin' : ''}`} />
                    <span>Sync</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnectFacebook}
                    disabled={fbLoggingOut}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white/85 transition hover:bg-rose-500/70 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectFacebook}
                  disabled={fbConnecting}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#1877F2] px-4 text-xs font-bold text-white shadow-lg ring-1 ring-white/30 transition hover:brightness-110 active:scale-95 disabled:opacity-60"
                >
                  <FacebookIcon className="h-4 w-4" />
                  <span>{fbConnecting ? 'Connecting...' : 'Continue with Facebook'}</span>
                </button>
              )}
            </div>
          </div>

          {fbError && (
            <div className="mt-3 rounded-xl border border-amber-300/40 bg-amber-500/20 px-3.5 py-2.5 text-xs font-medium text-amber-100">
              {fbError}
            </div>
          )}

          {/* Online & All Friends Tabs */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/15 pt-4">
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
                <span>Online ({onlineFriends.length})</span>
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
                <span>All Friends ({allFriends.length})</span>
              </button>
            </div>
          </div>

          <div className="mt-3">
            {!fbConnected ? (
              <div className="rounded-2xl bg-black/20 px-4 py-7 text-center">
                <p className="text-xs font-semibold text-white/90">
                  {fbConfigured
                    ? 'Connect Facebook to see your online and all Ludo Family friends.'
                    : 'Add FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in Settings > Secrets to enable Facebook Friends.'}
                </p>
                <p className="mt-1 text-[11px] text-white/65">
                  You can also create or join a private room below using a 5-letter code.
                </p>
              </div>
            ) : loadingFriends && displayedFriends.length === 0 ? (
              <div className="rounded-2xl bg-black/20 px-4 py-7 text-center text-xs text-white/75">
                Loading your Facebook friends...
              </div>
            ) : displayedFriends.length === 0 ? (
              <div className="rounded-2xl bg-black/20 px-4 py-7 text-center">
                <p className="text-xs font-semibold text-white/90">
                  {friendsTab === 'online'
                    ? 'No Facebook friends are online right now.'
                    : 'None of your Facebook friends have joined Ludo Family yet.'}
                </p>
                <p className="mt-1 text-[11px] text-white/65">
                  Create a room code below and invite them to play together.
                </p>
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
                          {friend.stats && (
                            <>
                              <span className="mx-1.5">·</span>
                              <span>
                                {friend.stats.wins}W / {friend.stats.matchesPlayed}M
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {friend.roomCode ? (
                      <button
                        type="button"
                        onClick={() => onJoinRoom(friend.roomCode!)}
                        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 text-xs font-bold text-[#07261c] transition hover:brightness-105 active:scale-95"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Join</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCreateRoom(2, 0, 'classic')}
                        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-amber-400 hover:text-[#1a130b]"
                      >
                        <span>Invite</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {wsError && (
        <div className="mt-4 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-100">
          {wsError}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="panel-glass rounded-3xl border border-white/12 p-6 lg:col-span-6">
          {tab === 'create' ? (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Host a Table</h2>
                <p className="mt-1 text-xs text-[#d6cec0]/75">
                  Pick a rule set, create a room code, and invite family or add AI bots.
                </p>
              </div>

              <div>
                <label htmlFor="online-name" className="block text-xs font-medium text-[#d6cec0]/80">
                  Display Name
                </label>
                <input
                  id="online-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black/25 px-3.5 text-sm text-[#f5f0e6] outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#d6cec0]/80">Rule Set</span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {LUDO_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleVariantChange(v.id)}
                      className={`min-h-[54px] cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                        variant === v.id
                          ? 'border-amber-400/75 bg-amber-400/18 text-amber-100'
                          : 'border-white/10 bg-black/20 text-[#d6cec0] hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.name}</div>
                      <div className="mt-0.5 text-[11px] opacity-75">{v.shortDesc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#d6cec0]/80">Players</span>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[2, 3, 4].map((count) => {
                    const locked = variant === 'team' && count !== 4;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={locked}
                        onClick={() => setMaxPlayers(count)}
                        className={`min-h-[42px] rounded-xl font-mono-num text-sm font-semibold transition ${
                          maxPlayers === count
                            ? 'cursor-pointer bg-white text-[#3b1e78] shadow-md'
                            : locked
                              ? 'cursor-not-allowed bg-white/4 text-[#d6cec0]/25'
                              : 'cursor-pointer bg-white/8 text-[#d6cec0] hover:bg-white/16'
                        }`}
                      >
                        {count}P
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#d6cec0]/80">Entry Stake</span>
                  <span className="inline-flex items-center gap-1 text-amber-200">
                    <Coins className="h-3.5 w-3.5" />
                    <span className="font-mono-num">{coins.toLocaleString()}</span>
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {STAKES.map((s) => {
                    const ok = coins >= s;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={!ok}
                        onClick={() => setStake(s)}
                        className={`min-h-[40px] cursor-pointer rounded-xl font-mono-num text-xs font-semibold transition ${
                          stake === s
                            ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/60'
                            : ok
                              ? 'bg-white/8 text-[#d6cec0] hover:bg-white/15'
                              : 'cursor-not-allowed bg-white/4 text-[#d6cec0]/30'
                        }`}
                      >
                        {s === 0 ? 'Free' : s}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCreateRoom(maxPlayers, stake, variant)}
                className="flex min-h-[50px] w-full cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-5 text-sm font-bold text-[#1a130b] shadow-lg transition hover:bg-amber-300 active:scale-[0.98]"
              >
                Create {LUDO_VARIANTS.find((x) => x.id === variant)?.name} Room
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoinSubmit} className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Join with Code</h2>
                <p className="mt-1 text-xs text-[#d6cec0]/75">
                  Enter the 5-letter room code shared by your host.
                </p>
              </div>

              <div>
                <label htmlFor="join-name" className="block text-xs font-medium text-[#d6cec0]/80">
                  Display Name
                </label>
                <input
                  id="join-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onNameChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black/25 px-3.5 text-sm text-[#f5f0e6] outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label htmlFor="join-code" className="block text-xs font-medium text-[#d6cec0]/80">
                  Room Code
                </label>
                <input
                  id="join-code"
                  type="text"
                  maxLength={5}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="e.g. K7M4P"
                  className="font-mono-num mt-1.5 min-h-[52px] w-full rounded-xl border border-white/15 bg-black/30 px-4 text-center text-2xl font-bold tracking-[0.26em] text-amber-200 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#d6cec0]/40 outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                disabled={roomCode.length < 4}
                className={`flex min-h-[50px] w-full items-center justify-center rounded-xl px-5 text-sm font-bold transition ${
                  roomCode.length >= 4
                    ? 'cursor-pointer bg-amber-400 text-[#1a130b] shadow-lg hover:bg-amber-300 active:scale-[0.98]'
                    : 'cursor-not-allowed bg-white/10 text-[#d6cec0]/40'
                }`}
              >
                Join Table
              </button>
            </form>
          )}
        </div>

        {/* Open Rooms List */}
        <div className="panel-glass rounded-3xl border border-white/12 p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">Open Rooms</h2>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#d6cec0]/80 hover:text-amber-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {openRooms.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-[#f5f0e6]/85">No open rooms yet</p>
              <p className="mt-1 text-xs text-[#d6cec0]/65">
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
                      <span className="truncate text-sm font-medium text-[#f5f0e6]">{r.hostName}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#d6cec0]/70">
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
                    className="min-h-[38px] cursor-pointer rounded-xl bg-white/12 px-4 text-xs font-semibold text-[#f5f0e6] transition hover:bg-amber-400 hover:text-[#1a130b]"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
