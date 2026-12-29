import React from 'react';
import { Coins, Gem, Home, PlayCircle, RotateCcw, Trophy } from 'lucide-react';
import { COLOR_LABELS, COLOR_PALETTE, type LudoGameState } from '../shared/ludoEngine';

interface VictoryModalProps {
  game: LudoGameState;
  coinsEarned: number;
  gemsEarned?: number;
  doubled: boolean;
  canDoubleWithAd: boolean;
  onDoubleWithAd: () => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  game,
  coinsEarned,
  gemsEarned = 0,
  doubled,
  canDoubleWithAd,
  onDoubleWithAd,
  onRematch,
  onBackToLobby,
}) => {
  if (game.status !== 'finished') return null;

  const ranked = [...game.players].sort(
    (a, b) => (a.finishedRank ?? 99) - (b.finishedRank ?? 99),
  );
  const champion = ranked[0];
  const headingText =
    game.variant === 'team' && game.winningTeam
      ? `Team ${game.winningTeam} Wins`
      : `${champion?.name} Wins`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Match results"
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, i) => {
          const colors = ['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#faf6ee'];
          return (
            <span
              key={i}
              className="absolute top-0 h-3 w-2 rounded-xs"
              style={{
                left: `${(i * 100) / 18 + 2}%`,
                backgroundColor: colors[i % colors.length],
                animation: `confetti-fall ${2.4 + (i % 4) * 0.45}s linear ${(i % 5) * 0.15}s infinite`,
              }}
            />
          );
        })}
      </div>

      <div className="animate-sheet-up ios-glass-modal relative z-10 w-full max-w-md overflow-hidden rounded-3xl p-6 text-white">
        <div className="text-center">
          <div className="ios-glass-gold mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-white">
            <Trophy className="h-9 w-9 drop-shadow" />
          </div>
          <p className="mt-3 text-xs capitalize text-amber-200">
            {game.variant === 'team' ? '2v2 Team Match' : `${game.variant} Match`} Complete
          </p>
          <h2 className="font-display mt-1 text-3xl font-bold text-white drop-shadow-sm">
            {headingText}
          </h2>
          {(coinsEarned > 0 || gemsEarned > 0) && (
            <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-3 rounded-xl bg-black/25 px-4 py-1.5 text-sm font-semibold">
              {coinsEarned > 0 && (
                <span className="inline-flex items-center gap-1.5 text-amber-200">
                  <Coins className="h-4 w-4 text-amber-300" />
                  <span className="font-mono-num">
                    +{doubled ? coinsEarned * 2 : coinsEarned}
                  </span>
                </span>
              )}
              {gemsEarned > 0 && (
                <span className="inline-flex items-center gap-1.5 text-emerald-200">
                  <Gem className="h-4 w-4 text-emerald-300" />
                  <span className="font-mono-num">+{gemsEarned}</span>
                </span>
              )}
              {doubled && <span className="text-xs text-amber-300">(2×)</span>}
            </div>
          )}
        </div>

        {/* Standings table */}
        <div className="mt-5 divide-y divide-white/10 rounded-2xl border border-white/10 bg-black/20">
          {ranked.map((player, idx) => {
            const pal = COLOR_PALETTE[player.color];
            const rank = player.finishedRank ?? idx + 1;
            const rankLabel = rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : '4th';
            return (
              <div key={player.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono-num w-7 text-xs font-bold text-[#d6cec0]/75">
                    {rankLabel}
                  </span>
                  <span
                    className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/50"
                    style={{ backgroundColor: pal.main }}
                  />
                  <span className="truncate font-medium text-[#f5f0e6]">{player.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-xs text-[#d6cec0]/75">
                  <span>{COLOR_LABELS[player.color]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{player.captures} captures</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rewarded Ad 2x CTA */}
        {canDoubleWithAd && !doubled && coinsEarned > 0 && (
          <button
            type="button"
            onClick={onDoubleWithAd}
            className="mt-5 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-bold text-[#1a130b] shadow-md transition hover:bg-amber-300 active:scale-[0.98]"
          >
            <PlayCircle className="h-4 w-4" />
            <span className="font-mono-num">Watch Ad for 2× Coins (+{coinsEarned})</span>
          </button>
        )}

        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/12 px-4 text-sm font-semibold text-[#f5f0e6] transition hover:bg-white/20"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-semibold text-[#d6cec0] transition hover:bg-white/8 hover:text-[#f5f0e6]"
          >
            <Home className="h-4 w-4" />
            <span>Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
};
