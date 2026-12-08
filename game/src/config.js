// Meadow Cup 5s: every tuning number, colour and team sheet in one place.
// The pitch and screen are fixed logical sizes; the renderer scales them to the window,
// so no rule in the simulation ever depends on the display.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** Pitch rectangle in logical pixels. The goals sit on its left and right lines. */
export const PITCH = {
  left: 110,
  top: 110,
  right: 1170,
  bottom: 734,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get cx() { return (this.left + this.right) / 2; },
  get cy() { return (this.top + this.bottom) / 2; },
};

/** Goal mouth half-width and the depth of the net behind each line. */
export const GOAL = { halfWidth: 86, depth: 30, postRadius: 5, barHeight: 46 };

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  runSpeed: 232,
  sprintSpeed: 292,
  keeperSpeed: 258,
  controlRadius: 19,
  tackleRadius: 24,
  tackleCooldown: 0.9,
  lungeTime: 0.22,
  stunTime: 0.55,
  kickCooldown: 0.28,
};

export const BALL = {
  radius: 8,
  friction: 0.36,        // fraction of velocity kept after one second of rolling
  airFriction: 0.72,
  bounceKeep: 0.55,      // velocity kept when a lofted ball lands
  maxDribbleSpeed: 320,
  passSpeed: 460,
  shotSpeed: 690,
  puntSpeed: 560,
  gravity: 900,
};

export const MATCH = {
  halfSeconds: 75,       // each half lasts this long on the match clock
  halves: 2,
  goalCelebration: 2.4,  // seconds the GOAL banner stays up
  restartPause: 0.85,    // seconds the game freezes for a throw-in, corner or goal kick
  kickoffPause: 0.6,
  halfTimePause: 3.2,
};

/** Formation spots as pitch fractions for the team attacking right: goalkeeper to striker. */
export const FORMATION = [
  { role: 'GK', num: 1, x: 0.05, y: 0.50 },
  { role: 'DF', num: 4, x: 0.24, y: 0.26 },
  { role: 'DF', num: 5, x: 0.24, y: 0.74 },
  { role: 'MF', num: 8, x: 0.46, y: 0.50 },
  { role: 'FW', num: 9, x: 0.68, y: 0.44 },
];

export const TEAMS = [
  {
    name: 'Elmwood Rovers',
    short: 'ELM',
    kit: '#1f9d55',
    kitDark: '#146c39',
    shorts: '#f4f6f0',
    trim: '#ffffff',
    skin: '#e8b58c',
  },
  {
    name: 'Portside Athletic',
    short: 'POR',
    kit: '#d8404f',
    kitDark: '#9c2733',
    shorts: '#23283b',
    trim: '#ffd9de',
    skin: '#c98a5e',
  },
];

export const PALETTE = {
  surround: '#20301f',
  stand: '#2c4630',
  standDark: '#243a28',
  board: '#101812',
  boardText: '#ffe9a8',
  grassA: '#3f9e4d',
  grassB: '#359145',
  grassEdge: '#2c7a38',
  line: 'rgba(255,255,255,0.88)',
  shadow: 'rgba(10,30,12,0.30)',
  panel: 'rgba(10,24,14,0.82)',
  panelEdge: '#ffe9a8',
  text: '#f5f8f2',
  muted: '#b9c8b4',
  accent: '#ffd94d',
  accentDark: '#c9a227',
  ball: '#ffffff',
  ballSpot: '#263238',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
