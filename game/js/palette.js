// Every colour the game draws with, in one place, so the look stays consistent: cool ink-blue stone,
// warm lantern light, and one colour the maze never uses anywhere else, the teal of the exit beacon,
// so the way out always reads at a glance.

export const PALETTE = Object.freeze({
  void: '#05070d',
  backdrop: '#0b1020',
  floor: '#1f2638',
  floorAlt: '#232b3f',
  floorLit: '#3a3a44',
  floorSpeck: '#2c3449',
  trail: 'rgba(255, 196, 120, 0.10)',
  wallTop: '#55627f',
  wallTopLit: '#7d86a0',
  wallEdge: '#8e9bbb',
  wallFace: '#2b3247',
  wallFaceDark: '#1b2133',
  crackedTop: '#6b5f59',
  crack: '#1a1412',
  deadEnd: 'rgba(120, 70, 160, 0.22)',
  lantern: '#ffb04a',
  lanternCore: '#ffe2a8',
  exit: '#43f5d0',
  exitDeep: '#0f8f86',
  brass: '#f2c14e',
  brassDark: '#9a6b1c',
  jade: '#5fd38a',
  jadeDark: '#23764a',
  oil: '#ff9a3c',
  pool: '#9a7cff',
  poolDeep: '#3b2a8f',
  chalk: '#f4f1e8',
  blot: '#140a22',
  blotEye: '#ff4f9a',
  cloak: '#c2413b',
  cloakDark: '#7a2226',
  skin: '#f1c9a0',
  panel: '#0e1324',
  panelEdge: '#2a3352',
  panelText: '#e8e4d8',
  panelDim: '#8b93ad',
  panelAccent: '#ffcf7a',
  danger: '#ff5d5d',
  good: '#7cf0a0',
  parchment: '#eadcbc',
  parchmentDark: '#cdb98f',
  parchmentShade: '#b9a57a',
  ink: '#2e2116',
  inkSoft: 'rgba(46, 33, 22, 0.55)',
  route: '#b8322c',
  star: '#ffd24a',
  starEmpty: '#3a405a',
});

/** A CSS rgba() string for a #rrggbb colour at the given alpha. */
export function withAlpha(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const FONT = Object.freeze({
  title: 'Georgia, "Palatino Linotype", "Times New Roman", serif',
  ui: '"Segoe UI", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif',
  digits: 'Consolas, "Cascadia Mono", "Menlo", "Courier New", monospace',
});
