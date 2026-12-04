// Word Foundry: the numbers that tune the game. One place for the field size, the
// round clock, the tray, the falling letters and the scoring, so a tweak never
// means hunting through the renderer or the rules.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'word-foundry-best';

// One round lasts this long; the foundry cools down and the game ends.
export const ROUND_SECONDS = 90;
// A spill costs one of these; three spills ends the game early.
export const LIVES = 3;
// The tray holds this many letters; the next falling letter spills when it is full.
export const TRAY_SLOTS = 7;
// A forged word needs at least this many letters.
export const MIN_WORD = 3;

// How often a new letter drops: fast at the start of a round, quicker as the
// foundry heats up. Times are seconds between drops.
export const DROP_START = 2.0;
export const DROP_END = 1.1;
// Seconds a falling letter takes to travel from the chute to the tray.
export const FALL_SECONDS = 0.9;
// Roughly this share of falling letters glow as ember letters, worth double.
export const EMBER_CHANCE = 0.16;

// Scoring: a word of length L is worth L*L*5 before multipliers. Chaining a
// word onto the last letter of the previous word raises the multiplier by one
// each time (first chain word x2, next x3, ...). An ember letter doubles it.
export const SCORE_PER_LETTER_SQUARED = 5;

export const PALETTE = {
  bgTop: '#1a1210',
  bgBottom: '#0d0a09',
  ember: '#ffb347',
  emberDeep: '#ff7a1a',
  gold: '#ffd76a',
  cream: '#f7ead1',
  ink: '#241812',
  panel: '#2a1d16',
  panelLine: '#4a3226',
  tile: '#f3e2c2',
  tileEdge: '#c9a86a',
  tray: '#241610',
  good: '#7ddc8a',
  bad: '#ff6b5e',
  muted: '#b39a80',
  accent: '#ff9d45',
  chain: '#ffcf5c',
  water: '#6fc3df',
};
export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Trebuchet MS", Verdana, sans-serif';
