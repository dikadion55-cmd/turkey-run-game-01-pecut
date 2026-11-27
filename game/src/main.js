// Gobble Run — the game loop: screens, input, sounds, best score, and the deterministic
// ?shot= scenes used for screenshots. The world does the rules; this file does the rest.
import { createWorld, EVENT_CAUGHT, EVENT_CORN, EVENT_DASH, EVENT_DOUBLE_JUMP, EVENT_DODGE, EVENT_FEATHER, EVENT_HIT, EVENT_JUMP, EVENT_WIN } from './world.js';
import { createRenderer, MUTE_BUTTON, PAUSE_BUTTON, SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { mulberry32 } from './random.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.1;
const BEST_KEY = 'gobble-run-best';

function loadBest() {
  try { return Number(window.localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
}

function saveBest(best) {
  try { window.localStorage.setItem(BEST_KEY, String(Math.floor(best))); } catch (e) { /* private mode */ }
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

function runGame() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const world = createWorld(mulberry32(seed));
  const renderer = createRenderer(canvas);
  const audio = createAudio();
  let best = loadBest();
  let screen = SCREEN_TITLE;
  let muted = false;
  let last = performance.now();
  let accumulator = 0;

  // Button clicks (pause / mute) are consumed here and must not also jump.
  const input = createInput(canvas, (x, y) => {
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      if (inRect(x, y, PAUSE_BUTTON)) {
        screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
        return true;
      }
      if (inRect(x, y, MUTE_BUTTON)) {
        muted = audio.toggleMute();
        return true;
      }
    }
    return false;
  });

  function startGame() {
    audio.unlock();
    world.reset();
    screen = SCREEN_PLAY;
  }

  function endGame(won) {
    screen = won ? SCREEN_OVER_ESCAPED : SCREEN_OVER_CAUGHT;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.caught();
  }

  function playEvents(events) {
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_DOUBLE_JUMP) audio.doubleJump();
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DODGE) audio.dodge();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_CAUGHT) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    input.takePointer();
    if (actions & ACTION_MUTE) muted = audio.toggleMute();
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      return null;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER_CAUGHT || screen === SCREEN_OVER_ESCAPED)) {
      startGame();
      return null;
    }
    return actions;
  }

  function stepWorld(actions) {
    const ctrl = {
      jump: Boolean(actions & ACTION_JUMP),
      dash: Boolean(actions & ACTION_DASH),
      duck: input.duck,
    };
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, dash: false, duck: false }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    playEvents(world.step(STEP, ctrl, false));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (actions !== null) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepWorld(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, {
      muted,
      dashFrac: 1 - Math.max(0, world.state.player.dashCd) / 2.2,
      dashReady: world.state.player.dashCd <= 0,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  requestAnimationFrame(frame);
}

function runShot(shot) {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const world = createWorld(mulberry32(seed));
  const canvas = document.getElementById('game');
  const renderer = createRenderer(canvas);
  const { screen, best } = stageShot(shot, world);
  // The scene is fully simulated before the first paint, so the frame a screenshot
  // catches is the finished scene, every time, for the same seed.
  renderer.draw(world.state, screen, best, { muted: true, dashFrac: 1, dashReady: true });
  document.title = `shot:${shot}:ready`;
  window.__shotReady = true;
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) runShot(shot);
else runGame();
