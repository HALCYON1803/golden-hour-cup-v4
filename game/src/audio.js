// TIDE CURVE — audio.js: every sound is synthesized with WebAudio, so the
// game ships no audio files. Whistle (referee), thump (kick), roar (the Bowl
// when the ball crosses the line). Muted until the player first interacts.
export function makeAudio() {
  let ctx = null;
  let muted = false;
  const ensure = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type, gain, slideTo) => {
    const ac = ensure(); if (!ac || muted) return;
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  };
  const noise = (dur, gain, low) => {
    const ac = ensure(); if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low || 900;
    const g = ac.createGain(); g.gain.value = gain || 0.2;
    src.connect(f); f.connect(g); g.connect(ac.destination);
    src.start();
  };
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick() { tone(140, 0.12, 'triangle', 0.25, 60); noise(0.08, 0.1, 500); },
    pass() { tone(220, 0.07, 'triangle', 0.12, 160); },
    whistle(long) {
      tone(2200, long ? 0.7 : 0.28, 'square', 0.06);
      setTimeout(() => tone(2200, long ? 0.7 : 0.28, 'square', 0.06), long ? 0 : 320);
      if (long) setTimeout(() => tone(2200, 0.9, 'square', 0.06), 800);
    },
    cheer() { noise(1.6, 0.3, 1200); tone(392, 0.5, 'sine', 0.06, 523); },
    groan() { noise(0.9, 0.16, 500); },
  };
}
