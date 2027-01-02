import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Gift,
  Lock,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AVATAR_OPTIONS, getAvatarById } from '../services/avatars';
import {
  HUMAN_AVATAR_PRESETS,
  getAvatarFrameClass,
  getHumanPresetById,
} from '../components/HumanAvatar';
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
  onOpenShopAvatars: () => void;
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

const PROFILE_AVATAR_PAGE_SIZE = 12;

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onUpdateName,
  onSelectAvatar,
  onSelectLegend,
  onOpenShopAvatars,
  onUseFacebookPhoto,
  onUploadPhoto,
  onRemovePhoto,
  onClaimDailyBonus,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [avatarFilter, setAvatarFilter] = useState<'all' | 'animated' | 'art' | 'legend'>('all');
  const [visibleCount, setVisibleCount] = useState(PROFILE_AVATAR_PAGE_SIZE);

  const startEditName = () => {
    setNameDraft(profile.name);
    setIsEditingName(true);
    window.setTimeout(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }, 0);
  };

  const commitNameEdit = () => {
    const trimmed = nameDraft.trim().slice(0, 18);
    if (trimmed && trimmed !== profile.name) {
      onUpdateName(trimmed);
    }
    setIsEditingName(false);
  };

  const cancelNameEdit = () => {
    setNameDraft(profile.name);
    setIsEditingName(false);
  };

  const unlockedSet = useMemo(() => new Set(profile.unlockedAvatars ?? []), [profile.unlockedAvatars]);

  const animatedPresets = HUMAN_AVATAR_PRESETS.filter((p) => Boolean(p.animation));
  const artPresets = HUMAN_AVATAR_PRESETS.filter((p) => !p.animation && p.category === 'art');
  const legendPresets = HUMAN_AVATAR_PRESETS.filter(
    (p) => !p.animation && p.category !== 'art' && p.category !== 'animated',
  );
  const filteredPresets =
    avatarFilter === 'animated'
      ? animatedPresets
      : avatarFilter === 'art'
        ? artPresets
        : avatarFilter === 'legend'
          ? legendPresets
          : [...animatedPresets, ...artPresets, ...legendPresets];
  const visiblePresets = filteredPresets.slice(0, visibleCount);
  const remainingPresets = Math.max(0, filteredPresets.length - visiblePresets.length);

  const avatar = getAvatarById(profile.avatarId);
  const AvatarIcon = avatar.icon;
  const selectedLegend = getHumanPresetById(profile.avatarId);
  const activeFrameClass =
    !profile.customPhotoDataUrl && profile.avatarMode === 'legend' && selectedLegend
      ? getAvatarFrameClass(selectedLegend.animation)
      : '';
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
      <section className="panel-glass rounded-3xl border border-white/12 p-5 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative flex w-fit shrink-0 flex-col items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload profile photo"
            />
            <div className={`rounded-full p-[3px] ${activeFrameClass}`}>
              <button
                type="button"
                onClick={handleOpenPicker}
                disabled={uploading}
                aria-label="Add or change profile photo"
                className={`group relative flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full text-white shadow-xl transition hover:scale-[1.03] active:scale-[0.97] disabled:opacity-60 sm:h-24 sm:w-24 ${
                  activeFrameClass ? 'ring-1 ring-white/50 avatar-sheen' : 'ring-2 ring-amber-300/75'
                }`}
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
                  <AvatarIcon className="h-9 w-9 sm:h-10 sm:w-10" />
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                  <Camera className="h-5 w-5 text-white drop-shadow sm:h-6 sm:w-6" />
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={uploading}
              aria-label="Upload photo"
              className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-amber-400 text-[#1d1205] shadow-lg ring-2 ring-white transition hover:bg-amber-300 active:scale-95 sm:h-8 sm:w-8"
            >
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Name + inline pen edit button */}
            {isEditingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={nameInputRef}
                  id="profile-name-input"
                  type="text"
                  maxLength={18}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitNameEdit();
                    if (e.key === 'Escape') cancelNameEdit();
                  }}
                  aria-label="Edit display name"
                  className="min-h-[38px] w-full max-w-[200px] rounded-xl border border-amber-300/70 bg-black/30 px-3 text-sm font-bold text-[#f5f0e6] outline-none focus:border-amber-300"
                />
                <button
                  type="button"
                  onClick={commitNameEdit}
                  aria-label="Save display name"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-emerald-400 text-[#052418] transition hover:bg-emerald-300 active:scale-95"
                >
                  <Check className="h-4 w-4 stroke-[2.6]" />
                </button>
                <button
                  type="button"
                  onClick={cancelNameEdit}
                  aria-label="Cancel name edit"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-xl font-bold leading-tight text-[#f5f0e6] sm:text-2xl">
                  {profile.name}
                </h2>
                <button
                  type="button"
                  onClick={startEditName}
                  aria-label="Edit display name"
                  title="Edit name"
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-amber-200 transition hover:bg-amber-400 hover:text-[#1d1205] active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {profile.facebook && (
                  <span className="rounded-full bg-[#1877F2]/30 px-2 py-0.5 text-[10px] font-bold text-sky-100 ring-1 ring-[#1877F2]/60">
                    Facebook Connected
                  </span>
                )}
              </div>
            )}

            {/* Compact level & balance stats directly under name */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#d6cec0]/85 sm:text-xs">
              <span className="font-mono-num font-bold text-amber-200">Lv.{level}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{profile.coins.toLocaleString()} coins</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-emerald-200">{profile.gems} gems</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{profile.rerollTokens} re-rolls</span>
            </div>

            {/* Compact quick match statistics directly under balances */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-white/85">
              <span>
                <strong className="font-mono-num text-white">{profile.stats.matchesPlayed}</strong>{' '}
                <span className="text-[#d6cec0]/70">Matches</span>
              </span>
              <span>
                <strong className="font-mono-num text-amber-200">{profile.stats.wins}</strong>{' '}
                <span className="text-[#d6cec0]/70">Wins</span>
              </span>
              <span>
                <strong className="font-mono-num text-emerald-200">{winRate}%</strong>{' '}
                <span className="text-[#d6cec0]/70">Win</span>
              </span>
              <span>
                <strong className="font-mono-num text-sky-200">{profile.stats.captures}</strong>{' '}
                <span className="text-[#d6cec0]/70">Captures</span>
              </span>
            </div>

            {/* Photo action buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleOpenPicker}
                disabled={uploading}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-xl bg-white/18 px-2.5 text-[11px] font-semibold text-white transition hover:bg-white/30 active:scale-95 disabled:opacity-60"
              >
                <Upload className="h-3 w-3" />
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
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/40 hover:text-white active:scale-95"
                >
                  <Trash2 className="h-3 w-3" />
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
                    className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-xl bg-[#1877F2]/35 px-2.5 text-[11px] font-semibold text-sky-100 ring-1 ring-[#1877F2]/60 transition hover:bg-[#1877F2]/55 active:scale-95"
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="block text-xs font-medium text-[#d6cec0]/75">
                  Avatars — Animated, Art & Legends ({filteredPresets.length})
                </span>
                <button
                  type="button"
                  onClick={onOpenShopAvatars}
                  className="cursor-pointer rounded-lg bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 transition hover:bg-amber-400/35"
                >
                  Open Ludo Shop
                </button>
              </div>
              <div className="no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-black/25 p-1 ring-1 ring-white/10">
                {(
                  [
                    { id: 'all', label: `All (${HUMAN_AVATAR_PRESETS.length})` },
                    { id: 'animated', label: `Animated (${animatedPresets.length})` },
                    { id: 'art', label: `Art (${artPresets.length})` },
                    { id: 'legend', label: `Legends (${legendPresets.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAvatarFilter(tab.id);
                      setVisibleCount(PROFILE_AVATAR_PAGE_SIZE);
                    }}
                    className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-bold whitespace-nowrap transition ${
                      avatarFilter === tab.id
                        ? 'bg-amber-400 text-[#1d1205] shadow-sm'
                        : 'text-[#d6cec0]/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {visiblePresets.map((preset) => {
                const isUnlocked = Boolean(preset.isDefaultUnlocked) || unlockedSet.has(preset.id);
                const selected =
                  !profile.customPhotoDataUrl &&
                  profile.avatarMode === 'legend' &&
                  profile.avatarId === preset.id;
                const frameClass = getAvatarFrameClass(preset.animation);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPhotoError(null);
                      if (isUnlocked) {
                        onSelectLegend(preset.id);
                      } else {
                        onOpenShopAvatars();
                      }
                    }}
                    aria-label={
                      isUnlocked
                        ? `Select ${preset.label} avatar`
                        : `Unlock ${preset.label} in Ludo Shop`
                    }
                    title={
                      isUnlocked
                        ? `${preset.label} · ${preset.role}`
                        : `Locked — Get ${preset.label} in Ludo Shop`
                    }
                    className={`group relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl p-2 transition ${
                      selected
                        ? 'bg-amber-400/20 ring-2 ring-amber-300 shadow-lg'
                        : isUnlocked
                          ? 'bg-black/18 ring-1 ring-white/10 hover:bg-white/12 hover:ring-white/30'
                          : 'bg-black/28 ring-1 ring-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="relative">
                      <span
                        className={`block h-12 w-12 p-[2px] transition group-hover:scale-105 sm:h-14 sm:w-14 ${frameClass}`}
                      >
                        <span
                          className={`block h-full w-full overflow-hidden rounded-full ring-1 ring-white/40 ${
                            preset.animation ? 'avatar-sheen' : ''
                          } ${!isUnlocked ? 'opacity-70' : ''}`}
                        >
                          <img
                            src={preset.src}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="h-full w-full object-cover object-top"
                          />
                        </span>
                      </span>
                      {preset.animation && (
                        <span
                          className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-fuchsia-500 text-white shadow ring-1 ring-white/80"
                          title="Animated avatar"
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                        </span>
                      )}
                      {!isUnlocked && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1f102f]/90 text-amber-300 shadow ring-1 ring-amber-300/60"
                          title="Buy in Ludo Shop"
                        >
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <span className="w-full truncate text-center text-[10px] font-semibold text-white/90">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {filteredPresets.length > PROFILE_AVATAR_PAGE_SIZE && (
              <div className="mt-4 flex justify-center">
                {remainingPresets > 0 ? (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PROFILE_AVATAR_PAGE_SIZE)}
                    className="panel-glass inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-2xl border border-white/20 px-5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
                  >
                    <span>See More ({remainingPresets} more)</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(PROFILE_AVATAR_PAGE_SIZE)}
                    className="panel-glass inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-2xl border border-white/20 px-5 text-xs font-bold text-white/85 transition hover:bg-white/20 active:scale-95"
                  >
                    <span>Show Less</span>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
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
