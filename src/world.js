// World generation: islands, terrain, docks, shops, water
import * as THREE from 'three';
import { ISLANDS, ISLAND_BY_ID } from './data.js';
import {
  toon, mesh, BOX, CYL, CONE, SPH, buildPelican, buildSeagull, buildCrabKeeper, buildBoat,
  buildPalm, buildPine, buildRock, buildCloud, textSign,
} from './models.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
function noise2(x, z, s) {
  return Math.sin(x * 0.11 + s) * Math.cos(z * 0.13 + s * 1.7) * 0.6 + Math.sin(x * 0.27 + z * 0.21 + s * 3) * 0.3 + Math.sin(x * 0.6 - z * 0.5 + s) * 0.1;
}

export function islandRadiusAt(def, ang) {
  return def.radius * (1 + 0.13 * Math.sin(ang * 3 + def.seed) + 0.07 * Math.sin(ang * 5 + def.seed * 2.3));
}

// Terrain height in island-local coordinates
export function terrainHeight(def, lx, lz) {
  const r = Math.hypot(lx, lz), ang = Math.atan2(lz, lx);
  const t = r / islandRadiusAt(def, ang);
  let h;
  if (t < 1) {
    const land = 1 - t * t;
    if (def.land === 'rocky') h = def.peak * 0.18 * land + def.peak * 0.75 * smooth(0.82, 0.55, t) + noise2(lx, lz, def.seed) * 2.2 * smooth(1, 0.6, t);
    else if (def.land === 'snow') h = def.peak * Math.pow(land, 2.2) + 1.6 * land + noise2(lx, lz, def.seed) * 1.6 * smooth(1, 0.5, t);
    else h = def.peak * Math.pow(land, 1.4) + noise2(lx, lz, def.seed) * 1.2 * smooth(1, 0.6, t);
  } else {
    h = -(t - 1) * (def.land === 'deep' ? 40 : 15) + noise2(lx, lz, def.seed) * 0.3;
  }
  return Math.max(def.land === 'deep' ? -30 : -10, h);
}

function terrainColor(def, h, lx, lz, slope) {
  const n = noise2(lx * 2, lz * 2, def.seed) * 0.5 + 0.5;
  const c = new THREE.Color();
  if (h < -0.2) return c.set(def.land === 'deep' ? '#2a3a4a' : def.land === 'rocky' ? '#7d8a80' : '#d8c890').multiplyScalar(0.85 + 0.15 * n);
  switch (def.land) {
    case 'snow':
      if (h < 0.7) return c.set('#d6cfbd');
      if (slope > 0.75) return c.set('#8d9aa3');
      return c.set('#f4f8fb').lerp(new THREE.Color('#d9e9f5'), n * 0.6);
    case 'rocky':
      if (h < 0.8) return c.set('#c9bc98');
      if (slope > 0.6 || h > 9 && n > 0.6) return c.set('#8f8a80').lerp(new THREE.Color('#6f6a62'), n);
      return c.set('#7aa35a').lerp(new THREE.Color('#5e8a47'), n);
    case 'deep':
      return c.set('#59606b').lerp(new THREE.Color('#3f454f'), n);
    default:
      if (h < 1.1) return c.set('#f6e3a6').lerp(new THREE.Color('#ead18a'), n * 0.5);
      return c.set('#7fd66a').lerp(new THREE.Color('#5cbc56'), n);
  }
}

export function landPoint(def, ang, t) {
  const R = islandRadiusAt(def, ang);
  const x = Math.cos(ang) * R * t, z = Math.sin(ang) * R * t;
  return [x, z, terrainHeight(def, x, z)];
}

function makeWaterMaterial(def) {
  return new THREE.ShaderMaterial({
    transparent: true, fog: true, depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uShallow: { value: new THREE.Color(def.water[0]) }, uDeep: { value: new THREE.Color(def.water[1]) },
      uR: { value: def.radius },
    }]),
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float uTime; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position,1.0);
        w.y += sin(w.x*0.25+uTime*1.2)*0.07 + cos(w.z*0.3+uTime)*0.07;
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uShallow; uniform vec3 uDeep; uniform float uTime; uniform float uR;
      varying vec3 vW;
      void main(){
        vec2 lp = vec2(mod(vW.x+450.0,900.0)-450.0, mod(vW.z+450.0,900.0)-450.0);
        float d = length(lp)/uR;
        float k = smoothstep(0.9, 1.9, d);
        vec3 col = mix(uShallow, uDeep, k);
        float s = sin(vW.x*0.9+uTime*1.8)*sin(vW.z*0.8-uTime*1.5) + 0.5*sin((vW.x+vW.z)*0.35+uTime);
        col += smoothstep(1.05, 1.45, s)*0.22;
        gl_FragColor = vec4(col, mix(0.36, 0.85, k));
        #include <fog_fragment>
      }`,
  });
}

// A walkable oriented rectangle (docks / rig)
function platform(cx, cz, ang, len, w, top) {
  return { cx, cz, ang, hl: len / 2, hw: w / 2, top, c: Math.cos(ang), s: Math.sin(ang) };
}
function inPlatform(p, x, z, pad = 0) {
  const dx = x - p.cx, dz = z - p.cz;
  const u = dx * p.c + dz * p.s, v = -dx * p.s + dz * p.c;
  return Math.abs(u) <= p.hl + pad && Math.abs(v) <= p.hw + pad;
}

function buildDockMesh(p, rng) {
  const g = new THREE.Group();
  const plank = toon('#b07a45'), plank2 = toon('#9a6738'), post = toon('#6b4424');
  const n = Math.floor(p.hl * 2 / 0.5);
  for (let i = 0; i < n; i++) {
    const u = -p.hl + 0.25 + i * 0.5;
    const m = mesh(BOX, i % 3 ? plank : plank2, [0, p.top - 0.08, 0], [0.46, 0.14, p.hw * 2]);
    m.position.x = u; m.rotation.y = (rng() - 0.5) * 0.04; m.receiveShadow = true;
    g.add(m);
  }
  for (let u = -p.hl + 0.3; u <= p.hl; u += 3) for (const v of [-p.hw + 0.15, p.hw - 0.15]) g.add(mesh(CYL, post, [u, p.top - 3, v], [0.13, 6, 0.13]));
  g.position.set(p.cx, 0, p.cz);
  g.rotation.y = -p.ang;
  return g;
}

function buildShop(label) {
  const g = new THREE.Group();
  const wall = toon('#f2b880'), roof = toon('#e0503c'), trim = toon('#fff4e0');
  g.add(mesh(BOX, toon('#9a6738'), [0, -0.9, 0], [5.6, 2, 4.6]));
  g.add(mesh(BOX, wall, [0, 1.4, 0], [5, 2.8, 4]));
  const r = mesh(CONE, roof, [0, 3.6, 0], [4.3, 1.8, 4.3], [0, Math.PI / 4, 0]);
  r.scale.set(4.3, 1.8, 3.6); g.add(r);
  g.add(mesh(BOX, toon('#6b4424'), [0, 1.0, 2.01], [1.4, 2.0, 0.05]));
  g.add(mesh(BOX, trim, [1.6, 1.5, 2.01], [1.0, 0.9, 0.05]));
  g.add(mesh(BOX, toon('#8fd3ff'), [1.6, 1.5, 2.03], [0.8, 0.7, 0.05]));
  g.add(mesh(BOX, toon('#c98a4a'), [0, 0.6, 3.0], [3.2, 1.2, 0.9])); // counter
  const sign = textSign([label, 'Rods · Reels · Bait · Lures'], 3.6, 1.0, '#2a6bd1');
  sign.position.set(0, 3.25, 2.25); g.add(sign);
  const crab = buildCrabKeeper(); crab.position.set(-0.8, 1.2, 3.0); crab.scale.setScalar(0.8); g.add(crab);
  g.userData.npc = crab;
  // giant fish on the roof
  return g;
}

function buildMarket() {
  const g = new THREE.Group();
  const wood = toon('#a8743f');
  g.add(mesh(BOX, toon('#8a5a2b'), [0, -0.6, 0], [5, 1.6, 2.4]));
  g.add(mesh(BOX, wood, [0, 0.55, 0], [4.6, 0.9, 1.6]));
  g.add(mesh(BOX, toon('#5ab0e0'), [0, 1.05, 0], [4.4, 0.1, 1.4])); // ice tray
  for (const x of [-2.1, 2.1]) g.add(mesh(CYL, wood, [x, 1.6, -0.5], [0.12, 3.2, 0.12]));
  g.add(mesh(BOX, toon('#ffffff'), [0, 3.2, -0.5], [4.6, 0.12, 0.4]));
  const sign = textSign(['BIRD MARKET', 'We pay in shiny coins!'], 3.8, 1.0, '#ff7a3a');
  sign.position.set(0, 2.6, -0.42); g.add(sign);
  const pel = buildPelican(); pel.position.set(-1.2, 1.1, -0.1); g.add(pel);
  const gull = buildSeagull(); gull.position.set(1.3, 1.1, -0.1); g.add(gull);
  g.userData.birds = [pel, gull];
  return g;
}

function buildFerry(def) {
  const g = new THREE.Group();
  const boat = buildBoat();
  boat.position.set(0, -0.15, 0);
  g.add(boat);
  g.userData.boat = boat;
  const sign = textSign(['FERRY', 'Sail to new islands'], 2.4, 0.9, '#2a6bd1');
  sign.position.set(0, 3.8, 0); sign.rotation.y = Math.PI / 2;
  g.add(sign);
  return g;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.islands = {};
    this.waterMats = [];
    for (const def of ISLANDS) this.islands[def.id] = this.buildIsland(def);
    const rng = mulberry32(99);
    this.clouds = new THREE.Group();
    for (const def of ISLANDS) for (let i = 0; i < 14; i++) {
      const c = buildCloud(rng);
      c.position.set(def.origin[0] + (rng() - 0.5) * 400, 45 + rng() * 25, def.origin[1] + (rng() - 0.5) * 400);
      c.userData.speed = 0.5 + rng();
      this.clouds.add(c);
    }
    scene.add(this.clouds);
  }

  buildIsland(def) {
    const [ox, oz] = def.origin;
    const g = new THREE.Group();
    g.position.set(ox, 0, oz);
    const rng = mulberry32(Math.floor(def.seed * 1000));
    const size = def.radius * 3.6, seg = 150;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(def, pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal, cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const c = terrainColor(def, pos.getY(i), pos.getX(i), pos.getZ(i), 1 - nrm.getY(i));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const terrain = new THREE.Mesh(geo, toon('#ffffff', { vertexColors: true }));
    terrain.receiveShadow = true;
    g.add(terrain);

    const waterMat = makeWaterMaterial(def);
    this.waterMats.push(waterMat);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(880, 880, 1, 1), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.renderOrder = 2;
    g.add(water);

    const I = { def, group: g, platforms: [], colliders: [], interacts: [], animated: [], spawn: null };
    const addDock = (ang, t0, t1, w, top = 0.7, tEnd = null) => {
      const R = islandRadiusAt(def, ang);
      const a = R * t0, b = R * t1;
      const cx = Math.cos(ang) * (a + b) / 2, cz = Math.sin(ang) * (a + b) / 2;
      const p = platform(cx, cz, ang, b - a, w, top);
      I.platforms.push(p);
      g.add(buildDockMesh(p, rng));
      if (tEnd) {
        const ex = Math.cos(ang) * (b - 1), ez = Math.sin(ang) * (b - 1);
        const p2 = platform(ex, ez, ang + Math.PI / 2, tEnd, 3, top);
        I.platforms.push(p2);
        g.add(buildDockMesh(p2, rng));
      }
      return p;
    };

    const place = (obj, ang, t, face = true, yoff = 0) => {
      const [x, z, h] = landPoint(def, ang, t);
      obj.position.set(x, Math.max(h, 0.3) + yoff, z);
      if (face) obj.rotation.y = Math.atan2(x, z); // face outward (+Z points away from centre)
      g.add(obj);
      return [x, z, Math.max(h, 0.3) + yoff];
    };

    // ---- shared layout ----
    const deep = def.land === 'deep';
    if (deep) {
      // Oil rig platform over the abyss
      const p = platform(0, 0, 0, 46, 46, 2.2);
      I.platforms.push(p);
      const deck = mesh(BOX, toon('#6f7884'), [0, 2.05, 0], [46, 0.3, 46]); deck.receiveShadow = true; g.add(deck);
      for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) g.add(mesh(CYL, toon('#d9a23a'), [i * 20, -10, j * 20], [1.2, 24, 1.2]));
      for (let k = -23; k <= 23; k += 2) for (const [x, z] of [[k, -23], [k, 23], [-23, k], [23, k]]) g.add(mesh(CYL, toon('#f2c94c'), [x, 2.75, z], [0.05, 1.1, 0.05]));
      for (const [x, z] of [[-23, 0], [23, 0], [0, -23], [0, 23]]) g.add(mesh(BOX, toon('#f2c94c'), [x, 3.25, z], x ? [0.1, 0.1, 46] : [46, 0.1, 0.1]));
      g.add(mesh(CYL, toon('#c94c4c'), [8, 9, -8], [0.6, 14, 0.6]));
      g.add(mesh(SPH, new THREE.MeshBasicMaterial({ color: '#ff5a5a' }), [8, 16.3, -8], [0.6, 0.6, 0.6]));
      const lamp = new THREE.PointLight('#ffd27a', 40, 40); lamp.position.set(0, 8, 0); g.add(lamp);
      const shop = buildShop('ABYSS TACKLE'); shop.position.set(-12, 2.2 + 0.9, -12); shop.rotation.y = Math.PI / 4; g.add(shop); I.animated.push(shop.userData.npc);
      I.colliders.push({ x: -12, z: -12, r: 3.3 });
      I.interacts.push({ type: 'shop', x: -12 + 2.3, z: -12 + 2.3, r: 3.2, label: 'Open the Tackle Shop' });
      const mk = buildMarket(); mk.position.set(12, 2.2 + 0.6, -12); mk.rotation.y = -Math.PI / 4; g.add(mk); I.animated.push(...mk.userData.birds);
      I.colliders.push({ x: 12, z: -12, r: 2.3 });
      I.interacts.push({ type: 'market', x: 12 - 1.5, z: -12 + 1.5, r: 3.2, label: 'Sell fish to the Birds' });
      const fr = buildFerry(def); fr.position.set(26.5, 0, 10); g.add(fr);
      I.interacts.push({ type: 'ferry', x: 22, z: 10, r: 3.5, label: 'Board the Ferry' });
      I.spawn = [0, 3, 12, 0];
      for (let i = 0; i < 10; i++) { const b = mesh(BOX, toon(['#c94c4c', '#2a6bd1', '#e3b23c'][i % 3]), [(rng() - 0.5) * 30, 2.9, (rng() - 0.5) * 30 + 6], [1.2, 1.2, 1.2], [0, rng() * 3, 0]); g.add(b); I.colliders.push({ x: b.position.x, z: b.position.z, r: 0.9 }); }
    } else {
      const shopAng = 1.15, mkAng = -0.55, ferryAng = 2.4, dockAng = 0.3, rockAng = -2.3;
      const shop = buildShop(def.id === 'starter' ? 'BAIT & TACKLE' : def.id === 'frost' ? 'ICE TACKLE' : 'CLIFF TACKLE');
      const [sx, sz] = place(shop, shopAng, 0.62, true, 0.9);
      I.animated.push(shop.userData.npc);
      I.colliders.push({ x: sx, z: sz, r: 3.3 });
      const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y));
      I.interacts.push({ type: 'shop', x: sx + fwd.x * 4, z: sz + fwd.z * 4, r: 3.2, label: 'Open the Tackle Shop' });

      const mk = buildMarket();
      const [mx, mz] = place(mk, mkAng, 0.8, false, 0.6);
      mk.rotation.y = Math.atan2(-mx, -mz); // face the island centre
      I.animated.push(...mk.userData.birds);
      I.colliders.push({ x: mx, z: mz, r: 2.4 });
      const mf = new THREE.Vector3(Math.sin(mk.rotation.y), 0, Math.cos(mk.rotation.y));
      I.interacts.push({ type: 'market', x: mx + mf.x * 2.5, z: mz + mf.z * 2.5, r: 3.2, label: 'Sell fish to the Birds' });

      const fd = addDock(ferryAng, 0.86, 1.22, 3);
      const fr = buildFerry(def);
      const R = islandRadiusAt(def, ferryAng) * 1.22;
      fr.position.set(Math.cos(ferryAng) * (R + 0.5) + Math.cos(ferryAng + Math.PI / 2) * 3, 0, Math.sin(ferryAng) * (R + 0.5) + Math.sin(ferryAng + Math.PI / 2) * 3);
      fr.rotation.y = -ferryAng + Math.PI / 2;
      g.add(fr);
      I.interacts.push({ type: 'ferry', x: Math.cos(ferryAng) * (R - 1.5), z: Math.sin(ferryAng) * (R - 1.5), r: 3.2, label: 'Board the Ferry' });

      addDock(dockAng, 0.84, 1.42, 2.6, 0.7, 9);
      if (def.id === 'starter') addDock(-1.5, 0.86, 1.25, 2.4, 0.7);
      if (def.id === 'frost') addDock(-1.4, 0.86, 1.3, 2.4, 0.7, 6);

      // Rocky fishing spot: stepping stones out into the water
      const rockCol = def.land === 'snow' ? '#9aa6b0' : def.land === 'rocky' ? '#7d776e' : '#9a9a9a';
      for (let i = 0; i < 6; i++) {
        const t = 0.95 + i * 0.07, a = rockAng + (rng() - 0.5) * 0.08;
        const R2 = islandRadiusAt(def, a) * t;
        const x = Math.cos(a) * R2, z = Math.sin(a) * R2;
        const r = mesh(new THREE.CylinderGeometry(1.5, 2.1, 8, 7), toon(rockCol), [x, -3.2 + 0.2 * rng(), z], [1, 1, 1], [0, rng() * 3, 0]);
        r.receiveShadow = true; g.add(r);
        I.platforms.push(platform(x, z, 0, 2.6, 2.6, 0.8));
      }
      const sign = textSign(['ROCKY POINT', 'Big fish lurk here'], 2.4, 0.8, '#555');
      const [rx, rz, rh] = landPoint(def, rockAng, 0.86);
      sign.position.set(rx, Math.max(rh, 0.5) + 1.8, rz); sign.rotation.y = Math.atan2(rx, rz); g.add(sign);
      g.add(mesh(CYL, toon('#6b4424'), [rx, Math.max(rh, 0.5) + 0.7, rz], [0.08, 1.6, 0.08]));

      // Props
      const avoid = [[sx, sz, 7], [mx, mz, 6]];
      const busy = (x, z) => avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r) || I.platforms.some((p) => inPlatform(p, x, z, 2));
      const nTrees = def.land === 'rocky' ? 18 : 34;
      for (let i = 0; i < nTrees; i++) {
        const a = rng() * Math.PI * 2, t = 0.15 + rng() * (def.land === 'tropical' ? 0.7 : 0.75);
        const [x, z, h] = landPoint(def, a, t);
        if (h < 1 || busy(x, z)) continue;
        const tr = def.land === 'tropical' ? buildPalm(rng) : buildPine(rng, def.land === 'snow');
        tr.position.set(x, h - 0.1, z); tr.rotation.y = rng() * 6;
        g.add(tr); I.colliders.push({ x, z, r: 0.5 });
      }
      for (let i = 0; i < (def.land === 'rocky' ? 40 : 16); i++) {
        const a = rng() * Math.PI * 2, t = 0.1 + rng() * 1.0;
        const [x, z, h] = landPoint(def, a, t);
        if (busy(x, z)) continue;
        const r = buildRock(rng, rockCol);
        const s = def.land === 'rocky' ? 1 + rng() * 2.5 : 0.5 + rng();
        r.scale.multiplyScalar(s);
        r.position.set(x, h, z); g.add(r);
        if (h > -0.5) I.colliders.push({ x, z, r: s * 1.1 });
      }
      if (def.id === 'starter') {
        // beach umbrella + campfire for charm
        const [ux, uz, uh] = landPoint(def, 0.9, 0.88);
        g.add(mesh(CYL, toon('#ffffff'), [ux, uh + 1.2, uz], [0.05, 2.4, 0.05]));
        g.add(mesh(CONE, toon('#ff6b9a'), [ux, uh + 2.5, uz], [1.6, 0.6, 1.6]));
        g.add(mesh(BOX, toon('#5ab0e0'), [ux + 1, uh + 0.05, uz], [1, 0.05, 2]));
      }
      const [px, pz, ph] = landPoint(def, 0.75, 0.45);
      I.spawn = [px, Math.max(ph, 0.5) + 2, pz, Math.atan2(px, pz) + Math.PI];
      // Island name sign near spawn
      const ns = textSign([def.name.toUpperCase()], 3.4, 0.9, '#3d7a3d');
      ns.position.set(px + 2, Math.max(ph, 0.5) + 1.6, pz + 2); ns.rotation.y = Math.atan2(-px, -pz) + Math.PI;
      g.add(ns);
    }
    this.scene.add(g);
    return I;
  }

  islandAt(x, z) {
    let best = null, bd = Infinity;
    for (const I of Object.values(this.islands)) {
      const d = Math.hypot(x - I.def.origin[0], z - I.def.origin[1]);
      if (d < bd) { bd = d; best = I; }
    }
    return best;
  }

  // Ground height (terrain or platform) at world x,z
  groundAt(x, z, I = this.islandAt(x, z)) {
    const lx = x - I.def.origin[0], lz = z - I.def.origin[1];
    let h = terrainHeight(I.def, lx, lz);
    let onPlat = false;
    for (const p of I.platforms) if (inPlatform(p, lx, lz) && p.top > h) { h = p.top; onPlat = true; }
    return { h, onPlat };
  }

  isWater(x, z) {
    const g = this.groundAt(x, z);
    return !g.onPlat && g.h < -0.35;
  }

  update(dt, t) {
    for (const m of this.waterMats) m.uniforms.uTime.value = t;
    for (const c of this.clouds.children) { c.position.x += c.userData.speed * dt; }
    for (const I of Object.values(this.islands)) for (const a of I.animated) {
      if (a.userData.head) a.userData.head.rotation.x = Math.sin(t * 2 + a.position.x) * 0.15;
      a.position.y += Math.sin(t * 3 + a.position.x * 3) * 0.002;
    }
  }
}

export { inPlatform, ISLAND_BY_ID };
