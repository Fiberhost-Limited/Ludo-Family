import React from 'react';
import avatarCricketerBd from '../assets/images/avatar_cricketer_bd_1798649093471.jpg';
import avatarCricketerIn from '../assets/images/avatar_cricketer_in_1798649094387.jpg';
import avatarActorStar from '../assets/images/avatar_actor_star_1798649093925.jpg';
import avatarActressCinema from '../assets/images/avatar_actress_cinema_1798649062435.jpg';
import avatarLegendElder from '../assets/images/avatar_legend_elder_1798649078594.jpg';
import avatarCricketerWoman from '../assets/images/avatar_cricketer_woman_1798649077994.jpg';
import avatarActorYoung from '../assets/images/avatar_actor_young_1798649079605.jpg';
import avatarActressClassic from '../assets/images/avatar_actress_classic_1798649079570.jpg';
import avatarLegendRetro from '../assets/images/avatar_legend_retro_1798650668825.jpg';
import avatarCricketerSpinner from '../assets/images/avatar_cricketer_spinner_1798650669227.jpg';
import avatarActorGlasses from '../assets/images/avatar_actor_glasses_1798650669723.jpg';
import avatarCricketerCap from '../assets/images/avatar_cricketer_cap_1798650668800.jpg';
import avatarArtAnimePrincess from '../assets/images/avatar_art_anime_princess_1798880549431.jpg';
import avatarArtCyberCat from '../assets/images/avatar_art_cyber_cat_1798880549530.jpg';
import avatarArtWatercolorOwl from '../assets/images/avatar_art_watercolor_owl_1798880551621.jpg';
import avatarArtComicTiger from '../assets/images/avatar_art_comic_tiger_1798880549428.jpg';
import avatarArtChibiWizard from '../assets/images/avatar_art_chibi_wizard_1798880550086.jpg';
import { SHOP_AVATAR_PRESETS, type AvatarAnimation } from '../services/avatarCatalog';

export type { AvatarAnimation };

export interface HumanPreset {
  id: string;
  label: string;
  role: string;
  src: string;
  category?: 'legend' | 'art' | 'animated';
  animation?: AvatarAnimation;
  priceCoins?: number;
  priceGems?: number;
  isDefaultUnlocked?: boolean;
}

/**
 * Original fictional actor/cricketer portraits, stylized cartoon/art avatars,
 * animated shop portraits, and original vector character avatars.
 * All artwork is original (no real celebrity likeness, copyrighted characters,
 * logos, or team flags) safe for Play Store & AdMob.
 */
const CORE_AVATAR_PRESETS: HumanPreset[] = [
  { id: 'cricketer_bd', label: 'Stadium Captain', role: 'Cricket Star', src: avatarCricketerBd, category: 'legend', isDefaultUnlocked: true },
  { id: 'cricketer_in', label: 'Pace Ace', role: 'Cricket Star', src: avatarCricketerIn, category: 'legend', isDefaultUnlocked: true },
  { id: 'actor_star', label: 'Silver Screen Icon', role: 'Cinema Star', src: avatarActorStar, category: 'legend', isDefaultUnlocked: true },
  { id: 'actress_cinema', label: 'Royal Premiere', role: 'Cinema Star', src: avatarActressCinema, category: 'legend', isDefaultUnlocked: true },
  { id: 'legend_elder', label: 'Stage Maestro', role: 'Classic Legend', src: avatarLegendElder, category: 'legend', isDefaultUnlocked: true },
  { id: 'cricketer_woman', label: 'All-Rounder Pro', role: 'Cricket Star', src: avatarCricketerWoman, category: 'legend', isDefaultUnlocked: true },
  { id: 'actor_young', label: 'Evening Hero', role: 'Cinema Star', src: avatarActorYoung, category: 'legend', isDefaultUnlocked: true },
  { id: 'actress_classic', label: 'Golden Era Star', role: 'Classic Legend', src: avatarActressClassic, category: 'legend', isDefaultUnlocked: true },
  { id: 'legend_retro', label: 'Retro Aviator', role: 'Action Legend', src: avatarLegendRetro, category: 'legend', isDefaultUnlocked: true },
  { id: 'cricketer_spinner', label: 'Spin Wizard', role: 'Cricket Star', src: avatarCricketerSpinner, category: 'legend', isDefaultUnlocked: true },
  { id: 'actor_glasses', label: 'Stage Icon', role: 'Classic Legend', src: avatarActorGlasses, category: 'legend', isDefaultUnlocked: true },
  { id: 'cricketer_cap', label: 'Keeper Pro', role: 'Cricket Star', src: avatarCricketerCap, category: 'legend', isDefaultUnlocked: true },
  { id: 'art_anime_princess', label: 'Starlight Gamer', role: 'Anime Art', src: avatarArtAnimePrincess, category: 'art', isDefaultUnlocked: true },
  { id: 'art_cyber_cat', label: 'Cool Whiskers', role: '3D Cartoon', src: avatarArtCyberCat, category: 'art', isDefaultUnlocked: true },
  { id: 'art_watercolor_owl', label: 'Royal Owl', role: 'Watercolor Art', src: avatarArtWatercolorOwl, category: 'art', isDefaultUnlocked: true },
  { id: 'art_comic_tiger', label: 'Sky Tiger', role: 'Comic Pop-Art', src: avatarArtComicTiger, category: 'art', isDefaultUnlocked: true },
  { id: 'art_chibi_wizard', label: 'Dice Wizard', role: 'Clay Chibi', src: avatarArtChibiWizard, category: 'art', isDefaultUnlocked: true },
];

export const HUMAN_AVATAR_PRESETS: HumanPreset[] = [
  ...CORE_AVATAR_PRESETS,
  ...SHOP_AVATAR_PRESETS,
];

export const DEFAULT_UNLOCKED_AVATARS: string[] = HUMAN_AVATAR_PRESETS
  .filter((p) => p.isDefaultUnlocked)
  .map((p) => p.id);

export function getAvatarFrameClass(animation?: AvatarAnimation): string {
  switch (animation) {
    case 'rainbow':
      return 'avatar-frame-rainbow';
    case 'gold':
      return 'avatar-frame-gold';
    case 'neon':
      return 'avatar-frame-neon';
    case 'sparkle':
      return 'avatar-frame-sparkle';
    case 'float':
      return 'avatar-frame-rainbow avatar-anim-float';
    default:
      return '';
  }
}

export function getHumanPresetById(id: string): HumanPreset | null {
  return HUMAN_AVATAR_PRESETS.find((p) => p.id === id) ?? null;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffledOrder(seed: number, length: number): number[] {
  const order = Array.from({ length }, (_, idx) => idx);
  let state = seed || 1;
  for (let i = length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

/** Pick a random-per-match, unique portrait index for each player seat */
export function pickHumanAvatarIndex(seedKey: string, slotOffset = 0): number {
  const order = shuffledOrder(hashString(seedKey), HUMAN_AVATAR_PRESETS.length);
  const safeSlot = ((slotOffset % order.length) + order.length) % order.length;
  return order[safeSlot];
}

interface HumanAvatarProps {
  index: number;
  imageUrl?: string | null;
  alt?: string;
  className?: string;
}

export const HumanAvatar: React.FC<HumanAvatarProps> = ({
  index,
  imageUrl,
  alt,
  className = 'h-full w-full',
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const safeIdx =
    ((index % HUMAN_AVATAR_PRESETS.length) + HUMAN_AVATAR_PRESETS.length) %
    HUMAN_AVATAR_PRESETS.length;
  const preset = HUMAN_AVATAR_PRESETS[safeIdx];
  const isSafeRemote = typeof imageUrl === 'string' && imageUrl.startsWith('https://');
  const isSafeLocalAsset =
    typeof imageUrl === 'string' && imageUrl.startsWith('/') && !imageUrl.startsWith('//');
  const isSafeDataImage =
    typeof imageUrl === 'string' &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageUrl) &&
    imageUrl.length <= 160_000;
  const validRemoteUrl =
    (isSafeRemote || isSafeLocalAsset || isSafeDataImage) && !imgFailed ? imageUrl : null;

  return (
    <img
      src={validRemoteUrl ?? preset.src}
      alt={alt || preset.label}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => {
        if (validRemoteUrl) setImgFailed(true);
      }}
      className={`${className} rounded-full object-cover object-top select-none`}
    />
  );
};
