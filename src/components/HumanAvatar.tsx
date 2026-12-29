import React from 'react';

interface HumanPreset {
  id: string;
  bg1: string;
  bg2: string;
  skin: string;
  hair: string;
  shirt: string;
  accent: string;
  style:
    | 'short_smile'
    | 'ponytail'
    | 'glasses_beard'
    | 'bob_hair'
    | 'cap_boy'
    | 'curly_girl'
    | 'headphones'
    | 'bun_glasses'
    | 'wavy_guy'
    | 'headband_girl';
}

export const HUMAN_AVATAR_PRESETS: HumanPreset[] = [
  {
    id: 'human_1',
    bg1: '#38bdf8',
    bg2: '#2563eb',
    skin: '#f2c19c',
    hair: '#2b1b12',
    shirt: '#ef4444',
    accent: '#fde047',
    style: 'short_smile',
  },
  {
    id: 'human_2',
    bg1: '#f472b6',
    bg2: '#9333ea',
    skin: '#eab287',
    hair: '#1f1410',
    shirt: '#0ea5e9',
    accent: '#fbcfe8',
    style: 'ponytail',
  },
  {
    id: 'human_3',
    bg1: '#fbbf24',
    bg2: '#ea580c',
    skin: '#d89b6e',
    hair: '#1c1512',
    shirt: '#1e293b',
    accent: '#38bdf8',
    style: 'glasses_beard',
  },
  {
    id: 'human_4',
    bg1: '#34d399',
    bg2: '#059669',
    skin: '#f7cfb0',
    hair: '#6b3416',
    shirt: '#ec4899',
    accent: '#fef08a',
    style: 'bob_hair',
  },
  {
    id: 'human_5',
    bg1: '#818cf8',
    bg2: '#4f46e5',
    skin: '#c68652',
    hair: '#140f0c',
    shirt: '#facc15',
    accent: '#ef4444',
    style: 'cap_boy',
  },
  {
    id: 'human_6',
    bg1: '#fb7185',
    bg2: '#e11d48',
    skin: '#b57343',
    hair: '#1b110d',
    shirt: '#ffffff',
    accent: '#fbbf24',
    style: 'curly_girl',
  },
  {
    id: 'human_7',
    bg1: '#2dd4bf',
    bg2: '#0284c7',
    skin: '#f3c6a5',
    hair: '#3b2416',
    shirt: '#6366f1',
    accent: '#f43f5e',
    style: 'headphones',
  },
  {
    id: 'human_8',
    bg1: '#c084fc',
    bg2: '#7c3aed',
    skin: '#f0bb94',
    hair: '#24160f',
    shirt: '#10b981',
    accent: '#fde68a',
    style: 'bun_glasses',
  },
  {
    id: 'human_9',
    bg1: '#60a5fa',
    bg2: '#1d4ed8',
    skin: '#e0a57a',
    hair: '#472a18',
    shirt: '#f97316',
    accent: '#e0f2fe',
    style: 'wavy_guy',
  },
  {
    id: 'human_10',
    bg1: '#facc15',
    bg2: '#d97706',
    skin: '#d39567',
    hair: '#1f1612',
    shirt: '#8b5cf6',
    accent: '#fb7185',
    style: 'headband_girl',
  },
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Pick a random-looking but match-stable human avatar preset for any seat */
export function pickHumanAvatarIndex(seedKey: string, slotOffset = 0): number {
  return (hashString(seedKey) + slotOffset * 3) % HUMAN_AVATAR_PRESETS.length;
}

interface HumanAvatarProps {
  index: number;
  className?: string;
}

export const HumanAvatar: React.FC<HumanAvatarProps> = ({ index, className = 'h-full w-full' }) => {
  const safeIdx = ((index % HUMAN_AVATAR_PRESETS.length) + HUMAN_AVATAR_PRESETS.length) % HUMAN_AVATAR_PRESETS.length;
  const p = HUMAN_AVATAR_PRESETS[safeIdx];
  const gradId = `hav-bg-${p.id}-${safeIdx}`;
  const clipId = `hav-clip-${p.id}-${safeIdx}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.bg1} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Vibrant circular background */}
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        <circle cx="18" cy="14" r="14" fill="rgba(255,255,255,0.18)" />

        {/* Back hair layers for long/bun styles */}
        {p.style === 'ponytail' && (
          <path
            d="M44 24 C56 26, 56 44, 48 50 C44 46, 44 36, 42 28 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'bob_hair' && (
          <path
            d="M14 28 C14 14, 50 14, 50 28 L52 44 C46 48, 18 48, 12 44 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'curly_girl' && (
          <g fill={p.hair}>
            <circle cx="16" cy="24" r="9" />
            <circle cx="48" cy="24" r="9" />
            <circle cx="14" cy="36" r="8" />
            <circle cx="50" cy="36" r="8" />
            <circle cx="22" cy="16" r="8" />
            <circle cx="42" cy="16" r="8" />
          </g>
        )}
        {p.style === 'bun_glasses' && (
          <circle cx="32" cy="10" r="8.5" fill={p.hair} />
        )}
        {p.style === 'headband_girl' && (
          <path
            d="M15 26 C15 12, 49 12, 49 26 L51 44 L13 44 Z"
            fill={p.hair}
          />
        )}

        {/* Shoulders & shirt */}
        <path
          d="M10 66 C12 50, 22 44, 32 44 C42 44, 52 50, 54 66 Z"
          fill={p.shirt}
        />
        {/* Collar highlight */}
        <path
          d="M25 45 L32 52 L39 45"
          fill="none"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Neck */}
        <rect x="27" y="38" width="10" height="10" rx="4" fill={p.skin} />
        <ellipse cx="32" cy="40" rx="5.5" ry="2.2" fill="rgba(0,0,0,0.12)" />

        {/* Ears */}
        <circle cx="17" cy="30" r="4" fill={p.skin} />
        <circle cx="47" cy="30" r="4" fill={p.skin} />

        {/* Head */}
        <ellipse cx="32" cy="29" rx="14.5" ry="15.5" fill={p.skin} />

        {/* Subtle warm cheek blush */}
        <ellipse cx="23.5" cy="33" rx="3" ry="1.8" fill="rgba(244,63,94,0.2)" />
        <ellipse cx="40.5" cy="33" rx="3" ry="1.8" fill="rgba(244,63,94,0.2)" />

        {/* Eyes */}
        <g fill="#1e1b18">
          <circle cx="26.5" cy="28.5" r="2.2" />
          <circle cx="37.5" cy="28.5" r="2.2" />
        </g>
        {/* Eye catchlights */}
        <g fill="#ffffff">
          <circle cx="25.8" cy="27.7" r="0.8" />
          <circle cx="36.8" cy="27.7" r="0.8" />
        </g>

        {/* Eyebrows */}
        <path
          d="M23 24.5 Q26.5 22.8 30 24.5 M34 24.5 Q37.5 22.8 41 24.5"
          fill="none"
          stroke={p.hair}
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Nose */}
        <path
          d="M32 29 L31 32.5 Q32 33.4 33.2 32.5"
          fill="none"
          stroke="rgba(120,66,34,0.35)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Beard (glasses_beard style) */}
        {p.style === 'glasses_beard' && (
          <path
            d="M19 32 C20 42, 26 45, 32 45 C38 45, 44 42, 45 32 C42 36, 38 37, 32 37 C26 37, 22 36, 19 32 Z"
            fill={p.hair}
            opacity="0.92"
          />
        )}

        {/* Friendly Smile */}
        <path
          d="M26.5 36.2 Q32 41 37.5 36.2"
          fill="none"
          stroke={p.style === 'glasses_beard' ? '#ffffff' : '#6b2c20'}
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Glasses */}
        {(p.style === 'glasses_beard' || p.style === 'bun_glasses') && (
          <g fill="rgba(255,255,255,0.22)" stroke="#1e293b" strokeWidth="2">
            <rect x="21" y="24.5" width="9.5" height="7.5" rx="2.5" />
            <rect x="33.5" y="24.5" width="9.5" height="7.5" rx="2.5" />
            <line x1="30.5" y1="28" x2="33.5" y2="28" />
          </g>
        )}

        {/* Front hair & accessories per style */}
        {(p.style === 'short_smile' || p.style === 'glasses_beard' || p.style === 'headphones') && (
          <path
            d="M17 26 C17 12, 47 11, 47 26 C42 19, 34 17, 26 19 C22 20, 19 23, 17 26 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'wavy_guy' && (
          <path
            d="M16 27 C15 12, 48 10, 48 26 C44 20, 38 16, 30 18 C25 14, 18 19, 16 27 Z"
            fill={p.hair}
          />
        )}
        {(p.style === 'ponytail' || p.style === 'bun_glasses') && (
          <path
            d="M17 26 C17 12, 47 12, 47 26 C43 18, 36 16, 26 19 C22 20, 19 23, 17 26 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'bob_hair' && (
          <path
            d="M17 25 C17 12, 47 12, 47 25 C40 19, 26 19, 17 25 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'curly_girl' && (
          <path
            d="M18 23 C19 13, 45 13, 46 23 C39 18, 25 18, 18 23 Z"
            fill={p.hair}
          />
        )}
        {p.style === 'cap_boy' && (
          <g>
            <path d="M16 23 C16 11, 48 11, 48 23 Z" fill={p.accent} />
            <rect x="14" y="21" width="38" height="4.5" rx="2.2" fill="#b91c1c" />
            <circle cx="32" cy="12" r="2.2" fill="#fef08a" />
          </g>
        )}
        {p.style === 'headband_girl' && (
          <path
            d="M17 22 Q32 16 47 22"
            fill="none"
            stroke={p.accent}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
        {p.style === 'headphones' && (
          <g>
            <path
              d="M15 28 C15 11, 49 11, 49 28"
              fill="none"
              stroke="#1e293b"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <rect x="11.5" y="24" width="6.5" height="12" rx="3" fill={p.accent} stroke="#1e293b" strokeWidth="1.5" />
            <rect x="46" y="24" width="6.5" height="12" rx="3" fill={p.accent} stroke="#1e293b" strokeWidth="1.5" />
          </g>
        )}
      </g>
    </svg>
  );
};
