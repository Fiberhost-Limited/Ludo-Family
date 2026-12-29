import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bot, Play, Users, Zap } from 'lucide-react';
import {
  COLOR_LABELS,
  COLOR_PALETTE,
  LUDO_VARIANTS,
  createInitialGameState,
  getColorsForPlayerCount,
  getTeamForColor,
  type BotDifficulty,
  type LudoVariant,
} from '../shared/ludoEngine';
import { LudoBoard } from '../components/LudoBoard';
import type { BoardTheme } from '../services/themes';

interface LocalSetupPageProps {
  mode: 'ai' | 'local';
  defaultPlayerName: string;
  initialVariant?: LudoVariant;
  aiDifficulty: BotDifficulty;
  onChangeDifficulty: (difficulty: BotDifficulty) => void;
  theme: BoardTheme;
  autoMoveDefault: boolean;
  onToggleAutoMove: () => void;
  onStartMatch: (mode: 'ai' | 'local', playerNames: string[], variant: LudoVariant) => void;
  onBack: () => void;
}

const BOT_NAMES = ['Arya', 'Kabir', 'Mei'];
const DIFFICULTIES: Array<{ id: BotDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'smart', label: 'Smart' },
];

export const LocalSetupPage: React.FC<LocalSetupPageProps> = ({
  mode,
  defaultPlayerName,
  initialVariant = 'classic',
  aiDifficulty,
  onChangeDifficulty,
  theme,
  autoMoveDefault,
  onToggleAutoMove,
  onStartMatch,
  onBack,
}) => {
  const [variant, setVariant] = useState<LudoVariant>(initialVariant);
  const [playerCount, setPlayerCount] = useState(4);
  const [names, setNames] = useState<string[]>([
    defaultPlayerName || 'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);

  const effectiveCount = variant === 'team' ? 4 : playerCount;
  const colors = getColorsForPlayerCount(effectiveCount);

  const previewGame = useMemo(() => {
    return createInitialGameState(
      mode,
      colors.map((c, idx) => ({
        id: `seat-${idx}`,
        name: names[idx] || `Player ${idx + 1}`,
        color: c,
        isBot: mode === 'ai' && idx > 0,
      })),
      0,
      variant,
    );
  }, [mode, colors, names, variant]);

  const handleStart = () => {
    const seatNames = colors.map((_, idx) => {
      if (mode === 'ai' && idx > 0) return `${BOT_NAMES[(idx - 1) % BOT_NAMES.length]} (Bot)`;
      return names[idx]?.trim() || `Player ${idx + 1}`;
    });
    onStartMatch(mode, seatNames, variant);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/80 transition hover:text-[#f5f0e6]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Home</span>
      </button>

      <div className="grid items-start gap-7 lg:grid-cols-12">
        <div className="panel-glass rounded-3xl border border-white/12 p-6 lg:col-span-6">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
            {mode === 'ai' ? <Bot className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
            <span>{mode === 'ai' ? 'Offline AI Match' : 'Local Family Match'}</span>
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">
            {mode === 'ai' ? 'Play vs Computer' : 'Pass & Play'}
          </h1>

          {/* Rule Variants */}
          <div className="mt-5">
            <span className="block text-xs font-medium text-[#d6cec0]/80">Rule Set</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {LUDO_VARIANTS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVariant(v.id);
                    if (v.id === 'team') setPlayerCount(4);
                  }}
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

          {mode === 'ai' && (
            <div className="mt-5">
              <span className="block text-xs font-medium text-[#d6cec0]/80">AI Difficulty</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onChangeDifficulty(d.id)}
                    className={`min-h-[42px] cursor-pointer rounded-xl text-xs font-semibold transition ${
                      aiDifficulty === d.id
                        ? 'ios-glass-gold text-white'
                        : 'bg-white/8 text-[#d6cec0] hover:bg-white/16'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5">
            <span className="block text-xs font-medium text-[#d6cec0]/80">Players</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[2, 3, 4].map((count) => {
                const locked = variant === 'team' && count !== 4;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={locked}
                    onClick={() => setPlayerCount(count)}
                    className={`min-h-[42px] rounded-xl font-mono-num text-sm font-semibold transition ${
                      effectiveCount === count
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

          <div className="mt-5 space-y-2">
            <span className="block text-xs font-medium text-[#d6cec0]/80">Seats & Names</span>
            {colors.map((color, idx) => {
              const pal = COLOR_PALETTE[color];
              const isBotSeat = mode === 'ai' && idx > 0;
              return (
                <div
                  key={color}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/22 px-3 py-2"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: pal.main }}
                  >
                    {isBotSeat ? <Bot className="h-4 w-4" /> : <span className="text-xs font-bold">{idx + 1}</span>}
                  </span>
                  {isBotSeat ? (
                    <div className="flex flex-1 items-center justify-between text-sm">
                      <span className="font-medium text-[#f5f0e6]">
                        {BOT_NAMES[(idx - 1) % BOT_NAMES.length]} (Bot)
                      </span>
                      <span className="text-xs text-[#d6cec0]/65">
                        {variant === 'team' ? `Team ${getTeamForColor(color)}` : COLOR_LABELS[color]}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        maxLength={18}
                        value={names[idx]}
                        onChange={(e) => {
                          const copy = [...names];
                          copy[idx] = e.target.value;
                          setNames(copy);
                        }}
                        aria-label={`Player ${idx + 1} name`}
                        className="min-h-[34px] flex-1 bg-transparent text-sm font-medium text-[#f5f0e6] outline-none placeholder:text-[#d6cec0]/40"
                      />
                      {variant === 'team' && (
                        <span className="shrink-0 text-[11px] font-semibold text-sky-200">
                          Team {getTeamForColor(color)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#d6cec0]/80">
              <Zap className="h-4 w-4 text-amber-300" />
              <span>Auto-move forced single token</span>
            </span>
            <button
              type="button"
              onClick={onToggleAutoMove}
              className={`min-h-[32px] cursor-pointer rounded-lg px-3 font-semibold transition ${
                autoMoveDefault
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'bg-white/10 text-[#d6cec0]/70'
              }`}
            >
              {autoMoveDefault ? 'On' : 'Off'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="mt-5 flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-bold text-[#1a130b] shadow-lg transition hover:bg-amber-300 active:scale-[0.98]"
          >
            <Play className="h-4 w-4" />
            <span>Start {LUDO_VARIANTS.find((x) => x.id === variant)?.name} Match</span>
          </button>
        </div>

        <div className="mx-auto w-full max-w-[440px] lg:col-span-6">
          <LudoBoard game={previewGame} theme={theme} compactPreview />
          <p className="mt-3 text-center text-xs text-[#d6cec0]/65">
            Active board: {theme.name} · Rule: {LUDO_VARIANTS.find((x) => x.id === variant)?.name}
          </p>
        </div>
      </div>
    </div>
  );
};
