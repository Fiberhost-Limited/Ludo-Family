import React from 'react';
import { ArrowLeft, Shield } from 'lucide-react';

interface PrivacyPolicyPageProps {
  onBack: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onBack }) => {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/80 transition hover:text-[#f5f0e6]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Settings</span>
      </button>

      <div className="panel-glass rounded-3xl border border-white/12 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/18">
            <Shield className="h-5 w-5 text-emerald-300" />
          </div>
          <div>
            <p className="text-xs font-medium text-amber-200/90">Google Play Compliance</p>
            <h1 className="font-display text-2xl font-bold text-[#f5f0e6] sm:text-3xl">
              Privacy Policy
            </h1>
          </div>
        </div>
        <p className="mt-3 text-xs text-[#d6cec0]/65">Last updated: December 29, 2026</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#d6cec0]/85">
          <section>
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">
              1. Information Stored Locally
            </h2>
            <p className="mt-1.5">
              <strong>Ludo Family</strong> stores your chosen display name, avatar selection,
              in-game coins, gems, unlocked board themes, dice skins, audio preferences, and match
              history strictly on your device using browser/app local storage. You do not need to
              provide your email address, phone number, or password to play offline or online.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">
              2. Online Multiplayer Rooms
            </h2>
            <p className="mt-1.5">
              When you create or join an online room, your chosen nickname, room code, dice rolls,
              token positions, and quick emotes are temporarily processed by the game server in
              memory to synchronize turns and validate legal moves. Room data is not sold or shared
              with third parties.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">
              3. Advertising (Google AdMob)
            </h2>
            <p className="mt-1.5">
              The Android release supports optional rewarded video ads, banner ads on non-gameplay
              screens, and occasional post-match interstitials powered by{' '}
              <strong>Google AdMob</strong>. AdMob may collect device identifiers and diagnostic
              data to deliver and measure ads in accordance with{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className="text-amber-300 underline hover:text-amber-200"
              >
                Google’s Privacy Policy
              </a>
              . You can manage or reset ad personalization in your Android device settings under{' '}
              <em>Settings → Google → Ads</em>.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">
              4. No Real-Money Gambling
            </h2>
            <p className="mt-1.5">
              All coins and gems inside Ludo Family are virtual items for cosmetic themes, dice
              skins, and friendly match stakes only. They have no real-world monetary value and
              cannot be cashed out or traded.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-[#f5f0e6]">
              5. Data Safety & Deletion
            </h2>
            <p className="mt-1.5">
              Because profile progress is saved on your device, clearing app data or uninstalling
              Ludo Family permanently deletes your local profile and match history. For privacy
              questions before publishing on Google Play, replace this contact line with your own
              support email address in the Play Console listing.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
