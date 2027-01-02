import React from 'react';
import {
  Bot,
  Crown,
  Dices,
  Gem,
  Gift,
  Globe,
  Play,
  PlayCircle,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import {
  DAILY_BONUS_REWARDS,
  canClaimDailyBonus,
  getNextStreakDay,
  type PlayerProfile,
} from '../services/storage';
import type { BoardTheme } from '../services/themes';
import type { LudoVariant } from '../shared/ludoEngine';

export interface SavedMatchSummary {
  variant: LudoVariant;
  mode: 'ai' | 'local';
  turnNumber: number;
  playerCount: number;
}

interface HomePageProps {
  profile: PlayerProfile;
  theme: BoardTheme;
  adsRemainingToday: number;
  savedMatch?: SavedMatchSummary | null;
  onResumeMatch?: () => void;
  onDiscardSavedMatch?: () => void;
  onSelectMode: (mode: 'online' | 'friends' | 'ai' | 'local', variant?: LudoVariant) => void;
  onQuickStartMatch: (playerCount: 2 | 4) => void;
  onClaimDailyBonus: () => void;
  onWatchAdForCoins: () => void;
  onWatchAdForGems: () => void;
  onOpenShop: () => void;
  onOpenProfile: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  profile,
  theme,
  adsRemainingToday,
  savedMatch = null,
  onResumeMatch,
  onDiscardSavedMatch,
  onSelectMode,
  onQuickStartMatch,
  onClaimDailyBonus,
  onWatchAdForCoins,
  onWatchAdForGems,
  onOpenShop,
  onOpenProfile,
}) => {
  const bonusReady = canClaimDailyBonus(profile);
  const nextDay = getNextStreakDay(profile);
  const bonusCoins = DAILY_BONUS_REWARDS[nextDay - 1] ?? 50;
  const winRate =
    profile.stats.matchesPlayed > 0
      ? Math.round((profile.stats.wins / profile.stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="relative mx-auto flex w-full max-w-2xl flex-col gap-5 px-3 pb-3 pt-4 sm:px-5 lg:pb-4 lg:pt-6">
      {/* Subtle translucent center watermark emblem (original Ludo Family brand) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] -z-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center opacity-[0.12] select-none"
      >
        <Crown className="h-14 w-14 text-white" />
        <span className="font-display mt-1 text-5xl font-black tracking-tight text-white">
          LUDO
        </span>
        <span className="text-lg font-extrabold tracking-[0.28em] text-white">
          FAMILY
        </span>
      </div>

      {/* Resume Unfinished Offline Match Card */}
      {savedMatch && onResumeMatch && (
        <section
          aria-label="Resume saved match"
          className="ios-glass-strong relative z-10 flex items-center justify-between gap-3 rounded-3xl border border-emerald-300/60 px-4 py-3 shadow-xl"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />
              <span className="text-xs font-extrabold tracking-wide text-white">
                Match in Progress
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-white/85">
              {savedMatch.mode === 'ai' ? 'vs Computer' : 'Pass & Play'} · {savedMatch.playerCount}P ·{' '}
              <span className="capitalize">{savedMatch.variant}</span> · Turn {savedMatch.turnNumber}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onDiscardSavedMatch && (
              <button
                type="button"
                onClick={onDiscardSavedMatch}
                aria-label="Discard saved match"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/30 bg-white/15 text-white/90 transition hover:bg-rose-500/70 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onResumeMatch}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 text-xs font-extrabold text-white shadow-lg ring-1 ring-white/60 transition hover:brightness-105 active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Resume</span>
            </button>
          </div>
        </section>
      )}

      {/* Top 3 Glass Milestone Badges (matching reference layout) */}
      <section className="relative z-10 mx-auto grid w-full max-w-sm grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onClaimDailyBonus}
          className="ios-glass group flex cursor-pointer flex-col items-center rounded-2xl px-2 py-2.5 text-center transition hover:scale-[1.03] active:scale-[0.97]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1d1205] shadow-md ring-1 ring-white/60">
            <Crown className="h-5 w-5" />
          </span>
          <span className="mt-1.5 text-[11px] font-bold text-white">Day {nextDay}</span>
          <span className="font-mono-num text-[10px] text-amber-200">
            {bonusReady ? `+${bonusCoins}` : 'Claimed'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="ios-glass group flex cursor-pointer flex-col items-center rounded-2xl px-2 py-2.5 text-center transition hover:scale-[1.03] active:scale-[0.97]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-rose-300 to-rose-500 text-white shadow-md ring-1 ring-white/60">
            <Trophy className="h-5 w-5" />
          </span>
          <span className="mt-1.5 text-[11px] font-bold text-white">
            {profile.stats.wins} Wins
          </span>
          <span className="font-mono-num text-[10px] text-white/80">{winRate}% rate</span>
        </button>

        <button
          type="button"
          onClick={onWatchAdForCoins}
          disabled={adsRemainingToday <= 0}
          className={`ios-glass group flex flex-col items-center rounded-2xl px-2 py-2.5 text-center transition ${
            adsRemainingToday > 0
              ? 'cursor-pointer hover:scale-[1.03] active:scale-[0.97]'
              : 'cursor-not-allowed opacity-60'
          }`}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 text-[#1d1205] shadow-md ring-1 ring-white/70">
            <PlayCircle className="h-5 w-5" />
          </span>
          <span className="mt-1.5 text-[11px] font-bold text-white">Mega Win</span>
          <span className="font-mono-num text-[10px] text-amber-200">+150 Coins</span>
        </button>
      </section>

      {/* Middle Arena: Flanking Left/Right Glass Action Rails + Center Feature Glass Banner */}
      <section className="relative z-10 grid grid-cols-[62px_1fr_62px] items-center gap-2.5 sm:grid-cols-[72px_1fr_72px] sm:gap-3.5">
        {/* Left Floating Glass Rail */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onWatchAdForCoins}
            disabled={adsRemainingToday <= 0}
            aria-label="Watch rewarded ad for free coins"
            className="ios-glass-badge relative flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer disabled:opacity-50"
          >
            {adsRemainingToday > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 font-mono-num text-[10px] font-bold text-white shadow ring-1 ring-white/60">
                {adsRemainingToday}
              </span>
            )}
            <Video className="h-6 w-6 text-amber-200 drop-shadow-sm" />
            <span className="mt-1 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-sm">
              Free
            </span>
          </button>

          <button
            type="button"
            onClick={onWatchAdForGems}
            disabled={adsRemainingToday <= 0}
            aria-label="Watch rewarded ad for free gems"
            className="ios-glass-badge relative flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer disabled:opacity-50"
          >
            <Gem className="h-6 w-6 text-emerald-200 drop-shadow-sm" />
            <span className="mt-1 text-[9px] font-bold text-white">Gems</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('ai')}
            aria-label="Play vs Computer"
            className="ios-glass-badge flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer"
          >
            <Bot className="h-6 w-6 text-sky-200 drop-shadow-sm" />
            <span className="mt-1 text-[9px] font-bold text-white">vs AI</span>
          </button>
        </div>

        {/* Center Highlight Glass Card */}
        <div className="ios-glass-strong relative flex min-h-[168px] flex-col items-center justify-between overflow-hidden rounded-3xl p-4 text-center sm:min-h-[188px] sm:p-5">
          {/* Specular liquid glass gleam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -top-12 h-32 w-48 rotate-12 rounded-full bg-white/30 blur-2xl"
          />

          <div className="relative flex w-full items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-white/30">
              <Sparkles className="h-3 w-3" />
              <span>{theme.name}</span>
            </span>
            <span className="font-mono-num text-[10px] font-semibold text-white/85">
              4 Rule Sets
            </span>
          </div>

          <div className="relative my-2 flex items-center justify-center gap-3.5">
            <img
              src="/src/assets/images/ludo_family_splash_1798559328741.jpg"
              alt="Ludo Family"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl object-cover shadow-lg ring-2 ring-white/60 sm:h-20 sm:w-20"
            />
            <div className="text-left">
              <h1 className="font-display text-2xl font-bold leading-tight text-white drop-shadow-sm sm:text-3xl">
                Ludo Family
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-white/85">
                {bonusReady
                  ? `Day ${nextDay} bonus: +${bonusCoins} coins ready!`
                  : 'Classic · Quick · Master · 2v2 Team'}
              </p>
            </div>
          </div>

          <div className="relative flex w-full gap-2">
            <button
              type="button"
              onClick={bonusReady ? onClaimDailyBonus : () => onSelectMode('friends')}
              className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 text-xs font-extrabold text-white shadow-lg ring-1 ring-white/50 transition hover:brightness-105 active:scale-[0.97]"
            >
              {bonusReady ? (
                <>
                  <Gift className="h-4 w-4" />
                  <span>Claim +{bonusCoins} Coins</span>
                </>
              ) : (
                <>
                  <Globe className="h-4 w-4" />
                  <span>Play Online Now</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Floating Glass Rail */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onClaimDailyBonus}
            aria-label="Daily bonus gift"
            className="ios-glass-badge relative flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer"
          >
            {bonusReady && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 font-mono-num text-[10px] font-bold text-white shadow ring-1 ring-white/60">
                1
              </span>
            )}
            <Gift className="h-6 w-6 text-rose-200 drop-shadow-sm" />
            <span className="mt-1 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-sm">
              {bonusReady ? 'Claim' : 'Done'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            aria-label="Open 3D Dice Skins"
            className="ios-glass-badge flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer"
          >
            <Dices className="h-6 w-6 text-amber-200 drop-shadow-sm" />
            <span className="mt-1 text-[9px] font-bold text-white">Dice</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            aria-label="Open Board Themes"
            className="ios-glass-badge flex flex-col items-center justify-center rounded-2xl p-2 text-center transition hover:scale-[1.05] active:scale-[0.95] cursor-pointer"
          >
            <Sparkles className="h-6 w-6 text-violet-200 drop-shadow-sm" />
            <span className="mt-1 text-[9px] font-bold text-white">Themes</span>
          </button>
        </div>
      </section>

      {/* Primary Big 2-Player & 4-Player Glass Hero Cards (matching reference layout) */}
      <section className="relative z-10 grid grid-cols-2 gap-3 sm:gap-4" aria-label="Quick match modes">
        <button
          type="button"
          onClick={() => onQuickStartMatch(2)}
          className="ios-glass-gold group relative flex min-h-[158px] cursor-pointer flex-col items-center justify-between overflow-hidden rounded-3xl p-4 text-center text-white transition-all duration-150 hover:-translate-y-1 hover:brightness-105 active:scale-[0.97] sm:min-h-[178px] sm:p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/35 blur-xl transition-transform duration-300 group-hover:scale-125"
          />
          <div className="relative flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold text-white ring-1 ring-white/40">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              <span>FAST</span>
            </span>
            <Dices className="h-5 w-5 text-white/90 drop-shadow-sm" />
          </div>
          <div className="relative -my-1 flex items-center justify-center">
            <span
              className="font-display text-6xl font-black leading-none text-white drop-shadow-[0_6px_14px_rgba(140,65,0,0.45)] sm:text-7xl"
              style={{ WebkitTextStroke: '1.5px rgba(255,250,220,0.65)' }}
            >
              2
            </span>
          </div>
          <div className="relative">
            <div className="font-display text-lg font-extrabold leading-tight drop-shadow-sm">
              2 Player
            </div>
            <div className="text-[11px] font-semibold text-white/90">Offline · Pass & Play</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onQuickStartMatch(4)}
          className="ios-glass-violet group relative flex min-h-[158px] cursor-pointer flex-col items-center justify-between overflow-hidden rounded-3xl p-4 text-center text-white transition-all duration-150 hover:-translate-y-1 hover:brightness-105 active:scale-[0.97] sm:min-h-[178px] sm:p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/30 blur-xl transition-transform duration-300 group-hover:scale-125"
          />
          <div className="relative flex w-full items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold text-white ring-1 ring-white/40">
              CLASSIC
            </span>
            <Users className="h-5 w-5 text-white/90 drop-shadow-sm" />
          </div>
          <div className="relative -my-1 flex items-center justify-center">
            <span
              className="font-display text-6xl font-black leading-none text-white drop-shadow-[0_6px_14px_rgba(38,24,112,0.5)] sm:text-7xl"
              style={{ WebkitTextStroke: '1.5px rgba(236,232,255,0.65)' }}
            >
              4
            </span>
          </div>
          <div className="relative">
            <div className="font-display text-lg font-extrabold leading-tight drop-shadow-sm">
              4 Player
            </div>
            <div className="text-[11px] font-semibold text-white/90">Offline · Pass & Play</div>
          </div>
        </button>
      </section>

      {/* Secondary 3-Tile Glass Row (matching reference bottom trio) */}
      <section className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-3.5" aria-label="Multiplayer and local modes">
        <button
          type="button"
          onClick={() => onSelectMode('online')}
          className="ios-glass group flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-amber-300 to-rose-500 text-white shadow-md ring-1 ring-white/60">
            <UserPlus className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-bold leading-tight text-white">Private Table</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('friends', 'team')}
          className="ios-glass group flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-sky-300 to-blue-600 text-white shadow-md ring-1 ring-white/60">
            <Shield className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-bold leading-tight text-white">Team Up Online</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('local')}
          className="ios-glass group flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97]"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-emerald-300 to-green-600 text-white shadow-md ring-1 ring-white/60">
            <Users className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-bold leading-tight text-white">Pass & Play</span>
        </button>
      </section>
    </div>
  );
};
