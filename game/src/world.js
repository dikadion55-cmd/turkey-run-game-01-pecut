// Gobble Run — the rules and state, with no drawing and no browser in it: the turkey's
// physics, the scrolling farmyard, obstacle and pickup spawning, the farmer closing in
// behind, scoring, hearts, phases and the 1200 m escape. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens or audio. Nothing here allocates per step.
import { DASH, FARMER, GOAL_METERS, PHASES, PX_PER_METER, RUN, SCORE, SPAWN, TURKEY, VIEW } from './config.js';
import { pruneEffects, spawnBurst, spawnPopup } from './effects.js';

export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_MUD = 'mud';
export const KIND_PUMPKIN = 'pumpkin';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_DODGE = 8;
export const EVENT_WIN = 16;
export const EVENT_CAUGHT = 32;
export const EVENT_JUMP = 64;
export const EVENT_DOUBLE_JUMP = 128;
export const EVENT_DASH = 256;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// The swinging carving knife is a blade on a pivot; sample points along the blade and
// test them against the turkey's box, so ducking under a high blade is safe and a low
// blade across the body is a hit. The blade hangs to just above a ducking turkey's
// head, so standing in its path as it swings through is what gets you.
function knifeHits(playerBox, knife, time) {
  const pivotX = knife.x + knife.width / 2;
  const pivotY = 165;
  const len = 260;
  const angle = Math.sin(time * 2.6 + knife.phase) * 0.95;
  for (let i = 1; i <= 8; i += 1) {
    const d = (len * i) / 8;
    const px = pivotX + Math.sin(angle) * d;
    const py = pivotY + Math.cos(angle) * d;
    if (px > playerBox.x - 6 && px < playerBox.x + playerBox.width + 6 &&
        py > playerBox.y && py < playerBox.y + playerBox.height) return true;
  }
  return false;
}

export function createWorld(random) {
  const player = {
    y: VIEW.groundY - TURKEY.height, vy: 0, grounded: true, jumps: 0,
    ducking: false, dashT: 0, dashCd: 0, invuln: 0, coyote: 0, buffer: 0,
    stumbleT: 0, runPhase: 0, inMud: false,
  };
  const obstacles = [];
  const pickups = [];
  const effects = [];
  const state = {
    player, obstacles, pickups, effects,
    scroll: 0, distance: 0, score: 0, hearts: TURKEY.maxHearts,
    gap: FARMER.gapStart, speed: RUN.baseSpeed, phase: 0,
    elapsed: 0, over: false, won: false, cleanTime: 0,
    spawnIn: SPAWN.firstGap, cornStreak: 0,
    corn: 0, dodges: 0, bestStreak: 0,
    phaseChangedAt: 0, introPending: false,
  };

  function reset() {
    player.y = VIEW.groundY - TURKEY.height;
    player.vy = 0; player.grounded = true; player.jumps = 0;
    player.ducking = false; player.dashT = 0; player.dashCd = 0;
    player.invuln = 0; player.coyote = 0; player.buffer = 0;
    player.stumbleT = 0; player.runPhase = 0; player.inMud = false;
    obstacles.length = 0;
    pickups.length = 0;
    effects.length = 0;
    state.scroll = 0; state.distance = 0; state.score = 0;
    state.hearts = TURKEY.maxHearts; state.gap = FARMER.gapStart;
    state.speed = RUN.baseSpeed; state.phase = 0; state.elapsed = 0;
    state.over = false; state.won = false; state.cleanTime = 0;
    state.spawnIn = SPAWN.firstGap; state.cornStreak = 0;
    state.corn = 0; state.dodges = 0; state.bestStreak = 0;
    state.phaseChangedAt = 0; state.introPending = false;
  }

  function phaseIndex(distance) {
    for (let i = 0; i < PHASES.length; i += 1) if (distance < PHASES[i].until) return i;
    return PHASES.length - 1;
  }

  function pickKind() {
    const r = random();
    // The knife and the oven — the two Thanksgiving dangers — appear from the start;
    // hay and mud join in as the run gets faster.
    if (state.phase === 0) {
      if (r < 0.28) return KIND_FENCE;
      if (r < 0.52) return KIND_OVEN;
      if (r < 0.76) return KIND_KNIFE;
      return KIND_HAY;
    }
    if (state.phase === 1) {
      if (r < 0.20) return KIND_FENCE;
      if (r < 0.38) return KIND_OVEN;
      if (r < 0.56) return KIND_KNIFE;
      if (r < 0.72) return KIND_HAY;
      if (r < 0.86) return KIND_MUD;
      return KIND_PUMPKIN;
    }
    if (r < 0.16) return KIND_FENCE;
    if (r < 0.36) return KIND_OVEN;
    if (r < 0.58) return KIND_KNIFE;
    if (r < 0.76) return KIND_HAY;
    if (r < 0.88) return KIND_MUD;
    return KIND_PUMPKIN;
  }

  function makeObstacle(kind, x) {
    const base = { kind, x, passed: false, phase: random() * Math.PI * 2, seed: random() };
    switch (kind) {
      case KIND_FENCE: return { ...base, width: 26, height: 58 };
      case KIND_HAY: return { ...base, width: 74, height: 66 };
      case KIND_OVEN: return { ...base, width: 96, height: 74 };
      case KIND_KNIFE: return { ...base, width: 30, height: 0 };
      case KIND_MUD: return { ...base, width: 130, height: 16 };
      case KIND_PUMPKIN: return { ...base, width: 44, height: 44 };
      default: return { ...base, width: 40, height: 50 };
    }
  }

  function spawnPattern() {
    // Each new stage opens with its signature danger: a rolling pumpkin greets
    // the turkey as it enters the cornfield, and again at the forest edge.
    const kind = state.introPending ? KIND_PUMPKIN : pickKind();
    state.introPending = false;
    const x = VIEW.width + 90;
    obstacles.push(makeObstacle(kind, x));
    // A corn arc rewards the jump over a jumpable obstacle; low corn tempts a run
    // under the knife instead of jumping into it.
    if (kind === KIND_KNIFE) {
      for (let i = 0; i < 3; i += 1) {
        pickups.push({ kind: 'corn', x: x + 10 + i * 34, y: VIEW.groundY - 34, taken: false, bob: random() * 6 });
      }
    } else if (kind !== KIND_MUD) {
      for (let i = 0; i < 4; i += 1) {
        pickups.push({ kind: 'corn', x: x - 30 + i * 36, y: VIEW.groundY - 150 + Math.abs(i - 1.5) * 26, taken: false, bob: random() * 6 });
      }
    }
    // A golden feather floats high now and then — worth a risky double jump.
    if (random() < 0.22) {
      pickups.push({ kind: 'feather', x: x + 190 + random() * 120, y: VIEW.groundY - 210, taken: false, bob: random() * 6 });
    }
    // Spacing is time-based: at least ~1.25 s between obstacles at any speed, so a
    // jump always has room to land before the next danger arrives, and a little
    // extra after a knife, to stand up out of the duck.
    let gap = state.speed * (SPAWN.minTime + random() * (SPAWN.maxTime - SPAWN.minTime));
    if (kind === KIND_KNIFE) gap += state.speed * SPAWN.knifeExtraTime;
    state.spawnIn = gap;
  }

  function playerBox() {
    const h = player.ducking && player.grounded ? TURKEY.duckHeight : TURKEY.height;
    return { x: TURKEY.x, y: player.grounded ? VIEW.groundY - h : player.y, width: TURKEY.width, height: h };
  }

  function stumble(events) {
    if (player.invuln > 0 || player.dashT > 0) return events;
    player.invuln = 1.6;
    player.stumbleT = RUN.stumbleTime;
    state.hearts -= 1;
    state.gap -= FARMER.hitLoss;
    state.cleanTime = 0;
    state.cornStreak = 0;
    spawnBurst(effects, state.elapsed, TURKEY.x + TURKEY.width / 2, player.y + 20);
    events |= EVENT_HIT;
    if (state.hearts <= 0 || state.gap <= 0) {
      state.over = true;
      events |= EVENT_CAUGHT;
    }
    return events;
  }

  /**
   * One fixed step. `ctrl` is { jump: bool (edge), dash: bool (edge), duck: bool (held) }.
   * With `harmless` set (the title screen's backdrop) things scroll but nothing can
   * hurt the turkey and nothing scores.
   */
  function step(dt, ctrl, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    // A new stage: banner the change and queue its signature danger at once,
    // so the next spawn is the pumpkin, not a random obstacle far away.
    const prevPhase = state.phase;
    state.phase = phaseIndex(state.distance);
    if (state.phase > prevPhase) {
      state.phaseChangedAt = state.elapsed;
      state.introPending = true;
      state.spawnIn = Math.min(state.spawnIn, 120);
    }
    pruneEffects(effects, state.elapsed);

    // Speed ramps with distance; stumbling and mud slow the run down.
    let speed = Math.min(RUN.maxSpeed, RUN.baseSpeed + state.distance * RUN.speedPerMeter);
    if (player.stumbleT > 0) { player.stumbleT -= dt; speed *= RUN.stumbleSlow; }
    if (player.dashT > 0) { player.dashT -= dt; speed *= DASH.multiplier; }
    if (player.inMud) speed *= RUN.mudSlow;
    state.speed = speed;

    // Jump: buffered, with coyote time and one double jump in the air.
    if (ctrl.jump) player.buffer = TURKEY.jumpBuffer;
    else if (player.buffer > 0) player.buffer -= dt;
    if (player.buffer > 0) {
      if (player.grounded || player.coyote > 0) {
        player.vy = -TURKEY.jumpVelocity;
        player.grounded = false; player.jumps = 1; player.coyote = 0; player.buffer = 0;
        events |= EVENT_JUMP;
      } else if (player.jumps === 1) {
        player.vy = -TURKEY.doubleJumpVelocity;
        player.jumps = 2; player.buffer = 0;
        events |= EVENT_DOUBLE_JUMP;
      }
    }
    if (ctrl.dash && player.dashCd <= 0 && player.dashT <= 0) {
      player.dashT = DASH.time;
      player.dashCd = DASH.cooldown;
      player.invuln = Math.max(player.invuln, DASH.time);
      events |= EVENT_DASH;
    }
    if (player.dashCd > 0) player.dashCd -= dt;
    if (player.invuln > 0) player.invuln -= dt;

    player.ducking = ctrl.duck && player.grounded;
    if (ctrl.duck && !player.grounded) player.vy += 1700 * dt; // slam down

    // Vertical physics.
    if (!player.grounded) {
      player.vy += TURKEY.gravity * dt;
      player.y += player.vy * dt;
      if (player.y >= VIEW.groundY - TURKEY.height) {
        player.y = VIEW.groundY - TURKEY.height;
        player.vy = 0; player.grounded = true; player.jumps = 0;
      }
    }
    if (player.grounded) player.coyote = TURKEY.coyoteTime;
    else if (player.coyote > 0) player.coyote -= dt;

    // Advance the world.
    const advance = speed * dt;
    state.scroll += advance;
    if (!harmless) {
      state.distance += advance / PX_PER_METER;
      state.score += advance / PX_PER_METER;
    }
    player.runPhase += (speed / 60) * dt;

    state.spawnIn -= advance;
    if (state.spawnIn <= 0) spawnPattern();

    const box = playerBox();
    player.inMud = false;
    for (let i = obstacles.length - 1; i >= 0; i -= 1) {
      const ob = obstacles[i];
      ob.x -= advance;
      // A rolling pumpkin keeps rolling toward the turkey after it lands.
      if (ob.kind === KIND_PUMPKIN) ob.x -= RUN.pumpkinRoll * dt;
      if (ob.x + ob.width < -40) { obstacles.splice(i, 1); continue; }
      if (!harmless && !ob.passed && ob.x + ob.width < TURKEY.x) {
        ob.passed = true;
        state.score += SCORE.dodge;
        state.dodges += 1;
        spawnPopup(effects, state.elapsed, TURKEY.x + 90, VIEW.groundY - 96, `+${SCORE.dodge}`, '#9fd8ff');
        events |= EVENT_DODGE;
      }
      if (harmless || player.invuln > 0) continue;
      if (ob.kind === KIND_MUD) {
        if (box.x + box.width > ob.x + 6 && box.x < ob.x + ob.width - 6 &&
            box.y + box.height >= VIEW.groundY - 4) player.inMud = true;
        continue;
      }
      if (ob.kind === KIND_KNIFE) {
        if (knifeHits(box, ob, state.elapsed)) events = stumble(events);
        continue;
      }
      const obBox = { x: ob.x + 4, y: VIEW.groundY - ob.height, width: ob.width - 8, height: ob.height };
      if (overlaps(box, obBox)) events = stumble(events);
    }

    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const p = pickups[i];
      p.x -= advance;
      if (p.x < -40) { pickups.splice(i, 1); continue; }
      if (harmless || p.taken) continue;
      const pb = { x: p.x - 13, y: p.y - 13, width: 26, height: 26 };
      if (overlaps(box, pb)) {
        p.taken = true;
        if (p.kind === 'corn') {
          state.score += SCORE.corn;
          state.cornStreak += 1;
          state.corn += 1;
          if (state.cornStreak > state.bestStreak) state.bestStreak = state.cornStreak;
          spawnPopup(
            effects, state.elapsed, p.x, p.y - 18,
            state.cornStreak >= 3 ? `+${SCORE.corn}  x${state.cornStreak}` : `+${SCORE.corn}`,
            state.cornStreak >= 3 ? '#ffd94d' : '#fff',
          );
          events |= EVENT_CORN;
        } else {
          state.score += SCORE.feather;
          player.dashCd = 0;
          spawnPopup(effects, state.elapsed, p.x, p.y - 18, `+${SCORE.feather} FEATHER!`, '#ffd94d');
          events |= EVENT_FEATHER;
        }
      }
    }

    // The farmer: clean running slowly opens the gap again; mud eats it away;
    // dashing pulls away. A stumble is what really lets him close in.
    if (!harmless) {
      state.cleanTime += dt;
      if (state.cleanTime > 2) state.gap = Math.min(FARMER.gapMax, state.gap + FARMER.gapRegen * dt);
      if (player.inMud) state.gap -= FARMER.mudLoss * dt;
      if (player.dashT > 0) state.gap = Math.min(FARMER.gapMax, state.gap + DASH.gapRestore * dt);
      if (state.gap <= 0) {
        state.gap = 0;
        state.over = true;
        events |= EVENT_CAUGHT;
      }
      if (state.distance >= GOAL_METERS) {
        state.distance = GOAL_METERS;
        state.over = true;
        state.won = true;
        events |= EVENT_WIN;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, playerBox };
}
