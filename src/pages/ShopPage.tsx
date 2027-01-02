import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Dices,
  Gem,
  Gift,
  LayoutGrid,
  Lock,
  PlayCircle,
  Sparkles,
  UserCircle2,
  Zap,
} from 'lucide-react';
import { BOARD_THEMES, type BoardThemeId } from '../services/themes';
import { DICE_SKINS, type DiceSkinId } from '../services/diceSkins';
import { DAILY_REWARDED_AD_LIMIT } from '../services/admob';
import {
  HUMAN_AVATAR_PRESETS,
  getAvatarFrameClass,
  type HumanPreset,
} from '../components/HumanAvatar';
import ludoFamilyLogo from '../assets/images/ludo_family_logo_1798557904216.jpg';

export type ShopTabId = 'avatars' | 'boards' | 'dice' | 'boosts' | 'free';

interface ShopPageProps {
  initialTab?: ShopTabId;
  coins: number;
  gems: number;
  rerollTokens: number;
  unlockedThemes: BoardThemeId[];
  activeTheme: BoardThemeId;
  unlockedDiceSkins: DiceSkinId[];
  activeDiceSkin: DiceSkinId;
  unlockedAvatars: string[];
  activeAvatarId: string;
  activeAvatarMode?: 'photo' | 'emblem' | 'legend';
  hasCustomPhoto: boolean;
  adsWatchedToday: number;
  onSelectTheme: (id: BoardThemeId) => void;
  onBuyTheme: (id: BoardThemeId, price: number) => void;
  onSelectDiceSkin: (id: DiceSkinId) => void;
  onBuyDiceSkin: (id: DiceSkinId, priceGems: number) => void;
  onSelectAvatar: (id: string) => void;
  onBuyAvatar: (id: string, currency: 'coins' | 'gems', price: number) => void;
  onBuyRerollPack: (tokens: number, price: number) => void;
  onWatchAdForCoins: () => void;
  onWatchAdForGems: () => void;
  onWatchAdForReroll: () => void;
}

const SHOP_TABS: Array<{
  id: ShopTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'avatars', label: 'Avatars', icon: UserCircle2 },
  { id: 'boards', label: 'Boards', icon: LayoutGrid },
  { id: 'dice', label: 'Dice', icon: Dices },
  { id: 'boosts', label: 'Boosts', icon: Zap },
  { id: 'free', label: 'Free', icon: Gift },
];

const AVATAR_PAGE_SIZE = 12;

export const ShopPage: React.FC<ShopPageProps> = ({
  initialTab = 'avatars',
  coins,
  gems,
  rerollTokens,
  unlockedThemes,
  activeTheme,
  unlockedDiceSkins,
  activeDiceSkin,
  unlockedAvatars,
  activeAvatarId,
  activeAvatarMode,
  hasCustomPhoto,
  adsWatchedToday,
  onSelectTheme,
  onBuyTheme,
  onSelectDiceSkin,
  onBuyDiceSkin,
  onSelectAvatar,
  onBuyAvatar,
  onBuyRerollPack,
  onWatchAdForCoins,
  onWatchAdForGems,
  onWatchAdForReroll,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTabId>(initialTab);
  const [avatarFilter, setAvatarFilter] = useState<'all' | 'animated' | 'free' | 'owned'>('all');
  const [visibleAvatarCount, setVisibleAvatarCount] = useState(AVATAR_PAGE_SIZE);
  const tabButtonRefs = useRef<Partial<Record<ShopTabId, HTMLButtonElement | null>>>({});
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setVisibleAvatarCount(AVATAR_PAGE_SIZE);
  }, [avatarFilter]);

  useEffect(() => {
    tabButtonRefs.current[activeTab]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeTab]);

  const adsRemaining = Math.max(0, DAILY_REWARDED_AD_LIMIT - adsWatchedToday);
  const progressPct = Math.min(100, (adsWatchedToday / DAILY_REWARDED_AD_LIMIT) * 100);

  const unlockedSet = useMemo(() => new Set(unlockedAvatars), [unlockedAvatars]);

  // Show animated avatars first, then fresh art/vector avatars, then legends.
  const orderedAvatars = useMemo<HumanPreset[]>(() => {
    const animated = HUMAN_AVATAR_PRESETS.filter((p) => Boolean(p.animation));
    const freshArt = HUMAN_AVATAR_PRESETS.filter((p) => !p.animation && p.category === 'art');
    const legends = HUMAN_AVATAR_PRESETS.filter(
      (p) => !p.animation && p.category !== 'art' && p.category !== 'animated',
    );
    return [...animated, ...freshArt, ...legends];
  }, []);

  const animatedCount = useMemo(
    () => orderedAvatars.filter((p) => Boolean(p.animation)).length,
    [orderedAvatars],
  );
  const freeCount = useMemo(
    () => orderedAvatars.filter((p) => Boolean(p.isDefaultUnlocked)).length,
    [orderedAvatars],
  );
  const ownedCount = useMemo(
    () => orderedAvatars.filter((p) => unlockedSet.has(p.id) || p.isDefaultUnlocked).length,
    [orderedAvatars, unlockedSet],
  );

  const filteredAvatars = useMemo(() => {
    switch (avatarFilter) {
      case 'animated':
        return orderedAvatars.filter((p) => Boolean(p.animation));
      case 'free':
        return orderedAvatars.filter((p) => Boolean(p.isDefaultUnlocked));
      case 'owned':
        return orderedAvatars.filter((p) => unlockedSet.has(p.id) || p.isDefaultUnlocked);
      default:
        return orderedAvatars;
    }
  }, [avatarFilter, orderedAvatars, unlockedSet]);

  const visibleAvatars = filteredAvatars.slice(0, visibleAvatarCount);
  const remainingAvatars = Math.max(0, filteredAvatars.length - visibleAvatars.length);

  const switchTabByOffset = (delta: -1 | 1) => {
    const currentIdx = SHOP_TABS.findIndex((t) => t.id === activeTab);
    const nextIdx = currentIdx + delta;
    if (nextIdx >= 0 && nextIdx < SHOP_TABS.length) {
      setActiveTab(SHOP_TABS[nextIdx].id);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      switchTabByOffset(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      {/* Header & Balances */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-amber-200/90">Avatars, Boards, Dice & Rewards</p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">Ludo Shop</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="flex items-center gap-1.5 text-amber-200">
            <Coins className="h-4 w-4 text-amber-300" />
            <span className="font-mono-num font-bold">{coins.toLocaleString()}</span>
          </div>
          <span className="text-white/25" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-emerald-200">
            <Gem className="h-4 w-4 text-emerald-300" />
            <span className="font-mono-num font-bold">{gems}</span>
          </div>
          <span className="text-white/25" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[#d6cec0]/85">
            <Sparkles className="h-4 w-4 text-sky-300" />
            <span className="font-mono-num">{rerollTokens}</span>
          </div>
        </div>
      </div>

      {/* Horizontal Swipeable Shop Tabs */}
      <div
        role="tablist"
        aria-label="Ludo Shop categories"
        className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1"
      >
        {SHOP_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const count =
            tab.id === 'avatars'
              ? HUMAN_AVATAR_PRESETS.length
              : tab.id === 'boards'
                ? BOARD_THEMES.length
                : tab.id === 'dice'
                  ? DICE_SKINS.length
                  : tab.id === 'boosts'
                    ? 3
                    : adsRemaining;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabButtonRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`snap-center inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-2xl px-4 text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                active
                  ? 'bg-amber-400 text-[#1d1205] shadow-[0_8px_22px_rgba(245,158,11,0.38)]'
                  : 'panel-glass border border-white/15 text-white/85 hover:bg-white/20 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                  active ? 'bg-[#1d1205]/15 text-[#1d1205]' : 'bg-white/15 text-white/85'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Swipeable Tab Content Area */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="min-h-[380px] touch-pan-y"
      >
        {/* AVATARS TAB */}
        {activeTab === 'avatars' && (
          <section className="animate-toast-in space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
                  Avatars & Animated Portraits
                </h2>
                <p className="text-xs text-[#d6cec0]/75">
                  Swipe left or right to switch tabs · {animatedCount} animated avatars included.
                </p>
              </div>
              <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: `All (${orderedAvatars.length})` },
                    { id: 'animated', label: `Animated (${animatedCount})` },
                    { id: 'free', label: `Free (${freeCount})` },
                    { id: 'owned', label: `Owned (${ownedCount})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setAvatarFilter(pill.id)}
                    className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                      avatarFilter === pill.id
                        ? 'bg-white text-[#34165c] shadow-sm'
                        : 'bg-black/22 text-white/80 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visibleAvatars.map((preset) => {
                const isUnlocked = Boolean(preset.isDefaultUnlocked) || unlockedSet.has(preset.id);
                const isEquipped =
                  !hasCustomPhoto &&
                  activeAvatarMode === 'legend' &&
                  activeAvatarId === preset.id;
                const isGemItem = typeof preset.priceGems === 'number' && preset.priceGems > 0;
                const price = isGemItem ? (preset.priceGems ?? 0) : (preset.priceCoins ?? 0);
                const affordable = isGemItem ? gems >= price : coins >= price;
                const frameClass = getAvatarFrameClass(preset.animation);

                return (
                  <div
                    key={preset.id}
                    className={`panel-glass flex flex-col justify-between rounded-3xl border p-3.5 transition ${
                      isEquipped
                        ? 'border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.28)]'
                        : preset.animation
                          ? 'border-amber-200/35'
                          : 'border-white/12'
                    }`}
                  >
                    <div className="flex flex-col items-center text-center">
                      <div className="relative mb-3 mt-1">
                        <div className={`h-16 w-16 p-[2px] sm:h-20 sm:w-20 ${frameClass}`}>
                          <div
                            className={`h-full w-full overflow-hidden rounded-full ring-1 ring-white/50 ${
                              preset.animation ? 'avatar-sheen' : ''
                            }`}
                          >
                            <img
                              src={preset.src}
                              alt={preset.label}
                              referrerPolicy="no-referrer"
                              draggable={false}
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                        </div>
                        {preset.animation && (
                          <span className="absolute -bottom-1.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-400 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow">
                            <Sparkles className="h-2.5 w-2.5" />
                            Live
                          </span>
                        )}
                      </div>

                      <h3 className="font-display w-full truncate text-sm font-semibold text-[#f5f0e6]">
                        {preset.label}
                      </h3>
                      <p className="mt-0.5 text-[10px] font-medium text-[#d6cec0]/72">
                        {preset.role}
                      </p>
                    </div>

                    <div className="mt-3">
                      {isEquipped ? (
                        <div className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/25 text-xs font-bold text-emerald-100">
                          <Check className="h-3.5 w-3.5" />
                          <span>Equipped</span>
                        </div>
                      ) : isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectAvatar(preset.id)}
                          className="min-h-[38px] w-full cursor-pointer rounded-xl bg-white/16 text-xs font-bold text-white transition hover:bg-white/28 active:scale-95"
                        >
                          Equip
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() =>
                            onBuyAvatar(preset.id, isGemItem ? 'gems' : 'coins', price)
                          }
                          className={`flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl font-mono-num text-xs font-bold transition active:scale-95 ${
                            affordable
                              ? isGemItem
                                ? 'cursor-pointer bg-emerald-400 text-[#0b231b] hover:bg-emerald-300'
                                : 'cursor-pointer bg-amber-400 text-[#1a130b] hover:bg-amber-300'
                              : 'cursor-not-allowed bg-white/8 text-[#d6cec0]/40'
                          }`}
                        >
                          {isGemItem ? (
                            <Gem className="h-3.5 w-3.5" />
                          ) : (
                            <Coins className="h-3.5 w-3.5" />
                          )}
                          <span>{price}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* See More / Show Less */}
            {filteredAvatars.length > AVATAR_PAGE_SIZE && (
              <div className="flex justify-center pt-1">
                {remainingAvatars > 0 ? (
                  <button
                    type="button"
                    onClick={() => setVisibleAvatarCount((prev) => prev + AVATAR_PAGE_SIZE)}
                    className="panel-glass inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-white/25 px-6 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
                  >
                    <span>See More ({remainingAvatars} more)</span>
                    <ChevronDown className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVisibleAvatarCount(AVATAR_PAGE_SIZE)}
                    className="panel-glass inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border border-white/20 px-6 text-xs font-bold text-white/85 transition hover:bg-white/20 active:scale-95"
                  >
                    <span>Show Less</span>
                    <ChevronUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* BOARDS TAB */}
        {activeTab === 'boards' && (
          <section className="animate-toast-in space-y-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">Board Themes</h2>
              <p className="text-xs text-[#d6cec0]/75">
                Tap any unlocked theme preview to equip it immediately.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {BOARD_THEMES.map((theme) => {
                const unlocked = unlockedThemes.includes(theme.id);
                const active = activeTheme === theme.id;
                const affordable = coins >= theme.price;

                return (
                  <div
                    key={theme.id}
                    className={`panel-glass flex flex-col overflow-hidden rounded-3xl border transition ${
                      active ? 'border-amber-400/75' : 'border-white/12'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!unlocked || active}
                      onClick={() => unlocked && !active && onSelectTheme(theme.id)}
                      className={`flex h-36 w-full items-center justify-center p-5 transition ${
                        unlocked && !active ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
                      }`}
                      style={{ backgroundColor: theme.frameOuter }}
                      aria-label={`${theme.name} board theme preview`}
                    >
                      <div
                        className="grid h-full w-32 grid-cols-2 grid-rows-2 gap-1.5 rounded-xl border-2 p-2 shadow-lg"
                        style={{
                          backgroundColor: theme.boardBg,
                          borderColor: theme.frameAccent,
                        }}
                      >
                        <div className="rounded-sm" style={{ backgroundColor: theme.yards.red.main }} />
                        <div className="rounded-sm" style={{ backgroundColor: theme.yards.green.main }} />
                        <div className="rounded-sm" style={{ backgroundColor: theme.yards.blue.main }} />
                        <div className="rounded-sm" style={{ backgroundColor: theme.yards.yellow.main }} />
                      </div>
                    </button>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-display text-lg font-semibold text-[#f5f0e6]">
                        {theme.name}
                      </h3>
                      <p className="mt-1 flex-1 text-xs leading-relaxed text-[#d6cec0]/75">
                        {theme.description}
                      </p>
                      <div className="mt-4">
                        {active ? (
                          <div className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 text-xs font-semibold text-emerald-200">
                            <Check className="h-4 w-4" />
                            <span>Equipped</span>
                          </div>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => onSelectTheme(theme.id)}
                            className="min-h-[42px] w-full cursor-pointer rounded-xl bg-white/14 text-xs font-semibold text-[#f5f0e6] transition hover:bg-white/24"
                          >
                            Equip Board
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!affordable}
                            onClick={() => onBuyTheme(theme.id, theme.price)}
                            className={`flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl font-mono-num text-xs font-bold transition ${
                              affordable
                                ? 'cursor-pointer bg-amber-400 text-[#1a130b] hover:bg-amber-300'
                                : 'cursor-not-allowed bg-white/8 text-[#d6cec0]/40'
                            }`}
                          >
                            <Lock className="h-3.5 w-3.5" />
                            <span>Unlock · {theme.price}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* DICE TAB */}
        {activeTab === 'dice' && (
          <section className="animate-toast-in space-y-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">3D Dice Skins</h2>
              <p className="text-xs text-[#d6cec0]/75">
                Customize your rolling cube with unique finishes and pips.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {DICE_SKINS.map((skin) => {
                const unlocked = unlockedDiceSkins.includes(skin.id);
                const active = activeDiceSkin === skin.id;
                const affordable = gems >= skin.priceGems;

                return (
                  <div
                    key={skin.id}
                    className={`panel-glass flex flex-col justify-between rounded-3xl border p-5 transition ${
                      active ? 'border-emerald-400/70' : 'border-white/12'
                    }`}
                  >
                    <div>
                      <div className="mb-4 flex h-24 items-center justify-center rounded-2xl bg-black/22">
                        <div
                          className="grid h-14 w-14 grid-cols-3 grid-rows-3 gap-0.5 rounded-xl p-2 shadow-[0_10px_22px_rgba(0,0,0,0.45)]"
                          style={{
                            background: skin.faceBg,
                            border: `1px solid ${skin.faceBorder}`,
                            boxShadow: `${skin.faceInnerShadow}, 0 10px 22px rgba(0,0,0,0.45)`,
                          }}
                        >
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
                            const show = [0, 2, 4, 6, 8].includes(idx);
                            return (
                              <span
                                key={idx}
                                className={`h-2.5 w-2.5 self-center justify-self-center rounded-full ${
                                  show ? '' : 'invisible'
                                }`}
                                style={
                                  show
                                    ? { background: idx === 4 ? skin.accentPipBg : skin.pipBg }
                                    : undefined
                                }
                              />
                            );
                          })}
                        </div>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#f5f0e6]">
                        {skin.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#d6cec0]/72">
                        {skin.description}
                      </p>
                    </div>

                    <div className="mt-4">
                      {active ? (
                        <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 text-xs font-semibold text-emerald-200">
                          <Check className="h-3.5 w-3.5" />
                          <span>Equipped</span>
                        </div>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectDiceSkin(skin.id)}
                          className="min-h-[40px] w-full cursor-pointer rounded-xl bg-white/14 text-xs font-semibold text-[#f5f0e6] hover:bg-white/24"
                        >
                          Equip Die
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => onBuyDiceSkin(skin.id, skin.priceGems)}
                          className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl font-mono-num text-xs font-bold transition ${
                            affordable
                              ? 'cursor-pointer bg-emerald-400 text-[#0b231b] hover:bg-emerald-300'
                              : 'cursor-not-allowed bg-white/8 text-[#d6cec0]/40'
                          }`}
                        >
                          <Gem className="h-3.5 w-3.5" />
                          <span>{skin.priceGems} Gems</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BOOSTS TAB */}
        {activeTab === 'boosts' && (
          <section className="animate-toast-in space-y-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
                Lucky Re-roll Tokens
              </h2>
              <p className="text-xs text-[#d6cec0]/75">
                Get a second chance on a tough roll during offline matches.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="panel-glass flex flex-col justify-between rounded-2xl border border-white/12 p-5">
                <div>
                  <div className="text-sm font-semibold text-[#f5f0e6]">1 Free Re-roll</div>
                  <p className="mt-1 text-xs text-[#d6cec0]/70">Watch one short rewarded video ad.</p>
                </div>
                <button
                  type="button"
                  disabled={adsRemaining <= 0}
                  onClick={onWatchAdForReroll}
                  className={`mt-5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                    adsRemaining > 0
                      ? 'cursor-pointer bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                      : 'cursor-not-allowed bg-white/6 text-[#d6cec0]/35'
                  }`}
                >
                  <PlayCircle className="h-4 w-4" />
                  <span>Watch Ad (+1)</span>
                </button>
              </div>

              {[
                { tokens: 1, price: 100, label: 'Single Token', desc: 'Handy for close finishes.' },
                { tokens: 3, price: 240, label: 'Family Pack (Save 20%)', desc: 'Three re-rolls for weekend matches.' },
              ].map((pack) => {
                const affordable = coins >= pack.price;
                return (
                  <div
                    key={pack.tokens}
                    className="panel-glass flex flex-col justify-between rounded-2xl border border-white/12 p-5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#f5f0e6]">{pack.label}</div>
                      <p className="mt-1 text-xs text-[#d6cec0]/70">{pack.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => onBuyRerollPack(pack.tokens, pack.price)}
                      className={`mt-5 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl font-mono-num text-xs font-bold transition ${
                        affordable
                          ? 'cursor-pointer bg-white/14 text-[#f5f0e6] hover:bg-amber-400 hover:text-[#1a130b]'
                          : 'cursor-not-allowed bg-white/6 text-[#d6cec0]/35'
                      }`}
                    >
                      <Coins className="h-3.5 w-3.5" />
                      <span>Buy for {pack.price}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* FREE REWARDS TAB */}
        {activeTab === 'free' && (
          <section className="animate-toast-in space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
                Free Daily Rewards
              </h2>
              <p className="text-xs text-[#d6cec0]/75">
                Watch optional short videos to earn free coins, gems, and re-rolls.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="panel-glass flex flex-col justify-between gap-4 rounded-3xl border border-amber-300/25 p-5">
                <div className="flex items-center gap-3.5">
                  <img
                    src={ludoFamilyLogo}
                    alt="Ludo Family coin reward"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-lg ring-1 ring-amber-300/40"
                  />
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#f5f0e6]">
                      Free Coins Ad
                    </h3>
                    <p className="text-xs text-[#d6cec0]/75">
                      Watch one rewarded video for +150 coins.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[#d6cec0]/65">
                      {adsWatchedToday}/{DAILY_REWARDED_AD_LIMIT}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={adsRemaining <= 0}
                    onClick={onWatchAdForCoins}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                      adsRemaining > 0
                        ? 'cursor-pointer bg-amber-400 text-[#1a130b] hover:bg-amber-300'
                        : 'cursor-not-allowed bg-white/10 text-[#d6cec0]/40'
                    }`}
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>+150 Coins</span>
                  </button>
                </div>
              </div>

              <div className="panel-glass flex flex-col justify-between gap-4 rounded-3xl border border-emerald-300/25 p-5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-300/30">
                    <Gem className="h-7 w-7" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#f5f0e6]">
                      Free Gems Ad
                    </h3>
                    <p className="text-xs text-[#d6cec0]/75">
                      Unlock animated avatars & dice faster with +5 gems.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={adsRemaining <= 0}
                    onClick={onWatchAdForGems}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                      adsRemaining > 0
                        ? 'cursor-pointer bg-emerald-400 text-[#0b231b] hover:bg-emerald-300'
                        : 'cursor-not-allowed bg-white/10 text-[#d6cec0]/40'
                    }`}
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>+5 Gems</span>
                  </button>
                </div>
              </div>

              <div className="panel-glass flex flex-col justify-between gap-4 rounded-3xl border border-sky-300/25 p-5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-200 ring-1 ring-sky-300/30">
                    <Sparkles className="h-7 w-7" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#f5f0e6]">
                      Free Re-roll Ad
                    </h3>
                    <p className="text-xs text-[#d6cec0]/75">
                      Earn +1 Lucky Re-roll token for tough turns.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={adsRemaining <= 0}
                    onClick={onWatchAdForReroll}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                      adsRemaining > 0
                        ? 'cursor-pointer bg-sky-400 text-[#072133] hover:bg-sky-300'
                        : 'cursor-not-allowed bg-white/10 text-[#d6cec0]/40'
                    }`}
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>+1 Re-roll</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Subtle swipe pagination dots */}
      <div className="flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
        {SHOP_TABS.map((t) => (
          <span
            key={t.id}
            className={`h-1.5 rounded-full transition-all ${
              activeTab === t.id ? 'w-6 bg-amber-300' : 'w-1.5 bg-white/30'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
