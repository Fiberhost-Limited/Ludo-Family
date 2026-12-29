import {
  Crown,
  Flame,
  Gem,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
} from 'lucide-react';
import type React from 'react';

export interface AvatarOption {
  id: string;
  label: string;
  bg: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'crown', label: 'Crown', bg: 'linear-gradient(135deg, #f59e0b, #b45309)', icon: Crown },
  { id: 'star', label: 'Star', bg: 'linear-gradient(135deg, #ef4444, #991b1b)', icon: Star },
  { id: 'gem', label: 'Emerald', bg: 'linear-gradient(135deg, #22c55e, #166534)', icon: Gem },
  { id: 'shield', label: 'Shield', bg: 'linear-gradient(135deg, #3b82f6, #1e3a8a)', icon: Shield },
  { id: 'trophy', label: 'Champion', bg: 'linear-gradient(135deg, #d97706, #78350f)', icon: Trophy },
  { id: 'flame', label: 'Blaze', bg: 'linear-gradient(135deg, #f97316, #b91c1c)', icon: Flame },
  { id: 'swords', label: 'Duelist', bg: 'linear-gradient(135deg, #0ea5e9, #1d4ed8)', icon: Swords },
  { id: 'sparkles', label: 'Lucky', bg: 'linear-gradient(135deg, #10b981, #0f766e)', icon: Sparkles },
];

export function getAvatarById(id: string): AvatarOption {
  return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
