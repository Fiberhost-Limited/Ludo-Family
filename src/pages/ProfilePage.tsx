import React from 'react';
import { Check, Coins, Gift } from 'lucide-react';
import { AVATAR_OPTIONS, getAvatarById } from '../services/avatars';
import {
  DAILY_BONUS_REWARDS,
  canClaimDailyBonus,
  getNextStreakDay,
  type PlayerProfile,
} from '../services/storage';

interface ProfilePageProps {
  profile: PlayerProfile;
  onUpdateName: (name: string) => void;
  onSelectAvatar: (avatarId: string) => void;
  onClaimDailyBonus: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onUpdateName,
  onSelectAvatar,
  onClaimDailyBonus,
}) => {
  const avatar = getAvatarById(profile.avatarId);
  const AvatarIcon = avatar.icon;
  const bonusReady = canClaimDailyBonus(profile);
  const nextDay = getNextStreakDay(profile);
  const level = 1 + Math.floor(profile.stats.wins / 3);
  const winRate =
    profile.stats.matchesPlayed > 0
      ? Math.round((profile.stats.wins / profile.stats.matchesPlayed) * 100)
      : 0;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <div>
        <p className="text-xs font-medium text-amber-200/90">Player Card & Progress</p>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">Your Profile</h1>
      </div>

      {/* Player Card & Avatar Picker */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl text-white shadow-xl ring-2 ring-amber-300/45"
            style={{ background: avatar.bg }}
          >
            <AvatarIcon className="h-9 w-9" />
          </span>

          <div className="flex-1 space-y-2">
            <label htmlFor="profile-name-input" className="block text-xs font-medium text-[#d6cec0]/75">
              Display Name
            </label>
            <input
              id="profile-name-input"
              type="text"
              maxLength={18}
              value={profile.name}
              onChange={(e) => onUpdateName(e.target.value)}
              className="min-h-[44px] w-full max-w-xs rounded-xl border border-white/15 bg-black/25 px-3.5 text-sm font-semibold text-[#f5f0e6] outline-none focus:border-amber-400"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#d6cec0]/75">
              <span className="font-mono-num text-amber-200">Level {level}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{profile.coins.toLocaleString()} coins</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-emerald-200">{profile.gems} gems</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{profile.rerollTokens} re-roll tokens</span>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-white/10 pt-5">
          <span className="block text-xs font-medium text-[#d6cec0]/75">Choose Avatar Emblem</span>
          <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-8">
            {AVATAR_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = opt.id === profile.avatarId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectAvatar(opt.id)}
                  aria-label={`Select ${opt.label} avatar`}
                  className={`flex h-12 cursor-pointer items-center justify-center rounded-2xl text-white transition ${
                    selected
                      ? 'ring-2 ring-amber-300 scale-105 shadow-lg'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ background: opt.bg }}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="panel-glass grid grid-cols-2 gap-5 rounded-3xl border border-white/12 p-6 sm:grid-cols-5">
        {[
          { label: 'Matches', value: profile.stats.matchesPlayed },
          { label: 'Wins', value: profile.stats.wins, accent: true },
          { label: 'Win Rate', value: `${winRate}%` },
          { label: 'Captures', value: profile.stats.captures },
          { label: 'Sixes Rolled', value: profile.stats.sixesRolled },
        ].map((item) => (
          <div key={item.label}>
            <div
              className={`font-mono-num text-2xl font-bold ${
                item.accent ? 'text-amber-300' : 'text-[#f5f0e6]'
              }`}
            >
              {item.value}
            </div>
            <div className="mt-0.5 text-xs text-[#d6cec0]/70">{item.label}</div>
          </div>
        ))}
      </section>

      {/* 7-Day Daily Bonus Streak */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Gift className="h-5 w-5 text-emerald-300" />
            <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
              7-Day Daily Bonus
            </h2>
          </div>
          <button
            type="button"
            disabled={!bonusReady}
            onClick={onClaimDailyBonus}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold transition ${
              bonusReady
                ? 'cursor-pointer bg-emerald-400 text-[#0b231b] hover:bg-emerald-300'
                : 'cursor-not-allowed bg-white/8 text-[#d6cec0]/45'
            }`}
          >
            {bonusReady ? `Claim Day ${nextDay} (+${DAILY_BONUS_REWARDS[nextDay - 1]})` : 'Claimed Today'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {DAILY_BONUS_REWARDS.map((amount, idx) => {
            const day = idx + 1;
            const claimed =
              !bonusReady
                ? day <= profile.dailyBonus.streakDay
                : day < nextDay;
            const isToday = bonusReady && day === nextDay;

            return (
              <div
                key={day}
                className={`flex flex-col items-center rounded-2xl border py-3 text-center ${
                  isToday
                    ? 'border-amber-400/70 bg-amber-400/18 text-amber-100'
                    : claimed
                      ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                      : 'border-white/10 bg-black/20 text-[#d6cec0]/65'
                }`}
              >
                <span className="text-[11px] font-medium">Day {day}</span>
                <span className="font-mono-num mt-1 text-sm font-bold">{amount}</span>
                {claimed && <Check className="mt-1 h-3.5 w-3.5 text-emerald-300" />}
              </div>
            );
          })}
        </div>
      </section>

      {/* Match History */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Recent Matches</h2>
        {profile.matchHistory.length === 0 ? (
          <p className="mt-3 text-xs text-[#d6cec0]/65">
            Finish your first match to see placement, captures, and coin payouts here.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-white/10">
            {profile.matchHistory.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono-num w-8 font-bold ${
                      m.rank === 1 ? 'text-amber-300' : 'text-[#d6cec0]/80'
                    }`}
                  >
                    #{m.rank}
                  </span>
                  <span className="font-semibold text-[#f5f0e6]">
                    {m.mode === 'online' ? 'Online Match' : m.mode === 'ai' ? 'vs Computer' : 'Pass & Play'}
                  </span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#d6cec0]/70">{m.players}P</span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#d6cec0]/70">{m.captures} captures</span>
                </div>
                <div className="flex items-center gap-2 text-amber-200">
                  <Coins className="h-3.5 w-3.5 text-amber-300" />
                  <span className="font-mono-num font-semibold">+{m.coinsEarned}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
