import React, { useRef, useState } from 'react';
import { Camera, Check, Coins, Gift, Trash2, Upload } from 'lucide-react';
import { AVATAR_OPTIONS, getAvatarById } from '../services/avatars';
import { HUMAN_AVATAR_PRESETS, getHumanPresetById } from '../components/HumanAvatar';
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
  onSelectLegend: (legendId: string) => void;
  onUseFacebookPhoto: () => void;
  onUploadPhoto: (dataUrl: string) => void;
  onRemovePhoto: () => void;
  onClaimDailyBonus: () => void;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TARGET_SIZE = 256;

async function compressSquareImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = Math.min(img.naturalWidth, img.naturalHeight);
        if (size <= 0) {
          reject(new Error('Invalid image dimensions.'));
          return;
        }
        const sx = Math.floor((img.naturalWidth - size) / 2);
        const sy = Math.floor((img.naturalHeight - size) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = TARGET_SIZE;
        canvas.height = TARGET_SIZE;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process the selected image.'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, TARGET_SIZE, TARGET_SIZE);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (dataUrl.length > 160_000) {
          resolve(canvas.toDataURL('image/jpeg', 0.64));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onUpdateName,
  onSelectAvatar,
  onSelectLegend,
  onUseFacebookPhoto,
  onUploadPhoto,
  onRemovePhoto,
  onClaimDailyBonus,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const avatar = getAvatarById(profile.avatarId);
  const AvatarIcon = avatar.icon;
  const selectedLegend = getHumanPresetById(profile.avatarId);
  const displayedPhoto =
    profile.customPhotoDataUrl
      ? profile.customPhotoDataUrl
      : profile.avatarMode === 'legend' && selectedLegend
        ? selectedLegend.src
        : profile.avatarMode === 'emblem'
          ? null
          : profile.avatarUrl || null;
  const bonusReady = canClaimDailyBonus(profile);
  const nextDay = getNextStreakDay(profile);
  const level = 1 + Math.floor(profile.stats.wins / 3);
  const winRate =
    profile.stats.matchesPlayed > 0
      ? Math.round((profile.stats.wins / profile.stats.matchesPlayed) * 100)
      : 0;

  const handleOpenPicker = () => {
    setPhotoError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setPhotoError('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setPhotoError('Please choose an image smaller than 5 MB.');
      return;
    }

    setUploading(true);
    setPhotoError(null);
    try {
      const compressed = await compressSquareImage(file);
      onUploadPhoto(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to add photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <div>
        <p className="text-xs font-medium text-amber-200/90">Player Card & Progress</p>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">Your Profile</h1>
      </div>

      {/* Player Card, Photo Upload & Avatar Picker */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative flex w-fit shrink-0 flex-col items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload profile photo"
            />
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={uploading}
              aria-label="Add or change profile photo"
              className="group relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full text-white shadow-xl ring-2 ring-amber-300/75 transition hover:scale-[1.03] active:scale-[0.97] disabled:opacity-60"
              style={{ background: avatar.bg }}
            >
              {displayedPhoto ? (
                <img
                  src={displayedPhoto}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <AvatarIcon className="h-10 w-10" />
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                <Camera className="h-6 w-6 text-white drop-shadow" />
              </span>
            </button>
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={uploading}
              aria-label="Upload photo"
              className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-amber-400 text-[#1d1205] shadow-lg ring-2 ring-white transition hover:bg-amber-300 active:scale-95"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="profile-name-input" className="block text-xs font-medium text-[#d6cec0]/75">
                Display Name
              </label>
              {profile.facebook && (
                <span className="rounded-full bg-[#1877F2]/30 px-2 py-0.5 text-[10px] font-bold text-sky-100 ring-1 ring-[#1877F2]/60">
                  Facebook Connected
                </span>
              )}
            </div>
            <input
              id="profile-name-input"
              type="text"
              maxLength={18}
              value={profile.name}
              onChange={(e) => onUpdateName(e.target.value)}
              className="min-h-[44px] w-full max-w-xs rounded-xl border border-white/15 bg-black/25 px-3.5 text-sm font-semibold text-[#f5f0e6] outline-none focus:border-amber-400"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenPicker}
                disabled={uploading}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/18 px-3 text-xs font-semibold text-white transition hover:bg-white/30 active:scale-95 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploading
                    ? 'Saving...'
                    : profile.customPhotoDataUrl
                      ? 'Change Photo'
                      : 'Add Photo'}
                </span>
              </button>
              {profile.customPhotoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoError(null);
                    onRemovePhoto();
                  }}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/40 hover:text-white active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
              {profile.avatarUrl &&
                (profile.customPhotoDataUrl || profile.avatarMode !== 'photo') && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoError(null);
                      onUseFacebookPhoto();
                    }}
                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#1877F2]/35 px-3 text-xs font-semibold text-sky-100 ring-1 ring-[#1877F2]/60 transition hover:bg-[#1877F2]/55 active:scale-95"
                  >
                    <span>Use Facebook Photo</span>
                  </button>
                )}
            </div>
            {photoError && (
              <p role="alert" className="text-xs font-medium text-rose-200">
                {photoError}
              </p>
            )}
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

        <div className="mt-6 space-y-5 border-t border-white/10 pt-5">
          <div>
            <span className="block text-xs font-medium text-[#d6cec0]/75">
              Choose Avatar Emblem
            </span>
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-8">
              {AVATAR_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected =
                  !profile.customPhotoDataUrl &&
                  profile.avatarMode === 'emblem' &&
                  opt.id === profile.avatarId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPhotoError(null);
                      onSelectAvatar(opt.id);
                    }}
                    aria-label={`Use ${opt.label} icon`}
                    title={opt.label}
                    className={`flex h-12 cursor-pointer items-center justify-center rounded-2xl text-white transition ${
                      selected
                        ? 'ring-2 ring-amber-300 scale-105 shadow-lg'
                        : 'opacity-80 hover:opacity-100 hover:scale-[1.03]'
                    }`}
                    style={{ background: opt.bg }}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#d6cec0]/75">
              Legend Avatars ({HUMAN_AVATAR_PRESETS.length})
            </span>
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
              {HUMAN_AVATAR_PRESETS.map((preset) => {
                const selected =
                  !profile.customPhotoDataUrl &&
                  profile.avatarMode === 'legend' &&
                  profile.avatarId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPhotoError(null);
                      onSelectLegend(preset.id);
                    }}
                    aria-label={`Select ${preset.label} legend avatar`}
                    title={`${preset.label} · ${preset.role}`}
                    className={`group flex cursor-pointer flex-col items-center gap-1 rounded-2xl p-1.5 transition ${
                      selected
                        ? 'bg-amber-400/20 ring-2 ring-amber-300 shadow-lg'
                        : 'bg-black/18 ring-1 ring-white/10 hover:bg-white/12 hover:ring-white/30'
                    }`}
                  >
                    <span className="h-12 w-12 overflow-hidden rounded-full ring-1 ring-white/40 transition group-hover:scale-105 sm:h-14 sm:w-14">
                      <img
                        src={preset.src}
                        alt={preset.label}
                        draggable={false}
                        className="h-full w-full object-cover object-top"
                      />
                    </span>
                    <span className="w-full truncate text-center text-[10px] font-semibold text-white/90">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Daily Bonus Streak */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Daily Bonus Streak</h2>
            <p className="mt-0.5 text-xs text-[#d6cec0]/70">
              Current streak: Day {profile.dailyBonus.streakDay} of 7
            </p>
          </div>
          {bonusReady && (
            <button
              type="button"
              onClick={onClaimDailyBonus}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-bold text-[#1a130b] transition hover:bg-amber-300 active:scale-95"
            >
              <Gift className="h-4 w-4" />
              <span>Claim Day {nextDay} (+{DAILY_BONUS_REWARDS[nextDay - 1]})</span>
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-7 gap-2">
          {DAILY_BONUS_REWARDS.map((amount, idx) => {
            const day = idx + 1;
            const claimed = day <= profile.dailyBonus.streakDay && !bonusReady
              ? true
              : day < nextDay && profile.dailyBonus.lastClaimDate !== null;
            const isToday = bonusReady && day === nextDay;
            return (
              <div
                key={day}
                className={`flex flex-col items-center rounded-2xl border px-1 py-3 text-center ${
                  isToday
                    ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                    : claimed
                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-black/20 text-[#d6cec0]/65'
                }`}
              >
                <span className="text-[10px] font-semibold">D{day}</span>
                <span className="mt-1.5 flex h-6 w-6 items-center justify-center">
                  {claimed ? <Check className="h-4 w-4" /> : <Coins className="h-4 w-4" />}
                </span>
                <span className="font-mono-num mt-1 text-[11px] font-bold">{amount}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Career Stats */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Career Statistics</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Matches Played', value: profile.stats.matchesPlayed },
            { label: 'Total Wins', value: profile.stats.wins },
            { label: 'Win Rate', value: `${winRate}%` },
            { label: 'Tokens Captured', value: profile.stats.captures },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-black/22 px-4 py-4">
              <div className="font-mono-num text-2xl font-bold text-[#f5f0e6]">{stat.value}</div>
              <div className="mt-1 text-xs text-[#d6cec0]/65">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Match History */}
      <section className="panel-glass rounded-3xl border border-white/12 p-6">
        <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Recent Matches</h2>
        {profile.matchHistory.length === 0 ? (
          <p className="mt-4 text-sm text-[#d6cec0]/65">
            Finish your first match to see your history here.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-white/10">
            {profile.matchHistory.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      m.rank === 1 ? 'text-amber-300' : 'text-[#d6cec0]/75'
                    }`}
                  >
                    #{m.rank}
                  </span>
                  <span className="font-medium capitalize text-[#f5f0e6]">
                    {m.mode === 'ai' ? 'vs AI' : m.mode === 'online' ? 'Online' : 'Pass & Play'}
                  </span>
                  <span className="text-xs text-[#d6cec0]/60">
                    {m.players}P · {m.captures} captures
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono-num text-xs">
                  <span className="text-amber-200">+{m.coinsEarned} coins</span>
                  <span className="text-[#d6cec0]/50">{m.date}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
