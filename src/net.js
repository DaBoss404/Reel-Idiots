// Networking: peer-to-peer via PeerJS. The host's browser is the authority for
// the shared world (team wallet, unlocked islands, fish in the water, fishdex,
// leaderboard). Everyone else connects straight to the host with a room code.
import Peer from 'peerjs';
import { FISH, FISH_BY_ID, ISLANDS, ISLAND_BY_ID, RARITIES, dexKey, fmtMoney, fmtKg, VARIANTS } from './data.js';
import { terrainHeight } from './world.js';

export const PREFIX = 'reel-idiots-v1-';
const SAVE_KEY = 'reelidiots_world_v1';
const MAX_PLAYERS = 4;

function peerOpts() {
  const q = new URLSearchParams(location.search);
  if (q.get('peerhost')) return { host: q.get('peerhost'), port: +q.get('peerport') || 9000, path: q.get('peerpath') || '/', secure: q.get('peersecure') === '1', debug: 1 };
  return { debug: 1 };
}

export function randomCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

export class Net {
  constructor() {
    this.isHost = false;
    this.conns = new Map();
    this.onMessage = () => {};
    this.onDisconnect = () => {};
    this.myId = null;
    this.online = false;
  }

  // ------------------------------- host -------------------------------
  async startHost(profile, solo = false) {
    this.isHost = true;
    this.myId = 'host';
    this.hw = new HostWorld(this);
    if (!solo) {
      for (let attempt = 0; attempt < 3 && !this.online; attempt++) {
        const code = randomCode();
        try {
          await new Promise((res, rej) => {
            const peer = new Peer(PREFIX + code, peerOpts());
            const to = setTimeout(() => { rej(new Error('Timed out reaching the matchmaking server')); peer.destroy(); }, 9000);
            peer.on('open', () => { clearTimeout(to); this.peer = peer; res(); });
            peer.on('error', (e) => { clearTimeout(to); rej(e); });
          });
          this.code = code;
          this.online = true;
          this.peer.on('connection', (c) => this.acceptConn(c));
          this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch {} });
        } catch (e) {
          this.onlineError = e.type === 'unavailable-id' ? 'Code taken' : (e.message || String(e));
          if (e.type !== 'unavailable-id') break;
        }
      }
    }
    // Defer so the game can attach its handler first
    setTimeout(() => this.hw.addPlayer('host', profile), 0);
    // Simulate the shared world on a timer (keeps running even if the host's tab is in the background)
    let last = performance.now();
    this.simTimer = setInterval(() => {
      const now = performance.now();
      let dt = Math.min(2, (now - last) / 1000);
      last = now;
      while (dt > 0) { const step = Math.min(0.1, dt); this.hw.update(step); dt -= step; }
    }, 50);
  }

  acceptConn(c) {
    c.on('data', (d) => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'hello') {
        if (Object.keys(this.hw.players).length >= MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); return; }
        this.conns.set(c.peer, c);
        this.hw.addPlayer(c.peer, d.profile || {});
        return;
      }
      if (this.conns.has(c.peer)) this.hw.handle(c.peer, d);
    });
    const drop = () => { if (this.conns.delete(c.peer)) this.hw.removePlayer(c.peer); };
    c.on('close', drop);
    c.on('error', drop);
  }

  // ------------------------------ client ------------------------------
  join(code, profile) {
    code = code.trim().toUpperCase();
    return new Promise((res, rej) => {
      const peer = new Peer(peerOpts());
      this.peer = peer;
      let done = false;
      const fail = (msg) => { if (!done) { done = true; rej(new Error(msg)); try { peer.destroy(); } catch {} } };
      const to = setTimeout(() => fail('Could not reach that room (timed out).'), 12000);
      peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? `No room found with code ${code}.` : (e.message || 'Connection error')));
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true });
        this.conn = conn;
        conn.on('open', () => conn.send({ t: 'hello', profile }));
        conn.on('data', (d) => {
          if (d.t === 'full') { clearTimeout(to); fail('That room is full (4 players max).'); return; }
          if (d.t === 'welcome' && !done) { done = true; clearTimeout(to); this.myId = d.id; this.online = true; this.code = code; res(d); }
          this.onMessage(d);
        });
        conn.on('close', () => { if (done) this.onDisconnect('The host left the game.'); });
        conn.on('error', () => fail('Connection error'));
      });
    });
  }

  // ------------------------------ sending ------------------------------
  toHost(msg) {
    if (this.isHost) this.hw.handle('host', msg);
    else if (this.conn && this.conn.open) this.conn.send(msg);
  }
  sendTo(id, msg) {
    if (id === 'host') this.onMessage(msg);
    else { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  }
  broadcast(msg, except) {
    for (const [id, c] of this.conns) if (id !== except && c.open) c.send(msg);
    if (except !== 'host') this.onMessage(msg);
  }
  playerCount() { return this.isHost ? Object.keys(this.hw.players).length : null; }
}

// ===========================================================================
// HostWorld — authoritative shared simulation that runs on the host only
// ===========================================================================
const FISH_PER_ISLAND = { starter: 26, frost: 24, rocky: 24, deep: 20 };
const rand = (a, b) => a + Math.random() * (b - a);

function luckMult(sp, luck, rare) {
  const rank = RARITIES[sp.rarity].rank;
  if (sp.rarity === 'junk') return Math.max(0.15, 1 - luck * 0.5 - rare * 0.5);
  return 1 + (luck * 0.8 + rare) * (rank - 1) * 0.7;
}

class HostWorld {
  constructor(net) {
    this.net = net;
    this.players = {};
    this.w = { money: 50, unlocked: ['starter'], dex: {}, board: {} };
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && typeof s.money === 'number') this.w = { ...this.w, ...s }; } catch {}
    this.fish = [];
    this.nextId = 1;
    this.respawn = [];
    this.fishTick = 0;
    this.dirty = false;
    this.saveTimer = 0;
    for (const isl of ISLANDS) for (let i = 0; i < FISH_PER_ISLAND[isl.id]; i++) this.spawnFish(isl.id);
  }

  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.w)); } catch {} }
  feed(text, color = '#fff') { this.net.broadcast({ t: 'feed', text, color }); }
  board(id) {
    const p = this.players[id]; if (!p) return null;
    const k = p.name;
    if (!this.w.board[k]) this.w.board[k] = { name: p.name, color: p.color, caught: 0, earned: 0, biggest: null, best: null };
    this.w.board[k].color = p.color;
    return this.w.board[k];
  }

  addPlayer(id, profile) {
    const name = String(profile.name || 'Fisher').slice(0, 14);
    this.players[id] = { id, name, color: profile.color || '#ff6b6b', s: null, fid: null, wait: 3, lastCast: 'idle' };
    this.board(id);
    const players = {};
    for (const [pid, p] of Object.entries(this.players)) players[pid] = { name: p.name, color: p.color, s: p.s };
    this.net.sendTo(id, { t: 'welcome', id, w: this.w, players, code: this.net.code });
    this.net.broadcast({ t: 'join', id, name, color: this.players[id].color }, id);
    this.feed(`${name} washed up on the island!`, '#8fe3ff');
    this.dirty = true;
  }

  removePlayer(id) {
    const p = this.players[id];
    if (!p) return;
    this.releaseFish(p);
    delete this.players[id];
    this.net.broadcast({ t: 'leave', id });
    this.feed(`${p.name} paddled away.`, '#aaa');
  }

  handle(id, m) {
    const p = this.players[id];
    if (!p) return;
    switch (m.t) {
      case 'p': {
        p.s = m.s;
        this.net.broadcast({ t: 'p', id, s: m.s }, id);
        const cs = m.s.c ? m.s.c.s : 'idle';
        if (cs === 'water' && p.lastCast !== 'water' && p.lastCast !== 'bite') p.wait = rand(2.5, 8) / (m.s.c.bite || 1);
        if (cs !== 'water' && cs !== 'bite' && p.fid) this.releaseFish(p);
        p.lastCast = cs;
        break;
      }
      case 'hooked': {
        const f = this.fish.find((x) => x.id === m.fid);
        if (f) { this.fish.splice(this.fish.indexOf(f), 1); this.respawn.push({ isl: f.isl, t: rand(5, 12) }); }
        p.fid = null;
        break;
      }
      case 'missed': {
        this.releaseFish(p);
        p.wait = rand(2, 5) / ((p.s && p.s.c && p.s.c.bite) || 1);
        break;
      }
      case 'spend': {
        const amt = Math.max(0, Math.floor(m.amt));
        const ok = this.w.money >= amt;
        if (ok) { this.w.money -= amt; this.dirty = true; }
        this.net.sendTo(id, { t: 'spent', rid: m.rid, ok });
        if (ok && m.why) this.feed(`${p.name} bought ${m.why}! (${fmtMoney(amt)})`, '#ffd36b');
        break;
      }
      case 'earn': {
        const amt = Math.max(0, Math.floor(m.amt));
        this.w.money += amt;
        const b = this.board(id); b.earned += amt;
        this.dirty = true;
        if (m.why) this.feed(`${p.name} ${m.why} (+${fmtMoney(amt)})`, '#7dff9a');
        break;
      }
      case 'unlock': {
        const isl = ISLAND_BY_ID[m.isl];
        if (!isl || this.w.unlocked.includes(isl.id)) break;
        if (this.w.money >= isl.cost) {
          this.w.money -= isl.cost;
          this.w.unlocked.push(isl.id);
          this.dirty = true;
          this.feed(`🎉 ${p.name} unlocked ${isl.name} for the whole team!`, '#ffb23f');
          this.net.broadcast({ t: 'unlocked', isl: isl.id, by: p.name });
        } else this.net.sendTo(id, { t: 'feed', text: `Team needs ${fmtMoney(isl.cost)} to unlock ${isl.name}.`, color: '#ff8a8a' });
        break;
      }
      case 'catch': {
        const sp = FISH_BY_ID[m.sp]; if (!sp) break;
        const k = dexKey(sp);
        const d = this.w.dex[k] || (this.w.dex[k] = { by: p.name, best: 0, count: 0, variants: [] });
        const isNew = d.count === 0;
        d.count++; d.best = Math.max(d.best, m.kg);
        if (m.variant !== 'normal' && !d.variants.includes(m.variant)) d.variants.push(m.variant);
        const b = this.board(id);
        b.caught++;
        if (!b.biggest || m.kg > b.biggest.kg) b.biggest = { sp: m.sp, kg: m.kg, variant: m.variant };
        if (!b.best || m.value > b.best.value) b.best = { sp: m.sp, kg: m.kg, value: m.value, variant: m.variant };
        this.dirty = true;
        const vname = VARIANTS[m.variant].name;
        const rc = RARITIES[sp.rarity];
        if (isNew) this.feed(`📖 New species discovered by ${p.name}: ${sp.name}!`, '#ffe27a');
        if (sp.rarity === 'mythic' || sp.rarity === 'legendary' || sp.rarity === 'epic' || m.variant !== 'normal' || isNew)
          this.feed(`${p.name} caught a ${fmtKg(m.kg)} ${vname ? vname + ' ' : ''}${sp.name}!`, m.variant === 'golden' ? '#ffd23f' : rc.color);
        break;
      }
      case 'chat': {
        const text = String(m.text || '').slice(0, 120);
        if (text) this.net.broadcast({ t: 'chat', name: p.name, color: p.color, text });
        break;
      }
      case 'eaten': {
        const sp = FISH_BY_ID[m.sp];
        const lost = this.w.money;
        this.w.money = 0;
        this.dirty = true;
        this.feed(`🦈 ${p.name} swam out too far and got EATEN by the ${sp ? sp.name : 'something'}! The team lost ${fmtMoney(lost)}${m.fish ? ` and ${p.name} lost ${m.fish} fish` : ''}.`, '#ff6b6b');
        break;
      }
      case 'cheatIslands': {
        for (const isl of ISLANDS) if (!this.w.unlocked.includes(isl.id)) this.w.unlocked.push(isl.id);
        this.dirty = true;
        break;
      }
      case 'showoff': {
        const sp = FISH_BY_ID[m.sp]; if (!sp) break;
        this.feed(`${p.name} is showing off a ${fmtKg(m.kg)} ${VARIANTS[m.variant].name} ${sp.name} worth ${fmtMoney(m.value)}!`, '#ff9ae0');
        break;
      }
    }
  }

  releaseFish(p) {
    if (!p.fid) return;
    const f = this.fish.find((x) => x.id === p.fid);
    if (f) { f.st = 'f'; f.tm = 2.5; f.tgt = null; }
    p.fid = null;
  }

  waterPoint(islId, near = null, radius = 0) {
    const def = ISLAND_BY_ID[islId];
    for (let i = 0; i < 30; i++) {
      let lx, lz;
      if (near) { const a = Math.random() * Math.PI * 2, r = radius * (0.5 + Math.random() * 0.5); lx = near[0] - def.origin[0] + Math.cos(a) * r; lz = near[1] - def.origin[1] + Math.sin(a) * r; }
      else { const a = Math.random() * Math.PI * 2, r = def.radius * (def.land === 'deep' ? rand(0.9, 2.0) : rand(1.06, 1.9)); lx = Math.cos(a) * r; lz = Math.sin(a) * r; }
      if (Math.hypot(lx, lz) > def.radius * 2.3) continue;
      if (terrainHeight(def, lx, lz) < -1.6) return [lx + def.origin[0], lz + def.origin[1]];
    }
    return null;
  }

  pickSpecies(islId, luck = 0, rare = 0) {
    const pool = FISH.filter((f) => f.island === islId);
    let tot = 0;
    const ws = pool.map((f) => { const w = RARITIES[f.rarity].spawn * luckMult(f, luck, rare); tot += w; return w; });
    let r = Math.random() * tot;
    for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
    return pool[0];
  }

  spawnFish(islId, sp = null, at = null) {
    sp = sp || this.pickSpecies(islId);
    const pt = at || this.waterPoint(islId);
    if (!pt) return null;
    const f = { id: this.nextId++, isl: islId, sp: sp.id, x: pt[0], z: pt[1], a: Math.random() * 6.28, tx: pt[0], tz: pt[1], st: 'w', tm: 0, tgt: null,
      spd: sp.rarity === 'junk' ? 0.35 : sp.mythic ? 0.8 : sp.shape === 'chonk' ? 0.9 : 1.3 };
    this.fish.push(f);
    return f;
  }

  update(dt) {
    // respawns
    for (const r of this.respawn) r.t -= dt;
    while (this.respawn.length && this.respawn[0].t <= 0) this.spawnFish(this.respawn.shift().isl);

    // bite scheduling
    for (const p of Object.values(this.players)) {
      const c = p.s && p.s.c;
      if (!c || c.s !== 'water' || p.fid) continue;
      p.wait -= dt;
      if (p.wait > 0) continue;
      const bx = c.x, bz = c.z;
      const R = 20 + (c.rare || 0) * 10;
      const near = this.fish.filter((f) => f.isl === c.isl && f.st === 'w' && Math.hypot(f.x - bx, f.z - bz) < R);
      let chosen = null;
      if (near.length) {
        let tot = 0;
        const ws = near.map((f) => { const w = luckMult(FISH_BY_ID[f.sp], c.luck || 0, c.rare || 0); tot += w; return w; });
        let r = Math.random() * tot;
        for (let i = 0; i < near.length; i++) { r -= ws[i]; if (r <= 0) { chosen = near[i]; break; } }
        chosen = chosen || near[0];
      }
      // Occasionally a fish "from the deep" comes up instead (keeps bites flowing)
      if (!chosen || Math.random() < 0.25) {
        const pt = this.waterPoint(c.isl, [bx, bz], 14);
        if (pt) {
          const nf = this.spawnFish(c.isl, this.pickSpecies(c.isl, c.luck || 0, c.rare || 0), pt);
          if (nf) chosen = nf;
        }
      }
      if (!chosen) { p.wait = 2; continue; }
      chosen.st = 'a'; chosen.tgt = p.id; chosen.tm = 14;
      p.fid = chosen.id;
    }

    // fish movement
    const extra = this.fish.length - ISLANDS.reduce((s, i) => s + FISH_PER_ISLAND[i.id], 0);
    for (const f of this.fish) {
      let tx = f.tx, tz = f.tz, spd = f.spd;
      if (f.st === 'a' || f.st === 'n') {
        const p = this.players[f.tgt];
        const c = p && p.s && p.s.c;
        if (!c || (c.s !== 'water' && c.s !== 'bite')) { f.st = 'f'; f.tm = 2.5; continue; }
        tx = c.x; tz = c.z;
        const d = Math.hypot(tx - f.x, tz - f.z);
        if (f.st === 'a') {
          spd = 2.4;
          f.tm -= dt;
          if (d < 0.7) { f.st = 'n'; f.tm = 6; this.net.sendTo(f.tgt, { t: 'bite', fid: f.id, sp: f.sp }); }
          else if (f.tm < 0) { f.x = tx - Math.cos(f.a) * 0.6; f.z = tz - Math.sin(f.a) * 0.6; }
        } else {
          spd = 0;
          f.x += (tx - Math.cos(f.a) * 0.45 - f.x) * Math.min(1, dt * 5);
          f.z += (tz - Math.sin(f.a) * 0.45 - f.z) * Math.min(1, dt * 5);
          f.tm -= dt;
          if (f.tm < 0) { if (p) p.fid = null; f.st = 'f'; f.tm = 2.5; }
        }
      } else if (f.st === 'f') {
        spd = 3.5; f.tm -= dt;
        tx = f.x + Math.cos(f.a) * 5; tz = f.z + Math.sin(f.a) * 5;
        if (f.tm < 0) { f.st = 'w'; f.tx = f.x; f.tz = f.z; }
      } else {
        if (Math.hypot(f.tx - f.x, f.tz - f.z) < 1 || Math.random() < dt * 0.05) {
          const pt = this.waterPoint(f.isl, [f.x, f.z], 14) || this.waterPoint(f.isl);
          if (pt) { f.tx = pt[0]; f.tz = pt[1]; }
        }
        tx = f.tx; tz = f.tz;
      }
      if (spd > 0) {
        const want = Math.atan2(tz - f.z, tx - f.x);
        let da = want - f.a; da = Math.atan2(Math.sin(da), Math.cos(da));
        f.a += Math.max(-dt * 2.5, Math.min(dt * 2.5, da));
        const nx = f.x + Math.cos(f.a) * spd * dt, nz = f.z + Math.sin(f.a) * spd * dt;
        const def = ISLAND_BY_ID[f.isl];
        if (f.st !== 'w' || terrainHeight(def, nx - def.origin[0], nz - def.origin[1]) < -1.3) { f.x = nx; f.z = nz; }
        else { f.tx = f.x; f.tz = f.z; f.a += Math.PI * 0.5; }
      }
    }
    // cull extra wandering fish that came "from the deep"
    if (extra > 0) {
      for (let i = this.fish.length - 1, n = extra; i >= 0 && n > 0; i--) {
        const f = this.fish[i];
        if (f.st === 'w' && !Object.values(this.players).some((p) => p.s && Math.hypot(p.s.x - f.x, p.s.z - f.z) < 30)) { this.fish.splice(i, 1); n--; }
      }
    }

    this.fishTick += dt;
    if (this.fishTick > 0.125) {
      this.fishTick = 0;
      const isl = ISLANDS.map((i) => i.id);
      const spIdx = (id) => FISH.findIndex((x) => x.id === id);
      this.net.broadcast({ t: 'fish', f: this.fish.map((f) => [f.id, isl.indexOf(f.isl), spIdx(f.sp), +f.x.toFixed(2), +f.z.toFixed(2), +f.a.toFixed(2), f.st]) });
    }
    if (this.dirty) { this.dirty = false; this.net.broadcast({ t: 'world', w: this.w }); this.save(); }
  }
}
