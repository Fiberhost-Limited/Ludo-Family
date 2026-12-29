import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Play,
  Share2,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { COLOR_LABELS, COLOR_PALETTE } from '../shared/ludoEngine';
import type { RoomSnapshot } from '../shared/protocol';

interface OnlineRoomLobbyProps {
  room: RoomSnapshot;
  onAddBot: () => void;
  onRemoveBot: (playerId: string) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  onLeave: () => void;
}

export const OnlineRoomLobby: React.FC<OnlineRoomLobbyProps> = ({
  room,
  onAddBot,
  onRemoveBot,
  onToggleReady,
  onStartGame,
  onLeave,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isHost = room.yourPlayerId === room.hostPlayerId;
  const canAddBot = isHost && room.game.players.length < room.maxPlayers;
  const canStart = isHost && room.game.players.length >= 2;
  const me = room.game.players.find((p) => p.id === room.yourPlayerId);

  const shareUrl = `${window.location.origin}/?room=${room.code}`;

  const copyText = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col px-4 py-6 sm:py-10">
      <button
        type="button"
        onClick={onLeave}
        className="mb-6 inline-flex min-h-[40px] w-fit cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/80 transition hover:text-[#f5f0e6]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Leave Room</span>
      </button>

      <div className="ios-glass rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs text-amber-200/85">Online Multiplayer Room</p>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">
              Waiting for Players
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#d6cec0]/75">
              <span className="capitalize font-semibold text-amber-200">{room.variant === 'team' ? '2v2 Team' : room.variant}</span>
              <span aria-hidden="true">·</span>
              <span>{room.game.players.length}/{room.maxPlayers} seated</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-amber-300" />
                <span className="font-mono-num">
                  {room.stake > 0 ? `${room.stake} coin stake` : 'Friendly (no stake)'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="text-xs text-[#d6cec0]/65">Room Code</div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num rounded-xl border border-amber-400/35 bg-black/30 px-4 py-2 text-2xl font-bold tracking-[0.22em] text-amber-200">
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => copyText(room.code, 'code')}
                aria-label="Copy room code"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-[#f5f0e6] transition hover:bg-white/20"
              >
                {copiedCode ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => copyText(shareUrl, 'link')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copiedLink ? 'Invite link copied!' : 'Copy invite link'}</span>
            </button>
          </div>
        </div>

        {/* Seats */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {room.game.players.map((p) => {
            const pal = COLOR_PALETTE[p.color];
            const isYou = p.id === room.yourPlayerId;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/22 px-4 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundColor: pal.main }}
                  >
                    {p.isBot ? <Bot className="h-4 w-4" /> : p.isHost ? <Crown className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#f5f0e6]">
                      <span className="truncate">{p.name}</span>
                      {isYou && <span className="text-xs font-normal text-amber-300">(You)</span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#d6cec0]/70">
                      <span>{COLOR_LABELS[p.color]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {p.isBot
                          ? 'AI Bot'
                          : p.connected === false
                            ? 'Reconnecting'
                            : p.ready
                              ? 'Ready'
                              : 'Not ready'}
                      </span>
                    </div>
                  </div>
                </div>

                {isHost && p.isBot && (
                  <button
                    type="button"
                    onClick={() => onRemoveBot(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-[#d6cec0]/75 hover:bg-red-500/20 hover:text-red-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, room.maxPlayers - room.game.players.length) }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-3.5 text-sm text-[#d6cec0]/55"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5">
                  <UserX className="h-4 w-4" />
                </span>
                <span>Open seat</span>
              </div>
              {canAddBot && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#f5f0e6] hover:bg-white/20"
                >
                  + Add Bot
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Bottom action */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          {!isHost && me ? (
            <button
              type="button"
              onClick={onToggleReady}
              className={`min-h-[48px] flex-1 cursor-pointer rounded-xl px-5 text-sm font-semibold transition ${
                me.ready
                  ? 'bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35'
                  : 'bg-amber-400 text-[#1a130b] hover:bg-amber-300'
              }`}
            >
              {me.ready ? 'Ready — Waiting for Host' : 'Mark Ready'}
            </button>
          ) : (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartGame}
              className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition ${
                canStart
                  ? 'cursor-pointer bg-amber-400 text-[#1a130b] shadow-lg hover:bg-amber-300 active:scale-[0.98]'
                  : 'cursor-not-allowed bg-white/10 text-[#f5f0e6]/40'
              }`}
            >
              <Play className="h-4 w-4" />
              <span>{canStart ? 'Start Match' : 'Add a Player or Bot to Start'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
