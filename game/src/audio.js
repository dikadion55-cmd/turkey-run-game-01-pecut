// Tiny WebAudio sound effects, synthesized — no audio files, no network.
// Every sound is a few oscillators; the mixer stays silent until the first gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx !== null && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (c === null) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    jump() { tone(420, 0.14, 'triangle', 0.1, 760); },
    doubleJump() { tone(560, 0.12, 'triangle', 0.09, 940); },
    dash() { tone(220, 0.2, 'sawtooth', 0.05, 90); },
    corn() { tone(880, 0.1, 'sine', 0.1); tone(1320, 0.14, 'sine', 0.08); },
    feather() { tone(660, 0.12, 'sine', 0.1); tone(990, 0.12, 'sine', 0.1); tone(1320, 0.2, 'sine', 0.09); },
    hit() { tone(160, 0.25, 'square', 0.14, 60); },
    dodge() { tone(520, 0.07, 'sine', 0.05, 700); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110)); },
    caught() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.11), i * 130)); },
  };
}
