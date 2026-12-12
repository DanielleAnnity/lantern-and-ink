// The screen's fixed layout: the game draws into a 1280 x 800 canvas that is scaled to fit the
// window. The maze view fills the left, the side panel (clock, oil, map, tools) the right.

export const SCREEN_SIZE = Object.freeze({ width: 1280, height: 800 });
export const VIEW = Object.freeze({ x: 0, y: 0, w: 896, h: 800 });
export const PANEL = Object.freeze({ x: 896, y: 0, w: 384, h: 800 });
export const TILE_PX = 40;

export const PANEL_PARTS = Object.freeze({
  header: { x: PANEL.x + 22, y: 18, w: PANEL.w - 44, h: 128 },
  stats: { x: PANEL.x + 22, y: 156, w: PANEL.w - 44, h: 96 },
  oil: { x: PANEL.x + 22, y: 262, w: PANEL.w - 44, h: 34 },
  map: { x: PANEL.x + 22, y: 310, w: PANEL.w - 44, h: 300 },
  tools: { x: PANEL.x + 22, y: 624, w: PANEL.w - 44, h: 92 },
  footer: { x: PANEL.x + 22, y: 728, w: PANEL.w - 44, h: 56 },
});

export function inside(rect, x, y) {
  return x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;
}
