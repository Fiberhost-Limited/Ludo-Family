import React, { useState } from 'react';
import { ChevronRight, ShieldCheck, Sparkles, Trophy, Users } from 'lucide-react';

interface OnboardingModalProps {
  open: boolean;
  onFinish: () => void;
}

const SLIDES = [
  {
    icon: Users,
    title: 'Play Anywhere Together',
    body: 'Challenge AI opponents offline across Easy, Normal, and Smart tiers, pass one phone around the table, or join live private rooms with a 5-letter room code.',
    accent: 'text-amber-300',
    ring: 'bg-amber-400/15',
  },
  {
    icon: Trophy,
    title: 'Four Distinct Rule Sets',
    body: 'Switch between Classic (all 4 tokens home), Quick (1 token out, 2 to win), Master (capture to unlock your home lane), and 2v2 Team Up.',
    accent: 'text-emerald-300',
    ring: 'bg-emerald-400/15',
  },
  {
    icon: ShieldCheck,
    title: 'Fair Play & Optional Rewards',
    body: 'Zero gambling, zero real-money betting, and no forced ads during matches. Optional rewarded videos let you earn bonus coins, gems, and lucky re-rolls whenever you choose.',
    accent: 'text-sky-300',
    ring: 'bg-sky-400/15',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ open, onFinish }) => {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const slide = SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === SLIDES.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Ludo Family"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="ios-glass-modal animate-sheet-up w-full max-w-md rounded-3xl p-6 text-center text-white">
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            onClick={onFinish}
            className="cursor-pointer text-xs font-medium text-white/75 hover:text-white"
          >
            Skip
          </button>
        </div>

        <div className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/25 ${slide.ring}`}>
          <Icon className={`h-8 w-8 ${slide.accent}`} />
        </div>

        <h2 className="font-display text-2xl font-bold text-white">{slide.title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/85">{slide.body}</p>

        <div className="mt-6 flex items-center justify-center gap-2">
          {SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 cursor-pointer rounded-full transition-all ${
                idx === step ? 'w-7 bg-amber-400' : 'w-2 bg-white/25 hover:bg-white/40'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => (isLast ? onFinish() : setStep((s) => s + 1))}
          className="mt-6 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-bold text-[#1a130b] transition hover:bg-amber-300 active:scale-[0.98]"
        >
          {isLast ? (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Start Playing</span>
            </>
          ) : (
            <>
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
