// The screenshot scenes behind ?shot=start|play|caught|escaped. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by an autopilot that
// reads the next obstacle and reacts the way a player should — jump the fence, the hay
// and the oven, duck under the swinging knife, dash when the farmer closes in — so the
// frame is what a real game looks like and the same seed always gives the same frame.
// The "caught" scene uses a pilot that never reacts, so the farmer catches it.
import { TURKEY, VIEW } from './config.js';
import { KIND_KNIFE, KIND_MUD } from './world.js';
import { SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 5;
const PLAY_METERS = 408; // just past the cornfield line: the phase banner is up,
// the corn stalks are out, and the stage's rolling pumpkin is on screen
const PLAY_LIMIT_SECONDS = 100;
const LIMIT_SECONDS = 600;

/** The next obstacle the turkey is about to meet, or null. A knife stays "next" until
 * its blade's whole low arc has swept past the turkey — long after its frame has. */
function nextObstacle(state) {
  let best = null;
  for (const ob of state.obstacles) {
    const passed = ob.kind === KIND_KNIFE ? ob.x < TURKEY.x - 130 : ob.x + ob.width < TURKEY.x - 20;
    if (passed) continue;
    if (best === null || ob.x < best.x) best = ob;
  }
  return best;
}

/** What a competent player does this step: jump, duck, dash, or run on. */
function autopilot(state) {
  const ctrl = { jump: false, dash: false, duck: false };
  const pl = state.player;
  if (state.gap < 100 && pl.dashCd <= 0) ctrl.dash = true;
  const ob = nextObstacle(state);
  if (ob === null) return ctrl;
  const front = ob.x - (TURKEY.x + TURKEY.width);
  if (ob.kind === KIND_KNIFE) {
    // Duck from when the frame is close until the whole swinging blade has passed:
    // the tip's low arc reaches well either side of the frame, so the danger zone
    // is wide. Never jump into it — and if caught in the air, slam down to duck.
    if (!pl.grounded) ctrl.duck = true;
    else if (ob.x < TURKEY.x + 160 && ob.x > TURKEY.x - 130) ctrl.duck = true;
    return ctrl;
  }
  if (ob.kind === KIND_MUD) {
    if (front < 190 && pl.grounded) ctrl.jump = true;
    return ctrl;
  }
  // Fence, hay, oven: jump late enough to still be high when the obstacle slides
  // under, early enough to clear its far edge — a hop timed to the front, with a
  // double jump held back for a wide oven.
  const hop = 118 + state.speed * 0.08;
  if (front < hop && front > -10 && pl.grounded) ctrl.jump = true;
  else if (front < 80 && !pl.grounded && pl.jumps === 1 && pl.vy > -100) ctrl.jump = true;
  return ctrl;
}

function runFor(world, seconds, pilot, harmless) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot ? autopilot(world.state) : { jump: false, dash: false, duck: false }, harmless);
    if (world.state.over) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, caught or escaped; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'caught' && name !== 'escaped') {
    runFor(world, START_SECONDS, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'caught') {
    // A pilot that never reacts: three stumbles and the farmer has it.
    runFor(world, LIMIT_SECONDS, false, false);
    return { screen: SCREEN_OVER_CAUGHT, best: world.state.score };
  }
  if (name === 'escaped') {
    runFor(world, LIMIT_SECONDS, true, false);
    // Land the turkey for the portrait: it may have won mid-jump.
    if (world.state.won) {
      world.state.player.y = VIEW.groundY - TURKEY.height;
      world.state.player.vy = 0;
      world.state.player.grounded = true;
    }
    return { screen: world.state.won ? SCREEN_OVER_ESCAPED : SCREEN_PLAY, best: world.state.score };
  }
  // Run the autopilot until just past the cornfield line, so the frame shows
  // the new stage: its banner, its corn stalks, and its rolling pumpkin.
  const steps = Math.floor(PLAY_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps && !world.state.over && world.state.distance < PLAY_METERS; i += 1) {
    world.step(STEP, autopilot(world.state), false);
  }
  // Land the turkey for the portrait: step on until it is back on the ground
  // (at most a second and a half), so the frame shows the run, not an apex.
  for (let i = 0; i < 90 && !world.state.player.grounded && !world.state.over; i += 1) {
    world.step(STEP, autopilot(world.state), false);
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER_CAUGHT : SCREEN_PLAY, best: world.state.score };
}
