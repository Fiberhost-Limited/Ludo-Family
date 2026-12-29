import React, { useEffect, useState } from 'react';
import { CheckCircle2, Coins, PlayCircle, X } from 'lucide-react';
import { getAdMobConfig, type AdRewardRequest } from '../services/admob';

interface RewardedAdModalProps {
  request: AdRewardRequest | null;
  onComplete: (request: AdRewardRequest) => void;
  onCancel: () => void;
}

const AD_DURATION_SEC = 5;

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  request,
  onComplete,
  onCancel,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SEC);
  const [completed, setCompleted] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const adConfig = getAdMobConfig();

  useEffect(() => {
    if (!request) return;
    setSecondsLeft(AD_DURATION_SEC);
    setCompleted(false);
    setConfirmClose(false);

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [request]);

  if (!request) return null;

  const progress = ((AD_DURATION_SEC - secondsLeft) / AD_DURATION_SEC) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Google AdMob Rewarded Ad Preview"
    >
      <div className="animate-sheet-up ios-glass-modal relative w-full max-w-md overflow-hidden rounded-3xl text-white">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-white/80">
            <span className="font-semibold text-amber-200">AdMob Test Ad</span>
            <span aria-hidden="true">·</span>
            <span>{completed ? 'Reward unlocked' : `Ends in ${secondsLeft}s`}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (completed) {
                onComplete(request);
              } else {
                setConfirmClose(true);
              }
            }}
            aria-label="Close ad"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Simulated Video Viewport */}
        <div className="relative flex flex-col items-center justify-center bg-gradient-to-br from-[#6b34a8]/65 via-[#432d8f]/65 to-[#1f3b7c]/75 px-6 py-10 text-center">
          <img
            src="/src/assets/images/ludo_family_logo_1798557904216.jpg"
            alt="Ludo Family crown logo"
            referrerPolicy="no-referrer"
            className="mb-5 h-24 w-24 rounded-3xl object-cover shadow-xl ring-2 ring-amber-300/65"
          />

          <p className="text-xs text-amber-200/85">Rewarded Video Preview (Web Sandbox)</p>
          <h3 className="font-display mt-1.5 text-2xl font-semibold text-[#f5f0e6]">
            {completed ? 'Reward Ready to Claim' : request.title}
          </h3>
          <p className="mt-2 max-w-xs text-sm text-[#d6cec0]/80">
            {completed
              ? `You watched the full test ad. Claim ${request.rewardLabel} now.`
              : `Stay for ${secondsLeft} more second${secondsLeft === 1 ? '' : 's'} to earn ${request.rewardLabel}.`}
          </p>

          <div className="mt-6 flex items-center gap-2 rounded-xl bg-black/30 px-4 py-2 text-sm font-semibold text-amber-300">
            {completed ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <PlayCircle className="h-4 w-4" />
            )}
            <span>{request.rewardLabel}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-white/10">
          <div
            className="h-full bg-amber-400 transition-all duration-700 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Footer metadata + action */}
        <div className="space-y-3 p-5">
          {confirmClose && !completed ? (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-center">
              <p className="text-sm font-medium text-amber-100">
                Close early and lose this reward?
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClose(false)}
                  className="min-h-[42px] flex-1 cursor-pointer rounded-xl bg-amber-500 px-3 text-sm font-semibold text-[#111] transition hover:bg-amber-400"
                >
                  Keep Watching
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[42px] flex-1 cursor-pointer rounded-xl bg-white/10 px-3 text-sm font-medium text-[#f5f0e6] transition hover:bg-white/20"
                >
                  Skip Reward
                </button>
              </div>
            </div>
          ) : completed ? (
            <button
              type="button"
              onClick={() => onComplete(request)}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-bold text-[#1a130b] shadow-md transition hover:bg-amber-300 active:scale-[0.98]"
            >
              <Coins className="h-4 w-4" />
              <span>Claim {request.rewardLabel}</span>
            </button>
          ) : (
            <div className="flex items-center justify-between text-xs text-[#d6cec0]/60">
              <span>Android APK runs native AdMob SDK</span>
              <span className="font-mono-num truncate max-w-[180px]" title={adConfig.rewardedUnitId}>
                …{adConfig.rewardedUnitId.slice(-10)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
