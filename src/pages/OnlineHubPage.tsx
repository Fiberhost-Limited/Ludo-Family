import React, { useEffect, useState } from 'react';
import { ArrowLeft, Coins, Globe, RefreshCw, UserPlus } from 'lucide-react';
import { LUDO_VARIANTS, type LudoVariant } from '../shared/ludoEngine';
import type { PublicRoomSummary } from '../shared/protocol';

interface OnlineHubPageProps {
  initialTab: 'online' | 'friends';
  initialVariant?: LudoVariant;
  playerName: string;
  coins: number;
  openRooms: PublicRoomSummary[];
  loadingRooms: boolean;
  wsError: string | null;
  onNameChange: (name: string) => void;
  onCreateRoom: (maxPlayers: number, stake: number, variant: LudoVariant) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onBack: () => void;
}

const STAKES = [0, 100, 250, 500];

export const OnlineHubPage: React.FC<OnlineHubPageProps> = ({
  initialTab,
  initialVariant = 'classic',
  playerName,
  coins,
  openRooms,
  loadingRooms,
  wsError,
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onBack,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab === 'friends' ? 'join' : 'create');
  const [variant, setVariant] = useState<LudoVariant>(initialVariant);
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [stake, setStake] = useState(0);
  const [roomCode, setRoomCode] = useState('');

  useEffect(() => {
    setTab(initialTab === 'friends' ? 'join' : 'create');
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
            <span>{initialTab === 'friends' ? 'Private Family Room' : 'Online Multiplayer'}</span>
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

              {/* Rule Variant Architecture Selector */}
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
