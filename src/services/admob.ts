/**
 * Google AdMob dual-mode adapter for Ludo Family.
 *
 * Uses official Google AdMob Android TEST Ad Unit IDs by default so development
 * and Play Store pre-launch testing never risk invalid traffic strikes.
 * When wrapped in Capacitor for Android (`@capacitor-community/admob`), native
 * AdMob SDK calls run automatically. On the web preview, it delegates to the
 * in-app AdMob Test Ad preview modal so rewarded flows can be tested end-to-end.
 */

export type AdRewardReason =
  | 'free_coins'
  | 'free_gems'
  | 'double_win'
  | 'reroll_token'
  | 'theme_boost';

export interface AdRewardRequest {
  reason: AdRewardReason;
  title: string;
  rewardLabel: string;
  coinsAwarded: number;
  gemsAwarded?: number;
  rerollTokensAwarded: number;
}

export interface AdMobConfig {
  appId: string;
  rewardedUnitId: string;
  interstitialUnitId: string;
  bannerUnitId: string;
  isTestMode: boolean;
}

// Official Google AdMob Android Sample / Test Ad Unit IDs
// Reference: https://developers.google.com/admob/android/test-ads
export const OFFICIAL_TEST_ADMOB_IDS: AdMobConfig = {
  appId: 'ca-app-pub-3940256099942544~3347511713',
  rewardedUnitId: 'ca-app-pub-3940256099942544/5224354917',
  interstitialUnitId: 'ca-app-pub-3940256099942544/1033173712',
  bannerUnitId: 'ca-app-pub-3940256099942544/6300978111',
  isTestMode: true,
};

export const DAILY_REWARDED_AD_LIMIT = 10;

export function getAdMobConfig(): AdMobConfig {
  const env = import.meta.env as Record<string, string | undefined>;
  const customRewarded = env.VITE_ADMOB_REWARDED_ID?.trim();
  const customApp = env.VITE_ADMOB_APP_ID?.trim();
  const customInterstitial = env.VITE_ADMOB_INTERSTITIAL_ID?.trim();
  const customBanner = env.VITE_ADMOB_BANNER_ID?.trim();

  const isCustom = Boolean(customRewarded && customRewarded !== OFFICIAL_TEST_ADMOB_IDS.rewardedUnitId);

  return {
    appId: customApp || OFFICIAL_TEST_ADMOB_IDS.appId,
    rewardedUnitId: customRewarded || OFFICIAL_TEST_ADMOB_IDS.rewardedUnitId,
    interstitialUnitId: customInterstitial || OFFICIAL_TEST_ADMOB_IDS.interstitialUnitId,
    bannerUnitId: customBanner || OFFICIAL_TEST_ADMOB_IDS.bannerUnitId,
    isTestMode: !isCustom,
  };
}

interface CapacitorAdMobPlugin {
  initialize?: (options?: Record<string, unknown>) => Promise<void>;
  prepareRewardVideoAd?: (options: { adId: string; isTesting?: boolean }) => Promise<unknown>;
  showRewardVideoAd?: () => Promise<{ type?: string; amount?: number }>;
  prepareInterstitial?: (options: { adId: string; isTesting?: boolean }) => Promise<unknown>;
  showInterstitial?: () => Promise<void>;
  showBanner?: (options: { adId: string; isTesting?: boolean; position?: string }) => Promise<void>;
  hideBanner?: () => Promise<void>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      AdMob?: CapacitorAdMobPlugin;
    };
  };
}

let lastInterstitialAt = 0;
const INTERSTITIAL_COOLDOWN_MS = 120_000;

export function isNativeAdMobAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as CapacitorWindow).Capacitor;
  return Boolean(cap?.isNativePlatform?.() && cap?.Plugins?.AdMob?.showRewardVideoAd);
}

export async function initializeAdMob(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  try {
    const plugin = (window as CapacitorWindow).Capacitor!.Plugins!.AdMob!;
    const cfg = getAdMobConfig();
    if (plugin.initialize) {
      await plugin.initialize({
        initializeForTesting: cfg.isTestMode,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function showNativeBanner(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  try {
    const plugin = (window as CapacitorWindow).Capacitor!.Plugins!.AdMob!;
    const cfg = getAdMobConfig();
    if (!plugin.showBanner) return false;
    await plugin.showBanner({
      adId: cfg.bannerUnitId,
      isTesting: cfg.isTestMode,
      position: 'BOTTOM_CENTER',
    });
    return true;
  } catch {
    return false;
  }
}

export async function hideNativeBanner(): Promise<void> {
  if (!isNativeAdMobAvailable()) return;
  try {
    await (window as CapacitorWindow).Capacitor!.Plugins!.AdMob!.hideBanner?.();
  } catch {
    // Ignore
  }
}

export async function showNativeInterstitialAfterMatch(): Promise<boolean> {
  if (Date.now() - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return false;
  lastInterstitialAt = Date.now();
  if (!isNativeAdMobAvailable()) return false;
  try {
    const plugin = (window as CapacitorWindow).Capacitor!.Plugins!.AdMob!;
    const cfg = getAdMobConfig();
    if (!plugin.showInterstitial) return false;
    if (plugin.prepareInterstitial) {
      await plugin.prepareInterstitial({
        adId: cfg.interstitialUnitId,
        isTesting: cfg.isTestMode,
      });
    }
    await plugin.showInterstitial();
    return true;
  } catch {
    return false;
  }
}

/**
 * Attempts to show a native Capacitor AdMob rewarded video when running inside
 * the compiled Android app. Returns `true` if reward was granted, `false` if
 * skipped/failed, or `'preview'` when running in a standard web browser.
 */
export async function showNativeRewardedAd(): Promise<'granted' | 'cancelled' | 'preview'> {
  if (!isNativeAdMobAvailable()) return 'preview';
  try {
    const plugin = (window as CapacitorWindow).Capacitor!.Plugins!.AdMob!;
    const cfg = getAdMobConfig();
    if (plugin.prepareRewardVideoAd) {
      await plugin.prepareRewardVideoAd({
        adId: cfg.rewardedUnitId,
        isTesting: cfg.isTestMode,
      });
    }
    const reward = await plugin.showRewardVideoAd!();
    return reward ? 'granted' : 'cancelled';
  } catch {
    return 'cancelled';
  }
}
