// Stadium Strikers — tuning constants.
// One place for every number the match cares about, so the physics, the AI
// and the renderer all agree on the size of the world.
export const PITCH = {
  width: 960,
  height: 600,
  // Playable rectangle: the painted pitch inside the canvas.
  left: 46,
  right: 914,
  top: 42,
  bottom: 558,
  centerX: 480,
  centerY: 300,
  goalHalf: 42,
  goalDepth: 26,
  // Where the goal line sits on each side.
  goalLeftX: 46,
  goalRightX: 914,
};

export const MATCH_SECONDS = 120;
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const TEAMS = [
  {
    name: 'Ember Foxes',
    short: 'EMB',
    colour: '#f97316',
    dark: '#c2410c',
    trim: '#fff7ed',
    attacksRight: true,
  },
  {
    name: 'Azure Sharks',
    short: 'AZU',
    colour: '#0ea5e9',
    dark: '#0369a1',
    trim: '#f0f9ff',
    attacksRight: false,
  },
];

// Squad names, one per shirt number. Foxes wear 1-5, Sharks 6-10.
export const SQUAD_NAMES = [
  'Ash', 'Blaze', 'Ember', 'Flint', 'Rowan',
  'Finn', 'Reef', 'Tide', 'Coral', 'Marina',
];

export const PHYSICS = {
  playerAccel: 920,
  playerMaxSpeed: 152,
  sprintMaxSpeed: 214,
  sprintDrain: 26,
  staminaRegen: 13,
  ballFriction: 1.15,
  ballBounce: 0.55,
  ballMinCatchSpeed: 300,
  gravity: 900,
  shotBaseSpeed: 300,
  shotPowerSpeed: 470,
  shotLift: 150,
  passSpeed: 390,
  tackleRange: 22,
  tackleCooldown: 0.9,
  tackleSuccess: 0.55,
  kickCooldown: 0.35,
  goalBannerSeconds: 2.4,
  kickoffSeconds: 1.0,
};

// Where each shirt lines up for kickoff, from its own team's perspective.
// role 0 is the keeper, 1-2 defenders, 3-4 forwards.
export const FORMATION = [
  { role: 0, x: 78, y: 300 },
  { role: 1, x: 225, y: 185 },
  { role: 2, x: 225, y: 415 },
  { role: 3, x: 385, y: 235 },
  { role: 4, x: 385, y: 365 },
];
