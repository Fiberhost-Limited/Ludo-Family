import React, { useState } from 'react';
import { Flame, Smile, Sparkles } from 'lucide-react';

export const CLASSIC_PHRASES = [
  "Please don't kill",
  'Play Fast',
  'I will eat you',
  'You are good',
  'Well played',
  'Today is your day',
  'Hehehe',
  'Unlucky',
  'Thanks',
  'Yeah',
  'Sorry!',
  'Good game',
  'Oops',
  'Today is my day',
  'All the best',
  'Hi',
  'Hello',
  'Nice Move',
];

export const PLAYFUL_PHRASES = [
  'Lucky 6!',
  'Watch out!',
  'Hurry!',
  'Oh no!',
  'Nice!',
  'Boom!',
  'GG!',
  'So close!',
  'No way!',
  'Run!',
  'Safe!',
  'My turn!',
  'Oopsie!',
  'Winner!',
  'Rematch?',
  'Respect!',
  'Haha!',
  "Let's go!",
];

export const CLASSIC_EMOJIS = ['😱', '😂', '😍', '😭', '😡', '👊', '😎', '😄'];
export const PLAYFUL_EMOJIS = ['🔥', '👑', '🎉', '🍀', '🥶', '🤔', '👏', '💔'];

interface BoardEmotePanelProps {
  onSend: (text: string) => void;
}

export const BoardEmotePanel: React.FC<BoardEmotePanelProps> = ({ onSend }) => {
  const [pack, setPack] = useState<'classic' | 'playful'>('classic');
  const phrases = pack === 'classic' ? CLASSIC_PHRASES : PLAYFUL_PHRASES;
  const emojis = pack === 'classic' ? CLASSIC_EMOJIS : PLAYFUL_EMOJIS;

  return (
    <div
      role="dialog"
      aria-label="Quick phrases and emoji reactions"
      className="animate-toast-in absolute bottom-12 left-0 z-30 w-[min(360px,calc(100vw-20px))] overflow-hidden rounded-3xl border-2 border-fuchsia-300/45 bg-gradient-to-b from-[#6e2d74]/96 via-[#582261]/96 to-[#42184c]/98 p-3 shadow-[0_18px_48px_rgba(12,4,26,0.72)] backdrop-blur-xl"
    >
      {/* Pack Switcher Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPack('classic')}
            aria-label="Classic phrases and emojis"
            className={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 transition active:scale-95 ${
              pack === 'classic'
                ? 'border-amber-300 bg-gradient-to-b from-amber-300/35 to-purple-800/70 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                : 'border-white/25 bg-black/25 opacity-75 hover:opacity-100'
            }`}
          >
            <Smile className="h-5 w-5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={() => setPack('playful')}
            aria-label="Playful phrases and emojis"
            className={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 transition active:scale-95 ${
              pack === 'playful'
                ? 'border-amber-300 bg-gradient-to-b from-orange-400/35 to-purple-800/70 shadow-[0_0_16px_rgba(251,146,60,0.5)]'
                : 'border-white/25 bg-black/25 opacity-75 hover:opacity-100'
            }`}
          >
            <Flame className="h-5 w-5 text-orange-300" />
          </button>
        </div>

        <div className="flex h-9 items-center gap-1 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 px-3 text-[11px] font-black text-[#2a1504] shadow-md">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{pack === 'classic' ? 'CLASSIC' : 'FUN'}</span>
        </div>
      </div>

      {/* 3-Column Quick Phrase Grid */}
      <div className="grid grid-cols-3 gap-1.5">
        {phrases.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => onSend(phrase)}
            className="flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#32123c]/88 px-1.5 py-1 text-center text-[11px] font-extrabold leading-tight text-white shadow-inner transition hover:border-amber-300/60 hover:bg-[#7c2f86] active:scale-95"
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* 4x2 Emoji Reaction Grid */}
      <div className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-2xl border border-white/12 bg-black/22 p-2">
        {emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSend(emoji)}
            aria-label={`Send reaction ${emoji}`}
            className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#4b1e5a]/85 text-2xl shadow-sm transition hover:scale-105 hover:border-amber-300/70 hover:bg-[#6a2c7c] active:scale-90"
          >
            <span role="img" aria-hidden="true">
              {emoji}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
