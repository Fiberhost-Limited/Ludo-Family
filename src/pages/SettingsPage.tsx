import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Info,
  Moon,
  Music,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DAILY_REWARDED_AD_LIMIT,
  getAdMobConfig,
  isNativeAdMobAvailable,
} from '../services/admob';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PlayerProfile } from '../services/storage';

interface SettingsPageProps {
  profile: PlayerProfile;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleHaptics: () => void;
  onToggleAutoMove: () => void;
  onToggleColorScheme: () => void;
  onToggleReducedMotion: () => void;
  onReplayOnboarding: () => void;
  onOpenPrivacy: () => void;
  onOpenAbout: () => void;
  onTriggerTestAd: () => void;
}

const CAPACITOR_COMMANDS = `npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/admob
npm run build
npx cap add android
npx cap sync android
npx cap open android`;

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  onToggleSound,
  onToggleMusic,
  onToggleHaptics,
  onToggleAutoMove,
  onToggleColorScheme,
  onToggleReducedMotion,
  onReplayOnboarding,
  onOpenPrivacy,
  onOpenAbout,
  onTriggerTestAd,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const adConfig = getAdMobConfig();
  const isNative = isNativeAdMobAvailable();
  const pwa = usePWAInstall();

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <div>
        <p className="text-xs font-medium text-amber-200/90">Preferences & Launch Kit</p>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#f5f0e6]">Settings</h1>
      </div>

      {/* Audio, Haptics & Gameplay */}
      <section className="panel-glass divide-y divide-white/10 rounded-3xl border border-white/12 px-6 py-2">
        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            {profile.soundEnabled ? (
              <Volume2 className="h-5 w-5 text-amber-300" />
            ) : (
              <VolumeX className="h-5 w-5 text-[#d6cec0]/50" />
            )}
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Sound Effects</div>
              <div className="text-xs text-[#d6cec0]/70">Dice clatter, captures, and win chimes</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition ${
              profile.soundEnabled
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-[#d6cec0]/70'
            }`}
          >
            {profile.soundEnabled ? 'On' : 'Muted'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Music className="h-5 w-5 text-amber-300" />
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Background Music</div>
              <div className="text-xs text-[#d6cec0]/70">Calm original parlor chimes (separate from SFX)</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition ${
              profile.musicEnabled
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-[#d6cec0]/70'
            }`}
          >
            {profile.musicEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Vibrate className="h-5 w-5 text-amber-300" />
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Haptic Vibration</div>
              <div className="text-xs text-[#d6cec0]/70">Tactile feedback on Android phones</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleHaptics}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition ${
              profile.hapticsEnabled
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-[#d6cec0]/70'
            }`}
          >
            {profile.hapticsEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Zap className="h-5 w-5 text-amber-300" />
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Auto-move Single Token</div>
              <div className="text-xs text-[#d6cec0]/70">Moves automatically when only 1 token can play</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleAutoMove}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition ${
              profile.autoMoveDefault
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-[#d6cec0]/70'
            }`}
          >
            {profile.autoMoveDefault ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            {profile.colorScheme === 'light' ? (
              <Sun className="h-5 w-5 text-amber-300" />
            ) : (
              <Moon className="h-5 w-5 text-amber-300" />
            )}
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Appearance</div>
              <div className="text-xs text-[#d6cec0]/70">Switch between Dark parlor and Light parchment</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleColorScheme}
            className="min-h-[38px] cursor-pointer rounded-xl bg-white/10 px-4 text-xs font-semibold text-[#f5f0e6] transition hover:bg-white/20"
          >
            {profile.colorScheme === 'light' ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Reduced Motion</div>
              <div className="text-xs text-[#d6cec0]/70">Minimize transitions for low-end devices or comfort</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleReducedMotion}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition ${
              profile.reducedMotion
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-[#d6cec0]/70'
            }`}
          >
            {profile.reducedMotion ? 'On' : 'Off'}
          </button>
        </div>
      </section>

      {/* Legal & Info */}
      <section className="panel-glass grid gap-2 rounded-3xl border border-white/12 p-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-xs font-semibold text-[#f5f0e6] transition hover:bg-white/15"
        >
          <Shield className="h-4 w-4 text-emerald-300" />
          <span>Privacy Policy</span>
        </button>
        <button
          type="button"
          onClick={onOpenAbout}
          className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-xs font-semibold text-[#f5f0e6] transition hover:bg-white/15"
        >
          <Info className="h-4 w-4 text-amber-300" />
          <span>About & Licenses</span>
        </button>
        <button
          type="button"
          onClick={onReplayOnboarding}
          className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-xs font-semibold text-[#f5f0e6] transition hover:bg-white/15"
        >
          <Sparkles className="h-4 w-4 text-sky-300" />
          <span>Show Intro Guide</span>
        </button>
      </section>

      {/* Install PWA Card */}
      {!pwa.isInstalled && (pwa.isInstallable || pwa.isIOS) && (
        <section className="panel-glass flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/12 p-6">
          <div className="flex items-center gap-3">
            <Download className="h-5 w-5 text-amber-300" />
            <div>
              <div className="text-sm font-semibold text-[#f5f0e6]">Install Ludo Family</div>
              <div className="text-xs text-[#d6cec0]/70">
                {pwa.isInstallable
                  ? 'Add to your home screen for full-screen offline play'
                  : 'In Safari, tap Share → Add to Home Screen'}
              </div>
            </div>
          </div>
          {pwa.isInstallable && (
            <button
              type="button"
              onClick={() => pwa.install()}
              className="min-h-[42px] cursor-pointer rounded-xl bg-amber-400 px-5 text-xs font-bold text-[#1a130b] hover:bg-amber-300"
            >
              Install App
            </button>
          )}
        </section>
      )}

      {/* Google AdMob Config */}
      <section className="panel-glass space-y-4 rounded-3xl border border-white/12 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
              Google AdMob Rewarded Ads
            </h2>
            <p className="mt-1 text-xs text-[#d6cec0]/75">
              {isNative
                ? 'Native Android AdMob SDK detected.'
                : 'Running safe official Google test IDs in browser preview.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerTestAd}
            className="min-h-[40px] cursor-pointer rounded-xl bg-amber-400 px-4 text-xs font-bold text-[#1a130b] hover:bg-amber-300"
          >
            Test Rewarded Ad
          </button>
        </div>

        <div className="grid gap-2.5 text-xs sm:grid-cols-2">
          {[
            { label: 'App ID', key: 'app', val: adConfig.appId },
            { label: 'Rewarded Video Unit', key: 'rewarded', val: adConfig.rewardedUnitId },
            { label: 'Banner Unit', key: 'banner', val: adConfig.bannerUnitId },
            { label: 'Interstitial Unit', key: 'interstitial', val: adConfig.interstitialUnitId },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <div className="text-[#d6cec0]/65">{item.label}</div>
                <div className="font-mono-num mt-0.5 truncate text-[#f5f0e6]">{item.val}</div>
              </div>
              <button
                type="button"
                onClick={() => copy(item.val, item.key)}
                aria-label={`Copy ${item.label}`}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-[#f5f0e6] hover:bg-white/20"
              >
                {copiedKey === item.key ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          ))}
        </div>

        <p className="text-xs text-[#d6cec0]/68">
          Rewarded ads watched today:{' '}
          <span className="font-mono-num text-amber-200">
            {profile.adStats.watchedToday}/{DAILY_REWARDED_AD_LIMIT}
          </span>
          <span className="mx-2" aria-hidden="true">·</span>
          Total lifetime: <span className="font-mono-num text-[#f5f0e6]">{profile.adStats.totalWatched}</span>
        </p>
      </section>

      {/* Google Play Store Kit */}
      <section className="panel-glass space-y-4 rounded-3xl border border-white/12 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-amber-300" />
            <h2 className="font-display text-xl font-semibold text-[#f5f0e6]">
              Google Play Store Packaging
            </h2>
          </div>
          <button
            type="button"
            onClick={() => copy(CAPACITOR_COMMANDS, 'cap')}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200"
          >
            {copiedKey === 'cap' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedKey === 'cap' ? 'Copied' : 'Copy commands'}</span>
          </button>
        </div>

        <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-black/35 p-4 font-mono-num text-xs leading-relaxed text-emerald-100">
          {CAPACITOR_COMMANDS}
        </pre>

        <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#d6cec0]/80">
          <li>Replace the test AdMob App ID in <code className="text-amber-200">AndroidManifest.xml</code> with your live AdMob ID.</li>
          <li>Set <code className="text-amber-200">VITE_ADMOB_REWARDED_ID</code> before running <code className="text-amber-200">npm run build</code>.</li>
          <li>In Android Studio, choose <strong>Build → Generate Signed App Bundle / APK → Android App Bundle (.aab)</strong>.</li>
          <li>Upload to Google Play Console, mark “Contains ads = Yes”, add your privacy policy, and start with Closed Testing.</li>
        </ol>
      </section>
    </div>
  );
};
