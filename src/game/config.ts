export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 600;

export const COLOR_BG = 0x0f172a;
export const COLOR_ARENA = 0x1f2937;
export const COLOR_ARENA_RING = 0x334155;
export const COLOR_ACCENT = 0xfbbf24;
export const COLOR_TEXT = '#f8fafc';
export const COLOR_MUTED = '#94a3b8';
export const COLOR_DANGER = '#ef4444';
export const COLOR_SUCCESS = '#22c55e';

export const CHAIR_SPRITES = ['chair_red', 'chair_blue', 'chair_orange', 'chair_pink'] as const;

// Source pixel sizes of the supplied sprite sheets.
// Characters: 48x64 image, 16x16 cells in a 3x4 grid (12 frames per character).
//   Row 0 = up (back view), Row 1 = left, Row 2 = down (front view), Row 3 = right.
//   Frame 1 of each row is the idle pose for that direction.
// Chairs: 64x32 image, 16x32 cells in a 4x1 row (4 frames per chair).
export const CHARACTER_FRAME_W = 16;
export const CHARACTER_FRAME_H = 16;
export const CHAIR_FRAME_W = 16;
export const CHAIR_FRAME_H = 32;

// Sheet layout: 3 cols x 4 rows.
export const CHARACTER_SHEET_COLS = 3;

// Row 2 = facing camera. Frames 6, 7, 8.
export const FRONT_ROW = 2;
export const IDLE_FRAME = FRONT_ROW * CHARACTER_SHEET_COLS + 1; // 7
export const WALK_DOWN_FRAMES = [
  FRONT_ROW * CHARACTER_SHEET_COLS + 0,
  FRONT_ROW * CHARACTER_SHEET_COLS + 1,
  FRONT_ROW * CHARACTER_SHEET_COLS + 2,
  FRONT_ROW * CHARACTER_SHEET_COLS + 1,
] as const;

// Display scaling — kept as integers so pixels stay crisp.
export const CHARACTER_SCALE = 5; // displayed 80x80
export const CHAIR_SCALE = 3;     // displayed 48x96

export const CHARACTER_DISPLAY_W = CHARACTER_FRAME_W * CHARACTER_SCALE;
export const CHARACTER_DISPLAY_H = CHARACTER_FRAME_H * CHARACTER_SCALE;
export const CHAIR_DISPLAY_W = CHAIR_FRAME_W * CHAIR_SCALE;
export const CHAIR_DISPLAY_H = CHAIR_FRAME_H * CHAIR_SCALE;
