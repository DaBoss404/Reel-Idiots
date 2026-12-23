// Mobile / touch controls: left-thumb joystick, drag-to-look, and on-screen buttons.
import { initAudio } from './audio.js';

const PREF_KEY = 'reelidiots_mobile';
const $ = (id) => document.getElementById(id);

export function detectTouch() {
  return (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && matchMedia('(pointer: coarse)').matches;
}
export function mobilePref() {
  const q = new URLSearchParams(location.search).get('mobile');
  if (q === '1') return true;
  if (q === '0') return false;
  const v = localStorage.getItem(PREF_KEY);
  return v == null ? detectTouch() : v === '1';
}
export function setMobilePref(on) { try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch {} }

const BTN = (id, label, cls = '') => `<button id="${id}" class="tbtn ${cls}">${label}</button>`;

export class TouchControls {
  constructor(game) {
    this.g = game;
    this.joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
    this.look = new Map(); // touch id -> last x/y
    this.castTouch = null;

    document.body.classList.add('mobile');
    const el = document.createElement('div');
    el.id = 'touch';
    el.innerHTML = `
      <div id="tjoy"><div id="tknob"></div></div>
      <div id="tmenu">${BTN('t-bag', '🎒')}${BTN('t-dex', '📖')}${BTN('t-board', '🏆')}${BTN('t-show', '✨')}${BTN('t-chat', '💬')}</div>
      <div id="tright">
        ${BTN('t-use', '✋', 'use')}
        ${BTN('t-jump', '⬆️<small>Jump</small>', 'jump')}
        ${BTN('t-cast', '🎣<small>Cast</small>', 'cast')}
      </div>
      <div id="tpad">${BTN('t-w', '⬆️', 'pw')}${BTN('t-a', '⬅️', 'pa')}${BTN('t-s', '⬇️', 'ps')}${BTN('t-d', '➡️', 'pd')}</div>`;
    $('hud').appendChild(el);

    // ---- buttons (touchstart so they react instantly; preventDefault kills ghost clicks/zoom)
    const press = (id, down, up) => {
      const b = $(id);
      b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); initAudio(); b.classList.add('on'); down?.(e); }, { passive: false });
      const end = (e) => { e.preventDefault(); b.classList.remove('on'); up?.(e); };
      b.addEventListener('touchend', end, { passive: false });
      b.addEventListener('touchcancel', end, { passive: false });
      // mouse fallback (desktop testing with ?mobile=1)
      b.addEventListener('mousedown', (e) => { e.stopPropagation(); initAudio(); down?.(e); });
      b.addEventListener('mouseup', (e) => { e.stopPropagation(); up?.(e); });
    };
    press('t-cast', () => this.castDown(), () => this.castUp());
    press('t-jump', () => { game.keys[' '] = true; }, () => { game.keys[' '] = false; });
    press('t-use', () => game.handleKey('e'));
    press('t-bag', () => game.handleKey('i'));
    press('t-dex', () => game.handleKey('j'));
    press('t-board', () => game.ui.toggle('board'));
    press('t-show', () => game.handleKey('f'));
    press('t-chat', () => game.ui.openChat());
    for (const d of ['w', 'a', 's', 'd']) press(`t-${d}`, () => { if (game.cast.s === 'reel') game.reelInput('key', d); });

    // ---- joystick + look on the canvas
    const c = game.canvas;
    c.addEventListener('touchstart', (e) => this.onStart(e), { passive: false });
    c.addEventListener('touchmove', (e) => this.onMove(e), { passive: false });
    c.addEventListener('touchend', (e) => this.onEnd(e), { passive: false });
    c.addEventListener('touchcancel', (e) => this.onEnd(e), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  castDown() {
    const g = this.g;
    if (g.ui.menuOpen() || g.ui.chatFocused() || g.mouseDown) return;
    g.mouseDown = true;
    g.onPress();
  }
  castUp() {
    const g = this.g;
    if (!g.mouseDown) return;
    g.mouseDown = false;
    g.onRelease();
  }

  onStart(e) {
    e.preventDefault();
    initAudio();
    const g = this.g;
    for (const t of e.changedTouches) {
      // while reeling, a tap anywhere on the screen counts as a click (big target for timing challenges)
      if (g.cast.s === 'reel' && this.castTouch == null) { this.castTouch = t.identifier; this.castDown(); continue; }
      if (t.clientX < window.innerWidth * 0.42 && this.joy.id == null) {
        this.joy.id = t.identifier; this.joy.ox = t.clientX; this.joy.oy = t.clientY;
        const j = $('tjoy');
        j.style.left = `${t.clientX - 60}px`; j.style.top = `${t.clientY - 60}px`; j.style.bottom = 'auto';
        j.classList.add('on');
      } else {
        this.look.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    }
  }
  onMove(e) {
    e.preventDefault();
    const g = this.g;
    for (const t of e.changedTouches) {
      if (t.identifier === this.joy.id) {
        let dx = t.clientX - this.joy.ox, dy = t.clientY - this.joy.oy;
        const d = Math.hypot(dx, dy), max = 55;
        if (d > max) { dx *= max / d; dy *= max / d; }
        this.joy.x = dx / max; this.joy.y = dy / max;
        $('tknob').style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (this.look.has(t.identifier)) {
        const p = this.look.get(t.identifier);
        if (!g.ui.menuOpen() && !g.eaten) {
          g.yaw -= (t.clientX - p.x) * 0.006;
          g.pitch = Math.max(-1.45, Math.min(1.45, g.pitch - (t.clientY - p.y) * 0.006));
        }
        p.x = t.clientX; p.y = t.clientY;
      }
    }
  }
  onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this.castTouch) { this.castTouch = null; this.castUp(); }
      if (t.identifier === this.joy.id) {
        this.joy.id = null; this.joy.x = this.joy.y = 0;
        $('tknob').style.transform = '';
        const j = $('tjoy'); j.style.left = ''; j.style.top = ''; j.style.bottom = ''; j.classList.remove('on');
      }
      this.look.delete(t.identifier);
    }
  }

  // called every frame: show/hide context buttons
  update() {
    const g = this.g;
    const reel = g.cast.s === 'reel';
    const ch = reel && g.cast.ch;
    const needPad = !!ch && (ch.type === 'keys' || ch.type === 'dash');
    const it = !g.ui.menuOpen() && !g.pendingCatch && g.nearInteract();
    this.vis('tpad', needPad);
    this.vis('tjoy', !reel);
    this.vis('tmenu', !reel && !g.pendingCatch);
    this.vis('t-use', !!it);
    if (it) { const b = $('t-use'); if (b._l !== it.label) { b._l = it.label; b.innerHTML = `✋<small>${it.label}</small>`; } }
    this.vis('t-jump', !reel);
    const lbl = { idle: 'Cast', charge: 'Release!', fly: '…', water: 'Reel in', bite: 'HOOK!', reel: 'Reel' }[g.cast.s] || 'Cast';
    const cb = $('t-cast');
    if (cb._l !== lbl) { cb._l = lbl; cb.innerHTML = `🎣<small>${lbl}</small>`; cb.classList.toggle('hot', lbl === 'HOOK!'); }
    // the joystick should stop pushing if a menu opens
    if (g.ui.menuOpen() && this.joy.id == null) this.joy.x = this.joy.y = 0;
  }
  vis(id, on) { const e = $(id); if (e._v !== on) { e._v = on; e.style.display = on ? '' : 'none'; } }
}
