export const GAME_STATES = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAMEOVER: 'GAMEOVER',
};

export const LANE_WIDTH = 3.2;
export const LANES = [-LANE_WIDTH, 0, LANE_WIDTH];
export const ROAD_WIDTH = LANE_WIDTH * 3 + 2.6;
export const CHUNK_LENGTH = 36;
export const VISIBLE_CHUNKS = 7;
export const CHUNKS_BEHIND = 1;

export const PHYSICS = {
  BASE_SPEED: 18,
  MAX_SPEED: 42,
  SPEED_RAMP_PER_SEC: 0.34,
  BOOST_SPEED_MULT: 1.55,
  LANE_SWITCH_SPEED: 14.5,
  GRAVITY: -46,
  JUMP_VELOCITY: 15.8,
  FAST_FALL_VELOCITY: -28,
  SLIDE_DURATION: 0.68,
  FLY_HEIGHT: 5.4,
  FLY_TRANSITION_SPEED: 7.5,
};

export const POWERUP_TYPES = {
  MAGNET: 'magnet',
  SPEED: 'speed',
  SHIELD: 'shield',
  DOUBLE: 'double',
  FLY: 'fly',
};

export const POWERUP_META = {
  magnet: {
    id: 'magnet',
    label: 'Coin Magnet',
    short: 'Magnet',
    color: '#ff5252',
    accent: '#ffd166',
    baseDuration: 10,
    upgradeCost: 250,
    desc: 'Pulls nearby golden coins automatically',
  },
  speed: {
    id: 'speed',
    label: 'Chai Turbo',
    short: 'Turbo',
    color: '#ff9800',
    accent: '#fff3b0',
    baseDuration: 6.5,
    upgradeCost: 300,
    desc: 'Blazing boost that smashes through obstacles',
  },
  shield: {
    id: 'shield',
    label: 'Chakra Shield',
    short: 'Shield',
    color: '#29b6f6',
    accent: '#e0f7fa',
    baseDuration: 12,
    upgradeCost: 280,
    desc: 'Protects Vivek from one crash',
  },
  double: {
    id: 'double',
    label: '2x Gold Coins',
    short: '2× Coins',
    color: '#ffd54f',
    accent: '#ff6f00',
    baseDuration: 12,
    upgradeCost: 320,
    desc: 'Doubles every coin collected',
  },
  fly: {
    id: 'fly',
    label: 'Patang Flight',
    short: 'Kite Fly',
    color: '#ab47bc',
    accent: '#ffeb3b',
    baseDuration: 8.5,
    upgradeCost: 400,
    desc: 'Soar above village roads on a festive kite',
  },
};

export const DAILY_REWARDS = [
  { day: 1, coins: 100, label: 'Day 1' },
  { day: 2, coins: 180, label: 'Day 2' },
  { day: 3, coins: 260, label: 'Day 3' },
  { day: 4, coins: 380, label: 'Day 4' },
  { day: 5, coins: 500, label: 'Day 5' },
  { day: 6, coins: 650, label: 'Day 6' },
  { day: 7, coins: 1000, label: 'Day 7' },
];
