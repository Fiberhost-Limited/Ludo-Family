import React from 'react';
import { Check, Coins, Gem, Lock, PlayCircle, Sparkles } from 'lucide-react';
import { BOARD_THEMES, type BoardThemeId } from '../services/themes';
import { DICE_SKINS, type DiceSkinId } from '../services/diceSkins';
import { DAILY_REWARDED_AD_LIMIT } from '../services/admob';

interface ShopPageProps {
  coins: number;
  gems: number;
  rerollTokens: number;
  unlockedThemes: BoardThemeId[];
  activeTheme: BoardThemeId;
  unlockedDiceSkins: DiceSkinId[];
  activeDiceSkin: DiceSkinId;
  adsWatchedToday: number;
  onSelectTheme: (id: BoardThemeId) => void;
  onBuyTheme: (id: BoardThemeId, price: number) => void;
  onSelectDiceSkin: (id: DiceSkinId) => void;
  onBuyDiceSkin: (id: DiceSkinId, priceGems: number) => void;
  onBuyRerollPack: (tokens: number, price: number) => void;
  onWatchAdForCoins: () => void;
  onWatchAdForGems: () => void;
  onWatchAdForReroll: () => void;
}

export const ShopPage: React.FC<ShopPageProps> = ({
  coins,
  gems,
  rerollTokens,
  unlockedThemes,
  activeTheme,
  unlockedDiceSkins,
  activeDiceSkin,
  adsWatchedToday,
  onSelectTheme,
  onBuyTheme,
  onSelectDiceSkin,
  onBuyDiceSkin,
  onBuyRerollPack,
  onWatchAdForCoins,
  onWatchAdForGems,
  onWatchAdForReroll,
}) => {
  const adsRemaining = Math.max(0, DAILY_REWARDED_AD_LIMIT - adsWatchedToday);
  const progressPct = Math.min(100, (adsWatchedToday / DAILY_REWARDED_AD_LIMIT) * 100);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-amber-200/90">Coins, Gems, Dice & Boards</p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">Family Shop</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="flex items-center gap-1.5 text-amber-200">
            <Coins className="h-4 w-4 text-amber-300" />
            <span className="font-mono-num font-bold">{coins.toLocaleString()}</span>
          </div>
          <span className="text-white/25" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-emerald-200">
            <Gem className="h-4 w-4 text-emerald-300" />
            <span className="font-mono-num font-bold">{gems} gems</span>
          </div>
          <span className="text-white/25" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 text-[#d6cec0]/85">
            <Sparkles className="h-4 w-4 text-sky-300" />
            <span className="font-mono-num">{rerollTokens}</span>
          </div>
        </div>
      </div>

      {/* Rewarded Ads Free Coins & Free Gems */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="panel-glass flex flex-col justify-between gap-4 rounded-3xl border border-amber-300/25 p-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/src/assets/images/ludo_family_logo_1798557904216.jpg"
              alt="Ludo Family coin reward"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-lg ring-1 ring-amber-300/40"
            />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">Free Coins Ad</h2>
              <p className="text-xs text-[#d6cec0]/75">Watch one rewarded video for +150 coins.</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-amber-400 transition-all" style={{ width: `${progressPct}%` }} />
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
              <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">Free Gems Ad</h2>
              <p className="text-xs text-[#d6cec0]/75">Unlock 3D dice skins faster with +5 gems.</p>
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
              <span>Watch Ad (+5 Gems)</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3D Dice Skins */}
      <section>
        <h2 className="font-display mb-3 text-xl font-semibold text-[#f5f0e6]">3D Dice Skins</h2>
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
                  {/* Live miniature 3D-styled die swatch */}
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

      {/* Lucky Re-roll Tokens */}
      <section>
        <h2 className="font-display mb-3 text-xl font-semibold text-[#f5f0e6]">
          Lucky Re-roll Tokens
        </h2>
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

      {/* Board Themes Showcase */}
      <section>
        <h2 className="font-display mb-3 text-xl font-semibold text-[#f5f0e6]">Board Themes</h2>
        <div className="grid gap-4 sm:grid-cols-3">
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
                <div
                  className="flex h-36 items-center justify-center p-5"
                  style={{ backgroundColor: theme.frameOuter }}
                >
                  <div
                    className="grid h-full w-32 grid-cols-2 grid-rows-2 gap-1.5 rounded-xl border-2 p-2 shadow-lg"
                    style={{
                      backgroundColor: theme.boardBg,
                      borderColor: theme.frameAccent,
                    }}
                  >
                    <div className="rounded-sm bg-[#c8282b]" />
                    <div className="rounded-sm bg-[#15803d]" />
                    <div className="rounded-sm bg-[#1d4ed8]" />
                    <div className="rounded-sm bg-[#d97706]" />
                  </div>
                </div>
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
    </div>
  );
};
