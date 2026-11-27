// Gobble Run — tuning constants. One place for every number that shapes the run.
export const VIEW = { width: 960, height: 540, groundY: 460 };
export const GOAL_METERS = 1200;
export const PX_PER_METER = 50;

export const TURKEY = {
  x: 300,
  width: 58,
  height: 56,
  duckHeight: 34,
  gravity: 2350,
  jumpVelocity: 1080,
  doubleJumpVelocity: 900,
  coyoteTime: 0.1,
  jumpBuffer: 0.12,
  maxHearts: 3,
};

export const RUN = {
  baseSpeed: 300,
  speedPerMeter: 0.14,
  maxSpeed: 545,
  stumbleSlow: 0.45,
  stumbleTime: 0.6,
  mudSlow: 0.55,
  pumpkinRoll: 55, // extra px/s a rolling pumpkin closes on the turkey
};

export const DASH = {
  time: 0.42,
  multiplier: 1.85,
  cooldown: 2.2,
  gapRestore: 26, // px of farmer gap regained per second while dashing
};

export const FARMER = {
  gapStart: 170,
  gapMax: 200,
  gapRegen: 10, // px per second regained while running clean
  hitLoss: 70, // px lost on a stumble
  mudLoss: 26, // px per second lost while stuck in mud
};

export const SPAWN = {
  minTime: 1.25, // seconds between obstacles at any speed — a jump (0.92 s of air)
  maxTime: 2.05, // always has room to land before the next danger arrives
  knifeExtraTime: 0.25, // extra room after a knife, to stand up out of the duck
  firstGap: 460,
};

// Phases of the escape: farmyard, cornfield, forest edge. Each shifts the palette,
// the speed and which obstacles show up most.
export const PHASES = [
  { name: 'THE FARMYARD', until: 400, skyTop: '#2e1a4e', skyMid: '#b34a2e', skyBot: '#e08a3c',
    hill: '#5c2f22', hillFar: '#7a4030', ground: '#7a4a26', grass: '#8a6b2f' },
  { name: 'THE CORNFIELD', until: 800, skyTop: '#3a2a10', skyMid: '#c47a1e', skyBot: '#f2b13c',
    hill: '#6b4a14', hillFar: '#8a6420', ground: '#8a5a22', grass: '#c9a227' },
  { name: 'THE FOREST EDGE', until: Infinity, skyTop: '#0e2a33', skyMid: '#2e6b4f', skyBot: '#f2c14e',
    hill: '#173d2c', hillFar: '#235040', ground: '#4a3a1e', grass: '#3f7a34' },
];

export const SCORE = { corn: 15, feather: 60, dodge: 5 };
