import type { PlayerColor } from '../shared/ludoEngine';

export type BoardThemeId = 'classic' | 'walnut' | 'marble' | 'emerald' | 'sakura' | 'neon';

export interface YardThemeColors {
  main: string;
  end: string;
  pad: string;
  well: string;
}

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  description: string;
  price: number;
  tableClass: string;
  frameOuter: string;
  frameInner: string;
  frameAccent: string;
  boardBg: string;
  gridLine: string;
  starColor: string;
  safeBg: string;
  yardInnerBg: string;
  yards: Record<PlayerColor, YardThemeColors>;
}

export const DEFAULT_UNLOCKED_THEMES: BoardThemeId[] = ['classic', 'walnut', 'marble'];

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'classic',
    name: 'Classic Board',
    description: 'Clean modern Ludo board with warm rounded trim and crisp tonal recessed yards.',
    price: 0,
    tableClass: 'felt-surface',
    frameOuter: '#784e2e',
    frameInner: '#9e6b43',
    frameAccent: '#c48f5a',
    boardBg: '#f8fafc',
    gridLine: '#334155',
    starColor: '#64748b',
    safeBg: '#e2e8f0',
    yardInnerBg: '#f1f5f9',
    yards: {
      red: { main: '#df5846', end: '#c74434', pad: '#9f372b', well: '#6e2119' },
      green: { main: '#5ead4f', end: '#488f3d', pad: '#3f7c36', well: '#275020' },
      yellow: { main: '#e8c343', end: '#cfa72d', pad: '#b08e2c', well: '#755d1b' },
      blue: { main: '#4e94dc', end: '#3a79c2', pad: '#346ba6', well: '#1f446f' },
    },
  },
  {
    id: 'walnut',
    name: 'Royal Walnut',
    description: 'Deep mahogany frame with sunlit parchment lanes and antique gold accents.',
    price: 0,
    tableClass: 'felt-burgundy',
    frameOuter: '#2e1610',
    frameInner: '#5d2d1d',
    frameAccent: '#d9a441',
    boardBg: '#f4ead8',
    gridLine: '#8d6e4e',
    starColor: '#b37e24',
    safeBg: '#e9d6b6',
    yardInnerBg: '#faf3e6',
    yards: {
      red: { main: '#a83232', end: '#7f2020', pad: '#6b1a1a', well: '#471010' },
      green: { main: '#2f6d4c', end: '#215238', pad: '#1b432e', well: '#102b1d' },
      yellow: { main: '#c9932c', end: '#a2711b', pad: '#845b15', well: '#573b0b' },
      blue: { main: '#2c4f7a', end: '#1f3959', pad: '#182d47', well: '#0e1d30' },
    },
  },
  {
    id: 'marble',
    name: 'Marble Courtyard',
    description: 'Honed cool stone surface framed in brushed slate over midnight felt.',
    price: 0,
    tableClass: 'felt-slate',
    frameOuter: '#1e293b',
    frameInner: '#334155',
    frameAccent: '#cbd5e1',
    boardBg: '#eef2f6',
    gridLine: '#94a3b8',
    starColor: '#475569',
    safeBg: '#dbe4ee',
    yardInnerBg: '#ffffff',
    yards: {
      red: { main: '#d4506a', end: '#ad354d', pad: '#87283b', well: '#5c1826' },
      green: { main: '#389989', end: '#247366', pad: '#1b5b50', well: '#103c35' },
      yellow: { main: '#d4aa48', end: '#b0862b', pad: '#8c691f', well: '#5e4512' },
      blue: { main: '#4674a8', end: '#2f5480', pad: '#244266', well: '#162b45' },
    },
  },
  {
    id: 'emerald',
    name: 'Emerald Palace',
    description: 'Jewel-toned jade lanes wrapped in brass trim over royal forest velvet.',
    price: 300,
    tableClass: 'felt-emerald',
    frameOuter: '#0e3326',
    frameInner: '#1b523d',
    frameAccent: '#f0c365',
    boardBg: '#f2f7f3',
    gridLine: '#4a7c66',
    starColor: '#c9932c',
    safeBg: '#d8eadf',
    yardInnerBg: '#eef6f0',
    yards: {
      red: { main: '#d94d4d', end: '#b03333', pad: '#8a2525', well: '#591616' },
      green: { main: '#1e8c5a', end: '#146942', pad: '#0f5233', well: '#083320' },
      yellow: { main: '#e6b83c', end: '#c2921e', pad: '#997214', well: '#63490b' },
      blue: { main: '#247ca8', end: '#195c7f', pad: '#124663', well: '#0b2d40' },
    },
  },
  {
    id: 'sakura',
    name: 'Sakura Blossom',
    description: 'Soft rosewood frame with warm petal-pink lanes and spring pastel yards.',
    price: 500,
    tableClass: 'felt-sakura',
    frameOuter: '#59263c',
    frameInner: '#823b58',
    frameAccent: '#f9c2d6',
    boardBg: '#fff5f8',
    gridLine: '#c78aa2',
    starColor: '#d94f82',
    safeBg: '#fce4ec',
    yardInnerBg: '#fff9fb',
    yards: {
      red: { main: '#e85b81', end: '#c93c64', pad: '#a32c4e', well: '#6e1a33' },
      green: { main: '#5bb88c', end: '#3d946b', pad: '#2f7554', well: '#1c4d36' },
      yellow: { main: '#f2c15c', end: '#d69c36', pad: '#b37d24', well: '#755013' },
      blue: { main: '#699ee8', end: '#477bc9', pad: '#3660a3', well: '#213f6e' },
    },
  },
  {
    id: 'neon',
    name: 'Midnight Neon',
    description: 'Sleek dark arcade table with luminous electric lanes and cyber trim.',
    price: 800,
    tableClass: 'felt-neon',
    frameOuter: '#141129',
    frameInner: '#241f47',
    frameAccent: '#38bdf8',
    boardBg: '#1e1b36',
    gridLine: '#4c467a',
    starColor: '#38bdf8',
    safeBg: '#2c2752',
    yardInnerBg: '#262244',
    yards: {
      red: { main: '#f43f5e', end: '#be123c', pad: '#881337', well: '#4c0519' },
      green: { main: '#10b981', end: '#047857', pad: '#065f46', well: '#022c22' },
      yellow: { main: '#f59e0b', end: '#b45309', pad: '#92400e', well: '#451a03' },
      blue: { main: '#38bdf8', end: '#0284c7', pad: '#0369a1', well: '#082f49' },
    },
  },
];

export function getThemeById(id: BoardThemeId): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}
