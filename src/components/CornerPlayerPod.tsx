import React, { useEffect, useRef, useState } from 'react';
import { Check, Crown, Gem, Lock, Shield, Swords, Undo2 } from 'lucide-react';
import {
  COLOR_PALETTE,
  FINAL_STEP,
  getVariantGoalCount,
  type LudoVariant,
  type PlayerSeat,
} from '../shared/ludoEngine';
import { getDiceSkinById, type DiceSkin } from '../services/diceSkins';
import { HumanAvatar, pickHumanAvatarIndex } from './HumanAvatar';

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

function renderCompactFace(face: number, skin: DiceSkin) {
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

interface InlineDiceBubbleProps {
  value: number | null;
  rollId: number;
  lastRollColor?: PlayerSeat['color'];
  seatColor: PlayerSeat['color'];
  canRoll: boolean;
  isActive: boolean;
  isWaitingForMove: boolean;
  align: 'left' | 'right';
  diceSkin?: DiceSkin;
  accentColor: string;
  onRoll: () => void;
  showUndo?: boolean;
  undoAvailable?: boolean;
  undoCostGems?: number;
  gemsBalance?: number;
  onUndo?: () => void;
}

const InlineDiceBubble: React.FC<InlineDiceBubbleProps> = ({
  value,
  rollId,
  lastRollColor,
  seatColor,
  canRoll,
  isActive,
  isWaitingForMove,
  align,
  diceSkin,
  accentColor,
  onRoll,
  showUndo = false,
  undoAvailable = true,
  undoCostGems = 2,
  gemsBalance = 0,
  onUndo,
}) => {
  const skin = diceSkin ?? getDiceSkinById('ivory');
  const spinTurnsRef = useRef({ x: 0, y: 0, z: 0 });
  const mountedRef = useRef(false);
  // Seed lastRollRef with the current rollId on mount so switching turns never replays a previous player's roll
  const lastRollRef = useRef<number>(rollId);
  const [rotation, setRotation] = useState<{ x: number; y: number; z: number }>(() => {
    const base = FACE_ANGLES[value ?? 6];
    return { x: base.x - 10, y: base.y + 12, z: 0 };
  });
  const [bounceClass, setBounceClass] = useState<'none' | 'a' | 'b'>('none');
  const [isSpinning, setIsSpinning] = useState(false);
  const settleRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isActive) {
      lastRollRef.current = rollId;
      setIsSpinning(false);
      return;
    }
    if (!mountedRef.current) {
      mountedRef.current = true;
      lastRollRef.current = rollId;
      return;
    }
    if (rollId === 0 || value === null || rollId === lastRollRef.current) return;
    lastRollRef.current = rollId;
    if (lastRollColor && lastRollColor !== seatColor) return;

    spinTurnsRef.current.x += 2 + (rollId % 2 === 0 ? 1 : 0);
    spinTurnsRef.current.y += 2 + (rollId % 2 === 0 ? 0 : 1);
    spinTurnsRef.current.z += rollId % 2 === 0 ? 1 : -1;
    const target = FACE_ANGLES[value] ?? FACE_ANGLES[6];
    const nextRot = {
      x: spinTurnsRef.current.x * 360 + target.x,
      y: spinTurnsRef.current.y * 360 + target.y,
      z: spinTurnsRef.current.z * 360,
    };

    setIsSpinning(true);
    setRotation(nextRot);
    setBounceClass((prev) => (prev === 'a' ? 'b' : 'a'));

    if (settleRef.current !== null) window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => setIsSpinning(false), 960);
    return () => {
      if (settleRef.current !== null) window.clearTimeout(settleRef.current);
    };
  }, [isActive, rollId, lastRollColor, seatColor, value]);

  if (!isActive) return null;

  const canAffordUndo = gemsBalance >= undoCostGems;
  const canUndoAction = Boolean(undoAvailable);

  return (
    <div
      className={`flex items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {/* Speech-bubble pointer facing player's avatar + frosted glass die tray */}
      <button
        type="button"
        onClick={canRoll ? onRoll : undefined}
        disabled={!canRoll}
        aria-label={canRoll ? 'Roll dice' : `Dice shows ${value ?? 'waiting'}`}
        className={`relative flex h-[70px] w-[70px] shrink-0 items-center justify-center overflow-visible rounded-2xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
          canRoll
            ? 'ios-glass-strong cursor-pointer border-white/75 hover:brightness-110 active:scale-95'
            : 'ios-glass cursor-default border-white/35'
        }`}
        style={
          canRoll
            ? {
                boxShadow: `0 0 0 2.5px ${accentColor}, 0 0 22px ${accentColor}80, inset 0 1.5px 0 rgba(255,255,255,0.85)`,
              }
            : undefined
        }
      >
        {/* Tiny triangular speech-bubble pointer toward avatar */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-white/50 bg-white/30 backdrop-blur-md ${
            align === 'left'
              ? '-left-1.5 border-b border-l'
              : '-right-1.5 border-r border-t'
          }`}
        />

        <div className="dice-scene--compact relative flex items-center justify-center">
          <div
            className={`dice-bounce-wrap ${
              bounceClass === 'a'
                ? 'animate-dice-bounce'
                : bounceClass === 'b'
                  ? 'animate-dice-bounce-alt'
                  : ''
            }`}
          >
            <div
              className={`dice-cube dice-cube--compact ${!isSpinning ? 'dice-cube--idle' : ''}`}
              style={{
                transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) rotateZ(${rotation.z}deg)`,
              }}
            >
              {[1, 2, 3, 4, 5, 6].map((f) => renderCompactFace(f, skin))}
            </div>
          </div>
        </div>

        {/* Subtle pulsing ring cue when waiting for user tap */}
        {canRoll && !isWaitingForMove && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-[18px] border-2 border-amber-300/80 animate-pulse"
          />
        )}
      </button>

      {/* Compact inline Gem-powered Undo button (↻ + 💎 2) */}
      {showUndo && onUndo && (
        <button
          type="button"
          onClick={onUndo}
          aria-label={
            canAffordUndo
              ? `Undo move for ${undoCostGems} gems`
              : `Get gems to undo move (costs ${undoCostGems} gems)`
          }
          className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
            canUndoAction ? 'opacity-100 hover:brightness-110' : 'opacity-50'
          }`}
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md ${
              canUndoAction
                ? canAffordUndo
                  ? 'border-white/55 bg-white/22 text-white'
                  : 'border-amber-300/75 bg-amber-500/25 text-amber-100'
                : 'border-white/25 bg-black/25 text-white/65'
            }`}
          >
            <Undo2 className="h-4 w-4 stroke-[2.5]" />
          </span>
          <span
            className={`inline-flex items-center gap-0.5 font-mono-num text-[10px] font-extrabold leading-none drop-shadow-sm ${
              canAffordUndo ? 'text-emerald-300' : 'text-amber-200'
            }`}
          >
            <Gem className="h-3 w-3 fill-emerald-400/80 text-emerald-200" />
            {undoCostGems}
            {!canAffordUndo ? '+' : ''}
          </span>
        </button>
      )}
    </div>
  );
};

interface CornerPlayerPodProps {
  seat: PlayerSeat | null;
  variant: LudoVariant;
  isActive: boolean;
  isYou: boolean;
  turnSecondsLeft: number;
  turnDurationSec: number;
  align?: 'left' | 'right';
  position?: 'top' | 'bottom';
  diceValue?: number | null;
  diceRollId?: number;
  lastRollColor?: PlayerSeat['color'];
  diceSkin?: DiceSkin;
  canRoll?: boolean;
  isWaitingForMove?: boolean;
  onRoll?: () => void;
  showAutoToggle?: boolean;
  autoActive?: boolean;
  onToggleAuto?: () => void;
  showUndo?: boolean;
  undoAvailable?: boolean;
  undoCostGems?: number;
  gemsBalance?: number;
  onUndo?: () => void;
  onAvatarClick?: () => void;
  avatarIndex?: number;
}

export const CornerPlayerPod: React.FC<CornerPlayerPodProps> = ({
  seat,
  variant,
  isActive,
  isYou,
  turnSecondsLeft,
  turnDurationSec,
  align = 'left',
  position = 'bottom',
  diceValue = null,
  diceRollId = 0,
  lastRollColor,
  diceSkin,
  canRoll = false,
  isWaitingForMove = false,
  onRoll,
  showAutoToggle = false,
  autoActive = false,
  onToggleAuto,
  showUndo = false,
  undoAvailable = true,
  undoCostGems = 2,
  gemsBalance = 0,
  onUndo,
  onAvatarClick,
  avatarIndex,
}) => {
  if (!seat) {
    return <div className="min-h-[76px]" aria-hidden="true" />;
  }

  const pal = COLOR_PALETTE[seat.color];
  const homeCount = seat.pawns.filter((p) => p.step === FINAL_STEP).length;
  const goalCount = getVariantGoalCount(variant);
  const pct = isActive ? Math.max(0, Math.min(1, turnSecondsLeft / turnDurationSec)) : 0;
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct);
  const isUrgent = isActive && turnSecondsLeft <= 4;
  const masterLocked = variant === 'master' && seat.captures === 0;

  return (
    <div
      className={`relative flex flex-col ${
        align === 'right' ? 'items-end' : 'items-start'
      }`}
    >
      {/* AUTO [✓] unmistakable pill toggle right above Player 1 avatar */}
      {showAutoToggle && onToggleAuto && (
        <button
          type="button"
          onClick={onToggleAuto}
          aria-pressed={autoActive}
          className={`mb-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold tracking-wide shadow-md transition active:scale-95 ${
            autoActive
              ? 'border-amber-300 bg-gradient-to-r from-[#6d28d9] to-[#4f46e5] text-white shadow-[0_0_14px_rgba(167,139,250,0.6)]'
              : 'border-white/50 bg-[#2d1a4e]/85 text-white/95 hover:bg-[#3f246e]/95'
          }`}
        >
          <span>AUTO</span>
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-[4px] border-2 ${
              autoActive
                ? 'border-emerald-200 bg-emerald-500 text-white'
                : 'border-white/60 bg-black/25'
            }`}
          >
            {autoActive && <Check className="h-3 w-3 stroke-[3.5]" />}
          </span>
        </button>
      )}

      {/* Top players: name bar below avatar | Bottom players: name bar above avatar (mirrors screenshot) */}
      {position === 'bottom' && (
        <div
          className={`mb-1 flex items-center gap-1.5 ${
            align === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span className="max-w-[92px] truncate text-[11px] font-bold text-white drop-shadow-sm">
            {seat.name}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-black/35 px-1.5 py-[1px] font-mono-num text-[10px] font-bold text-amber-200 ring-1 ring-white/20">
            <Crown className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
            {homeCount}/{goalCount}
          </span>
          {variant === 'team' && seat.team && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/30 px-1 py-[1px] text-[9px] font-bold text-sky-100">
              <Shield className="h-2.5 w-2.5" />
              {seat.team}
            </span>
          )}
          {variant === 'master' && (
            masterLocked ? (
              <Lock className="h-3 w-3 text-amber-200" />
            ) : (
              <Swords className="h-3 w-3 text-emerald-300" />
            )
          )}
        </div>
      )}

      {/* Avatar medallion + inline speech-bubble 3D dice */}
      <div
        className={`flex items-center gap-2 ${
          align === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Framed circular avatar with live radial turn sweep ring */}
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
          {isActive && (
            <svg
              viewBox="0 0 58 58"
              className="pointer-events-none absolute inset-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="29"
                cy="29"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="4"
              />
              <circle
                cx="29"
                cy="29"
                r={radius}
                fill="none"
                stroke={isUrgent ? '#f87171' : '#4ade80'}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 250ms linear' }}
              />
            </svg>
          )}
          <button
            type="button"
            onClick={onAvatarClick}
            disabled={!onAvatarClick}
            aria-label={`View ${seat.name} stats`}
            className={`relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full shadow-lg ring-2 transition ${
              onAvatarClick ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'
            } ${
              isActive ? 'ring-white scale-105' : 'ring-amber-200/80 opacity-95'
            }`}
            style={{
              boxShadow: isActive ? `0 0 0 2px ${pal.light}, 0 6px 16px rgba(0,0,0,0.45)` : undefined,
            }}
          >
            <HumanAvatar
              index={avatarIndex ?? pickHumanAvatarIndex(`${seat.id}-${seat.color}`)}
              imageUrl={seat.avatarUrl}
              alt={seat.name}
              className="h-full w-full"
            />
          </button>
          {seat.finishedRank !== null && (
            <span className="pointer-events-none absolute -bottom-1 right-0 rounded-full bg-amber-400 px-1.5 font-mono-num text-[9px] font-extrabold text-[#1a130b] shadow">
              #{seat.finishedRank}
            </span>
          )}
          {isYou && !seat.finishedRank && (
            <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-[#3a1f6e]/95 px-1.5 text-[8px] font-bold text-amber-200 ring-1 ring-white/40">
              YOU
            </span>
          )}
        </div>

        {/* Inline speech-bubble 3D dice dock (only appears on the active turn seat) */}
        {onRoll && (
          <InlineDiceBubble
            value={diceValue}
            rollId={diceRollId}
            lastRollColor={lastRollColor}
            seatColor={seat.color}
            canRoll={canRoll}
            isActive={isActive}
            isWaitingForMove={isWaitingForMove}
            align={align}
            diceSkin={diceSkin}
            accentColor={pal.light}
            onRoll={onRoll}
            showUndo={showUndo}
            undoAvailable={undoAvailable}
            undoCostGems={undoCostGems}
            gemsBalance={gemsBalance}
            onUndo={onUndo}
          />
        )}
      </div>

      {/* Top players: name bar right below avatar */}
      {position === 'top' && (
        <div
          className={`mt-1 flex items-center gap-1.5 ${
            align === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <span className="max-w-[92px] truncate text-[11px] font-bold text-white drop-shadow-sm">
            {seat.name}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-black/35 px-1.5 py-[1px] font-mono-num text-[10px] font-bold text-amber-200 ring-1 ring-white/20">
            <Crown className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
            {homeCount}/{goalCount}
          </span>
          {variant === 'team' && seat.team && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/30 px-1 py-[1px] text-[9px] font-bold text-sky-100">
              <Shield className="h-2.5 w-2.5" />
              {seat.team}
            </span>
          )}
          {variant === 'master' && (
            masterLocked ? (
              <Lock className="h-3 w-3 text-amber-200" />
            ) : (
              <Swords className="h-3 w-3 text-emerald-300" />
            )
          )}
        </div>
      )}
    </div>
  );
};
