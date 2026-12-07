// Pocket Cup Soccer — shared constants: pitch size, teams, match rules.
// Every number the rest of the game reads lives here, so tuning is one file.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch, in world coordinates. The canvas shows the whole pitch at once.
export const PITCH = {
  left: 70,
  top: 90,
  right: 1210,
  bottom: 630,
  goalDepth: 34,
  goalHalf: 78,
  boxHalf: 190,
  boxDepth: 150,
  arcRadius: 110,
  centreRadius: 82,
};

export const MATCH_SECONDS = 120; // two-minute match
export const WIN_GOALS = 3; // first to three ends the match early
export const OVERTIME_SECONDS = 60; // golden goal if level at full time

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Crimson Comets',
    short: 'COMETS',
    shirt: '#e33b3b',
    shorts: '#ffffff',
    trim: '#ffd23f',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Azure Arrows',
    short: 'ARROWS',
    shirt: '#2f6fe0',
    shorts: '#101828',
    trim: '#7fd4ff',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Formation slots, as fractions of the pitch (x along the pitch, y across it),
// given for a team attacking to the right; away mirrors them.
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 9;

// Physics feel, tuned by hand.
export const PHYSICS = {
  playerAccel: 1500,
  playerMaxSpeed: 250,
  sprintMultiplier: 1.45,
  sprintDrain: 34, // stamina per second while sprinting
  staminaRegen: 13, // stamina per second while not sprinting
  staminaMinToSprint: 12,
  ballFriction: 0.55, // per second, exponential decay
  ballMaxSpeed: 900,
  passSpeed: 520,
  shotSpeed: 780,
  shotChargeMax: 0.8, // seconds of holding Space for a full-power shot
  tackleRadius: 30,
  dribbleKick: 26, // nudge applied to the ball each frame while dribbling
  goalieReach: 46,
};

export const COLORS = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  stand: '#20262e',
  crowdA: '#f2c14e',
  crowdB: '#e2703a',
  crowdC: '#7fb3e8',
  crowdD: '#e88bb0',
};
