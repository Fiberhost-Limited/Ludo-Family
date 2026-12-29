import React, { useEffect, useRef, useState } from 'react';
import { Dices, Sparkles, Zap } from 'lucide-react';
import { COLOR_LABELS, COLOR_PALETTE, type PlayerColor } from '../shared/ludoEngine';
import { getDiceSkinById, type DiceSkin } from '../services/diceSkins';

interface DiceControlProps {
  value: number | null;
  rollId: number;
  activeColor: PlayerColor;
  activeName: string;
  canRoll: boolean;
  isBotTurn: boolean;
  isWaitingForMove: boolean;
  isYourOnlineTurn?: boolean;
  consecutiveSixes: number;
  diceSkin?: DiceSkin;
  onRoll: () => void;
  showRerollOption?: boolean;
  rerollTokens?: number;
  onUseRerollToken?: () => void;
  onWatchAdForReroll?: () => void;
  autoMoveSingle?: boolean;
  onToggleAutoMove?: () => void;
}

const FACE_ANGLES: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  6: { x: 0, y: 180 },
  2: { x: 0, y: -90 },
  5: { x: 0, y: 90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
};

const FACE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function renderFace(face: number, skin: DiceSkin) {
  const active = new Set(FACE_PIPS[face]);
  const isAccent = face === 1 || face === 6;
  return (
    <div
      key={face}
      className={`dice-face dice-face--${face}`}
      aria-hidden="true"
      style={{
        background: skin.faceBg,
        borderColor: skin.faceBorder,
        boxShadow: `${skin.faceInnerShadow}, 0 0 1px rgba(0,0,0,0.35)`,
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={active.has(idx) ? 'dice-pip' : 'invisible'}
          style={
            active.has(idx)
              ? { background: isAccent ? skin.accentPipBg : skin.pipBg }
              : undefined
          }
        />
      ))}
    </div>
  );
}

export const DiceControl: React.FC<DiceControlProps> = ({
  value,
  rollId,
  activeColor,
  activeName,
  canRoll,
  isBotTurn,
  isWaitingForMove,
  isYourOnlineTurn = true,
  consecutiveSixes,
  diceSkin,
  onRoll,
  showRerollOption = false,
  rerollTokens = 0,
  onUseRerollToken,
  onWatchAdForReroll,
  autoMoveSingle,
  onToggleAutoMove,
}) => {
  const skin = diceSkin ?? getDiceSkinById('ivory');
  const pal = COLOR_PALETTE[activeColor];
  const spinTurnsRef = useRef({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<{ x: number; y: number }>(() => {
    const base = FACE_ANGLES[value ?? 6];
    return { x: base.x - 12, y: base.y + 14 };
  });
  const [bounceKey, setBounceKey] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (rollId === 0 || value === null) return;

    // Accumulate full forward spins so every consecutive roll whips crisply
    // in a smooth forward arc without snapping backwards.
    spinTurnsRef.current.x += 1 + (rollId % 2 === 0 ? 1 : 0);
    spinTurnsRef.current.y += 1;

    const target = FACE_ANGLES[value] ?? FACE_ANGLES[6];
    const nextX = spinTurnsRef.current.x * 360 + target.x;
    const nextY = spinTurnsRef.current.y * 360 + target.y;

    setRotation({ x: nextX, y: nextY });
    setBounceKey((k) => k + 1);
    setIsSpinning(true);

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
    }, 340);

    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, [rollId, value]);

  const promptText = isWaitingForMove
    ? canRoll
      ? 'Select a glowing token'
      : `${activeName} is moving…`
    : isBotTurn
      ? `${activeName} is rolling…`
      : canRoll
        ? 'Tap die or press Space'
        : isYourOnlineTurn
          ? 'Ready for next roll'
          : `Waiting for ${activeName}`;

  const handleRollTrigger = () => {
    if (!canRoll) return;
    onRoll();
  };

  return (
    <div className="ios-glass rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-white/85">
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/80"
              style={{ backgroundColor: pal.main }}
            />
            <span className="truncate text-sm font-semibold text-white">{activeName}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{COLOR_LABELS[activeColor]}</span>
          </div>

          <p className="mt-1 truncate text-sm text-white/85">{promptText}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono-num text-white/80">
              Last roll:{' '}
              <strong className={value === 6 ? 'text-amber-300' : 'text-white'}>
                {value ?? '—'}
              </strong>
            </span>
            {consecutiveSixes > 0 && (
              <span className="font-mono-num text-amber-300">
                Streak: {consecutiveSixes}/3{consecutiveSixes === 2 ? ' (careful!)' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Realistic 3D CSS Dice Tray */}
        <button
          type="button"
          onClick={handleRollTrigger}
          disabled={!canRoll}
          aria-label={canRoll ? 'Roll dice' : `Dice shows ${value ?? 'ready'}`}
          className={`relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            canRoll
              ? 'cursor-pointer border-white/45 bg-white/18 hover:bg-white/25 active:scale-95'
              : 'cursor-default border-white/20 bg-black/18'
          }`}
          style={
            canRoll
              ? { boxShadow: `0 0 0 2px ${pal.light}88, inset 0 1.5px 0 rgba(255,255,255,0.6), inset 0 -4px 12px rgba(18,12,48,0.28)` }
              : { boxShadow: 'inset 0 2px 10px rgba(18,12,48,0.28)' }
          }
        >
          {/* Soft floor cast shadow */}
          <div
            key={`sh-${bounceKey}`}
            className={`pointer-events-none absolute bottom-2.5 h-3 w-12 rounded-full bg-black/55 blur-[4px] ${
              bounceKey > 0 ? 'animate-dice-shadow' : ''
            }`}
          />

          {/* 3D Cube wrapper */}
          <div className="dice-scene relative flex items-center justify-center">
            <div
              key={`b-${bounceKey}`}
              className={bounceKey > 0 ? 'animate-dice-bounce' : undefined}
            >
              <div
                className={`dice-cube ${!isSpinning ? 'dice-cube--idle' : ''}`}
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {[1, 2, 3, 4, 5, 6].map((f) => renderFace(f, skin))}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Primary ergonomic controls */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleRollTrigger}
          disabled={!canRoll}
          className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            canRoll
              ? 'cursor-pointer text-white shadow-[0_8px_18px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.28)] hover:brightness-110 active:scale-[0.98]'
              : 'cursor-not-allowed bg-white/8 text-[#f5f0e6]/45'
          }`}
          style={canRoll ? { backgroundColor: pal.main } : undefined}
        >
          <Dices className="h-4 w-4 shrink-0" />
          <span>
            {isWaitingForMove
              ? 'Choose Token'
              : canRoll
                ? isSpinning
                  ? 'Rolling…'
                  : 'Roll Dice'
                : isBotTurn
                  ? 'Bot Turn'
                  : 'Wait Turn'}
          </span>
        </button>

        {showRerollOption && isWaitingForMove && !isBotTurn && (
          rerollTokens > 0 && onUseRerollToken ? (
            <button
              type="button"
              onClick={onUseRerollToken}
              className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Re-roll ({rerollTokens})</span>
            </button>
          ) : onWatchAdForReroll ? (
            <button
              type="button"
              onClick={onWatchAdForReroll}
              className="flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Ad Re-roll</span>
            </button>
          ) : null
        )}
      </div>

      {/* Fast play toggle */}
      {onToggleAutoMove && (
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#d6cec0]/75">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span>Auto-move when only 1 token can move</span>
          </span>
          <button
            type="button"
            onClick={onToggleAutoMove}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold transition ${
              autoMoveSingle
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/8 text-[#d6cec0]/65 hover:text-[#f5f0e6]'
            }`}
          >
            {autoMoveSingle ? 'On' : 'Off'}
          </button>
        </div>
      )}
    </div>
  );
};
