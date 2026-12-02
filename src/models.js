// Procedural, goofy low-poly models
import * as THREE from 'three';

const gradientMap = (() => {
  const data = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const matCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap, ...opts });
  delete m.unique;
  if (!opts.unique) matCache.set(key, m);
  return m;
}
const goldMat = new THREE.MeshStandardMaterial({ color: '#ffcf3f', metalness: 0.85, roughness: 0.25, emissive: '#6b4a00', emissiveIntensity: 0.35 });

const SPH = new THREE.SphereGeometry(1, 16, 12);
const SPH_LO = new THREE.SphereGeometry(1, 10, 8);
const CONE = new THREE.ConeGeometry(1, 1, 10);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);

export function mesh(geo, mat, pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  m.castShadow = true;
  return m;
}

function eye(g, x, y, z, r, angry = false) {
  const white = mesh(SPH_LO, toon('#ffffff'), [x, y, z], [r, r, r]);
  const pupil = mesh(SPH_LO, toon('#111111'), [x + r * 0.35, y, z + Math.sign(z) * r * 0.55], [r * 0.5, r * 0.5, r * 0.5]);
  g.add(white, pupil);
  if (angry) {
    const brow = mesh(BOX, toon('#222222'), [x + r * 0.2, y + r * 1.05, z], [r * 1.6, r * 0.25, r * 0.3], [0, 0, Math.sign(z) * 0.0 + 0.35]);
    g.add(brow);
  }
}

// Builds a fish model of unit-ish length, facing +X. Variant: normal | shiny | golden
export function buildFish(sp, variant = 'normal') {
  const g = new THREE.Group();
  let [c1, c2, c3] = sp.colors;
  let body = toon(c1), belly = toon(c2), fin = toon(c3);
  if (variant === 'golden') body = belly = fin = goldMat;
  if (variant === 'shiny') {
    const hue = (c) => { const col = new THREE.Color(c); const hsl = {}; col.getHSL(hsl); col.setHSL((hsl.h + 0.45) % 1, Math.min(1, hsl.s + 0.4), Math.min(0.75, hsl.l + 0.1)); return col; };
    body = toon(hue(c1), { emissive: hue(c1), emissiveIntensity: 0.25 });
    belly = toon(hue(c2), { emissive: hue(c2), emissiveIntensity: 0.2 });
    fin = toon(hue(c3), { emissive: hue(c3), emissiveIntensity: 0.25 });
  }
  const ex = sp.extras || [];

  switch (sp.shape) {
    case 'puffer': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.42, 0.4, 0.4]));
      g.add(mesh(SPH, belly, [0.02, -0.12, 0], [0.36, 0.3, 0.36]));
      for (let i = 0; i < 26; i++) {
        const phi = Math.acos(1 - 2 * (i + 0.5) / 26), th = Math.PI * (1 + Math.sqrt(5)) * i;
        const d = new THREE.Vector3(Math.cos(th) * Math.sin(phi), Math.cos(phi), Math.sin(th) * Math.sin(phi));
        const s = mesh(CONE, fin, d.clone().multiplyScalar(0.43).toArray(), [0.04, 0.14, 0.04]);
        s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        g.add(s);
      }
      g.add(mesh(CONE, fin, [-0.45, 0, 0], [0.12, 0.2, 0.04], [0, 0, Math.PI / 2]));
      g.add(mesh(SPH_LO, toon('#ff8fa3'), [0.41, -0.05, 0], [0.06, 0.05, 0.08]));
      eye(g, 0.28, 0.15, 0.2, 0.09); eye(g, 0.28, 0.15, -0.2, 0.09);
      break;
    }
    case 'chonk': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.5, 0.42, 0.4]));
      g.add(mesh(SPH, belly, [0.08, -0.17, 0], [0.42, 0.3, 0.36]));
      g.add(mesh(SPH, belly, [0.3, -0.26, 0], [0.18, 0.12, 0.2])); // double chin
      g.add(mesh(CONE, fin, [-0.55, 0.02, 0], [0.12, 0.16, 0.03], [0, 0, Math.PI / 2]));
      g.add(mesh(CONE, fin, [0.0, 0.42, 0], [0.08, 0.12, 0.02]));
      g.add(mesh(SPH_LO, fin, [0.1, -0.15, 0.4], [0.1, 0.04, 0.06], [0.5, 0, 0]));
      g.add(mesh(SPH_LO, fin, [0.1, -0.15, -0.4], [0.1, 0.04, 0.06], [-0.5, 0, 0]));
      g.add(mesh(SPH_LO, toon('#d46a6a'), [0.49, -0.04, 0], [0.04, 0.035, 0.1])); // lips
      eye(g, 0.4, 0.12, 0.17, 0.05); eye(g, 0.4, 0.12, -0.17, 0.05);
      if (ex.includes('crown')) {
        const crown = mesh(CYL, goldMat, [0.15, 0.45, 0], [0.12, 0.08, 0.12]);
        g.add(crown);
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mesh(CONE, goldMat, [0.15 + Math.cos(a) * 0.1, 0.53, Math.sin(a) * 0.1], [0.03, 0.08, 0.03])); }
      }
      if (ex.includes('icecap')) g.add(mesh(SPH, toon('#ffffff'), [0.05, 0.33, 0], [0.32, 0.12, 0.3]));
      if (ex.includes('barnacles')) for (let i = 0; i < 9; i++) g.add(mesh(SPH_LO, toon('#d9d2c3'), [Math.sin(i * 2.1) * 0.35, 0.25 + Math.cos(i * 1.3) * 0.1, Math.cos(i * 2.7) * 0.3], [0.05, 0.04, 0.05]));
      break;
    }
    case 'octopus': {
      g.add(mesh(SPH, body, [0, 0.12, 0], [0.26, 0.3, 0.26]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const t = new THREE.Group();
        t.position.set(Math.cos(a) * 0.12, -0.08, Math.sin(a) * 0.12);
        t.rotation.y = -a;
        for (let k = 0; k < 4; k++) t.add(mesh(SPH_LO, k % 2 ? belly : body, [0.08 + k * 0.1, -k * 0.03, 0], [0.07 - k * 0.012, 0.05 - k * 0.008, 0.06 - k * 0.01]));
        t.userData.tentacle = true;
        g.add(t);
      }
      eye(g, 0.2, 0.12, 0.11, 0.07); eye(g, 0.2, 0.12, -0.11, 0.07);
      g.rotation.z = 0;
      break;
    }
    case 'eel': {
      for (let i = 0; i < 6; i++) g.add(mesh(SPH, i % 2 ? belly : body, [0.45 - i * 0.18, 0, 0], [0.14 - i * 0.012, 0.11 - i * 0.01, 0.1 - i * 0.01]));
      g.add(mesh(CONE, fin, [-0.62, 0, 0], [0.06, 0.18, 0.02], [0, 0, Math.PI / 2]));
      g.add(mesh(CONE, fin, [0.62, 0, 0], [0.05, 0.12, 0.05], [0, 0, -Math.PI / 2]));
      eye(g, 0.5, 0.06, 0.08, 0.045, true); eye(g, 0.5, 0.06, -0.08, 0.045, true);
      if (ex.includes('bigmouth')) { g.add(mesh(SPH, toon('#111'), [0.6, -0.06, 0], [0.16, 0.12, 0.16])); for (let i = 0; i < 5; i++) g.add(mesh(CONE, toon('#fff'), [0.68, 0.02, -0.1 + i * 0.05], [0.012, 0.05, 0.012], [Math.PI, 0, 0])); }
      break;
    }
    case 'jelly': {
      const tr = variant === 'normal' ? toon(c1, { transparent: true, opacity: 0.8 }) : body;
      g.add(mesh(SPH, tr, [0, 0.1, 0], [0.32, 0.26, 0.32]));
      g.add(mesh(SPH, belly, [0, 0.0, 0], [0.26, 0.08, 0.26]));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const t = new THREE.Group(); t.position.set(Math.cos(a) * 0.18, -0.02, Math.sin(a) * 0.18);
        for (let k = 0; k < 4; k++) t.add(mesh(SPH_LO, fin, [Math.sin(k * 1.3) * 0.03, -0.07 - k * 0.09, 0], [0.025, 0.05, 0.025]));
        t.userData.tentacle = true;
        g.add(t);
      }
      eye(g, 0.27, 0.14, 0.1, 0.05); eye(g, 0.27, 0.14, -0.1, 0.05);
      g.add(mesh(SPH_LO, toon('#ff6b9a'), [0.3, 0.06, 0], [0.02, 0.03, 0.05])); // little smile
      break;
    }
    case 'ray': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.42, 0.07, 0.55]));
      g.add(mesh(SPH, belly, [0.02, -0.03, 0], [0.36, 0.05, 0.48]));
      for (const s of [1, -1]) g.add(mesh(CONE, body, [-0.05, 0, 0.58 * s], [0.12, 0.25, 0.03], [s * Math.PI / 2, 0, 0.3]));
      g.add(mesh(SPH, body, [0.05, 0.03, 0], [0.22, 0.08, 0.16]));
      const tail = mesh(CYL, fin, [-0.6, 0, 0], [0.015, 0.6, 0.015], [0, 0, Math.PI / 2]); tail.userData.tail = true; g.add(tail);
      g.add(mesh(SPH_LO, toon('#ff8fa3'), [0.3, -0.03, 0], [0.04, 0.02, 0.07]));
      eye(g, 0.18, 0.09, 0.08, 0.045); eye(g, 0.18, 0.09, -0.08, 0.045);
      if (ex.includes('disco')) for (let i = 0; i < 12; i++) g.add(mesh(SPH_LO, new THREE.MeshBasicMaterial({ color: ['#ff6bd6', '#6bf0ff', '#fff27a', '#7dff9a'][i % 4] }), [Math.sin(i * 2.1) * 0.3, 0.06, Math.cos(i * 1.7) * 0.32], [0.035, 0.02, 0.035]));
      g.userData.flap = true;
      break;
    }
    case 'can': {
      g.add(mesh(CYL, body, [0, 0, 0], [0.14, 0.4, 0.14], [0, 0, Math.PI / 2 - 0.3]));
      g.add(mesh(CYL, belly, [0, 0, 0], [0.145, 0.12, 0.145], [0, 0, Math.PI / 2 - 0.3]));
      g.add(mesh(CYL, fin, [0.19, 0.06, 0], [0.13, 0.02, 0.13], [0, 0, Math.PI / 2 - 0.3]));
      break;
    }
    case 'boot': {
      g.add(mesh(BOX, body, [0, 0.12, 0], [0.18, 0.32, 0.16]));
      g.add(mesh(BOX, body, [0.12, -0.03, 0], [0.38, 0.12, 0.17]));
      g.add(mesh(BOX, fin, [0.1, -0.1, 0], [0.42, 0.04, 0.18]));
      g.add(mesh(CYL, belly, [0, 0.3, 0], [0.07, 0.06, 0.07]));
      break;
    }
    case 'toaster': {
      g.add(mesh(BOX, body, [0, 0, 0], [0.4, 0.26, 0.22]));
      g.add(mesh(BOX, belly, [0.05, 0.13, 0.04], [0.25, 0.02, 0.04]));
      g.add(mesh(BOX, belly, [0.05, 0.13, -0.04], [0.25, 0.02, 0.04]));
      break;
    }
    case 'crab': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.28, 0.12, 0.24]));
      for (const s of [1, -1]) {
        g.add(mesh(SPH_LO, fin, [0.3, 0.02, 0.22 * s], [0.12, 0.07, 0.08]));
        g.add(mesh(CONE, fin, [0.42, 0.04, 0.2 * s], [0.05, 0.12, 0.03], [0, 0, -Math.PI / 2]));
        for (let i = 0; i < 3; i++) g.add(mesh(CYL, fin, [-0.1 + i * 0.1, -0.08, 0.27 * s], [0.015, 0.16, 0.015], [s * 0.9, 0, 0]));
        g.add(mesh(CYL, fin, [0.18, 0.12, 0.07 * s], [0.012, 0.1, 0.012]));
      }
      eye(g, 0.18, 0.19, 0.07, 0.04); eye(g, 0.18, 0.19, -0.07, 0.04);
      if (ex.includes('shell')) { g.add(mesh(CONE, toon('#f2d4a6'), [-0.05, 0.2, 0], [0.24, 0.4, 0.24], [0, 0, 0.5])); g.add(mesh(SPH_LO, toon('#d9a86b'), [-0.12, 0.08, 0], [0.22, 0.14, 0.22])); }
      if (ex.includes('fur')) for (let i = 0; i < 14; i++) g.add(mesh(SPH_LO, belly, [Math.sin(i * 1.7) * 0.2, 0.08, Math.cos(i * 2.3) * 0.18], [0.07, 0.05, 0.07]));
      break;
    }
    case 'shark': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.55, 0.15, 0.14]));
      g.add(mesh(SPH, belly, [0.05, -0.05, 0], [0.48, 0.1, 0.12]));
      g.add(mesh(CONE, fin, [0, 0.2, 0], [0.08, 0.22, 0.02], [0, 0, -0.3]));
      g.add(mesh(CONE, fin, [-0.6, 0.04, 0], [0.08, 0.25, 0.02], [0, 0, Math.PI / 2 + 0.3]));
      g.add(mesh(CYL, body, [0.52, 0.02, 0], [0.05, 0.42, 0.05], [Math.PI / 2, 0, 0])); // nail head bar
      g.add(mesh(CONE, fin, [0.66, 0.02, 0], [0.04, 0.2, 0.04], [0, 0, -Math.PI / 2])); // the nail!
      eye(g, 0.54, 0.05, 0.2, 0.04, true); eye(g, 0.54, 0.05, -0.2, 0.04, true);
      break;
    }
    case 'angler': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.32, 0.27, 0.25]));
      g.add(mesh(SPH, toon('#1a1a1a'), [0.22, -0.06, 0], [0.12, 0.1, 0.18]));
      for (let i = 0; i < 6; i++) g.add(mesh(CONE, toon('#ffffff'), [0.3, -0.02, -0.12 + i * 0.05], [0.015, 0.05, 0.015], [Math.PI, 0, 0]));
      g.add(mesh(CYL, fin, [0.22, 0.3, 0], [0.012, 0.25, 0.012], [0, 0, -0.6]));
      const bulb = mesh(SPH_LO, new THREE.MeshBasicMaterial({ color: '#fff27a' }), [0.36, 0.42, 0], [0.06, 0.06, 0.06]);
      g.add(bulb);
      g.add(mesh(CONE, fin, [-0.35, 0, 0], [0.1, 0.18, 0.03], [0, 0, Math.PI / 2]));
      eye(g, 0.24, 0.12, 0.12, 0.04); eye(g, 0.24, 0.12, -0.12, 0.08);
      break;
    }
    case 'squid': {
      const tr = variant === 'normal' ? toon(c1, { transparent: true, opacity: 0.75 }) : body;
      g.add(mesh(SPH, tr, [0.1, 0, 0], [0.38, 0.14, 0.14]));
      g.add(mesh(CONE, tr, [0.48, 0, 0], [0.16, 0.2, 0.04], [0, 0, -Math.PI / 2]));
      for (let i = 0; i < 6; i++) g.add(mesh(CYL, tr, [-0.42, (i % 3 - 1) * 0.06, (i < 3 ? 1 : -1) * 0.05], [0.02, 0.36, 0.02], [0, 0, Math.PI / 2]));
      eye(g, -0.12, 0.05, 0.12, 0.06); eye(g, -0.12, 0.05, -0.12, 0.06);
      break;
    }
    case 'disc': {
      g.add(mesh(SPH, body, [0, 0, 0], [0.4, 0.42, 0.1]));
      g.add(mesh(CONE, fin, [0, 0.5, 0], [0.08, 0.3, 0.03]));
      g.add(mesh(CONE, fin, [0, -0.5, 0], [0.08, 0.3, 0.03], [Math.PI, 0, 0]));
      g.add(mesh(BOX, fin, [-0.38, 0, 0], [0.06, 0.4, 0.05]));
      eye(g, 0.28, 0.12, 0.08, 0.06);
      eye(g, 0.28, 0.12, -0.08, 0.06);
      g.add(mesh(BOX, toon('#334'), [0.38, -0.05, 0], [0.02, 0.02, 0.08], [0, 0, 0.4])); // sad mouth
      break;
    }
    case 'rock': {
      const r = mesh(new THREE.DodecahedronGeometry(1, 0), body, [0, 0, 0], [0.3, 0.22, 0.25]);
      g.add(r);
      g.add(mesh(CONE, fin, [-0.3, 0, 0], [0.06, 0.12, 0.02], [0, 0, Math.PI / 2]));
      eye(g, 0.22, 0.08, 0.12, 0.05); eye(g, 0.22, 0.08, -0.12, 0.05);
      break;
    }
    default: { // classic fish
      g.add(mesh(SPH, body, [0, 0, 0], [0.5, 0.26, 0.17]));
      g.add(mesh(SPH, belly, [0.04, -0.09, 0], [0.42, 0.15, 0.15]));
      const tail = mesh(CONE, fin, [-0.56, 0, 0], [0.16, 0.24, 0.035], [0, 0, Math.PI / 2]);
      tail.userData.tail = true;
      g.add(tail);
      g.add(mesh(CONE, fin, [-0.02, 0.28, 0], [0.12, 0.18, 0.02], [0, 0, 0.5]));
      g.add(mesh(SPH_LO, fin, [0.12, -0.08, 0.16], [0.09, 0.03, 0.06], [0.6, 0, 0]));
      g.add(mesh(SPH_LO, fin, [0.12, -0.08, -0.16], [0.09, 0.03, 0.06], [-0.6, 0, 0]));
      eye(g, 0.32, 0.07, 0.12, 0.075, ex.includes('frown')); eye(g, 0.32, 0.07, -0.12, 0.075, ex.includes('frown'));
      if (ex.includes('nose')) g.add(mesh(SPH_LO, toon('#ff2a2a'), [0.52, 0.0, 0], [0.08, 0.08, 0.08]));
      if (ex.includes('mustache')) { g.add(mesh(SPH_LO, toon('#3a2a1a'), [0.46, -0.06, 0.05], [0.04, 0.025, 0.06], [0.4, 0, 0])); g.add(mesh(SPH_LO, toon('#3a2a1a'), [0.46, -0.06, -0.05], [0.04, 0.025, 0.06], [-0.4, 0, 0])); }
      if (ex.includes('stripes')) for (const x of [0.15, -0.15]) g.add(mesh(SPH, toon('#ffffff'), [x, 0, 0], [0.05, 0.25, 0.175]));
      if (ex.includes('lips')) { g.add(mesh(SPH_LO, toon('#ff3a6b'), [0.5, 0.0, 0], [0.06, 0.035, 0.08])); g.add(mesh(SPH_LO, toon('#ff3a6b'), [0.5, -0.05, 0], [0.06, 0.035, 0.08])); }
      if (ex.includes('sunglasses')) { const blk = toon('#111111'); g.add(mesh(BOX, blk, [0.36, 0.08, 0.13], [0.12, 0.08, 0.04])); g.add(mesh(BOX, blk, [0.36, 0.08, -0.13], [0.12, 0.08, 0.04])); g.add(mesh(BOX, blk, [0.42, 0.1, 0], [0.02, 0.02, 0.26])); }
      if (ex.includes('bowtie')) { const red = toon('#e23a3a'); g.add(mesh(CONE, red, [0.24, -0.16, 0.05], [0.05, 0.1, 0.03], [Math.PI / 2, 0, 0])); g.add(mesh(CONE, red, [0.24, -0.16, -0.05], [0.05, 0.1, 0.03], [-Math.PI / 2, 0, 0])); g.add(mesh(SPH_LO, red, [0.24, -0.16, 0], [0.03, 0.03, 0.03])); }
      if (ex.includes('sword')) g.add(mesh(CONE, toon(variant === 'golden' ? '#ffcf3f' : '#e8e2d0'), [0.82, 0.02, 0], [0.035, 0.65, 0.035], [0, 0, -Math.PI / 2]));
      if (ex.includes('scarf')) g.add(mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), toon('#e23a5a'), [0.2, -0.01, 0], [1, 1.25, 0.95], [0, Math.PI / 2, 0]));
      break;
    }
  }
  if (variant !== 'normal') addSparkles(g, variant);
  g.userData.shape = sp.shape;
  return g;
}

function addSparkles(g, variant) {
  const n = 10, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 1.1; pos[i * 3 + 1] = (Math.random() - 0.5) * 0.8; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.7; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: variant === 'golden' ? '#fff3a0' : '#ffffff', size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.userData.sparkle = true;
  g.add(pts);
}

// Simple per-frame wiggle for fish models
export function animateFish(g, t, speed = 1) {
  g.children.forEach((c, i) => {
    if (c.userData.tail) c.rotation.y = Math.sin(t * 10 * speed) * 0.5;
    if (c.userData.tentacle) c.rotation.z = Math.sin(t * 4 + i) * 0.35;
    if (g.userData.flap && i < 2) c.rotation.x = Math.sin(t * 3 * speed) * 0.25;
    if (c.userData.sparkle) { c.rotation.y = t * 1.5; c.material.opacity = 0.5 + 0.5 * Math.sin(t * 6); }
  });
}

// ------------------------------ Players ------------------------------
export function buildPlayer(color) {
  const g = new THREE.Group();
  const body = toon(color);
  g.add(mesh(new THREE.CapsuleGeometry(0.38, 0.7, 4, 10), body, [0, 0.75, 0]));
  g.add(mesh(SPH, toon('#ffd9b3'), [0, 1.55, 0], [0.32, 0.32, 0.32]));
  // big goofy eyes facing +Z (forward)
  for (const s of [1, -1]) {
    g.add(mesh(SPH_LO, toon('#ffffff'), [0.12 * s, 1.6, 0.26], [0.1, 0.12, 0.08]));
    g.add(mesh(SPH_LO, toon('#111111'), [0.12 * s, 1.6, 0.33], [0.045, 0.055, 0.03]));
  }
  g.add(mesh(SPH_LO, toon('#ff9e8a'), [0, 1.5, 0.31], [0.06, 0.05, 0.05]));
  // bucket hat
  g.add(mesh(CYL, toon('#f0e2b6'), [0, 1.82, 0], [0.3, 0.16, 0.3]));
  g.add(mesh(CYL, toon('#e3d29c'), [0, 1.74, 0], [0.46, 0.03, 0.46]));
  // rod in right hand
  const rod = new THREE.Group();
  rod.position.set(-0.42, 0.95, 0.25);
  rod.rotation.x = -0.9;
  rod.add(mesh(CYL, toon('#8a5a2b'), [0, 1.0, 0], [0.025, 2.0, 0.025]));
  const tip = new THREE.Object3D(); tip.position.set(0, 2.0, 0); rod.add(tip);
  g.add(rod);
  g.userData.rod = rod;
  g.userData.rodTip = tip;
  return g;
}

export function nameTag(text, color = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(4, 8, 248, 48, 20); ctx.fill();
  ctx.font = 'bold 30px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(text.slice(0, 14), 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(1.6, 0.4, 1);
  s.renderOrder = 10;
  return s;
}

export function textSign(lines, w = 3, h = 1.2, bg = '#7a4a24', fg = '#fff6d6') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fs = Math.min(70, c.height / (lines.length + 0.6));
  lines.forEach((l, i) => { ctx.font = `bold ${i === 0 ? fs : fs * 0.65}px Fredoka, system-ui, sans-serif`; ctx.fillText(l, c.width / 2, c.height * (i + 0.8) / (lines.length + 0.6)); });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  back.rotation.y = Math.PI;
  g.add(front, back);
  return g;
}

// ------------------------------ NPC birds ------------------------------
export function buildPelican() {
  const g = new THREE.Group();
  const white = toon('#f7f4ec'), cream = toon('#efe3c4'), grey = toon('#b9b3a6'), dark = toon('#3a3a40');
  const orange = toon('#ff9a2f'), beakCol = toon('#ffb347'), pouchCol = toon('#ffcf8a', { transparent: true, opacity: 0.92 });
  // body + belly
  g.add(mesh(SPH, white, [0, 0.72, -0.05], [0.42, 0.46, 0.5], [0.25, 0, 0]));
  g.add(mesh(SPH, cream, [0, 0.62, 0.12], [0.34, 0.36, 0.36], [0.25, 0, 0]));
  // tail fan
  for (let i = -1; i <= 1; i++) g.add(mesh(SPH_LO, grey, [i * 0.1, 0.62, -0.55], [0.07, 0.04, 0.22], [-0.4, i * 0.3, 0]));
  // wings with dark flight feathers
  for (const s of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0.38 * s, 0.82, -0.05); w.rotation.z = 0.15 * s;
    w.add(mesh(SPH, grey, [0, 0, 0], [0.1, 0.3, 0.42], [0.3, 0, 0]));
    for (let k = 0; k < 4; k++) w.add(mesh(SPH_LO, dark, [0.02 * s, -0.12 - k * 0.03, -0.3 - k * 0.07], [0.05, 0.05, 0.16], [0.5, 0, 0]));
    w.add(mesh(SPH_LO, white, [0.03 * s, 0.14, 0.12], [0.08, 0.12, 0.16]));
    g.add(w);
    // legs + webbed feet
    g.add(mesh(CYL, orange, [0.14 * s, 0.17, 0.02], [0.035, 0.34, 0.035]));
    const foot = mesh(new THREE.ConeGeometry(1, 1, 3), orange, [0.14 * s, 0.02, 0.12], [0.11, 0.03, 0.14], [Math.PI / 2, 0, 0]);
    foot.scale.set(0.11, 0.18, 0.03); g.add(foot);
  }
  // S-shaped neck
  const neck = [[0, 1.05, 0.12, 0.15], [0, 1.2, 0.2, 0.13], [0, 1.33, 0.18, 0.12], [0, 1.45, 0.12, 0.12]];
  for (const [x, y, z, r] of neck) g.add(mesh(SPH_LO, white, [x, y, z], [r, r * 1.1, r]));
  // head group (animated)
  const head = new THREE.Group(); head.position.set(0, 1.56, 0.12);
  head.add(mesh(SPH, white, [0, 0, 0], [0.17, 0.16, 0.19]));
  head.add(mesh(SPH_LO, toon('#fff2a8'), [0, 0.1, -0.06], [0.12, 0.08, 0.12])); // pale yellow crown
  for (let i = 0; i < 3; i++) head.add(mesh(CONE, toon('#ffe27a'), [0, 0.17, -0.1 - i * 0.05], [0.025, 0.12, 0.025], [-0.8 - i * 0.2, 0, 0])); // crest tuft
  for (const s of [1, -1]) {
    head.add(mesh(SPH_LO, toon('#ffd23f'), [0.12 * s, 0.04, 0.07], [0.05, 0.05, 0.035]));
    head.add(mesh(SPH_LO, toon('#111'), [0.14 * s, 0.04, 0.09], [0.028, 0.028, 0.02]));
    head.add(mesh(SPH_LO, toon('#fff'), [0.15 * s, 0.055, 0.1], [0.01, 0.01, 0.008]));
    head.add(mesh(BOX, toon('#555'), [0.12 * s, 0.1, 0.08], [0.07, 0.015, 0.02], [0, 0, -0.3 * s])); // grumpy brow
  }
  // long beak: upper mandible, hooked red tip, lower jaw and stretchy pouch
  const upper = mesh(BOX, beakCol, [0, -0.02, 0.48], [0.1, 0.05, 0.66]);
  head.add(upper);
  head.add(mesh(BOX, toon('#ff7a3a'), [0, 0.005, 0.48], [0.03, 0.02, 0.6])); // ridge
  head.add(mesh(SPH_LO, toon('#e23a3a'), [0, -0.04, 0.82], [0.04, 0.04, 0.05])); // hook
  head.add(mesh(BOX, orange, [0, -0.07, 0.46], [0.09, 0.025, 0.6]));
  const pouch = mesh(SPH, pouchCol, [0, -0.17, 0.4], [0.09, 0.13, 0.3]);
  head.add(pouch);
  // a fish tail sticking out of the pouch, obviously
  head.add(mesh(CONE, toon('#7fb8e6'), [0.06, -0.08, 0.66], [0.05, 0.1, 0.015], [0, 0.3, -0.9]));
  g.add(head);
  // captain's hat, because he runs the market
  head.add(mesh(CYL, toon('#1f3a6b'), [0, 0.17, -0.01], [0.13, 0.06, 0.13]));
  head.add(mesh(CYL, toon('#ffffff'), [0, 0.22, -0.01], [0.16, 0.04, 0.16]));
  head.add(mesh(BOX, toon('#111'), [0, 0.15, 0.12], [0.2, 0.02, 0.08]));
  g.userData.head = head;
  g.userData.pouch = pouch;
  g.scale.setScalar(1.15);
  return g;
}

export function buildSeagull() {
  const g = new THREE.Group();
  const white = toon('#ffffff'), grey = toon('#a9b4bf'), yellow = toon('#ffd23f');
  g.add(mesh(SPH, white, [0, 0.55, 0], [0.28, 0.32, 0.36]));
  g.add(mesh(SPH, white, [0, 0.98, 0.12], [0.18, 0.18, 0.18]));
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.12);
  head.add(mesh(CONE, yellow, [0, -0.02, 0.26], [0.05, 0.22, 0.05], [Math.PI / 2, 0, 0]));
  head.add(mesh(SPH_LO, toon('#ff3a3a'), [0, -0.05, 0.3], [0.02, 0.02, 0.02]));
  g.add(head);
  g.userData.head = head;
  for (const s of [1, -1]) {
    g.add(mesh(SPH_LO, toon('#ffffff'), [0.1 * s, 1.03, 0.25], [0.05, 0.05, 0.05]));
    g.add(mesh(SPH_LO, toon('#111'), [0.11 * s, 1.03, 0.29], [0.028, 0.028, 0.028]));
    g.add(mesh(BOX, toon('#333'), [0.1 * s, 1.1, 0.27], [0.08, 0.02, 0.02], [0, 0, -0.45 * s])); // angry brows
    g.add(mesh(SPH, grey, [0.28 * s, 0.6, -0.05], [0.08, 0.22, 0.32], [0.2, 0, 0.15 * s]));
    g.add(mesh(CYL, yellow, [0.1 * s, 0.12, 0], [0.025, 0.25, 0.025]));
  }
  return g;
}

export function buildCrabKeeper() {
  const g = new THREE.Group();
  const red = toon('#ff5a3a');
  g.add(mesh(SPH, red, [0, 0.4, 0], [0.5, 0.3, 0.4]));
  for (const s of [1, -1]) {
    g.add(mesh(CYL, red, [0.15 * s, 0.85, 0.15], [0.03, 0.35, 0.03]));
    g.add(mesh(SPH_LO, toon('#fff'), [0.15 * s, 1.05, 0.15], [0.09, 0.09, 0.09]));
    g.add(mesh(SPH_LO, toon('#111'), [0.15 * s, 1.05, 0.23], [0.04, 0.04, 0.03]));
    g.add(mesh(SPH, red, [0.6 * s, 0.6, 0.3], [0.22, 0.14, 0.12]));
  }
  g.add(mesh(CYL, toon('#2a6bd1'), [0, 0.72, 0], [0.2, 0.15, 0.2])); // tiny hat
  return g;
}

export function buildBoat() {
  const g = new THREE.Group();
  const wood = toon('#b5703a'), dark = toon('#7a4520');
  g.add(mesh(BOX, wood, [0, 0.3, 0], [2.2, 0.6, 5]));
  g.add(mesh(CONE, wood, [0, 0.3, 3.0], [1.1, 1.2, 0.3], [Math.PI / 2, 0, 0]));
  g.add(mesh(BOX, dark, [0, 0.62, 0], [2.0, 0.06, 4.6]));
  g.add(mesh(CYL, toon('#eee'), [0, 2.2, 0.3], [0.08, 3.4, 0.08]));
  g.add(mesh(new THREE.PlaneGeometry(1.8, 2.4), toon('#ff6b6b', { side: THREE.DoubleSide }), [0, 2.4, -0.1], [1, 1, 1], [0, Math.PI / 2, 0]));
  return g;
}

export function buildPalm(rng) {
  const g = new THREE.Group();
  const trunk = toon('#a8763e'), leaf = toon('#4fbf4a');
  let x = 0, y = 0; const lean = (rng() - 0.5) * 0.5;
  for (let i = 0; i < 7; i++) { g.add(mesh(CYL, trunk, [x, y + 0.4, 0], [0.18 - i * 0.012, 0.8, 0.18 - i * 0.012], [0, 0, -lean * i * 0.1])); y += 0.78; x += lean * i * 0.1; }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const l = mesh(SPH, leaf, [x + Math.cos(a) * 1.0, y - 0.15, Math.sin(a) * 1.0], [1.3, 0.08, 0.35]);
    l.rotation.y = -a; l.rotation.z = -0.35;
    g.add(l);
  }
  g.add(mesh(SPH_LO, toon('#6b4a20'), [x + 0.2, y - 0.3, 0.1], [0.18, 0.18, 0.18]));
  return g;
}

export function buildPine(rng, snowy) {
  const g = new THREE.Group();
  const s = 0.8 + rng() * 0.7;
  g.add(mesh(CYL, toon('#6b4a2b'), [0, 0.6 * s, 0], [0.2 * s, 1.2 * s, 0.2 * s]));
  const green = toon(snowy ? '#3f7a5a' : '#3d8a4a');
  for (let i = 0; i < 3; i++) {
    g.add(mesh(CONE, green, [0, (1.6 + i * 1.0) * s, 0], [(1.5 - i * 0.4) * s, 1.6 * s, (1.5 - i * 0.4) * s]));
    if (snowy) g.add(mesh(CONE, toon('#ffffff'), [0, (1.95 + i * 1.0) * s, 0], [(0.9 - i * 0.25) * s, 0.8 * s, (0.9 - i * 0.25) * s]));
  }
  return g;
}

export function buildRock(rng, color = '#8f8f8f') {
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const m = mesh(geo, toon(color), [0, 0, 0], [1 + rng() * 0.8, 0.55 + rng() * 0.5, 1 + rng() * 0.8], [0, rng() * 6, 0]);
  m.receiveShadow = true;
  return m;
}

export function buildCloud(rng) {
  const g = new THREE.Group();
  const m = toon('#ffffff');
  for (let i = 0; i < 5; i++) g.add(mesh(SPH_LO, m, [i * 4 - 8, rng() * 2, rng() * 4], [5 + rng() * 3, 2.5 + rng() * 1.5, 4], [0, 0, 0]));
  g.children.forEach((c) => (c.castShadow = false));
  return g;
}

export { SPH, SPH_LO, CONE, BOX, CYL };
