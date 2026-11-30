// Tiny synth sound effects (no asset files needed)
let ctx = null, master = null;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, vol = 0.4, freq = 1200, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}

export const sfx = {
  cast: () => { noise(0.25, 0.25, 3000); tone(600, 0.25, 'sine', 0.15, -400); },
  splash: () => { noise(0.4, 0.5, 900); tone(300, 0.15, 'sine', 0.2, -200); },
  bite: () => { tone(880, 0.08, 'square', 0.25); tone(1320, 0.12, 'square', 0.25, 0, 0.09); },
  bell: () => { tone(1568, 0.6, 'triangle', 0.3); tone(2093, 0.5, 'triangle', 0.2, 0, 0.05); },
  click: () => tone(1800 + Math.random() * 300, 0.02, 'square', 0.08),
  snap: () => { tone(500, 0.3, 'sawtooth', 0.35, -450); noise(0.15, 0.3, 4000); },
  catch: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.3, 0, i * 0.08)); },
  legendary: () => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.3, 0, i * 0.1)); },
  cash: () => { tone(1319, 0.1, 'square', 0.15); tone(1760, 0.25, 'square', 0.15, 0, 0.08); },
  buy: () => { tone(660, 0.1, 'triangle', 0.3); tone(990, 0.2, 'triangle', 0.3, 0, 0.1); },
  error: () => tone(180, 0.25, 'sawtooth', 0.2),
  honk: () => { tone(330, 0.25, 'sawtooth', 0.25, -60); },
  squawk: () => { tone(1400, 0.2, 'sawtooth', 0.15, -900); },
  thud: () => { noise(0.2, 0.4, 300); },
};
