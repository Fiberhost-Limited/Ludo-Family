import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 1750);
    const doneTimer = window.setTimeout(onDone, 2200);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const handleSkip = () => {
    if (fading) return;
    setFading(true);
    window.setTimeout(onDone, 220);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleSkip}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleSkip();
      }}
      aria-label="Loading Ludo Family — tap to continue"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-4 transition-opacity duration-400 cursor-pointer ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 38%, #163d6f 0%, #0d2546 52%, #071324 100%)',
      }}
    >
      {/* Subtle blurred ambient backdrop matching the twilight splash artwork */}
      <img
        src="/src/assets/images/ludo_family_splash_1798559328741.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-22 blur-2xl"
      />

      <div className="relative z-10 flex w-full max-w-[420px] flex-col items-center">
        <div
          className="relative w-full overflow-hidden rounded-3xl shadow-[0_28px_70px_rgba(0,0,0,0.65)] ring-1 ring-amber-300/25"
          style={{
            transform: fading ? 'scale(1.02)' : 'scale(1)',
            transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src="/src/assets/images/ludo_family_splash_1798559328741.jpg"
            alt="Ludo Family"
            referrerPolicy="no-referrer"
            className="block h-auto w-full object-cover"
          />
          {/* Soft edge vignette so the artwork melts naturally into the deep blue screen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, transparent 56%, rgba(8, 22, 42, 0.45) 100%)',
            }}
          />
        </div>

        <div className="mt-6 flex w-full max-w-[240px] flex-col items-center gap-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12 ring-1 ring-white/10">
            <div className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-400 animate-[splash-fill_1700ms_ease-out_forwards]" />
          </div>
          <p className="text-[11px] font-medium tracking-wide text-amber-100/75">
            Loading table · Tap to skip
          </p>
        </div>
      </div>
    </div>
  );
};
