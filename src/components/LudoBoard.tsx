import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_COLORS,
  COLOR_PALETTE,
  FINAL_STEP,
  HOME_LANES,
  MAIN_TRACK,
  STAR_TRACK_INDICES,
  START_INDEX,
  YARD_SPOTS,
  getPawnCenter,
  type LudoGameState,
  type PawnState,
  type PlayerColor,
} from '../shared/ludoEngine';
import type { BoardTheme } from '../services/themes';
import { sfx } from '../services/sound';

interface LudoBoardProps {
  game: LudoGameState;
  theme: BoardTheme;
  onPawnClick?: (pawnId: number) => void;
  interactiveColor?: PlayerColor | null;
  compactPreview?: boolean;
  rotationDeg?: 0 | 90 | 180 | 270;
}

const BOARD_UNITS = 15;
const CELL = 100;
const SIZE = BOARD_UNITS * CELL;
const FRAME = 34;

function starPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
  }
  return pts.join(' ');
}

function renderYard(color: PlayerColor, x: number, y: number) {
  const innerOffset = 88;
  const innerSize = 600 - innerOffset * 2;
  const spots = YARD_SPOTS[color];

  return (
    <g key={`yard-${color}`}>
      {/* Rich clean solid-tonal quadrant */}
      <rect x={x} y={y} width={600} height={600} fill={`url(#yardGrad-${color})`} />
      {/* Subtle tonal rounded inner square pad (matches reference board) */}
      <rect
        x={x + innerOffset}
        y={y + innerOffset}
        width={innerSize}
        height={innerSize}
        rx={46}
        fill={`url(#bubblePad-${color})`}
      />
      {/* 4 clean recessed circular dimples */}
      {spots.map((spot, idx) => (
        <g key={`${color}-spot-${idx}`}>
          <circle
            cx={spot.col * CELL}
            cy={spot.row * CELL}
            r={58}
            fill={`url(#bubbleWell-${color})`}
          />
        </g>
      ))}
    </g>
  );
}

export const LudoBoard: React.FC<LudoBoardProps> = ({
  game,
  theme,
  onPawnClick,
  interactiveColor,
  compactPreview = false,
  rotationDeg = 0,
}) => {
  const activePlayer = game.players[game.turnIndex];
  const canInteract =
    !compactPreview &&
    game.status === 'playing' &&
    game.phase === 'move' &&
    Boolean(onPawnClick) &&
    activePlayer &&
    (!interactiveColor || interactiveColor === activePlayer.color) &&
    !activePlayer.isBot;

  // Pure visual step state decoupled from game state so the DOM NEVER flashes at the final cell before stepping 1-by-1
  const buildStepMap = (players: LudoGameState['players']): Record<string, number> => {
    const map: Record<string, number> = {};
    for (const player of players) {
      for (const pawn of player.pawns) {
        map[`${pawn.color}-${pawn.id}`] = pawn.step;
      }
    }
    return map;
  };

  const prevTargetRef = useRef<Record<string, number>>(buildStepMap(game.players));
  const hopTimersRef = useRef<Record<string, number[]>>({});
  const hopNonceRef = useRef(0);
  const [displaySteps, setDisplaySteps] = useState<Record<string, number>>(() =>
    buildStepMap(game.players),
  );
  const [hopPulse, setHopPulse] = useState<Record<string, number>>({});
  const [hoppingKeys, setHoppingKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timersMap = hopTimersRef.current;
    return () => {
      Object.values(timersMap).forEach((list) => list.forEach((id) => window.clearTimeout(id)));
    };
  }, []);

  useEffect(() => {
    if (compactPreview) return;
    const STEP_MS = 235;
    const immediateUpdates: Record<string, number> = {};
    const clearHopKeys: string[] = [];

    for (const player of game.players) {
      for (const pawn of player.pawns) {
        const key = `${pawn.color}-${pawn.id}`;
        const target = pawn.step;
        const prev = prevTargetRef.current[key];
        prevTargetRef.current[key] = target;

        if (prev === undefined) {
          immediateUpdates[key] = target;
          continue;
        }
        if (prev === target) continue;

        // Cancel any in-flight animation for this pawn before queuing the new move
        if (hopTimersRef.current[key]) {
          hopTimersRef.current[key].forEach((id) => window.clearTimeout(id));
          delete hopTimersRef.current[key];
        }

        // Only animate forward moves cell-by-cell; captures/undo/restart snap straight to target
        if (target > prev && prev >= -1) {
          if (prev === -1) {
            // Leaving yard onto start square: single crisp hop straight to target
            hopNonceRef.current += 1;
            const pulseId = hopNonceRef.current;
            immediateUpdates[key] = target;
            setHopPulse((curr) => ({ ...curr, [key]: pulseId }));
            setHoppingKeys((curr) => ({ ...curr, [key]: true }));
            const endId = window.setTimeout(() => {
              setHoppingKeys((curr) => {
                const copy = { ...curr };
                delete copy[key];
                return copy;
              });
              delete hopTimersRef.current[key];
            }, STEP_MS);
            hopTimersRef.current[key] = [endId];
          } else {
            // displaySteps[key] is STILL `prev` on screen — step forward strictly 1 cell at a time!
            const totalSteps = target - prev;
            const ids: number[] = [];

            for (let i = 1; i <= totalSteps; i++) {
              const stepVal = prev + i;
              const delayMs = i === 1 ? 16 : (i - 1) * STEP_MS + 16;

              const id = window.setTimeout(() => {
                hopNonceRef.current += 1;
                const pulseId = hopNonceRef.current;
                if (i > 1) sfx.move();
                setDisplaySteps((curr) => ({ ...curr, [key]: stepVal }));
                setHopPulse((curr) => ({ ...curr, [key]: pulseId }));
                setHoppingKeys((curr) => ({ ...curr, [key]: true }));
              }, delayMs);
              ids.push(id);
            }

            // Clear hopping flag right after the final step finishes landing
            const doneId = window.setTimeout(() => {
              setHoppingKeys((curr) => {
                const copy = { ...curr };
                delete copy[key];
                return copy;
              });
              delete hopTimersRef.current[key];
            }, totalSteps * STEP_MS + 20);
            ids.push(doneId);

            hopTimersRef.current[key] = ids;
          }
        } else {
          // Captured back to yard, undone, or restarted — sync immediately
          immediateUpdates[key] = target;
          clearHopKeys.push(key);
        }
      }
    }

    if (Object.keys(immediateUpdates).length > 0) {
      setDisplaySteps((curr) => ({ ...curr, ...immediateUpdates }));
    }
    if (clearHopKeys.length > 0) {
      setHoppingKeys((curr) => {
        const next = { ...curr };
        for (const k of clearHopKeys) delete next[k];
        return next;
      });
    }
  }, [game.players, compactPreview]);

  const placedPawns = useMemo(() => {
    const groups = new Map<
      string,
      Array<{ pawn: PawnState; visualPawn: PawnState; key: string; stableOrder: number }>
    >();

    game.players.forEach((player, pIdx) => {
      player.pawns.forEach((pawn) => {
        const key = `${pawn.color}-${pawn.id}`;
        const displayedStep = compactPreview
          ? pawn.step
          : displaySteps[key] !== undefined
            ? displaySteps[key]
            : pawn.step;
        const visualPawn: PawnState = { ...pawn, step: displayedStep };
        const center = getPawnCenter(visualPawn);
        const groupKey = `${Math.round(center.row * 100)}-${Math.round(center.col * 100)}`;
        const list = groups.get(groupKey) ?? [];
        list.push({ pawn, visualPawn, key, stableOrder: pIdx * 10 + pawn.id });
        groups.set(groupKey, list);
      });
    });

    const result: Array<{
      pawn: PawnState;
      key: string;
      cx: number;
      cy: number;
      scale: number;
      movable: boolean;
      hopId: number;
      isHopping: boolean;
      stableOrder: number;
    }> = [];

    for (const items of groups.values()) {
      const count = items.length;
      items.sort((a, b) => a.stableOrder - b.stableOrder);

      items.forEach(({ pawn, visualPawn, key, stableOrder }, idx) => {
        const base = getPawnCenter(visualPawn);
        let dx = 0;
        let dy = 0;
        let scale = visualPawn.step === FINAL_STEP ? 0.62 : 0.96;

        if (visualPawn.step === -1) {
          dy = 12;
        } else if (count > 1 && visualPawn.step !== FINAL_STEP) {
          const offset = 21;
          scale = count >= 4 ? 0.62 : count === 3 ? 0.68 : 0.74;
          if (count === 2) {
            dx = idx === 0 ? -offset : offset;
            dy = idx === 0 ? -offset * 0.42 : offset * 0.42;
          } else if (count === 3) {
            const angles = [-Math.PI / 2, (Math.PI * 5) / 6, Math.PI / 6];
            dx = Math.cos(angles[idx]) * (offset + 4);
            dy = Math.sin(angles[idx]) * (offset + 4);
          } else {
            dx = idx % 2 === 0 ? -offset : offset;
            dy = idx < 2 ? -offset : offset;
          }
        }

        const movable = Boolean(
          canInteract &&
            activePlayer?.color === pawn.color &&
            game.movablePawnIds.includes(pawn.id),
        );

        const hopId = hopPulse[key] ?? 0;
        const isHopping = Boolean(hoppingKeys[key]);

        result.push({
          pawn,
          key,
          cx: base.col * CELL + dx,
          cy: base.row * CELL + dy,
          scale,
          movable,
          hopId,
          isHopping,
          stableOrder,
        });
      });
    }

    // Keep DOM order strictly stable so CSS transform transitions are NEVER cancelled or restarted mid-hop
    result.sort((a, b) => a.stableOrder - b.stableOrder);
    return result;
  }, [game.players, game.movablePawnIds, activePlayer, canInteract, compactPreview, displaySteps, hopPulse, hoppingKeys]);

  return (
    <div
      className="relative mx-auto w-full select-none"
      style={{ aspectRatio: '1 / 1' }}
    >
      <svg
        viewBox={`${-FRAME} ${-FRAME} ${SIZE + FRAME * 2} ${SIZE + FRAME * 2}`}
        className="h-full w-full drop-shadow-[0_28px_48px_rgba(0,0,0,0.58)]"
        role="img"
        aria-label="Ludo Family 15 by 15 game board"
      >
        <defs>
          <filter id="pawnShadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="8" stdDeviation="5" floodColor="#091224" floodOpacity="0.42" />
          </filter>

          {/* Wood / frame sheen */}
          <linearGradient id="frameSheen" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
            <stop offset="48%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
          </linearGradient>

          {/* Soft overhead glossy lighting */}
          <radialGradient id="boardLight" cx="38%" cy="22%" r="76%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
            <stop offset="65%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.08)" />
          </radialGradient>

          {/* Brass corner rivet */}
          <radialGradient id="rivetGrad" cx="35%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#fff4cf" />
            <stop offset="55%" stopColor={theme.frameAccent} />
            <stop offset="100%" stopColor="#5c4218" />
          </radialGradient>

          {/* Clean tonal board quadrant gradients (matches reference screenshot) */}
          <linearGradient id="yardGrad-red" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#df5846" />
            <stop offset="100%" stopColor="#c74434" />
          </linearGradient>
          <linearGradient id="yardGrad-green" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5ead4f" />
            <stop offset="100%" stopColor="#488f3d" />
          </linearGradient>
          <linearGradient id="yardGrad-yellow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e8c343" />
            <stop offset="100%" stopColor="#cfa72d" />
          </linearGradient>
          <linearGradient id="yardGrad-blue" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4e94dc" />
            <stop offset="100%" stopColor="#3a79c2" />
          </linearGradient>

          {/* Deeper matte-tonal rounded inner square pads */}
          <linearGradient id="bubblePad-red" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9f372b" />
            <stop offset="100%" stopColor="#8d2d22" />
          </linearGradient>
          <linearGradient id="bubblePad-green" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3f7c36" />
            <stop offset="100%" stopColor="#366c2e" />
          </linearGradient>
          <linearGradient id="bubblePad-yellow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#b08e2c" />
            <stop offset="100%" stopColor="#9c7e24" />
          </linearGradient>
          <linearGradient id="bubblePad-blue" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#346ba6" />
            <stop offset="100%" stopColor="#2c5d94" />
          </linearGradient>

          {/* Clean recessed circular dimples */}
          <radialGradient id="bubbleWell-red" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#72231b" />
            <stop offset="100%" stopColor="#611d16" />
          </radialGradient>
          <radialGradient id="bubbleWell-green" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#2a5623" />
            <stop offset="100%" stopColor="#23481d" />
          </radialGradient>
          <radialGradient id="bubbleWell-yellow" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#7c631d" />
            <stop offset="100%" stopColor="#6b5518" />
          </radialGradient>
          <radialGradient id="bubbleWell-blue" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#214875" />
            <stop offset="100%" stopColor="#1b3c63" />
          </radialGradient>

          {/* 3D glossy standing bubble pawn head & body gradients */}
          <radialGradient id="pawnBody-red" cx="32%" cy="32%" r="76%">
            <stop offset="0%" stopColor="#ff858c" />
            <stop offset="32%" stopColor="#f82834" />
            <stop offset="76%" stopColor="#bd0f21" />
            <stop offset="100%" stopColor="#730816" />
          </radialGradient>
          <radialGradient id="pawnBody-green" cx="32%" cy="32%" r="76%">
            <stop offset="0%" stopColor="#8ef77e" />
            <stop offset="32%" stopColor="#26c937" />
            <stop offset="76%" stopColor="#0f8522" />
            <stop offset="100%" stopColor="#074d14" />
          </radialGradient>
          <radialGradient id="pawnBody-yellow" cx="32%" cy="32%" r="76%">
            <stop offset="0%" stopColor="#fff48f" />
            <stop offset="32%" stopColor="#ffd018" />
            <stop offset="76%" stopColor="#e68a00" />
            <stop offset="100%" stopColor="#994f00" />
          </radialGradient>
          <radialGradient id="pawnBody-blue" cx="32%" cy="32%" r="76%">
            <stop offset="0%" stopColor="#8ed4ff" />
            <stop offset="32%" stopColor="#2196ff" />
            <stop offset="76%" stopColor="#0d57c9" />
            <stop offset="100%" stopColor="#07317a" />
          </radialGradient>

          <radialGradient id="pawnHead-red" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#ffb3b6" />
            <stop offset="28%" stopColor="#ff3b45" />
            <stop offset="72%" stopColor="#d11324" />
            <stop offset="100%" stopColor="#800816" />
          </radialGradient>
          <radialGradient id="pawnHead-green" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#b8ffad" />
            <stop offset="28%" stopColor="#35e047" />
            <stop offset="72%" stopColor="#129927" />
            <stop offset="100%" stopColor="#085917" />
          </radialGradient>
          <radialGradient id="pawnHead-yellow" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#fff9b8" />
            <stop offset="28%" stopColor="#ffdc2b" />
            <stop offset="72%" stopColor="#f09900" />
            <stop offset="100%" stopColor="#a35700" />
          </radialGradient>
          <radialGradient id="pawnHead-blue" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#b3e3ff" />
            <stop offset="28%" stopColor="#38a6ff" />
            <stop offset="72%" stopColor="#1066de" />
            <stop offset="100%" stopColor="#08388a" />
          </radialGradient>

          {/* Warm rim bounce light gradient overlay */}
          <linearGradient id="pawnRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
            <stop offset="45%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
          </linearGradient>

          {/* Safe default fallback */}
          {ALL_COLORS.map((color) => (
            <linearGradient key={color} id={`cellGloss-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.06)" />
            </linearGradient>
          ))}
        </defs>

        {/* Clean sleek rounded outer frame */}
        <rect
          x={-FRAME}
          y={-FRAME}
          width={SIZE + FRAME * 2}
          height={SIZE + FRAME * 2}
          rx={38}
          fill={theme.frameOuter}
        />
        <rect
          x={-FRAME + 8}
          y={-FRAME + 8}
          width={SIZE + FRAME * 2 - 16}
          height={SIZE + FRAME * 2 - 16}
          rx={30}
          fill={theme.frameInner}
        />
        <rect
          x={-FRAME}
          y={-FRAME}
          width={SIZE + FRAME * 2}
          height={SIZE + FRAME * 2}
          rx={38}
          fill="url(#frameSheen)"
        />
        {/* Thin inner trim */}
        <rect
          x={-5}
          y={-5}
          width={SIZE + 10}
          height={SIZE + 10}
          rx={10}
          fill={theme.frameAccent}
        />

        {/* Playing surface (rotates so Player 1 is always at bottom-left) */}
        <g transform={rotationDeg ? `rotate(${rotationDeg} 750 750)` : undefined}>
        <rect x={0} y={0} width={SIZE} height={SIZE} fill={theme.boardBg} />

        {/* Four clean tonal quadrant yards */}
        {renderYard('red', 0, 0)}
        {renderYard('green', 900, 0)}
        {renderYard('yellow', 900, 900)}
        {renderYard('blue', 0, 900)}

        {/* Outer 52-square crisp white track */}
        {MAIN_TRACK.map((cell, idx) => {
          let fill = theme.boardBg;
          let isStart = false;

          if (idx === START_INDEX.red) {
            fill = '#d95343';
            isStart = true;
          } else if (idx === START_INDEX.green) {
            fill = '#5ba34f';
            isStart = true;
          } else if (idx === START_INDEX.yellow) {
            fill = '#e3be42';
            isStart = true;
          } else if (idx === START_INDEX.blue) {
            fill = '#4d8fd6';
            isStart = true;
          } else if (STAR_TRACK_INDICES.has(idx)) {
            fill = theme.safeBg;
          }

          const x = cell.col * CELL;
          const y = cell.row * CELL;
          const cx = x + CELL / 2;
          const cy = y + CELL / 2;

          return (
            <g key={`track-${idx}`}>
              <rect
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                fill={fill}
                stroke={theme.gridLine}
                strokeWidth={2.6}
              />
              {STAR_TRACK_INDICES.has(idx) && (
                <polygon
                  points={starPoints(cx, cy, 31, 13)}
                  fill={theme.starColor}
                  opacity={0.92}
                />
              )}
              {isStart && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={28}
                  fill="none"
                  stroke="rgba(255,255,255,0.6)"
                  strokeWidth={4}
                />
              )}
            </g>
          );
        })}

        {/* Four crisp square colored home lanes */}
        {ALL_COLORS.map((color) =>
          HOME_LANES[color].map((cell, idx) => (
            <g key={`lane-${color}-${idx}`}>
              <rect
                x={cell.col * CELL}
                y={cell.row * CELL}
                width={CELL}
                height={CELL}
                fill={`url(#yardGrad-${color})`}
                stroke={theme.gridLine}
                strokeWidth={2.6}
              />
            </g>
          )),
        )}

        {/* Razor-sharp center 4-triangle home diamond */}
        <g>
          <polygon points="600,600 600,900 750,750" fill="url(#yardGrad-red)" stroke={theme.gridLine} strokeWidth={2.4} />
          <polygon points="600,600 900,600 750,750" fill="url(#yardGrad-green)" stroke={theme.gridLine} strokeWidth={2.4} />
          <polygon points="900,600 900,900 750,750" fill="url(#yardGrad-yellow)" stroke={theme.gridLine} strokeWidth={2.4} />
          <polygon points="600,900 900,900 750,750" fill="url(#yardGrad-blue)" stroke={theme.gridLine} strokeWidth={2.4} />
        </g>

        {/* Active player yard highlight outline (rotates cleanly with board) */}
        {!compactPreview && game.status === 'playing' && activePlayer && (() => {
          const pos: Record<PlayerColor, [number, number]> = {
            red: [0, 0],
            green: [900, 0],
            yellow: [900, 900],
            blue: [0, 900],
          };
          const [hx, hy] = pos[activePlayer.color];
          return (
            <rect
              x={hx + 5}
              y={hy + 5}
              width={590}
              height={590}
              rx={10}
              fill="none"
              stroke="#ffffff"
              strokeWidth={7}
              opacity={0.78}
              style={{ transition: 'opacity 200ms ease' }}
            />
          );
        })()}

        {/* Glossy 3D Bubble Standing Pawns (hop 1 cell at a time) */}
        {placedPawns.map(({ pawn, key, cx, cy, scale, movable, hopId, isHopping }) => {
          const pal = COLOR_PALETTE[pawn.color];
          return (
            <g
              key={`pawn-${key}`}
              style={{
                transform: `translate(${cx}px, ${cy}px)`,
                transition: 'transform 225ms cubic-bezier(0.37, 0, 0.63, 1)',
                willChange: 'transform',
                cursor: movable ? 'pointer' : 'default',
              }}
              onClick={movable ? () => onPawnClick?.(pawn.id) : undefined}
              role={movable ? 'button' : undefined}
              tabIndex={movable ? 0 : undefined}
              aria-label={
                movable
                  ? `Move ${pawn.color} token ${pawn.id + 1}`
                  : `${pawn.color} token ${pawn.id + 1}`
              }
              onKeyDown={
                movable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPawnClick?.(pawn.id);
                      }
                    }
                  : undefined
              }
            >
              {/* Movable luminous pulse ring anchored under pawn base */}
              {movable && (
                <g className="animate-pawn-pulse" transform="translate(0, 12)">
                  <ellipse rx={44 * scale} ry={28 * scale} fill="rgba(255,255,255,0.34)" />
                  <ellipse
                    rx={41 * scale}
                    ry={25 * scale}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={6}
                  />
                </g>
              )}

              {/* Generous mobile tap zone */}
              {movable && <circle r={66} fill="transparent" />}

              {/* Upright candy-gloss 3D bubble pawn pin (counter-rotated so pawns always stand upright) */}
              <g
                transform={rotationDeg ? `rotate(${-rotationDeg})` : undefined}
              >
              {/* Grounded elliptical contact shadow stays on board surface and shrinks/fades during hop */}
              <g transform={`scale(${scale})`}>
                <ellipse
                  key={`shadow-${key}-${hopId}`}
                  className={isHopping ? 'animate-pawn-hop-shadow' : undefined}
                  cx={0}
                  cy={26}
                  rx={30}
                  ry={11}
                  fill="rgba(9,16,32,0.38)"
                />
              </g>
              <g
                key={`hop-${key}-${hopId}`}
                className={isHopping ? 'animate-pawn-hop' : undefined}
                filter="url(#pawnShadow)"
                transform={`scale(${scale})`}
              >

                {/* Flared rounded standing body rising into neck */}
                <path
                  d="M -29 19 C -31 7, -18 -6, -15 -18 C -13 -24, 13 -24, 15 -18 C 18 -6, 31 7, 29 19 C 26 28, -26 28, -29 19 Z"
                  fill={`url(#pawnBody-${pawn.color})`}
                  stroke={pal.dark}
                  strokeWidth={2.5}
                />

                {/* Soft white rim highlight along bottom skirt */}
                <path
                  d="M -22 18 C -12 24, 12 24, 22 18"
                  fill="none"
                  stroke="rgba(255,255,255,0.32)"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />

                {/* Crisp glossy curved side reflection on body */}
                <path
                  d="M -18 11 C -15 -1, -11 -8, -8 -14"
                  fill="none"
                  stroke="rgba(255,255,255,0.62)"
                  strokeWidth={5.5}
                  strokeLinecap="round"
                />

                {/* Soft warm collar under the spherical bubble head */}
                <ellipse cx={0} cy={-16} rx={16.5} ry={6.5} fill="rgba(0,0,0,0.2)" />

                {/* Plump glossy spherical bubble head */}
                <circle
                  cx={0}
                  cy={-31}
                  r={22}
                  fill={`url(#pawnHead-${pawn.color})`}
                  stroke={pal.dark}
                  strokeWidth={2.5}
                />

                {/* Soft glossy dome rim overlay */}
                <circle
                  cx={0}
                  cy={-31}
                  r={20.5}
                  fill="none"
                  stroke="url(#pawnRim)"
                  strokeWidth={2.2}
                />

                {/* Signature bright bubble specular oval highlight */}
                <ellipse
                  cx={-8}
                  cy={-40}
                  rx={8.5}
                  ry={5}
                  transform="rotate(-32 -8 -40)"
                  fill="rgba(255,255,255,0.9)"
                />
                {/* Secondary tiny specular pin-dot */}
                <circle cx={-12} cy={-31} r={2.8} fill="rgba(255,255,255,0.58)" />
              </g>
              </g>
            </g>
          );
        })}
        </g>

        {/* Screen-space active turn green pointer arrow positioned cleanly at top/bottom edge */}
        {!compactPreview && game.status === 'playing' && activePlayer && (() => {
          const baseCorner: Record<PlayerColor, [number, number]> = {
            red: [300, 300],
            green: [1200, 300],
            yellow: [1200, 1200],
            blue: [300, 1200],
          };
          const [bx, by] = baseCorner[activePlayer.color];
          const dx = bx - 750;
          const dy = by - 750;
          const rad = (rotationDeg * Math.PI) / 180;
          const rx = Math.round(dx * Math.cos(rad) - dy * Math.sin(rad) + 750);
          const ry = Math.round(dx * Math.sin(rad) + dy * Math.cos(rad) + 750);
          const isTop = ry < 750;
          const isLeft = rx < 750;
          const ax = isLeft ? 140 : 1360;
          const ay = isTop ? -12 : 1512;
          const aRot = isTop ? 180 : 0;
          return (
            <g transform={`translate(${ax}, ${ay}) rotate(${aRot})`}>
              <path
                d="M 0 -28 L 28 8 L 11 8 L 11 32 L -11 32 L -11 8 L -28 8 Z"
                fill="#4ade80"
                stroke="#0f172a"
                strokeWidth={4}
                strokeLinejoin="round"
              />
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
