export type DiceSkinId = 'ivory' | 'jade' | 'gold' | 'ruby';

export interface DiceSkin {
  id: DiceSkinId;
  name: string;
  description: string;
  priceGems: number;
  faceBg: string;
  faceBorder: string;
  faceInnerShadow: string;
  pipBg: string;
  accentPipBg: string;
}

export const DICE_SKINS: DiceSkin[] = [
  {
    id: 'ivory',
    name: 'Classic Ivory',
    description: 'Carved bone ivory with dimpled obsidian and crimson pips.',
    priceGems: 0,
    faceBg: 'radial-gradient(circle at 28% 22%, #ffffff 0%, #f7f0e2 56%, #e3d6bf 100%)',
    faceBorder: 'rgba(255, 255, 255, 0.85)',
    faceInnerShadow: 'inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 6px rgba(120,96,62,0.22)',
    pipBg: 'radial-gradient(circle at 38% 36%, #3f4854 0%, #1a2029 68%, #0c1016 100%)',
    accentPipBg: 'radial-gradient(circle at 38% 36%, #ea4b4d 0%, #b91c1c 68%, #7f1d1d 100%)',
  },
  {
    id: 'jade',
    name: 'Emerald Jade',
    description: 'Deep polished jade stone inlaid with warm brass-gold pips.',
    priceGems: 15,
    faceBg: 'radial-gradient(circle at 28% 22%, #34d399 0%, #059669 48%, #064e3b 100%)',
    faceBorder: 'rgba(167, 243, 208, 0.65)',
    faceInnerShadow: 'inset 0 2px 4px rgba(255,255,255,0.35), inset 0 -3px 7px rgba(0,0,0,0.45)',
    pipBg: 'radial-gradient(circle at 38% 36%, #fef3c7 0%, #f59e0b 65%, #92400e 100%)',
    accentPipBg: 'radial-gradient(circle at 38% 36%, #ffffff 0%, #fde68a 65%, #d97706 100%)',
  },
  {
    id: 'gold',
    name: 'Royal Gold',
    description: 'Brushed heirloom gold finished with satin obsidian pips.',
    priceGems: 30,
    faceBg: 'radial-gradient(circle at 28% 22%, #fef9c3 0%, #f59e0b 52%, #92400e 100%)',
    faceBorder: 'rgba(254, 240, 138, 0.85)',
    faceInnerShadow: 'inset 0 2px 4px rgba(255,255,255,0.65), inset 0 -3px 7px rgba(92,42,6,0.42)',
    pipBg: 'radial-gradient(circle at 38% 36%, #334155 0%, #0f172a 70%, #020617 100%)',
    accentPipBg: 'radial-gradient(circle at 38% 36%, #f87171 0%, #991b1b 70%, #450a0a 100%)',
  },
  {
    id: 'ruby',
    name: 'Ruby Enamel',
    description: 'Glossy crimson enamel lacquer paired with pearl-white pips.',
    priceGems: 45,
    faceBg: 'radial-gradient(circle at 28% 22%, #f87171 0%, #dc2626 52%, #7f1d1d 100%)',
    faceBorder: 'rgba(254, 202, 202, 0.72)',
    faceInnerShadow: 'inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -3px 7px rgba(55,6,6,0.48)',
    pipBg: 'radial-gradient(circle at 38% 36%, #ffffff 0%, #f3efe6 68%, #cbd5e1 100%)',
    accentPipBg: 'radial-gradient(circle at 38% 36%, #fef08a 0%, #f59e0b 70%, #92400e 100%)',
  },
];

export function getDiceSkinById(id: DiceSkinId): DiceSkin {
  return DICE_SKINS.find((s) => s.id === id) ?? DICE_SKINS[0];
}
