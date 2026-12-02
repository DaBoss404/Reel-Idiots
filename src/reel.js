// Reeling challenges: every stage of a fight is a random mini-challenge.
// Clear a challenge -> the fish comes closer. Fail -> lose a try (bigger fish give fewer tries).
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const ARROW = { w: '⬆', a: '⬅', s: '⬇', d: '➡' };
export const keyDir = (k) => ({ arrowup: 'w', arrowleft: 'a', arrowdown: 's', arrowright: 'd', w: 'w', a: 'a', s: 's', d: 'd' })[k];
const pct = (v) => (Math.max(0, Math.min(1, v)) * 100).toFixed(1) + '%';
const timer = (left, total) => `<div class="ch-timer"><div style="width:${pct(left / total)}"></div></div>`;

// k = difficulty 0 (easy) .. 1 (brutal), tm = time multiplier from your reel (higher = more time)
const MAKERS = {
  // A hook slides back and forth: click while it's inside the green zone
  timing(k, tm) {
    const need = k > 0.55 ? 2 : 1;
    const c = { title: 'Click when the hook is in the green!', p: 0, dir: 1, speed: (0.7 + 1.7 * k) / tm, w: 0.3 - 0.21 * k, z: rand(0.25, 0.75), hits: 0, T: 7 * tm, left: 7 * tm };
    c.update = (dt) => {
      c.p += c.dir * c.speed * dt;
      if (c.p > 1) { c.p = 1; c.dir = -1; } if (c.p < 0) { c.p = 0; c.dir = 1; }
      c.left -= dt; return c.left <= 0 ? 'fail' : null;
    };
    c.click = () => {
      if (Math.abs(c.p - c.z) <= c.w / 2) { c.hits++; c.z = rand(0.2, 0.8); c.speed *= 1.15; return c.hits >= need ? 'ok' : 'hit'; }
      return 'fail';
    };
    c.html = () => `<div class="ch-bar"><div class="ch-zone" style="left:${pct(c.z - c.w / 2)};width:${pct(c.w)}"></div><div class="ch-cursor" style="left:${pct(c.p)}">🪝</div></div>
      <div class="ch-sub">${c.hits}/${need} hits</div>${timer(c.left, c.T)}`;
    return c;
  },

  // Type the key sequence before time runs out
  keys(k, tm) {
    const n = 3 + Math.round(k * 4);
    const seq = Array.from({ length: n }, () => pick(['w', 'a', 's', 'd']));
    const T = (1.6 + n * (0.75 - 0.38 * k)) * tm;
    const c = { title: 'Type the combo! (WASD or arrow keys)', i: 0, seq, T, left: T };
    c.update = (dt) => { c.left -= dt; return c.left <= 0 ? 'fail' : null; };
    c.key = (key) => { const d = keyDir(key); if (!d) return null; if (d === seq[c.i]) { c.i++; return c.i >= n ? 'ok' : 'hit'; } return 'fail'; };
    c.html = () => `<div class="ch-keys">${seq.map((s, j) => `<span class="${j < c.i ? 'done' : j === c.i ? 'cur' : ''}">${ARROW[s]}</span>`).join('')}</div>${timer(c.left, c.T)}`;
    return c;
  },

  // Mash click / space to overpower the fish
  mash(k, tm) {
    const c = { title: 'MASH! Click or Space as fast as you can!', m: 0.3, grace: 0.6, T: 8 * tm, left: 8 * tm, drain: (0.28 + 0.6 * k) / tm, gain: 0.085 * (1 - 0.3 * k) };
    c.update = (dt) => {
      c.left -= dt;
      if (c.grace > 0) c.grace -= dt; else c.m -= c.drain * dt;
      if (c.m >= 1) return 'ok';
      if (c.m <= 0 || c.left <= 0) return 'fail';
      return null;
    };
    c.click = () => { c.m += c.gain; return c.m >= 1 ? 'ok' : 'hit'; };
    c.key = (key) => (key === ' ' ? c.click() : null);
    c.html = () => `<div class="ch-bar"><div class="ch-fill" style="width:${pct(c.m)}"></div><span>${Math.round(c.m * 100)}%</span></div>${timer(c.left, c.T)}`;
    return c;
  },

  // A ring closes in on the target: click when they line up
  ring(k, tm) {
    const need = k > 0.6 ? 2 : 1;
    const c = { title: 'Click when the ring hits the circle!', r: 1, dur: (1.7 - 0.9 * k) * tm, tol: 0.14 - 0.085 * k, target: 0.38, hits: 0 };
    c.update = (dt) => { c.r -= dt / c.dur; return c.r <= 0.05 ? 'fail' : null; };
    c.click = () => {
      if (Math.abs(c.r - c.target) <= c.tol) { c.hits++; c.r = 1; c.dur *= 0.85; return c.hits >= need ? 'ok' : 'hit'; }
      return 'fail';
    };
    c.html = () => `<div class="ch-ringbox"><div class="ch-target" style="width:${c.target * 100}px;height:${c.target * 100}px;border-width:${Math.max(3, c.tol * 100)}px"></div>
      <div class="ch-ring" style="width:${c.r * 100}px;height:${c.r * 100}px"></div></div><div class="ch-sub">${c.hits}/${need}</div>`;
    return c;
  },

  // Hold click to push the marker up, release to let it fall: keep it inside the moving zone
  zone(k, tm) {
    const c = { title: 'Hold click to keep the fish in the zone!', m: 0.5, v: 0, z: 0.5, half: 0.2 - 0.09 * k, zs: 0.4 + 1.0 * k, ph: rand(0, 6), prog: 0, T: 10 * tm, left: 10 * tm, need: 2.2 + k };
    c.update = (dt, game) => {
      c.left -= dt; c.ph += dt * c.zs;
      c.z = 0.5 + Math.sin(c.ph) * 0.3 + Math.sin(c.ph * 2.3) * 0.12;
      c.v += (game.mouseDown ? 2.6 : -2.6) * dt; c.v *= 0.96;
      c.m += c.v * dt;
      if (c.m < 0) { c.m = 0; c.v = 0; } if (c.m > 1) { c.m = 1; c.v = 0; }
      if (Math.abs(c.m - c.z) <= c.half) c.prog += dt; else c.prog = Math.max(0, c.prog - dt * 0.35);
      if (c.prog >= c.need) return 'ok';
      return c.left <= 0 ? 'fail' : null;
    };
    c.click = () => null;
    c.html = () => `<div class="ch-bar"><div class="ch-zone" style="left:${pct(c.z - c.half)};width:${pct(c.half * 2)}"></div><div class="ch-cursor" style="left:${pct(c.m)}">🐟</div></div>
      <div class="ch-bar small"><div class="ch-fill" style="width:${pct(c.prog / c.need)};background:#7dff9a"></div></div>${timer(c.left, c.T)}`;
    return c;
  },

  // The fish darts around: press the matching direction fast
  dash(k, tm) {
    const need = 3 + Math.round(k * 2);
    const win = (1.35 - 0.8 * k) * tm;
    const c = { title: 'The fish is darting! Press the matching direction!', n: 0, dir: pick(['w', 'a', 's', 'd']), win, left: win, gap: 0.4 };
    c.update = (dt) => {
      if (c.gap > 0) { c.gap -= dt; return null; }
      c.left -= dt; return c.left <= 0 ? 'fail' : null;
    };
    c.key = (key) => {
      const d = keyDir(key); if (!d || c.gap > 0) return null;
      if (d !== c.dir) return 'fail';
      c.n++; if (c.n >= need) return 'ok';
      let nd; do { nd = pick(['w', 'a', 's', 'd']); } while (nd === c.dir);
      c.dir = nd; c.left = c.win *= 0.93; c.gap = 0.18; return 'hit';
    };
    c.html = () => `<div class="ch-arrow ${c.gap > 0 ? 'wait' : ''}">${c.gap > 0 ? '…' : ARROW[c.dir]}</div><div class="ch-sub">${c.n}/${need}</div>${timer(c.left, c.win)}`;
    return c;
  },
};

export const CHALLENGE_TYPES = Object.keys(MAKERS);

export function makeChallenge(k, tm, prevType) {
  let type;
  do { type = pick(CHALLENGE_TYPES); } while (type === prevType && CHALLENGE_TYPES.length > 1);
  const c = MAKERS[type](Math.max(0, Math.min(1, k)), tm);
  c.type = type;
  c.click = c.click || (() => null);
  c.key = c.key || (() => null);
  return c;
}
