import avatarShopDragonKid from '../assets/images/avatar_shop_dragon_kid_1798888932603.jpg';
import avatarShopPhoenixHero from '../assets/images/avatar_shop_phoenix_hero_1798888934006.jpg';
import avatarShopAstronautFox from '../assets/images/avatar_shop_astronaut_fox_1798888933808.jpg';
import avatarShopLotusFairy from '../assets/images/avatar_shop_lotus_fairy_1798888933382.jpg';
import avatarShopCyberKnight from '../assets/images/avatar_shop_cyber_knight_1798888933848.jpg';
import avatarShopPandaDj from '../assets/images/avatar_shop_panda_dj_1798888934256.jpg';

export type AvatarAnimation = 'rainbow' | 'gold' | 'float' | 'neon' | 'sparkle';

export interface ShopAvatarEntry {
  id: string;
  label: string;
  role: string;
  src: string;
  category: 'art' | 'animated';
  animation?: AvatarAnimation;
  priceCoins?: number;
  priceGems?: number;
  isDefaultUnlocked?: boolean;
}

interface VectorCharSpec {
  id: string;
  bg1: string;
  bg2: string;
  halo: string;
  skin1: string;
  skin2: string;
  accent: string;
  ear: 'cat' | 'bunny' | 'bear' | 'fox' | 'horn' | 'frog' | 'round' | 'owl' | 'fin' | 'leaf' | 'antler' | 'cloud';
  eye: 'sparkle' | 'happy' | 'cool' | 'wink' | 'star' | 'visor';
  hat?: 'crown' | 'bandana' | 'headset' | 'chef' | 'halo' | 'wizard' | 'flower' | 'cap' | 'bow' | 'leaf' | 'none';
  mouth: 'smile' | 'grin' | 'cat' | 'tiny' | 'beak' | 'oh';
  cheek: string;
  sparkle?: boolean;
}

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeVectorAvatar(s: VectorCharSpec): string {
  const gid = `g_${s.id}`;
  const fgid = `f_${s.id}`;
  const earSvg = (() => {
    switch (s.ear) {
      case 'cat':
        return `<polygon points="30,48 40,22 54,42" fill="${s.skin1}" stroke="${s.accent}" stroke-width="2"/><polygon points="35,44 41,28 50,41" fill="${s.cheek}" opacity="0.75"/>
                <polygon points="90,48 80,22 66,42" fill="${s.skin1}" stroke="${s.accent}" stroke-width="2"/><polygon points="85,44 79,28 70,41" fill="${s.cheek}" opacity="0.75"/>`;
      case 'fox':
        return `<polygon points="28,54 34,18 56,42" fill="${s.skin1}"/><polygon points="34,46 37,27 50,41" fill="#fff6eb"/>
                <polygon points="92,54 86,18 64,42" fill="${s.skin1}"/><polygon points="86,46 83,27 70,41" fill="#fff6eb"/>
                <polygon points="31,32 34,18 41,26" fill="#2d1c16"/><polygon points="89,32 86,18 79,26" fill="#2d1c16"/>`;
      case 'bunny':
        return `<ellipse cx="44" cy="28" rx="9" ry="22" transform="rotate(-10 44 28)" fill="${s.skin1}" stroke="${s.accent}" stroke-width="1.6"/>
                <ellipse cx="44" cy="28" rx="4.5" ry="15" transform="rotate(-10 44 28)" fill="${s.cheek}" opacity="0.72"/>
                <ellipse cx="76" cy="28" rx="9" ry="22" transform="rotate(10 76 28)" fill="${s.skin1}" stroke="${s.accent}" stroke-width="1.6"/>
                <ellipse cx="76" cy="28" rx="4.5" ry="15" transform="rotate(10 76 28)" fill="${s.cheek}" opacity="0.72"/>`;
      case 'bear':
        return `<circle cx="35" cy="40" r="12" fill="${s.skin1}" stroke="${s.accent}" stroke-width="1.8"/><circle cx="35" cy="40" r="6" fill="${s.cheek}" opacity="0.7"/>
                <circle cx="85" cy="40" r="12" fill="${s.skin1}" stroke="${s.accent}" stroke-width="1.8"/><circle cx="85" cy="40" r="6" fill="${s.cheek}" opacity="0.7"/>`;
      case 'frog':
        return `<circle cx="42" cy="40" r="12" fill="${s.skin1}"/><circle cx="78" cy="40" r="12" fill="${s.skin1}"/>
                <circle cx="42" cy="39" r="7" fill="#fff"/><circle cx="78" cy="39" r="7" fill="#fff"/>
                <circle cx="43" cy="39" r="3.6" fill="#17251d"/><circle cx="79" cy="39" r="3.6" fill="#17251d"/>
                <circle cx="41.5" cy="37.5" r="1.4" fill="#fff"/><circle cx="77.5" cy="37.5" r="1.4" fill="#fff"/>`;
      case 'horn':
        return `<path d="M36,42 Q26,20 44,24 Q44,32 48,40 Z" fill="${s.accent}"/>
                <path d="M84,42 Q94,20 76,24 Q76,32 72,40 Z" fill="${s.accent}"/>`;
      case 'owl':
        return `<polygon points="30,44 35,24 49,38" fill="${s.accent}"/><polygon points="90,44 85,24 71,38" fill="${s.accent}"/>`;
      case 'fin':
        return `<path d="M26,64 Q16,52 30,46 Z" fill="${s.accent}"/><path d="M94,64 Q104,52 90,46 Z" fill="${s.accent}"/>`;
      case 'leaf':
        return `<path d="M60,36 C56,16 74,10 80,22 C74,30 66,34 60,36 Z" fill="#4ade80" stroke="#166534" stroke-width="1.5"/>
                <path d="M60,36 C54,20 38,16 36,28 C44,34 52,36 60,36 Z" fill="#22c55e" stroke="#166534" stroke-width="1.5"/>`;
      case 'antler':
        return `<path d="M40,42 L32,20 M35,29 L24,25 M36,34 L43,26" stroke="${s.accent}" stroke-width="4" stroke-linecap="round" fill="none"/>
                <path d="M80,42 L88,20 M85,29 L96,25 M84,34 L77,26" stroke="${s.accent}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
      case 'cloud':
        return `<circle cx="38" cy="40" r="14" fill="#fff"/><circle cx="60" cy="34" r="16" fill="#fff"/><circle cx="82" cy="40" r="14" fill="#fff"/>`;
      default:
        return `<circle cx="30" cy="64" r="9" fill="${s.skin2}"/><circle cx="90" cy="64" r="9" fill="${s.skin2}"/>`;
    }
  })();

  const eyeSvg = (() => {
    if (s.ear === 'frog') return '';
    switch (s.eye) {
      case 'sparkle':
        return `<circle cx="46" cy="60" r="6.8" fill="#1e1b2e"/><circle cx="74" cy="60" r="6.8" fill="#1e1b2e"/>
                <circle cx="43.8" cy="57.5" r="2.6" fill="#fff"/><circle cx="71.8" cy="57.5" r="2.6" fill="#fff"/>
                <circle cx="48.2" cy="62.2" r="1.2" fill="#fff"/><circle cx="76.2" cy="62.2" r="1.2" fill="#fff"/>`;
      case 'happy':
        return `<path d="M39,61 Q46,53 53,61" stroke="#1e1b2e" stroke-width="4" stroke-linecap="round" fill="none"/>
                <path d="M67,61 Q74,53 81,61" stroke="#1e1b2e" stroke-width="4" stroke-linecap="round" fill="none"/>`;
      case 'wink':
        return `<circle cx="46" cy="60" r="6.4" fill="#1e1b2e"/><circle cx="43.8" cy="57.5" r="2.4" fill="#fff"/>
                <path d="M67,60 Q74,53 81,60" stroke="#1e1b2e" stroke-width="4" stroke-linecap="round" fill="none"/>`;
      case 'cool':
        return `<rect x="34" y="52" width="22" height="14" rx="5" fill="#111827" stroke="${s.accent}" stroke-width="1.8"/>
                <rect x="64" y="52" width="22" height="14" rx="5" fill="#111827" stroke="${s.accent}" stroke-width="1.8"/>
                <line x1="56" y1="58" x2="64" y2="58" stroke="${s.accent}" stroke-width="2.5"/>
                <line x1="38" y1="55" x2="46" y2="63" stroke="#fff" stroke-width="2" opacity="0.45"/>
                <line x1="68" y1="55" x2="76" y2="63" stroke="#fff" stroke-width="2" opacity="0.45"/>`;
      case 'star':
        return `<path d="M46,51 L48.3,56.5 L54,57 L49.6,60.8 L51,66.5 L46,63.3 L41,66.5 L42.4,60.8 L38,57 L43.7,56.5 Z" fill="#fde047" stroke="#b45309" stroke-width="1"/>
                <path d="M74,51 L76.3,56.5 L82,57 L77.6,60.8 L79,66.5 L74,63.3 L69,66.5 L70.4,60.8 L66,57 L71.7,56.5 Z" fill="#fde047" stroke="#b45309" stroke-width="1"/>`;
      case 'visor':
        return `<rect x="34" y="52" width="52" height="15" rx="7.5" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/>
                <circle cx="48" cy="59.5" r="3.2" fill="#22d3ee"/><circle cx="72" cy="59.5" r="3.2" fill="#e879f9"/>
                <line x1="40" y1="55" x2="54" y2="55" stroke="#fff" stroke-width="1.4" opacity="0.55" stroke-linecap="round"/>`;
    }
  })();

  const mouthSvg = (() => {
    switch (s.mouth) {
      case 'grin':
        return `<path d="M49,73 Q60,86 71,73 Z" fill="#fff" stroke="#1e1b2e" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M53,79 Q60,83 67,79" fill="#fb7185"/>`;
      case 'cat':
        return `<ellipse cx="60" cy="69" rx="3.4" ry="2.2" fill="#2d1c16"/>
                <path d="M52,73 Q56,79 60,73 Q64,79 68,73" stroke="#1e1b2e" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
      case 'beak':
        return `<polygon points="54,67 66,67 60,78" fill="#fbbf24" stroke="#b45309" stroke-width="1.5"/>`;
      case 'oh':
        return `<ellipse cx="60" cy="75" rx="5" ry="6" fill="#be123c" stroke="#1e1b2e" stroke-width="2"/>`;
      case 'tiny':
        return `<path d="M55,74 Q60,78 65,74" stroke="#1e1b2e" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
      default:
        return `<path d="M49,72 Q60,82 71,72" stroke="#1e1b2e" stroke-width="3" stroke-linecap="round" fill="none"/>`;
    }
  })();

  const hatSvg = (() => {
    switch (s.hat) {
      case 'crown':
        return `<path d="M38,38 L42,19 L52,29 L60,15 L68,29 L78,19 L82,38 Z" fill="#facc15" stroke="#92400e" stroke-width="1.8" stroke-linejoin="round"/>
                <circle cx="60" cy="24" r="3" fill="#ef4444"/><circle cx="48" cy="32" r="2.2" fill="#38bdf8"/><circle cx="72" cy="32" r="2.2" fill="#22c55e"/>`;
      case 'wizard':
        return `<ellipse cx="60" cy="36" rx="34" ry="8" fill="${s.accent}"/>
                <path d="M34,34 L62,6 L86,34 Z" fill="${s.accent}" stroke="#fef08a" stroke-width="1.4"/>
                <circle cx="60" cy="22" r="3.4" fill="#fef08a"/><circle cx="49" cy="29" r="2" fill="#bae6fd"/>`;
      case 'bandana':
        return `<path d="M30,49 Q60,36 90,49 L89,55 Q60,44 31,55 Z" fill="${s.accent}"/>
                <circle cx="60" cy="45" r="4.5" fill="#fef08a"/><path d="M87,50 L102,44 L97,56 Z" fill="${s.accent}"/>`;
      case 'headset':
        return `<path d="M27,62 A33,33 0 0 1 93,62" stroke="${s.accent}" stroke-width="6" fill="none" stroke-linecap="round"/>
                <rect x="20" y="54" width="12" height="22" rx="6" fill="${s.accent}" stroke="#fff" stroke-width="1.5"/>
                <rect x="88" y="54" width="12" height="22" rx="6" fill="${s.accent}" stroke="#fff" stroke-width="1.5"/>`;
      case 'chef':
        return `<circle cx="44" cy="26" r="11" fill="#fff"/><circle cx="60" cy="20" r="13" fill="#fff"/><circle cx="76" cy="26" r="11" fill="#fff"/>
                <rect x="36" y="29" width="48" height="12" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>`;
      case 'halo':
        return `<ellipse cx="60" cy="18" rx="22" ry="6" fill="none" stroke="#fef08a" stroke-width="4.5"/>`;
      case 'flower':
        return `<circle cx="80" cy="36" r="6" fill="#fb7185"/><circle cx="88" cy="40" r="6" fill="#f472b6"/>
                <circle cx="82" cy="46" r="6" fill="#fb7185"/><circle cx="74" cy="41" r="6" fill="#f472b6"/>
                <circle cx="81" cy="41" r="4" fill="#fde047"/>`;
      case 'bow':
        return `<path d="M60,34 L42,24 Q38,34 45,40 Z" fill="${s.accent}"/><path d="M60,34 L78,24 Q82,34 75,40 Z" fill="${s.accent}"/><circle cx="60" cy="34" r="5" fill="#fde047"/>`;
      case 'cap':
        return `<path d="M30,45 A30,24 0 0 1 90,45 Z" fill="${s.accent}"/><ellipse cx="60" cy="46" rx="34" ry="6" fill="${s.accent}"/>
                <circle cx="60" cy="31" r="4" fill="#fef08a"/>`;
      default:
        return '';
    }
  })();

  const sparkleSvg = s.sparkle
    ? `<path d="M18,22 L20,28 L26,30 L20,32 L18,38 L16,32 L10,30 L16,28 Z" fill="#fef08a" opacity="0.95"/>
       <path d="M100,24 L101.6,28.5 L106,30 L101.6,31.5 L100,36 L98.4,31.5 L94,30 L98.4,28.5 Z" fill="#ffffff" opacity="0.9"/>
       <circle cx="98" cy="94" r="2.8" fill="#fef08a" opacity="0.85"/>
       <circle cx="22" cy="90" r="2.2" fill="#ffffff" opacity="0.8"/>`
    : `<circle cx="24" cy="28" r="2.5" fill="#fff" opacity="0.55"/><circle cx="96" cy="32" r="2" fill="#fff" opacity="0.5"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <radialGradient id="${gid}" cx="32%" cy="22%" r="85%">
        <stop offset="0%" stop-color="${s.bg1}"/>
        <stop offset="100%" stop-color="${s.bg2}"/>
      </radialGradient>
      <linearGradient id="${fgid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${s.skin1}"/>
        <stop offset="100%" stop-color="${s.skin2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="60" fill="url(#${gid})"/>
    <circle cx="60" cy="64" r="42" fill="${s.halo}" opacity="0.24"/>
    <path d="M26,118 Q60,86 94,118 Z" fill="${s.accent}" opacity="0.92"/>
    ${earSvg}
    <ellipse cx="60" cy="65" rx="31" ry="29" fill="url(#${fgid})" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
    <ellipse cx="47" cy="47" rx="11" ry="5" fill="#fff" opacity="0.26" transform="rotate(-14 47 47)"/>
    <ellipse cx="36" cy="69" rx="6.5" ry="4" fill="${s.cheek}" opacity="0.58"/>
    <ellipse cx="84" cy="69" rx="6.5" ry="4" fill="${s.cheek}" opacity="0.58"/>
    ${eyeSvg}
    ${mouthSvg}
    ${hatSvg}
    ${sparkleSvg}
  </svg>`;

  return encodeSvg(svg);
}

/**
 * 30 brand-new original avatars (6 AI-generated shop portraits + 24 handcrafted vector characters)
 * including 14 animated avatars with glowing rings, shimmer, float & sparkle effects.
 */
export const SHOP_AVATAR_PRESETS: ShopAvatarEntry[] = [
  // --- 6 New AI-Generated Animated Shop Portraits ---
  {
    id: 'shop_dragon_kid',
    label: 'Royal Dragon',
    role: 'Animated 3D',
    src: avatarShopDragonKid,
    category: 'animated',
    animation: 'rainbow',
    priceGems: 12,
  },
  {
    id: 'shop_phoenix_hero',
    label: 'Phoenix Hero',
    role: 'Animated Anime',
    src: avatarShopPhoenixHero,
    category: 'animated',
    animation: 'gold',
    priceGems: 14,
  },
  {
    id: 'shop_astronaut_fox',
    label: 'Astro Fox',
    role: 'Animated 3D',
    src: avatarShopAstronautFox,
    category: 'animated',
    animation: 'neon',
    priceCoins: 550,
  },
  {
    id: 'shop_lotus_fairy',
    label: 'Lotus Spirit',
    role: 'Animated Art',
    src: avatarShopLotusFairy,
    category: 'animated',
    animation: 'sparkle',
    priceCoins: 480,
  },
  {
    id: 'shop_cyber_knight',
    label: 'Cyber Knight',
    role: 'Animated Comic',
    src: avatarShopCyberKnight,
    category: 'animated',
    animation: 'neon',
    priceGems: 10,
  },
  {
    id: 'shop_panda_dj',
    label: 'DJ Panda',
    role: 'Animated Toy',
    src: avatarShopPandaDj,
    category: 'animated',
    animation: 'float',
    priceCoins: 380,
  },

  // --- 8 Animated Vector Characters ---
  {
    id: 'vec_galaxy_crown',
    label: 'Galaxy King',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'rainbow',
    priceGems: 8,
    src: makeVectorAvatar({
      id: 'galaxy_crown', bg1: '#8b5cf6', bg2: '#1e1b4b', halo: '#f0abfc',
      skin1: '#fde68a', skin2: '#f59e0b', accent: '#c084fc',
      ear: 'round', eye: 'star', hat: 'crown', mouth: 'grin', cheek: '#fb7185', sparkle: true,
    }),
  },
  {
    id: 'vec_golden_cat',
    label: 'Golden Kitty',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'gold',
    priceCoins: 320,
    src: makeVectorAvatar({
      id: 'golden_cat', bg1: '#f59e0b', bg2: '#7c2d12', halo: '#fef08a',
      skin1: '#fef3c7', skin2: '#fbbf24', accent: '#b45309',
      ear: 'cat', eye: 'wink', hat: 'crown', mouth: 'cat', cheek: '#fb7185', sparkle: true,
    }),
  },
  {
    id: 'vec_neon_alien',
    label: 'Neon Star',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'neon',
    priceGems: 6,
    src: makeVectorAvatar({
      id: 'neon_alien', bg1: '#06b6d4', bg2: '#3b0764', halo: '#e879f9',
      skin1: '#67e8f9', skin2: '#0891b2', accent: '#e879f9',
      ear: 'horn', eye: 'visor', hat: 'headset', mouth: 'tiny', cheek: '#f472b6', sparkle: true,
    }),
  },
  {
    id: 'vec_sun_spirit',
    label: 'Sun Spirit',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'gold',
    priceCoins: 360,
    src: makeVectorAvatar({
      id: 'sun_spirit', bg1: '#fb923c', bg2: '#9a3412', halo: '#fde047',
      skin1: '#fef08a', skin2: '#facc15', accent: '#f97316',
      ear: 'round', eye: 'happy', hat: 'halo', mouth: 'grin', cheek: '#fb7185', sparkle: true,
    }),
  },
  {
    id: 'vec_moon_witch',
    label: 'Star Witch',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'sparkle',
    priceGems: 7,
    src: makeVectorAvatar({
      id: 'moon_witch', bg1: '#6366f1', bg2: '#1e1b4b', halo: '#a5b4fc',
      skin1: '#f5d0fe', skin2: '#c084fc', accent: '#4c1d95',
      ear: 'round', eye: 'sparkle', hat: 'wizard', mouth: 'smile', cheek: '#f472b6', sparkle: true,
    }),
  },
  {
    id: 'vec_music_bunny',
    label: 'Beat Bunny',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'float',
    priceCoins: 290,
    src: makeVectorAvatar({
      id: 'music_bunny', bg1: '#f472b6', bg2: '#4c1d95', halo: '#f9a8d4',
      skin1: '#fff1f2', skin2: '#fecdd3', accent: '#38bdf8',
      ear: 'bunny', eye: 'wink', hat: 'headset', mouth: 'cat', cheek: '#fb7185', sparkle: true,
    }),
  },
  {
    id: 'vec_frost_wolf',
    label: 'Frost Wolf',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'neon',
    priceCoins: 420,
    src: makeVectorAvatar({
      id: 'frost_wolf', bg1: '#38bdf8', bg2: '#0f172a', halo: '#bae6fd',
      skin1: '#e0f2fe', skin2: '#7dd3fc', accent: '#0284c7',
      ear: 'fox', eye: 'cool', hat: 'bandana', mouth: 'smile', cheek: '#93c5fd', sparkle: true,
    }),
  },
  {
    id: 'vec_cherry_angel',
    label: 'Petal Angel',
    role: 'Animated Avatar',
    category: 'animated',
    animation: 'sparkle',
    priceGems: 5,
    src: makeVectorAvatar({
      id: 'cherry_angel', bg1: '#fbcfe8', bg2: '#9d174d', halo: '#fde68a',
      skin1: '#fff7ed', skin2: '#fed7aa', accent: '#ec4899',
      ear: 'round', eye: 'sparkle', hat: 'halo', mouth: 'tiny', cheek: '#fb7185', sparkle: true,
    }),
  },

  // --- 16 Fresh Cartoon Vector Avatars (6 Free Starters + 10 Coin Unlocks) ---
  {
    id: 'vec_samurai_fox',
    label: 'Samurai Fox',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'samurai_fox', bg1: '#fb7185', bg2: '#7f1d1d', halo: '#fde68a',
      skin1: '#fdba74', skin2: '#ea580c', accent: '#b91c1c',
      ear: 'fox', eye: 'sparkle', hat: 'bandana', mouth: 'cat', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_mint_frog',
    label: 'Mint Froggy',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'mint_frog', bg1: '#34d399', bg2: '#064e3b', halo: '#a7f3d0',
      skin1: '#86efac', skin2: '#22c55e', accent: '#15803d',
      ear: 'frog', eye: 'happy', hat: 'none', mouth: 'smile', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_berry_bunny',
    label: 'Berry Bunny',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'berry_bunny', bg1: '#c084fc', bg2: '#581c87', halo: '#f5d0fe',
      skin1: '#fce7f3', skin2: '#f9a8d4', accent: '#ec4899',
      ear: 'bunny', eye: 'happy', hat: 'bow', mouth: 'tiny', cheek: '#f43f5e',
    }),
  },
  {
    id: 'vec_cloud_sheep',
    label: 'Cloud Puff',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'cloud_sheep', bg1: '#60a5fa', bg2: '#1e3a8a', halo: '#dbeafe',
      skin1: '#fef3c7', skin2: '#fde68a', accent: '#3b82f6',
      ear: 'cloud', eye: 'sparkle', hat: 'none', mouth: 'tiny', cheek: '#fca5a5',
    }),
  },
  {
    id: 'vec_royal_owl',
    label: 'Clever Owl',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'royal_owl', bg1: '#818cf8', bg2: '#1e1b4b', halo: '#c7d2fe',
      skin1: '#ddd6fe', skin2: '#8b5cf6', accent: '#4f46e5',
      ear: 'owl', eye: 'sparkle', hat: 'cap', mouth: 'beak', cheek: '#f9a8d4',
    }),
  },
  {
    id: 'vec_leaf_sprout',
    label: 'Lucky Sprout',
    role: 'Cartoon Art',
    category: 'art',
    isDefaultUnlocked: true,
    src: makeVectorAvatar({
      id: 'leaf_sprout', bg1: '#4ade80', bg2: '#14532d', halo: '#fef08a',
      skin1: '#ecfccb', skin2: '#bef264', accent: '#16a34a',
      ear: 'leaf', eye: 'happy', hat: 'none', mouth: 'smile', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_pirate_bear',
    label: 'Captain Bear',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 120,
    src: makeVectorAvatar({
      id: 'pirate_bear', bg1: '#f59e0b', bg2: '#451a03', halo: '#fcd34d',
      skin1: '#d97706', skin2: '#92400e', accent: '#dc2626',
      ear: 'bear', eye: 'wink', hat: 'bandana', mouth: 'grin', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_chef_duck',
    label: 'Chef Quack',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 150,
    src: makeVectorAvatar({
      id: 'chef_duck', bg1: '#38bdf8', bg2: '#0c4a6e', halo: '#fef08a',
      skin1: '#fef08a', skin2: '#facc15', accent: '#0284c7',
      ear: 'round', eye: 'happy', hat: 'chef', mouth: 'beak', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_star_whale',
    label: 'Star Whale',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 180,
    src: makeVectorAvatar({
      id: 'star_whale', bg1: '#0ea5e9', bg2: '#172554', halo: '#7dd3fc',
      skin1: '#7dd3fc', skin2: '#0284c7', accent: '#38bdf8',
      ear: 'fin', eye: 'sparkle', hat: 'crown', mouth: 'oh', cheek: '#f9a8d4',
    }),
  },
  {
    id: 'vec_lava_horn',
    label: 'Ember Imp',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 200,
    src: makeVectorAvatar({
      id: 'lava_horn', bg1: '#f97316', bg2: '#450a0a', halo: '#fdba74',
      skin1: '#fb7185', skin2: '#dc2626', accent: '#facc15',
      ear: 'horn', eye: 'cool', hat: 'none', mouth: 'grin', cheek: '#fbbf24',
    }),
  },
  {
    id: 'vec_ninja_shiba',
    label: 'Ninja Pup',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 220,
    src: makeVectorAvatar({
      id: 'ninja_shiba', bg1: '#f43f5e', bg2: '#3b0764', halo: '#fbcfe8',
      skin1: '#fed7aa', skin2: '#fb923c', accent: '#1e1b4b',
      ear: 'fox', eye: 'wink', hat: 'bandana', mouth: 'cat', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_bloom_deer',
    label: 'Bloom Deer',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 240,
    src: makeVectorAvatar({
      id: 'bloom_deer', bg1: '#f472b6', bg2: '#500724', halo: '#fde68a',
      skin1: '#fde68a', skin2: '#d97706', accent: '#92400e',
      ear: 'antler', eye: 'sparkle', hat: 'flower', mouth: 'tiny', cheek: '#fb7185',
    }),
  },
  {
    id: 'vec_disco_cat',
    label: 'Disco Kitty',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 260,
    src: makeVectorAvatar({
      id: 'disco_cat', bg1: '#a855f7', bg2: '#312e81', halo: '#f0abfc',
      skin1: '#f5d0fe', skin2: '#d946ef', accent: '#facc15',
      ear: 'cat', eye: 'cool', hat: 'headset', mouth: 'cat', cheek: '#f472b6',
    }),
  },
  {
    id: 'vec_emerald_turtle',
    label: 'Jade Shell',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 160,
    src: makeVectorAvatar({
      id: 'emerald_turtle', bg1: '#10b981', bg2: '#022c22', halo: '#6ee7b7',
      skin1: '#6ee7b7', skin2: '#059669', accent: '#047857',
      ear: 'round', eye: 'happy', hat: 'cap', mouth: 'smile', cheek: '#fda4af',
    }),
  },
  {
    id: 'vec_ruby_bear',
    label: 'Ruby Teddy',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 190,
    src: makeVectorAvatar({
      id: 'ruby_bear', bg1: '#fb7185', bg2: '#4c0519', halo: '#fecdd3',
      skin1: '#fda4af', skin2: '#e11d48', accent: '#be123c',
      ear: 'bear', eye: 'sparkle', hat: 'bow', mouth: 'smile', cheek: '#fef08a',
    }),
  },
  {
    id: 'vec_sky_wizard',
    label: 'Sky Mage',
    role: 'Cartoon Art',
    category: 'art',
    priceCoins: 280,
    src: makeVectorAvatar({
      id: 'sky_wizard', bg1: '#38bdf8', bg2: '#312e81', halo: '#bae6fd',
      skin1: '#fef3c7', skin2: '#fcd34d', accent: '#2563eb',
      ear: 'round', eye: 'sparkle', hat: 'wizard', mouth: 'smile', cheek: '#fca5a5',
    }),
  },
];
