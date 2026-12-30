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

export interface HumanPreset {
  id: string;
  label: string;
  role: string;
  src: string;
}

/**
 * Original fictional South Asian actor- and cricketer-inspired portraits.
 * All portraits are original AI-generated artwork (no real celebrity likeness,
 * logos, or team flags) so they remain safe for Google Play Store & AdMob.
 */
export const HUMAN_AVATAR_PRESETS: HumanPreset[] = [
  { id: 'cricketer_bd', label: 'Stadium Captain', role: 'Cricket Star', src: avatarCricketerBd },
  { id: 'cricketer_in', label: 'Pace Ace', role: 'Cricket Star', src: avatarCricketerIn },
  { id: 'actor_star', label: 'Silver Screen Icon', role: 'Cinema Star', src: avatarActorStar },
  { id: 'actress_cinema', label: 'Royal Premiere', role: 'Cinema Star', src: avatarActressCinema },
  { id: 'legend_elder', label: 'Stage Maestro', role: 'Classic Legend', src: avatarLegendElder },
  { id: 'cricketer_woman', label: 'All-Rounder Pro', role: 'Cricket Star', src: avatarCricketerWoman },
  { id: 'actor_young', label: 'Evening Hero', role: 'Cinema Star', src: avatarActorYoung },
  { id: 'actress_classic', label: 'Golden Era Star', role: 'Classic Legend', src: avatarActressClassic },
  { id: 'legend_retro', label: 'Retro Aviator', role: 'Action Legend', src: avatarLegendRetro },
  { id: 'cricketer_spinner', label: 'Spin Wizard', role: 'Cricket Star', src: avatarCricketerSpinner },
  { id: 'actor_glasses', label: 'Stage Icon', role: 'Classic Legend', src: avatarActorGlasses },
  { id: 'cricketer_cap', label: 'Keeper Pro', role: 'Cricket Star', src: avatarCricketerCap },
];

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
