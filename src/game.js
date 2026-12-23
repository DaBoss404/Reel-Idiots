// Core client game: rendering, movement, fishing, reeling, players
import * as THREE from 'three';
import { FISH, FISH_BY_ID, ISLANDS, ISLAND_BY_ID, GEAR, GEAR_BY_ID, RARITIES, VARIANTS, fishValue, fishLength, petIncome, PET_INCOME_INTERVAL, fmtMoney, fmtKg } from './data.js';
import { World } from './world.js';
import { buildFish, animateFish, buildPlayer, nameTag, toon, mesh, SPH, CYL } from './models.js';
import { sfx, initAudio } from './audio.js';
import { UI } from './ui.js';
import { makeChallenge } from './reel.js';
import { TouchControls, mobilePref } from './touch.js';

const PROFILE_KEY = 'reelidiots_profile_v1';
const EYE = 1.6;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const $ = (id) => document.getElementById(id);

export function loadProfile() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)); } catch {}
  const base = { name: '', color: '#ff6b6b', owned: { twig: 1, rusty: 1, bread: 1, plain: 1, bucket: 1 }, eq: { rod: 'twig', reel: 'rusty', bait: 'bread', lure: 'plain', storage: 'bucket' }, inv: [], pets: [], uid: 1 };
  if (!p) return base;
  return { ...base, ...p, owned: { ...base.owned, ...p.owned }, eq: { ...base.eq, ...p.eq } };
}

export class Game {
  constructor(net, welcome, profile) {
    this.net = net;
    this.profile = profile;
    this.myId = welcome.id;
    this.w = welcome.w;
    this.code = welcome.code || net.code;
    this.remotes = new Map();
    this.fishViews = new Map();
    this.keys = {};
    this.mouseDown = false;
    this.t = 0;
    this.sendT = 0;
    this.petT = 0;
    this.cast = { s: 'idle' };
    this.pendingCatch = null;
    this.showT = 0;
    this.show = null;
    this.reqId = 1;
    this.pending = new Map();
    this.mobile = mobilePref();
    this.ui = new UI(this);

    this.initRenderer();
    this.world = new World(this.scene);
    this.initPlayer();
    this.initInput();
    if (this.mobile) this.touch = new TouchControls(this);
    for (const [id, p] of Object.entries(welcome.players)) if (id !== this.myId) this.addRemote(id, p.name, p.color, p.s);

    net.onMessage = (m) => this.onMessage(m);
    net.onDisconnect = (why) => this.ui.fatal(why);
    this.updateRodColor();
    this.ui.refreshAll();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    // Send our state on a timer so friends still see us if this tab is in the background
    setInterval(() => this.sendState(), 66);
    window.__game = this;
  }

  // ------------------------------------------------------------------ setup
  initRenderer() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(mobilePref() ? 1.5 : 2, window.devicePixelRatio));
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    $('game').appendChild(r.domElement);
    this.canvas = r.domElement;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#bfe8ff', 40, 240);
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 700);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#6a8a5a', 1.3);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff3d6', 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobilePref() ? 1024 : 2048, mobilePref() ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
    sun.shadow.bias = -0.0008;
    this.scene.add(sun, sun.target);
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      r.setSize(window.innerWidth, window.innerHeight);
    });

    // first-person rod
    const vm = this.viewRod = new THREE.Group();
    vm.position.set(0.3, -0.36, -0.5);
    const rodPivot = this.rodPivot = new THREE.Group();
    rodPivot.rotation.x = -0.8;
    vm.add(rodPivot);
    this.rodMesh = mesh(CYL, toon('#8a5a2b'), [0, 0.7, 0], [0.008, 1.4, 0.008]);
    rodPivot.add(mesh(CYL, toon('#d9b38c'), [0, 0.05, 0], [0.016, 0.25, 0.016]));
    rodPivot.add(this.rodMesh);
    rodPivot.add(mesh(CYL, toon('#555'), [0.03, 0.12, 0], [0.04, 0.04, 0.04], [0, 0, Math.PI / 2]));
    this.reelHandle = mesh(CYL, toon('#ddd'), [0.06, 0.12, 0.03], [0.006, 0.06, 0.006]);
    rodPivot.add(this.reelHandle);
    this.rodTip = new THREE.Object3D(); this.rodTip.position.set(0, 1.4, 0); rodPivot.add(this.rodTip);
    vm.traverse((o) => { o.castShadow = false; });
    this.camera.add(vm);

    // held fish (catch card / show-off)
    this.heldFish = new THREE.Group();
    this.heldFish.position.set(-0.45, -0.05, -1.4);
    this.camera.add(this.heldFish);

    // bobber + line
    this.bobber = this.makeBobber();
    this.scene.add(this.bobber);
    this.line = this.makeLine();
    this.scene.add(this.line);
    this.hookedView = null;

    // splash ring pool
    this.rings = [];
    // snow
    const n = 1500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 60;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.12, transparent: true, opacity: 0.85 }));
    this.snow.visible = false;
    this.scene.add(this.snow);
  }

  makeBobber() {
    const g = new THREE.Group();
    g.add(mesh(SPH, toon('#ff3b3b'), [0, 0.06, 0], [0.12, 0.1, 0.12]));
    g.add(mesh(SPH, toon('#ffffff'), [0, -0.03, 0], [0.12, 0.07, 0.12]));
    g.add(mesh(CYL, toon('#222'), [0, 0.2, 0], [0.012, 0.15, 0.012]));
    g.visible = false;
    return g;
  }
  makeLine() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
    l.frustumCulled = false; l.visible = false;
    return l;
  }
  setLine(line, a, b, slack) {
    const arr = line.geometry.attributes.position.array;
    const mid = a.clone().lerp(b, 0.5); mid.y -= slack;
    for (let i = 0; i < 24; i++) {
      const t = i / 23, u = 1 - t;
      arr[i * 3] = u * u * a.x + 2 * u * t * mid.x + t * t * b.x;
      arr[i * 3 + 1] = u * u * a.y + 2 * u * t * mid.y + t * t * b.y;
      arr[i * 3 + 2] = u * u * a.z + 2 * u * t * mid.z + t * t * b.z;
    }
    line.geometry.attributes.position.needsUpdate = true;
  }

  initPlayer() {
    const I = this.world.islands.starter;
    const [x, y, z, yaw] = I.spawn;
    this.pos = new THREE.Vector3(x + I.def.origin[0] + rand(-3, 3), y, z + I.def.origin[1] + rand(-3, 3));
    this.vel = new THREE.Vector3();
    this.yaw = yaw; this.pitch = -0.05;
    this.onGround = false;
    this.setIsland(I);
  }

  setIsland(I) {
    this.island = I;
    const d = I.def;
    this.scene.background = new THREE.Color(d.sky);
    this.scene.fog.color.set(d.fog);
    this.scene.fog.far = d.land === 'deep' ? 170 : 240;
    this.hemi.intensity = d.land === 'deep' ? 0.9 : 1.3;
    this.snow.visible = d.land === 'snow';
    for (const v of this.fishViews.values()) this.scene.remove(v.g);
    this.fishViews.clear();
    this.ui.setIsland(d);
  }

  travel(islId) {
    const I = this.world.islands[islId];
    if (!I || !this.w.unlocked.includes(islId)) return;
    this.resetCast();
    this.ui.fade(() => {
      const [x, y, z, yaw] = I.spawn;
      this.pos.set(x + I.def.origin[0] + rand(-3, 3), y + 1, z + I.def.origin[1] + rand(-3, 3));
      this.vel.set(0, 0, 0);
      this.yaw = yaw;
      this.setIsland(I);
      this.ui.toast(`Welcome to ${I.def.name}!`);
    });
  }

  // ------------------------------------------------------------------ input
  initInput() {
    const c = this.canvas;
    if (this.mobile) c.requestPointerLock = () => {};
    c.addEventListener('click', () => { initAudio(); if (!this.ui.menuOpen() && !this.locked()) c.requestPointerLock?.(); });
    document.addEventListener('pointerlockchange', () => this.ui.lockChanged(this.locked()));
    document.addEventListener('mousemove', (e) => {
      if (!this.locked()) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * 0.0022));
    });
    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !this.locked()) return;
      this.mouseDown = true;
      this.onPress();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      const was = this.mouseDown;
      this.mouseDown = false;
      if (was) this.onRelease();
    });
    window.addEventListener('keydown', (e) => {
      if (this.ui.chatFocused()) return;
      const k = e.key.toLowerCase();
      if (k === 'tab') { e.preventDefault(); this.ui.toggle('board'); return; }
      this.keys[k] = true;
      initAudio();
      if (e.repeat) return;
      if (this.cast.s === 'reel' && k === ' ') e.preventDefault();
      if (k === 't' || k === 'enter') e.preventDefault();
      this.handleKey(k);
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseDown = false; });
  }
  handleKey(k) {
    if (this.cast.s === 'reel') { this.reelInput('key', k); return; }
    if (this.pendingCatch) {
      if (k === 'e') return this.resolveCatch('keep');
      if (k === 'q') return this.resolveCatch('release');
      if (k === 'g') return this.resolveCatch('pet');
    }
    if (k === 'e') { const it = this.nearInteract(); if (it) this.ui.open(it.type); }
    else if (k === 'i') this.ui.toggle('inv');
    else if (k === 'j') this.ui.toggle('dex');
    else if (k === 'f') this.showOff();
    else if (k === 't' || k === 'enter') this.ui.openChat();
    else if (k === 'escape') this.ui.closeAll();
    if (/^[0-9]$/.test(k)) {
      this.codeBuf = ((this.codeBuf || '') + k).slice(-4);
      if (this.codeBuf === '2012') this.openCheats();
    }
  }
  openCheats() { this.codeBuf = ''; sfx.legendary(); this.ui.open('cheats'); }
  locked() { return this.mobile || document.pointerLockElement === this.canvas || window.__nolock; }

  // ------------------------------------------------------------------ gear
  gear(cat) { return GEAR_BY_ID[this.profile.eq[cat]]; }
  has(id) { return !!this.profile.owned[id]; }
  storageMax() { return this.gear('storage').slots; }
  petMax() { return this.has('petbowl') ? 10 : 4; }
  saveProfile() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile)); } catch {} }
  luck() { return this.gear('lure').luck + this.gear('bait').rare * 0.3; }

  request(amt, why) {
    return new Promise((res) => {
      const rid = this.reqId++;
      this.pending.set(rid, res);
      this.net.toHost({ t: 'spend', rid, amt, why });
      setTimeout(() => { if (this.pending.has(rid)) { this.pending.delete(rid); res(false); } }, 6000);
    });
  }
  earn(amt, why) { if (amt > 0) this.net.toHost({ t: 'earn', amt, why }); }

  async buy(id) {
    const it = GEAR_BY_ID[id];
    if (!it || this.has(id)) return;
    if (this.w.money < it.price) { sfx.error(); this.ui.toast(`The team wallet needs ${fmtMoney(it.price)}`); return; }
    const ok = await this.request(it.price, it.name);
    if (!ok) { sfx.error(); this.ui.toast('Not enough money in the team wallet!'); return; }
    this.profile.owned[id] = 1;
    if (!GEAR[it.cat].toggles) this.profile.eq[it.cat] = id;
    this.saveProfile();
    this.updateRodColor();
    sfx.buy();
    this.ui.toast(`Bought ${it.name}!`);
    this.ui.refreshAll();
  }
  updateRodColor() { this.rodMesh.material = toon(this.gear('rod').color); }
  equip(id) {
    const it = GEAR_BY_ID[id];
    if (!this.has(id) || GEAR[it.cat].toggles) return;
    this.profile.eq[it.cat] = id;
    this.saveProfile();
    this.updateRodColor();
    this.ui.refreshAll();
  }

  sell(uids, bird) {
    const { BIRDS } = this.ui;
    let total = 0, n = 0;
    for (const uid of uids) {
      const i = this.profile.inv.findIndex((f) => f.uid === uid);
      if (i < 0) continue;
      const f = this.profile.inv[i];
      const b = bird || this.ui.bestBird(f);
      total += BIRDS[b].price(f); n++;
      this.profile.inv.splice(i, 1);
    }
    if (!n) return;
    this.saveProfile();
    this.earn(total, `sold ${n} fish to the birds`);
    sfx.cash();
    if (Math.random() < 0.5) sfx.squawk();
    this.ui.toast(`Sold ${n} fish for ${fmtMoney(total)}!`);
    this.ui.refreshAll();
  }

  // --------------------------------------------------------------- fishing
  onPress() {
    if (this.ui.menuOpen() || this.pendingCatch) return;
    const s = this.cast.s;
    if (s === 'idle') {
      if (this.profile.inv.length >= this.storageMax()) { this.ui.toast('Your storage is full! Sell fish to the birds (or release some with I).'); sfx.error(); return; }
      this.cast = { s: 'charge', p: 0, t: 0 };
    } else if (s === 'water') {
      this.resetCast();
      this.ui.toast('Reeled in.');
    } else if (s === 'bite') {
      this.hook();
    } else if (s === 'reel') {
      this.reelInput('click');
    }
  }
  onRelease() {
    if (this.cast.s === 'charge') this.throwCast(this.cast.p);
  }

  throwCast(power) {
    const rod = this.gear('rod');
    const dist = Math.max(4, rod.cast * Math.max(0.12, power));
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const start = new THREE.Vector3(); this.rodTip.getWorldPosition(start);
    const end = this.pos.clone().addScaledVector(fwd, dist);
    const g = this.world.groundAt(end.x, end.z);
    end.y = Math.max(0, g.h);
    this.cast = { s: 'fly', t: 0, dur: 0.45 + dist * 0.018, start, end, dist };
    sfx.cast();
  }

  resetCast() {
    if (this.cast.s === 'bite' && this.cast.fid) this.net.toHost({ t: 'missed', fid: this.cast.fid });
    this.cast = { s: 'idle' };
    if (this.hookedView) { this.scene.remove(this.hookedView); this.hookedView = null; }
    this.ui.reel(null);
  }

  onBite(fid, spId) {
    if (this.cast.s !== 'water') { this.net.toHost({ t: 'missed', fid }); return; }
    const win = 0.85 * (this.has('bitebell') ? 1.6 : 1);
    this.cast = { ...this.cast, s: 'bite', fid, sp: spId, win, t: 0 };
    sfx.bite();
    if (this.has('bitebell')) sfx.bell();
    this.ring(this.cast.end, 1.2);
    this.ui.bite(true);
  }

  hook() {
    const c = this.cast;
    if (this.cheatMythic) { this.cheatMythic = false; c.sp = this.islandMythic().id; }
    const sp = FISH_BY_ID[c.sp];
    this.net.toHost({ t: 'hooked', fid: c.fid });
    this.ui.bite(false);
    const luck = this.luck();
    const r = Math.random();
    let variant = 'normal';
    if (r < (1 / 170) * (1 + luck)) variant = 'golden';
    else if (r < (1 / 170 + 1 / 40) * (1 + luck)) variant = 'shiny';
    if (this.cheatVariant) { variant = this.cheatVariant; this.cheatVariant = null; }
    const kg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * Math.pow(Math.random(), 2.2 / (1 + luck * 0.4));
    const kgFrac = (kg - sp.kg[0]) / (sp.kg[1] - sp.kg[0]);
    const D = Math.hypot(c.end.x - this.pos.x, c.end.z - this.pos.z);
    const rod = this.gear('rod'), reel = this.gear('reel');
    // Bigger / stronger fish: more stages, fewer tries, harder challenges. Better rods & reels help.
    const stages = Math.max(3, Math.min(10, 2 + Math.round(sp.strength * 1.3)));
    const lives = Math.max(1, Math.min(5, Math.round(4 - sp.strength * 0.6 + (rod.power - 1) * 0.5) - (sp.mythic ? 1 : 0)));
    const diff = Math.min(1, sp.strength / (rod.power * 1.6) + (sp.mythic ? 0.2 : 0) + kgFrac * 0.08);
    const tm = 0.85 + reel.speed * 0.15;
    let disguise = null;
    if (sp.mimic) { const pool = FISH.filter((f) => !f.mimic && f.rarity !== 'junk' && f.shape !== 'chonk' && !f.mythic); disguise = pool[Math.floor(Math.random() * pool.length)]; }
    this.cast = {
      s: 'reel', sp: c.sp, fid: c.fid, end: c.end.clone(), kg, kgFrac, variant, disguise,
      D, D0: D, T: 0, lat: 0, t: 0, phase: 'calm', dir: 1,
      stages, stage: 0, lives, maxLives: lives, diff, tm, ch: null, pause: 0.6, msg: 'Fish on!', msgT: 1, shake: 0,
    };
    const view = new THREE.Group();
    const vs = new THREE.Group(); vs.scale.y = 0.04; view.add(vs);
    vs.add(shadowify(buildFish(disguise || sp), this.shadowMat()));
    view.userData.inner = vs.children[0];
    view.scale.setScalar(Math.min(sp.mythic ? 9 : 2.5, fishLength(sp, kg)));
    this.hookedView = view;
    this.scene.add(view);
    sfx.splash();
  }

  // Called for every click / key press while fighting a fish
  reelInput(kind, key) {
    const c = this.cast;
    if (c.s !== 'reel' || !c.ch || c.pause > 0) return;
    const r = kind === 'click' ? c.ch.click() : c.ch.key(key);
    this.reelResult(r);
  }

  reelResult(r) {
    const c = this.cast, sp = FISH_BY_ID[c.sp];
    if (!r) return;
    if (r === 'hit') { sfx.click(); return; }
    if (r === 'ok') {
      c.stage++;
      c.ch = null; c.pause = 0.7;
      c.msg = c.stage >= c.stages ? 'Got it!' : pick(['Nice!', 'Reeling it in!', 'Great!', 'Keep going!', 'It\'s getting tired!']);
      c.msgT = 1;
      sfx.cast();
      return;
    }
    // fail
    c.lives--;
    c.ch = null; c.pause = 0.9; c.shake = 0.8;
    c.D = Math.min(c.D0, c.D + c.D0 * 0.08);
    this.ring(this.bobber.position, 1.6);
    sfx.splash();
    if (c.lives <= 0) {
      sfx.snap();
      this.ui.toast(sp.mythic ? `SNAP! The ${sp.name} was too powerful... this time.` : 'SNAP! The line broke and the fish got away!');
      this.resetCast();
      return;
    }
    sfx.error();
    c.msg = `The fish yanked the line! ${c.lives} ${c.lives === 1 ? 'try' : 'tries'} left`;
    c.msgT = 1.2;
  }

  updateReel(dt) {
    const c = this.cast, sp = FISH_BY_ID[c.sp];
    c.t += dt;
    c.msgT -= dt;
    c.shake = Math.max(0, c.shake - dt);
    if (c.pause > 0) {
      c.pause -= dt;
      if (c.pause <= 0) {
        if (c.stage >= c.stages) { this.landFish(); return; }
        c.ch = makeChallenge(c.diff + c.stage * 0.04, c.tm, c.lastType);
        c.lastType = c.ch.type;
      }
    } else if (c.ch) {
      this.reelResult(c.ch.update(dt, this));
      if (this.cast !== c) return;
    }
    // the fish comes closer with every challenge you clear
    const targetD = Math.max(1.5, c.D0 * (1 - c.stage / c.stages));
    c.D += (targetD - c.D) * Math.min(1, dt * 3);
    if (this.mouseDown && c.ch && c.ch.type === 'zone' && Math.random() < dt * 20) sfx.click();
    c.phase = c.shake > 0 || (c.ch && c.ch.type === 'mash') ? 'thrash' : 'calm';
    c.T = 1 - c.lives / c.maxLives * 0.8 + (c.shake > 0 ? 0.2 : 0);
    c.lat = Math.sin(c.t * 1.3) * Math.min(2.5, c.D * 0.2);

    // bobber position along the line
    const fwd = new THREE.Vector3(c.end.x - this.pos.x, 0, c.end.z - this.pos.z).normalize();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const bp = this.pos.clone().addScaledVector(fwd, c.D).addScaledVector(side, c.lat);
    bp.y = -0.03 - (c.phase === 'thrash' ? 0.1 : 0) + Math.sin(c.t * 20) * (c.phase === 'thrash' ? 0.06 : 0.01);
    this.bobber.position.copy(bp);
    if (this.hookedView) {
      const v = this.hookedView;
      v.position.set(bp.x, 0.035, bp.z);
      v.rotation.y = Math.atan2(fwd.z, -fwd.x) + Math.sin(c.t * (c.phase === 'thrash' ? 25 : 6)) * 0.35;
      animateFish(v.userData.inner || v, c.t, c.phase === 'thrash' ? 2 : 1);
      if (c.phase === 'thrash' && Math.random() < dt * 6) this.ring(bp, 0.8);
    }
    this.ui.reel(c, sp);
  }

  landFish() {
    const c = this.cast, sp = FISH_BY_ID[c.sp];
    const value = fishValue(sp, c.kg, c.variant);
    const fish = { uid: this.profile.uid++, sp: sp.id, kg: +c.kg.toFixed(2), value, variant: c.variant };
    this.resetCast();
    this.pendingCatch = fish;
    if (sp.rarity === 'legendary' || sp.mythic || c.variant !== 'normal') sfx.legendary(); else sfx.catch();
    if (sp.id.includes('honk')) setTimeout(() => sfx.honk(), 300);
    this.net.toHost({ t: 'catch', sp: sp.id, kg: fish.kg, value, variant: c.variant });
    this.setHeld(fish);
    this.show = { sp: fish.sp, kg: fish.kg, variant: fish.variant };
    this.showT = 9999;
    this.ui.catchCard(fish, sp, c.disguise);
  }

  resolveCatch(action) {
    const f = this.pendingCatch;
    if (!f) return;
    const sp = FISH_BY_ID[f.sp];
    if (action === 'pet') {
      if (this.profile.pets.length >= this.petMax()) { this.ui.toast(`Your fish tank is full (${this.petMax()} max). Open the tank on the island to make room.`); sfx.error(); return; }
      this.profile.pets.push(f);
      this.ui.toast(`${sp.name} went into your Fish Tank! It earns ${fmtMoney(petIncome(f))} every ${PET_INCOME_INTERVAL}s.`);
    } else if (action === 'keep') {
      if (this.profile.inv.length >= this.storageMax()) { this.ui.toast('Storage is full! Release it (Q) or put it in your tank (G).'); sfx.error(); return; }
      this.profile.inv.push(f);
    } else {
      this.ui.toast(`You released the ${sp.name}. It looks grateful. Kind of.`);
    }
    this.pendingCatch = null;
    this.saveProfile();
    this.ui.catchCard(null);
    // put the fish away immediately (no more floating fish)
    this.showT = 0;
    this.show = null;
    this.heldFish.clear();
    this.ui.refreshAll();
  }

  setHeld(f) {
    this.heldFish.clear();
    if (!f) return;
    const sp = FISH_BY_ID[f.sp];
    const g = buildFish(sp, f.variant);
    const L = fishLength(sp, f.kg);
    const s = Math.min(L, 2.6);
    g.scale.setScalar(s);
    g.rotation.y = Math.PI * 0.1;
    g.position.z = -Math.max(0, s - 0.8) * 0.8;
    g.traverse((o) => { o.castShadow = false; });
    this.heldFish.add(g);
  }

  showOff() {
    if (this.pendingCatch) return;
    const all = [...this.profile.inv, ...this.profile.pets];
    if (!all.length) { this.ui.toast('Catch something first, then press F to show it off!'); return; }
    const f = all.reduce((a, b) => (b.value > a.value ? b : a));
    this.setHeld(f);
    this.show = { sp: f.sp, kg: f.kg, variant: f.variant };
    this.showT = 5;
    this.net.toHost({ t: 'showoff', sp: f.sp, kg: f.kg, value: f.value, variant: f.variant });
  }

  ring(p, size = 1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.06, p.z);
    m.userData = { t: 0, size };
    this.scene.add(m);
    this.rings.push(m);
  }

  updateCast(dt) {
    const c = this.cast;
    const tip = new THREE.Vector3(); this.rodTip.getWorldPosition(tip);
    if (c.s === 'charge') {
      c.t += dt;
      c.p = 0.5 - 0.5 * Math.cos(c.t * 3.2);
      this.ui.power(c.p);
    } else this.ui.power(null);

    if (c.s === 'fly') {
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const p = c.start.clone().lerp(c.end, k);
      p.y += Math.sin(Math.PI * k) * (2 + c.dist * 0.2);
      this.bobber.position.copy(p);
      if (k >= 1) {
        if (this.world.isWater(c.end.x, c.end.z)) {
          this.cast = { s: 'water', end: c.end, t: 0, dist: c.dist };
          sfx.splash(); this.ring(c.end, 1);
        } else {
          sfx.thud();
          this.ui.toast('Bonk! That\'s land. Aim for the water!');
          this.cast = { s: 'idle' };
        }
      }
    } else if (c.s === 'water' || c.s === 'bite') {
      c.t += dt;
      const e = c.end;
      const bite = c.s === 'bite';
      this.bobber.position.set(e.x, 0.02 + Math.sin(c.t * 2.5) * 0.04 - (bite ? 0.18 + Math.sin(c.t * 30) * 0.05 : 0), e.z);
      if (bite && c.t > c.win) {
        this.net.toHost({ t: 'missed', fid: c.fid });
        this.cast = { s: 'water', end: c.end, t: 0, dist: c.dist };
        this.ui.bite(false);
        this.ui.toast('Too slow! Click the moment the bobber dunks.');
      }
      if (Math.hypot(e.x - this.pos.x, e.z - this.pos.z) > this.gear('rod').cast + 8) { this.resetCast(); this.ui.toast('You walked too far — line reeled in.'); }
    } else if (c.s === 'reel') {
      this.updateReel(dt);
    }

    const active = ['fly', 'water', 'bite', 'reel'].includes(this.cast.s);
    this.bobber.visible = active;
    this.line.visible = active;
    if (active) this.setLine(this.line, tip, this.bobber.position, this.cast.s === 'reel' ? (1 - this.cast.T) * 0.6 : this.cast.s === 'fly' ? 0.1 : 0.8);

    // rod bend & shake
    const T = this.cast.s === 'reel' ? this.cast.T : 0;
    const charge = this.cast.s === 'charge' ? this.cast.p : 0;
    this.rodPivot.rotation.x = -0.8 + charge * 1.3 + T * 0.45 + (this.cast.s === 'fly' ? -0.35 : 0);
    this.rodPivot.rotation.z = this.cast.s === 'reel' ? Math.sin(this.t * 30) * T * 0.04 + this.cast.lat * 0.03 : 0;
    this.rodMesh.scale.y = 1.4 - T * 0.15;
    if (this.mouseDown && this.cast.s === 'reel') this.reelHandle.rotation.x += dt * 25;
  }

  // ------------------------------------------------------------- movement
  updateMove(dt) {
    const k = this.keys;
    const frozen = this.ui.menuOpen() || this.ui.chatFocused() || !!this.eaten;
    const reeling = this.cast.s === 'reel';
    let speed = 5.5 * (this.has('flipflops') ? 1.4 : 1) * (k['shift'] ? 1.5 : 1);
    if (reeling) speed = 0;
    if (this.swimming) speed *= 0.65;
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const mv = new THREE.Vector3();
    if (!frozen) {
      if (k['w'] || k['arrowup']) mv.add(f);
      if (k['s'] || k['arrowdown']) mv.sub(f);
      if (!reeling) { if (k['d'] || k['arrowright']) mv.add(r); if (k['a'] || k['arrowleft']) mv.sub(r); }
    }
    const joy = this.touch?.joy;
    if (!frozen && !reeling && joy && (joy.x || joy.y)) {
      // analog stick: push it all the way to run
      const m = Math.min(1, Math.hypot(joy.x, joy.y));
      mv.copy(f).multiplyScalar(-joy.y).addScaledVector(r, joy.x).normalize().multiplyScalar(speed * m * (m > 0.92 ? 1.35 : 1));
    } else if (mv.lengthSq() > 0) mv.normalize().multiplyScalar(speed);
    const accel = this.onGround ? 14 : 4;
    this.vel.x += (mv.x - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (mv.z - this.vel.z) * Math.min(1, accel * dt);
    if (k[' '] && this.onGround && !frozen && !reeling) { this.vel.y = 9; this.onGround = false; }
    this.vel.y -= 25 * dt;

    const I = this.island;
    const here = this.world.groundAt(this.pos.x, this.pos.z, I);
    const inDeep = !here.onPlat && here.h < -1.1;
    const airborne = this.pos.y > here.h + 0.25;
    const tryMove = (nx, nz) => {
      const g = this.world.groundAt(nx, nz, I);
      const lx = nx - I.def.origin[0], lz = nz - I.def.origin[1];
      if (!g.onPlat && g.h < -1.1) {
        // too deep to wade — but you can jump across gaps, and swim back if you fall in
        if (!airborne && !inDeep) return false;
        if (Math.hypot(lx, lz) > 400) return false; // edge of the world
      }
      if (g.h > this.pos.y + 0.9) return false; // wall/cliff
      for (const c of I.colliders) {
        if (Math.hypot(lx - c.x, lz - c.z) < c.r + 0.35) {
          if (c.top != null && this.pos.y >= c.top - 0.5) continue; // jumped high enough to clear it
          return false;
        }
      }
      return true;
    };
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    if (tryMove(nx, this.pos.z)) this.pos.x = nx; else this.vel.x = 0;
    if (tryMove(this.pos.x, nz)) this.pos.z = nz; else this.vel.z = 0;
    this.pos.y += this.vel.y * dt;
    const gh = this.world.groundAt(this.pos.x, this.pos.z, I).h;
    const floor = Math.max(gh, -0.9);
    if (this.pos.y <= floor) { this.pos.y = floor; this.vel.y = 0; this.onGround = true; }
    else if (this.pos.y - floor > 0.1) this.onGround = false;
    if (this.pos.y < -20) this.initPlayer();

    const bob = this.onGround ? Math.sin(this.t * 10) * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 5) * 0.04 : 0;
    this.camera.position.set(this.pos.x, this.pos.y + EYE + bob, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    if (this.cast.s === 'reel' && this.cast.phase === 'thrash') {
      this.camera.rotation.z = Math.sin(this.t * 40) * 0.006;
    }
    this.sun.position.set(this.pos.x + 30, 60, this.pos.z + 20);
    this.sun.target.position.copy(this.pos);
  }

  nearInteract() {
    const I = this.island;
    const lx = this.pos.x - I.def.origin[0], lz = this.pos.z - I.def.origin[1];
    let best = null, bd = Infinity;
    for (const it of I.interacts) { const d = Math.hypot(lx - it.x, lz - it.z); if (d < it.r && d < bd) { bd = d; best = it; } }
    return best;
  }

  // ------------------------------------------------------------ net + views
  onMessage(m) {
    switch (m.t) {
      case 'p': { const r = this.remotes.get(m.id); if (r) r.s = m.s; break; }
      case 'join': this.addRemote(m.id, m.name, m.color, null); this.ui.refreshPlayers(); break;
      case 'leave': this.removeRemote(m.id); this.ui.refreshPlayers(); break;
      case 'world': this.w = m.w; this.ui.refreshAll(); break;
      case 'feed': this.ui.feed(m.text, m.color); break;
      case 'chat': this.ui.feed(`<b style="color:${m.color}">${escapeHtml(m.name)}:</b> ${escapeHtml(m.text)}`, '#fff', true); break;
      case 'fish': this.syncFish(m.f); break;
      case 'bite': this.onBite(m.fid, m.sp); break;
      case 'spent': { const r = this.pending.get(m.rid); if (r) { this.pending.delete(m.rid); r(m.ok); } break; }
      case 'unlocked': sfx.legendary(); this.ui.toast(`${ISLAND_BY_ID[m.isl].name} unlocked! Sail there from any Ferry.`); break;
      case 'welcome': break;
    }
  }

  addRemote(id, name, color, s) {
    if (this.remotes.has(id)) return;
    const g = buildPlayer(color);
    const tag = nameTag(name, color); tag.position.y = 2.35; g.add(tag);
    const held = new THREE.Group(); held.position.set(0, 2.9, 0); g.add(held);
    this.scene.add(g);
    const bob = this.makeBobber(); this.scene.add(bob);
    const line = this.makeLine(); this.scene.add(line);
    this.remotes.set(id, { id, name, color, s, g, bob, line, held, heldKey: '', pets: [], petKey: '', pos: new THREE.Vector3(), yaw: 0 });
  }
  removeRemote(id) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.scene.remove(r.g, r.bob, r.line);
    for (const p of r.pets) this.scene.remove(p);
    this.remotes.delete(id);
  }

  syncFish(list) {
    const myIsl = ISLANDS.indexOf(this.island.def);
    const seen = new Set();
    for (const [id, isl, spi, x, z, a, st] of list) {
      if (isl !== myIsl) continue;
      seen.add(id);
      let v = this.fishViews.get(id);
      if (!v) {
        const sp = FISH[spi];
        // Dark water: you only see each fish's shadow (a flattened dark silhouette on the surface)
        const g = new THREE.Group();
        const shape = new THREE.Group(); shape.scale.y = 0.04; g.add(shape);
        const body = shadowify(buildFish(sp), this.shadowMat());
        shape.add(body);
        let disguise = null;
        if (sp.mimic) {
          disguise = new THREE.Group(); shape.add(disguise);
          body.visible = false;
        }
        g.scale.setScalar(sp.size);
        g.position.set(x, 0.035, z);
        let glow = null;
        const rk = RARITIES[sp.rarity].rank;
        if (rk >= 3) {
          glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: RARITIES[sp.rarity].color, transparent: true, depthWrite: false, depthTest: false }));
          glow.scale.setScalar(1.8 / sp.size * Math.max(1, sp.size * 0.7));
          glow.position.y = 0.6 / Math.max(0.6, sp.size) + 0.4;
          glow.renderOrder = 5;
          g.add(glow);
        }
        this.scene.add(g);
        v = { g, body, disguise, glow, sp, x, z, a, st, mt: Math.random() * 4, depth: -0.7 - Math.min(1.6, sp.size * 0.35) };
        this.fishViews.set(id, v);
      }
      v.x = x; v.z = z; v.a = a; v.st = st;
    }
    for (const [id, v] of this.fishViews) if (!seen.has(id)) { this.scene.remove(v.g); this.fishViews.delete(id); }
  }

  shadowMat() {
    const d = this.island.def;
    if (!this._shadowMats) this._shadowMats = {};
    if (!this._shadowMats[d.id]) this._shadowMats[d.id] = new THREE.MeshBasicMaterial({ color: new THREE.Color(d.water[1]).multiplyScalar(0.22), fog: true, transparent: true, opacity: 0.75, depthWrite: false });
    return this._shadowMats[d.id];
  }

  updateFishViews(dt) {
    const sonar = this.has('sonar');
    for (const v of this.fishViews.values()) {
      const g = v.g;
      const k = Math.min(1, dt * 6);
      g.position.x += (v.x - g.position.x) * k;
      g.position.z += (v.z - g.position.z) * k;
      const want = -v.a;
      let da = want - g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
      g.rotation.y += da * k;
      animateFish(v.body, this.t + v.mt, v.st === 'f' ? 2 : 1);
      if (v.glow) v.glow.visible = sonar;
      if (v.disguise) {
        v.mt += dt;
        if (!v.disguise.children.length || v.mt > 5) {
          v.mt = 0;
          v.disguise.clear();
          const reveal = Math.random() < 0.25;
          v.body.visible = reveal;
          if (!reveal) {
            const pool = FISH.filter((f) => !f.mimic && f.rarity !== 'junk' && f.shape !== 'chonk' && !f.mythic);
            const d = pool[Math.floor(Math.random() * pool.length)];
            const m = shadowify(buildFish(d), this.shadowMat()); m.scale.setScalar(d.size / v.sp.size);
            v.disguise.add(m);
          }
        }
        v.disguise.children.forEach((c) => animateFish(c, this.t));
      }
    }
  }

  updateRemotes(dt) {
    for (const r of this.remotes.values()) {
      const s = r.s;
      if (!s) { r.g.visible = false; continue; }
      r.g.visible = true;
      const target = new THREE.Vector3(s.x, s.y, s.z);
      if (r.pos.distanceTo(target) > 20) r.pos.copy(target); else r.pos.lerp(target, Math.min(1, dt * 10));
      let da = s.yaw - r.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); r.yaw += da * Math.min(1, dt * 10);
      r.g.position.copy(r.pos);
      r.g.rotation.y = r.yaw + Math.PI;
      const rod = r.g.userData.rod;
      rod.rotation.x = -0.9 + (s.c && s.c.s === 'reel' ? Math.sin(this.t * 20) * 0.05 + 0.3 : 0);
      const active = s.c && ['fly', 'water', 'bite', 'reel'].includes(s.c.s);
      r.bob.visible = r.line.visible = !!active;
      if (active) {
        r.bob.position.set(s.c.x, s.c.y, s.c.z);
        const tip = new THREE.Vector3(); r.g.userData.rodTip.getWorldPosition(tip);
        this.setLine(r.line, tip, r.bob.position, s.c.s === 'reel' ? 0.2 : 0.8);
      }
      const hk = s.show ? `${s.show.sp}|${s.show.variant}|${s.show.kg}` : '';
      if (hk !== r.heldKey) {
        r.heldKey = hk; r.held.clear();
        if (s.show) { const sp = FISH_BY_ID[s.show.sp]; const m = buildFish(sp, s.show.variant); m.scale.setScalar(Math.min(4, fishLength(sp, s.show.kg))); r.held.add(m); }
      }
      r.held.rotation.y = this.t;
      r.held.children.forEach((c) => animateFish(c, this.t));
    }
  }

  islandMythic(def = this.island.def) { return FISH.find((f) => f.island === def.id && f.mythic); }

  // Jumping into the deep ocean is allowed... but stay in for 30 seconds and the island's mythic eats you
  updateSwim(dt) {
    const g = this.world.groundAt(this.pos.x, this.pos.z, this.island);
    this.swimming = !g.onPlat && g.h < -1.1 && this.pos.y <= -0.8;
    if (this.eaten) return this.updateEaten(dt);
    if (!this.swimming) {
      if (this.swimT > 0) { this.swimT = 0; this.ui.danger(null); this.removeHunter(); }
      return;
    }
    const before = this.swimT || 0;
    this.swimT = before + dt;
    const t = this.swimT, sp = this.islandMythic();
    // No warnings: the only clue is the giant shadow quietly circling closer
    // giant shadow circles in closer and closer
    if (t > 8) {
      if (!this.hunter) {
        const h = new THREE.Group();
        const inner = new THREE.Group(); inner.scale.y = 0.04; h.add(inner);
        inner.add(shadowify(buildFish(sp), this.shadowMat()));
        h.scale.setScalar(sp.size);
        this.scene.add(h);
        this.hunter = h; this.hunterA = Math.random() * 6.28;
      }
      const rad = 32 - (t - 8) * 1.25;
      this.hunterA += dt * (0.35 + (t - 8) * 0.03);
      const hx = this.pos.x + Math.cos(this.hunterA) * rad, hz = this.pos.z + Math.sin(this.hunterA) * rad;
      this.hunter.position.set(hx, 0.04, hz);
      this.hunter.rotation.y = -(this.hunterA + Math.PI / 2);
      animateFish(this.hunter.children[0].children[0], this.t);
    }
    if (t >= 30) this.startEaten(sp);
  }

  removeHunter() { if (this.hunter) { this.scene.remove(this.hunter); this.hunter = null; } }

  startEaten(sp) {
    this.removeHunter();
    this.resetCast();
    this.ui.closeAll();
    const m = buildFish(sp);
    m.scale.setScalar(Math.min(sp.size, 7));
    this.scene.add(m);
    this.eaten = { t: 0, sp, m, fwd: new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)) };
    sfx.snap(); sfx.legendary();
  }

  updateEaten(dt) {
    const e = this.eaten;
    e.t += dt;
    // the mythic bursts out of the water in front of you, jaws first
    const k = Math.min(1, e.t / 1.1);
    const p = this.pos.clone().addScaledVector(e.fwd, 9 - k * 8);
    p.y = -6 + k * 7.5;
    e.m.position.copy(p);
    e.m.rotation.set(0, Math.atan2(e.fwd.z, -e.fwd.x), 0.9 - k * 0.5);
    animateFish(e.m, this.t, 3);
    if (e.t > 0.5) this.ring(this.pos, 3);
    if (e.t > 1.1 && !e.chomp) { e.chomp = true; this.ui.chomp(e.sp); sfx.thud(); sfx.snap(); }
    if (e.t > 2.6) {
      this.scene.remove(e.m);
      const lost = this.profile.inv.length;
      this.profile.inv = [];
      this.saveProfile();
      this.net.toHost({ t: 'eaten', sp: e.sp.id, fish: lost });
      this.eaten = null;
      this.swimT = 0;
      this.ui.danger(null);
      const I = this.island, [x, y, z, yaw] = I.spawn;
      this.pos.set(x + I.def.origin[0], y + 1, z + I.def.origin[1]);
      this.vel.set(0, 0, 0); this.yaw = yaw;
      this.ui.refreshAll();
      this.ui.toast(`You were eaten by the ${e.sp.name}! You lost all your fish and the team lost its money.`);
    }
  }

  // ---- cheats (type 2012 in game) ----
  cheat(what) {
    const best = (cat) => GEAR[cat].items[GEAR[cat].items.length - 1].id;
    switch (what) {
      case 'm1k': this.earn(1000); break;
      case 'm10k': this.earn(10000); break;
      case 'm1m': this.earn(1000000); break;
      case 'lures': for (const it of GEAR.lure.items) this.profile.owned[it.id] = 1; this.profile.eq.lure = best('lure'); break;
      case 'bait': for (const it of GEAR.bait.items) this.profile.owned[it.id] = 1; this.profile.eq.bait = best('bait'); break;
      case 'gear':
        for (const [cat, c] of Object.entries(GEAR)) { for (const it of c.items) this.profile.owned[it.id] = 1; if (!c.toggles) this.profile.eq[cat] = best(cat); }
        this.updateRodColor(); break;
      case 'islands': this.net.toHost({ t: 'cheatIslands' }); break;
      case 'mythic': this.cheatMythic = true; break;
      case 'shiny': this.cheatVariant = 'shiny'; break;
      case 'golden': this.cheatVariant = 'golden'; break;
      case 'goldtank': {
        const pool = FISH.filter((f) => f.island === this.island.def.id && f.rarity !== 'junk');
        while (this.profile.pets.length < this.petMax()) {
          const sp = pool[Math.floor(Math.random() * pool.length)];
          const kg = +(sp.kg[0] + Math.random() * (sp.kg[1] - sp.kg[0])).toFixed(2);
          this.profile.pets.push({ uid: this.profile.uid++, sp: sp.id, kg, value: fishValue(sp, kg, 'golden'), variant: 'golden' });
        }
        break;
      }
    }
    this.saveProfile();
    sfx.buy();
    this.ui.toast('Cheat activated! 😎');
    this.ui.refreshAll();
  }

  // Everyone's tank fish swim together in the Fish Tank on whichever island you're on
  updateTank(dt) {
    const tank = this.island.tank;
    if (!tank) return;
    const swim = tank.userData.swim;
    const lists = [this.profile.pets.map((p) => [p.sp, p.variant])];
    for (const r of this.remotes.values()) if (r.s && r.s.pets) lists.push(r.s.pets);
    const key = this.island.def.id + JSON.stringify(lists);
    if (key !== this.tankKey) {
      this.tankKey = key;
      swim.clear();
      lists.flat().slice(0, 40).forEach(([spid, variant], i) => {
        const sp = FISH_BY_ID[spid]; if (!sp) return;
        const m = buildFish(sp, variant);
        m.scale.setScalar(Math.max(0.28, Math.min(0.75, sp.size * 0.55)));
        m.traverse((o) => { o.castShadow = false; });
        m.userData.tank = { ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.4, y: -0.45 + Math.random() * 0.9, z: -0.5 + Math.random() * 1.0 };
        swim.add(m);
      });
    }
    for (const m of swim.children) {
      const d = m.userData.tank;
      const a = this.t * d.sp + d.ph;
      m.position.set(Math.sin(a) * 1.65, d.y + Math.sin(this.t * 1.3 + d.ph) * 0.08, d.z + Math.sin(a * 0.7) * 0.15);
      const want = Math.cos(a) > 0 ? 0 : Math.PI;
      m.rotation.y += (want - m.rotation.y) * Math.min(1, dt * 4);
      animateFish(m, this.t + d.ph);
    }
  }

  sendState() {
    const c = this.cast;
    let cs = null;
    if (c.s !== 'idle') {
      const b = this.bobber.position;
      const g = this.gear('bait');
      cs = { s: c.s, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), isl: this.island.def.id, bite: g.bite, rare: g.rare, luck: this.gear('lure').luck };
    }
    this.net.toHost({
      t: 'p',
      s: { x: +this.pos.x.toFixed(2), y: +this.pos.y.toFixed(2), z: +this.pos.z.toFixed(2), yaw: +this.yaw.toFixed(3), isl: this.island.def.id, c: cs, show: this.showT > 0 ? this.show : null, pets: this.profile.pets.slice(0, 10).map((p) => [p.sp, p.variant]) },
    });
  }

  // ------------------------------------------------------------------ loop
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.updateMove(dt);
    this.updateCast(dt);
    this.updateFishViews(dt);
    this.updateRemotes(dt);
    this.world.update(dt, this.t);

    this.updateTank(dt);
    this.updateSwim(dt);
    this.petT += dt;
    if (this.petT >= PET_INCOME_INTERVAL) {
      this.petT = 0;
      const inc = this.profile.pets.reduce((s, p) => s + petIncome(p), 0);
      if (inc > 0) { this.earn(inc); this.ui.petPop(inc); }
    }

    if (this.showT > 0 && this.showT < 9000) { this.showT -= dt; if (this.showT <= 0) { this.show = null; this.heldFish.clear(); } }
    if (this.heldFish.children.length) {
      const h = this.heldFish.children[0];
      h.rotation.y += dt * 0.8;
      animateFish(h, this.t);
    }
    this.viewRod.visible = !this.heldFish.children.length;

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const m = this.rings[i];
      m.userData.t += dt;
      const s = 1 + m.userData.t * 4 * m.userData.size;
      m.scale.set(s, s, s);
      m.material.opacity = 0.8 * (1 - m.userData.t / 1.2);
      if (m.userData.t > 1.2) { this.scene.remove(m); m.geometry.dispose(); this.rings.splice(i, 1); }
    }
    if (this.snow.visible) {
      const arr = this.snow.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * 2.5;
        if (arr[i + 1] < -10) arr[i + 1] += 40;
        arr[i] += Math.sin(this.t + i) * dt * 0.3;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
      this.snow.position.set(this.pos.x, this.pos.y + 10, this.pos.z);
    }


    const it = this.nearInteract();
    this.ui.prompt(it && !this.ui.menuOpen() && !this.pendingCatch && !this.mobile ? `[E] ${it.label}` : null);
    this.touch?.update();
    this.ui.hint(this.cast.s);
    this.renderer.render(this.scene, this.camera);
  }
}

let _glow = null;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}

export function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function shadowify(obj, mat) {
  obj.traverse((o) => {
    if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 3; } // drawn on top of the water
    if (o.isPoints) o.visible = false;
  });
  return obj;
}
