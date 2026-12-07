// SUNDAY LEAGUE STRIKERS — shared tuning: pitch, teams, timings, colours.
// One place for every number the other modules agree on, so a tweak here
// retunes the whole match without touching the logic anywhere else.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch itself (the green rectangle). Crowd strips sit above and below it.
export const PITCH = {
  x: 90,
  y: 96,
  w: 1100,
  h: 528,
  goalDepth: 34,
  goalWidth: 168,
};

export const STEP = 1 / 60; // fixed simulation step, seconds

// A match is two halves of three minutes. The clock counts down.
export const HALF_SECONDS = 180;
export const MATCH_SECONDS = HALF_SECONDS * 2;

export const TEAMS = {
  amber: {
    id: 'amber',
    name: 'AMBER',
    fullName: 'Amber Athletic',
    shirt: '#f5b301',
    shorts: '#1c2733',
    socks: '#f5b301',
    trim: '#7a5200',
    skin: '#8d5a2b',
  },
  teal: {
    id: 'teal',
    name: 'TEAL',
    fullName: 'Teal Town',
    shirt: '#0f8a7a',
    shorts: '#10262b',
    socks: '#0f8a7a',
    trim: '#063f38',
    skin: '#c98d64',
  },
};

// Player numbers and roles, in formation order: keeper, two backs, two forwards.
export const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];
export const NUMBERS = {
  amber: [1, 4, 5, 9, 10],
  teal: [1, 2, 6, 7, 11],
};

// Kickoff formations, as fractions of the pitch (x across, y down), for the
// team attacking to the right. The other team mirrors them.
export const FORMATION = [
  { x: 0.06, y: 0.5 }, // GK
  { x: 0.3, y: 0.24 }, // DF
  { x: 0.3, y: 0.76 }, // DF
  { x: 0.55, y: 0.32 }, // FW
  { x: 0.55, y: 0.68 }, // FW
];

export const BALL = {
  radius: 9,
  friction: 0.985, // velocity kept per step at 60 steps/s
  maxSpeed: 1080,
  controlRadius: 26, // how close a player must be to trap the ball
  dribbleOffset: 16, // ball sits this far ahead of its carrier
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  sprintDrain: 34, // stamina per second while sprinting
  regen: 16, // stamina per second while not sprinting
  tackleRange: 34,
  tackleCooldown: 0.9,
  passSpeed: 560,
  shotBase: 620,
  shotCharge: 520, // extra speed at full charge
  chargeTime: 0.8, // seconds to reach full charge
};

export const AI = {
  pressDistance: 300, // opponents start pressing inside this range of the ball
  shootDistance: 340, // opponents shoot inside this range of the goal
  shootCooldown: 2.4,
  keeperLine: 26, // how far off the line the keeper stands
  keeperDive: 240, // keeper burst speed when a shot comes in
};

export const CROWD_ROWS = 3;
export const CROWD_COUNT = 220;

// Celebration / restart timings, seconds.
export const GOAL_PAUSE = 2.6;
export const HALF_PAUSE = 2.2;
export const KICKOFF_FREEZE = 0.7; // ball is dead just after a kickoff
