export type BoardThemeId = 'classic' | 'walnut' | 'marble';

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
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'classic',
    name: 'Classic Board',
    description: 'Clean modern Ludo board with warm rounded trim and tonal recessed yards.',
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
  },
  {
    id: 'walnut',
    name: 'Royal Walnut',
    description: 'Deep mahogany frame with sunlit cream lanes over velvet burgundy.',
    price: 400,
    tableClass: 'felt-burgundy',
    frameOuter: '#2e1610',
    frameInner: '#5d2d1d',
    frameAccent: '#d9a441',
    boardBg: '#f4ead8',
    gridLine: '#bfa989',
    starColor: '#b37e24',
    safeBg: '#ebd9bd',
    yardInnerBg: '#faf3e6',
  },
  {
    id: 'marble',
    name: 'Marble Courtyard',
    description: 'Honed stone playing surface framed in brushed slate over midnight felt.',
    price: 800,
    tableClass: 'felt-slate',
    frameOuter: '#1e293b',
    frameInner: '#334155',
    frameAccent: '#cbd5e1',
    boardBg: '#f1f5f9',
    gridLine: '#cbd5e1',
    starColor: '#64748b',
    safeBg: '#e2e8f0',
    yardInnerBg: '#ffffff',
  },
];

export function getThemeById(id: BoardThemeId): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0];
}
