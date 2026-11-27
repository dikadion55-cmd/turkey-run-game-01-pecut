// Gobble Run — floating feedback: score popups that rise and fade, and the burst
// of feathers when the turkey stumbles. The world spawns them on real events and
// the renderer draws them from the world clock, so a staged screenshot shows the
// same popups a player sees, and nothing here needs the browser or the DOM.
export const POPUP_LIFE = 0.9;
export const BURST_LIFE = 0.7;
const MAX_EFFECTS = 24;

export function spawnPopup(effects, now, x, y, text, color) {
  if (effects.length >= MAX_EFFECTS) effects.shift();
  effects.push({ kind: 'popup', x, y, text, color: color || '#ffd94d', born: now, life: POPUP_LIFE });
}

export function spawnBurst(effects, now, x, y) {
  if (effects.length >= MAX_EFFECTS) effects.shift();
  effects.push({ kind: 'burst', x, y, text: '', color: '#e8c33c', born: now, life: BURST_LIFE });
}

export function pruneEffects(effects, now) {
  for (let i = effects.length - 1; i >= 0; i -= 1) {
    if (now - effects[i].born > effects[i].life + 0.2) effects.splice(i, 1);
  }
}

function drawPopup(ctx, e, now) {
  const age = now - e.born;
  const frac = age / e.life;
  if (frac < 0 || frac > 1) return;
  ctx.save();
  ctx.globalAlpha = 1 - frac * frac;
  ctx.fillStyle = e.color;
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(e.text, e.x, e.y - frac * 46);
  ctx.restore();
}

function drawBurst(ctx, e, now) {
  const age = now - e.born;
  const frac = age / e.life;
  if (frac < 0 || frac > 1) return;
  // Seven feathers flung out from the stumble, spinning as they fly.
  for (let i = 0; i < 7; i += 1) {
    const ang = (i / 7) * Math.PI * 2 + 0.4;
    const dist = 14 + frac * 64;
    const fx = e.x + Math.cos(ang) * dist;
    const fy = e.y + Math.sin(ang) * dist - frac * 26;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(ang + frac * 5);
    ctx.globalAlpha = 1 - frac;
    ctx.fillStyle = i % 2 === 0 ? '#e8c33c' : '#a3652f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawEffects(ctx, effects, now) {
  for (const e of effects) {
    if (e.kind === 'popup') drawPopup(ctx, e, now);
    else if (e.kind === 'burst') drawBurst(ctx, e, now);
  }
  ctx.textAlign = 'left';
}
