// Keyboard, mouse and touch input. Edge-triggered actions (jump/dash/confirm) are queued
// and consumed once by the world step; duck is a held state.
export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas, onPointer) {
  const held = { duck: false };
  let queued = 0;
  let pointer = { x: 0, y: 0, clicked: false };

  function queue(action) { queued |= action; }

  function onKeyDown(e) {
    if (e.repeat) return;
    switch (e.code) {
      case 'Space': case 'ArrowUp': case 'KeyW':
        e.preventDefault(); queue(ACTION_JUMP | ACTION_CONFIRM); break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyX':
        queue(ACTION_DASH); break;
      case 'ArrowDown': case 'KeyS':
        e.preventDefault(); held.duck = true; break;
      case 'KeyP': case 'Escape': queue(ACTION_PAUSE); break;
      case 'KeyM': queue(ACTION_MUTE); break;
      case 'Enter': queue(ACTION_CONFIRM); break;
      default: break;
    }
  }

  function onKeyUp(e) {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') held.duck = false;
  }

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onDown(e) {
    pointer = { ...canvasPos(e), clicked: true };
    // A click the game consumed (pause / mute button) must not also jump.
    const consumed = onPointer ? onPointer(pointer.x, pointer.y) : false;
    if (!consumed) queue(ACTION_JUMP | ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onDown);

  return {
    get duck() { return held.duck; },
    takeActions() { const a = queued; queued = 0; return a; },
    takePointer() { const p = pointer; pointer = { x: 0, y: 0, clicked: false }; return p; },
  };
}
