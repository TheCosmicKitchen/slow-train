// Town life kit: little shops with things in them, critters, and townsfolk who walk about.
// Everything is built in a parent group's local space. Shops open toward -z (the track).
import * as THREE from 'three';
import { spawn } from './assets.js';
import { textSprite } from './world.js';
import { fitChair } from './anthro.js';

export const LIFE_KEYS = [
  'chars/character-female-b', 'chars/character-female-e', 'chars/character-male-a', 'chars/character-male-b',
  'chars/character-male-c', 'chars/character-male-d', 'chars/character-male-f',
  'food/lollypop', 'food/candy-bar', 'food/popsicle', 'food/ice-cream-cne', 'food/sundae', 'food/ice-cream-cup',
  'food/loaf', 'food/loaf-baguette', 'food/croissant', 'food/cake', 'food/cupcake', 'food/donut-sprinkles',
  'food/watermelon', 'food/pineapple', 'food/coconut', 'food/lemon', 'food/orange', 'food/banana', 'food/apple', 'food/grapes',
  'food/mussel', 'food/cup', 'food/bottle-oil',
  'furniture/chairRounded', 'furniture/bathroomMirror', 'furniture/bookcaseOpen', 'furniture/cardboardBoxClosed',
  'furniture/cardboardBoxOpen', 'furniture/pottedPlant', 'furniture/stoolBar',
  'pirate/crate', 'commercial/detail-parasol-a', 'food/fries', 'pirate/boat-row-large', 'pirate/bottle',
  'holiday/rocks-small',
  'chars/wheelchair', 'chars/wheelchair-power', 'chars/wheelchair-deluxe',
];

// Put a character in a wheelchair. The chair goes inside the character's scaled model so they share units,
// and the character uses the pack's own wheelchair animations (never a walk cycle).
export function seatInChair(c, chairKey = 'chars/wheelchair') {
  const inner = c.children[0];
  const chair = spawn(chairKey, { scale: 1, ground: false });
  inner.add(chair); c.userData.chair = chair; fitChair(c, chair); return chair;
}

const MATS = new Map();
export const mat = c => { if (!MATS.has(c)) MATS.set(c, new THREE.MeshLambertMaterial({ color: c, flatShading: true })); return MATS.get(c); };
export function box(w, h, d, c) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.castShadow = true; m.receiveShadow = true; return m; }
function ball(r, c, sx = 1, sy = 1, sz = 1, seg = 8) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), mat(c)); m.scale.set(sx, sy, sz); m.castShadow = true; return m; }
function put(p, o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ------------------------------------------------------------------ shops
// Opens toward -z. Front edge at z=0, back wall at z=d. Returns where to put goods and the keeper.
export function makeShop({ name, w = 5, d = 4, h = 3.4, wall = 0xd99a6c, trim = 0xa3412c, stripe = 0xfbf8f1, inner }) {
  const g = new THREE.Group();
  const innerC = inner ?? new THREE.Color(wall).lerp(new THREE.Color(0xfbf3e4), 0.55).getHex();
  put(g, box(w, 0.06, d, 0xcdb48a), 0, 0.03, d / 2);
  put(g, box(w, h, 0.3, wall), 0, h / 2, d - 0.15);
  put(g, box(w - 0.62, h - 0.9, 0.02, innerC), 0, (h - 0.9) / 2, d - 0.31);
  for (const s of [-1, 1]) {
    put(g, box(0.3, h, d, wall), s * (w / 2 - 0.15), h / 2, d / 2);
    put(g, box(0.02, h - 0.9, d - 0.6, innerC), s * (w / 2 - 0.31), (h - 0.9) / 2, d / 2);
    put(g, box(0.5, h, 0.42, wall), s * (w / 2 - 0.25), h / 2, 0.21);
  }
  put(g, box(w, 0.9, 0.42, wall), 0, h - 0.45, 0.21);
  put(g, box(w + 0.04, 0.12, 0.46, trim), 0, h - 0.95, 0.21);
  put(g, box(w + 0.2, 0.25, d + 0.2, new THREE.Color(wall).multiplyScalar(0.85).getHex()), 0, h + 0.12, d / 2);
  // rounded parapet bumps and roof beams poking out (adobe)
  for (const s of [-1, 1]) { const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10, 1, false, 0, Math.PI), mat(wall)); bump.rotation.x = Math.PI / 2; bump.rotation.z = Math.PI / 2; put(g, bump, s * (w / 2 - 0.8), h + 0.25, 0.05); }
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 0.9) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6), mat(0x7a4a30)); v.rotation.x = Math.PI / 2; put(g, v, x, h - 0.15, -0.1); }
  // striped awning
  const N = Math.max(6, Math.round(w / 0.45)), sw = (w - 0.3) / N;
  for (let i = 0; i < N; i++) {
    const c = i % 2 ? stripe : trim, x = -w / 2 + 0.15 + sw * (i + 0.5);
    const a = box(sw, 0.04, 1.3, c); a.rotation.x = 0.38; put(g, a, x, h - 1.25, -0.58);
    const v = box(sw, 0.28, 0.03, c); put(g, v, x, h - 1.62, -1.18);
  }
  // counter and shelves
  put(g, box(w - 1.3, 0.8, 0.6, trim), 0, 0.4, 0.95);
  put(g, box(w - 1.15, 0.06, 0.72, 0xf3ead8), 0, 0.83, 0.95);
  for (const y of [1.3, 2.1]) put(g, box(w - 1.0, 0.06, 0.5, 0x8a6b4e), 0, y, d - 0.58);
  for (const s of [-1, 1]) put(g, box(0.06, 1.2, 0.5, 0x8a6b4e), s * (w / 2 - 0.55), 1.7, d - 0.58);
  // sign over the opening, facing the street
  const sign = textSprite(name, { size: 0.62, bg: '#fbf8f1' });
  const sw0 = sign.geometry.parameters.width; if (sw0 > w - 0.4) sign.scale.setScalar((w - 0.4) / sw0);
  put(g, sign, 0, h - 0.45, -0.02, Math.PI);
  return { group: g, w, d, h, counterY: 0.86, counterZ: 0.95, shelfY: [1.33, 2.13], shelfZ: d - 0.58, keeperZ: 1.75 };
}
// spread models along a line at a height. items: [key, size] or a function returning an Object3D
export function lineUp(shop, items, y, z, spread) {
  const W = spread ?? shop.w - 1.6, n = items.length;
  items.forEach((it, i) => {
    const o = typeof it === 'function' ? it() : spawn(it[0], { height: it[1] * 1.5 }); if (typeof it === 'function') o.scale.multiplyScalar(1.3);
    put(shop.group, o, -W / 2 + (n === 1 ? W / 2 : W * i / (n - 1)), y, z, (i * 1.7) % 1 - 0.5);
  });
}

// ------------------------------------------------------------------ little props
export function beachBall(r = 0.22) {
  const g = new THREE.Group(), cols = [0xe0503f, 0xfbf8f1, 0x3d9ea8, 0xf2c94c];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, i * Math.PI / 2, Math.PI / 2), mat(cols[i])); g.add(m); }
  g.children.forEach(m => m.position.y = r); return g;
}
export function bucket(c) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 10), mat(c)); b.position.y = 0.13; g.add(b); return g; }
export function flamingo() {
  const g = new THREE.Group(), p = 0xf08cab;
  put(g, ball(0.3, p, 1.3, 0.8, 0.9), 0, 0.3, 0);
  const n = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 10, Math.PI * 1.2), mat(p)); n.rotation.z = 0.2; put(g, n, 0.25, 0.65, 0, Math.PI / 2 - Math.PI / 2);
  put(g, ball(0.1, p), 0.42, 0.88, 0); const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), mat(0x2b2420)); bk.rotation.z = -Math.PI / 2 - 0.6; put(g, bk, 0.53, 0.84, 0);
  return g;
}
export function kite(c1 = 0xe0503f, c2 = 0xf2c94c) {
  const g = new THREE.Group();
  const geo = (a, b) => { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.9, 0, ...a, 0, -0.9, 0, ...b], 3)); s.setIndex([0, 1, 2, 0, 2, 3]); s.computeVertexNormals(); return s; };
  const m1 = new THREE.MeshLambertMaterial({ color: c1, side: THREE.DoubleSide }), m2 = new THREE.MeshLambertMaterial({ color: c2, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(geo([0.6, 0.15, 0], [0, 0, 0]), m1), new THREE.Mesh(geo([0, 0, 0], [-0.6, 0.15, 0]), m2));
  for (let i = 0; i < 5; i++) { const t = box(0.14, 0.08, 0.02, i % 2 ? c1 : c2); t.position.set(0, -1.05 - i * 0.28, 0); t.rotation.z = (i % 2 ? 0.4 : -0.4); g.add(t); }
  return g;
}
export function topiaryDuck() {
  const g = new THREE.Group(), c = 0x5f9e4a;
  put(g, ball(0.45, c, 1.3, 0.8, 0.9), 0, 0.5, 0); put(g, ball(0.27, c), 0.45, 1.05, 0); put(g, ball(0.14, 0xf2a541, 1.4, 0.6, 1), 0.72, 1.02, 0);
  put(g, ball(0.18, c, 1, 1.4, 1), -0.5, 0.75, 0);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.4, 8), mat(0xc8553d)); pot.position.y = 0.2 - 0.25; g.add(pot);
  g.children.forEach(o => o.position.y += 0.25); return g;
}
export function hammock(c = 0x3d9ea8) {
  const geo = new THREE.PlaneGeometry(2.0, 0.8, 10, 2); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, -(1 - (x / 1.0) ** 2) * 0.45); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.castShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
export function bunting(points, cols = [0xe0503f, 0xf2c94c, 0x3d9ea8, 0xfbf8f1, 0x7fa36b]) {
  const g = new THREE.Group(); const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.18, 0, 0, 0.18, 0, 0, 0, -0.38, 0], 3)); tri.computeVertexNormals();
  let k = 0; const rope = [];
  for (let s = 0; s < points.length - 1; s++) {
    const [a, b] = [points[s], points[s + 1]], len = a.distanceTo(b), n = Math.floor(len / 0.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * len * 0.06; if (!rope.length || rope[rope.length - 1].distanceTo(p) > 1e-3) rope.push(p.clone());
      const f = new THREE.Mesh(tri, new THREE.MeshLambertMaterial({ color: cols[k++ % cols.length], side: THREE.DoubleSide }));
      f.position.copy(p); f.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2; g.add(f);
    }
  }
  // the string the flags hang from
  if (rope.length > 1) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), rope.length * 2, 0.012, 4), new THREE.MeshLambertMaterial({ color: 0x3a2e26 })));
  return g;
}
export function smoke(parent, x, y, z) {
  const puffs = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 7, 5), new THREE.MeshLambertMaterial({ color: 0xf1ebe3, transparent: true, opacity: 0.6 })); parent.add(m); puffs.push(m); }
  return (t) => puffs.forEach((m, i) => { const k = ((t * 0.25 + i / 4) % 1); m.position.set(x + k * 1.2, y + k * 3, z + k * 0.4); m.scale.setScalar(0.6 + k * 2); m.material.opacity = 0.6 * (1 - k); });
}

// ------------------------------------------------------------------ critters
export function crab() {
  const g = new THREE.Group(), r = 0xd9502f;
  put(g, ball(0.17, r, 1.3, 0.55, 1), 0, 0.12, 0);
  for (const s of [-1, 1]) {
    put(g, box(0.02, 0.1, 0.02, r), s * 0.06, 0.22, -0.1); put(g, ball(0.03, 0xfbf8f1), s * 0.06, 0.28, -0.1);
    const claw = put(g, ball(0.07, r, 1, 0.7, 1.3), s * 0.2, 0.12, -0.2); claw.userData.claw = s;
    for (let i = 0; i < 3; i++) { const l = box(0.16, 0.025, 0.025, r); l.position.set(s * 0.25, 0.07, -0.08 + i * 0.09); l.rotation.z = s * -0.5; l.userData.leg = i + (s > 0 ? 3 : 0); g.add(l); }
  }
  return g;
}
export function lizard(c = 0x9bbf4a) {
  const g = new THREE.Group();
  put(g, box(0.12, 0.07, 0.36, c), 0, 0.05, 0); put(g, box(0.1, 0.06, 0.12, c), 0, 0.06, -0.23);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 5), mat(c)); tail.rotation.x = Math.PI / 2; put(g, tail, 0, 0.05, 0.38); tail.userData.tail = 1;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(g, box(0.12, 0.02, 0.03, c), x * 0.1, 0.02, z * 0.12);
  put(g, ball(0.015, 0x2b2420), -0.04, 0.09, -0.27); put(g, ball(0.015, 0x2b2420), 0.04, 0.09, -0.27);
  return g;
}
export function gull() {
  const g = new THREE.Group();
  put(g, ball(0.16, 0xfbf8f1, 0.8, 0.8, 1.8), 0, 0, 0); put(g, ball(0.1, 0xfbf8f1), 0, 0.08, -0.28);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 5), mat(0xf2a541)); bk.rotation.x = -Math.PI / 2; put(g, bk, 0, 0.07, -0.4);
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.1, 0.04, 0); const w = box(0.55, 0.02, 0.22, 0xb8c0c4); w.position.x = s * 0.28; piv.add(w); piv.userData.wing = s; g.add(piv); }
  return g;
}
export function tortoise() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(0x7a8b4a)); shell.scale.set(1, 0.6, 1.2); shell.position.y = 0.2; shell.castShadow = true; g.add(shell);
  put(g, box(0.62, 0.06, 0.8, 0x9a7b4a), 0, 0.16, 0);
  const head = put(g, ball(0.12, 0xa8a060, 1, 0.9, 1.2), 0, 0.22, -0.55); head.userData.head = 1;
  put(g, ball(0.02, 0x2b2420), -0.06, 0.26, -0.65); put(g, ball(0.02, 0x2b2420), 0.06, 0.26, -0.65);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 6), mat(0xa8a060)); l.position.set(x * 0.26, 0.08, z * 0.3); l.userData.leg = x * z; g.add(l); }
  put(g, box(0.3, 0.22, 0.12, 0xc8553d), 0.34, 0.25, 0.05, 0.2); put(g, box(0.06, 0.08, 0.13, 0xf2c94c), 0.34, 0.34, 0.05, 0.2);
  return g;
}
export function cat(c = 0xe08a3c) {
  const g = new THREE.Group();
  put(g, ball(0.17, c, 1, 1.1, 1.2), 0, 0.17, 0); put(g, ball(0.12, c), 0, 0.36, -0.12);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), mat(c)); put(g, e, s * 0.06, 0.48, -0.12); put(g, ball(0.015, 0x2b2420), s * 0.04, 0.38, -0.23); }
  const tail = new THREE.Group(); tail.position.set(0, 0.06, 0.18); const t = box(0.04, 0.04, 0.3, c); t.position.z = 0.15; tail.add(t); tail.userData.tail = 1; g.add(tail);
  return g;
}
export function parrot() {
  const g = new THREE.Group();
  put(g, ball(0.12, 0xd9302f, 0.9, 1.4, 0.9), 0, 0.18, 0); put(g, ball(0.08, 0xd9302f), 0, 0.36, -0.03);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), mat(0xf2c94c)); bk.rotation.x = -Math.PI / 2 - 0.5; put(g, bk, 0, 0.34, -0.12);
  for (const s of [-1, 1]) put(g, box(0.03, 0.2, 0.12, 0x2f6fb0), s * 0.11, 0.16, 0.02);
  put(g, box(0.05, 0.2, 0.04, 0x2f9e5a), 0, 0.02, 0.1);
  return g;
}

// animate a critter in place: kind 'crab' | 'lizard' | 'gull-fly' | 'gull-sit' | 'cat' | 'parrot' | 'tortoise'
// Everything turns smoothly (no snapping): critters pick a new heading and ease into it.
export function critterTick(o, kind, ph = 0) {
  const base = o.position.clone(), ry0 = o.rotation.y;
  let s = ph * 7 % 4, x = 0, dir = 1, dart = 0, want = ry0, rest = 0;
  return (t, dt) => {
    const k = t + ph;
    if (kind === 'crab') { // scuttle sideways, stop now and then
      if (rest > 0) rest -= dt; else { x += dt * 0.3 * dir; if (Math.abs(x) > 1.2) { dir *= -1; rest = 1.5 + (ph * 3 % 2); } }
      o.position.x = base.x + Math.cos(ry0) * x; o.position.z = base.z - Math.sin(ry0) * x;
      const walking = rest <= 0;
      o.children.forEach(c => { if (c.userData.leg !== undefined) c.rotation.y = walking ? Math.sin(k * 11 + c.userData.leg) * 0.3 : 0; if (c.userData.claw) c.position.y = 0.12 + Math.max(0, Math.sin(k * 1.4 + c.userData.claw)) * 0.05; });
    } else if (kind === 'crab-wait') {
      o.children.forEach(c => { if (c.userData.claw) c.position.y = 0.12 + Math.max(0, Math.sin(k * 1.2 + c.userData.claw)) * 0.05; });
    } else if (kind === 'lizard') { // bask, do push-ups, then turn and scoot a little
      o.position.y = base.y + Math.max(0, Math.sin(k * 0.9)) ** 8 * 0.05;
      if ((s -= dt) < 0) { s = 4 + (ph * 13 % 5); want = ry0 + Math.sin(k) * 1.2; dart = 0.6; }
      const diff = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y));
      o.rotation.y += Math.sign(diff) * Math.min(Math.abs(diff), dt * 3);
      if (dart > 0 && Math.abs(diff) < 0.2) { dart -= dt; o.translateZ(-dt * 0.5); }
      // stay near home
      if (o.position.distanceTo(base) > 0.8) o.position.lerp(base, dt);
      o.children.forEach(c => { if (c.userData.tail) c.rotation.y = Math.sin(k * 1.6) * 0.25; });
    } else if (kind === 'gull-fly') {
      const r = o.userData.r ?? 8, a = k * (o.userData.speed ?? 0.35);
      o.position.set(base.x + Math.cos(a) * r, base.y + Math.sin(k * 0.4) * 0.8, base.z + Math.sin(a) * r);
      o.rotation.y = -a; o.rotation.z = 0.25;
      const flap = Math.sin(k * 0.5) > 0.2; // flap, then glide
      o.children.forEach(c => { if (c.userData.wing) c.rotation.z = (flap ? Math.sin(k * 7) * 0.45 : 0.1) * c.userData.wing; });
    } else if (kind === 'gull-sit') {
      o.children[1].position.x = Math.sin(k * 0.5) > 0.7 ? 0.05 : 0;
      const w = ry0 + (Math.sin(k * 0.25) > 0.6 ? 0.8 : 0);
      o.rotation.y += (w - o.rotation.y) * Math.min(1, dt * 2);
    } else if (kind === 'cat') {
      o.children.forEach(c => { if (c.userData.tail) c.rotation.y = Math.sin(k * 1.1) * 0.5; });
    } else if (kind === 'parrot') {
      o.position.y = base.y + Math.max(0, Math.sin(k * 1.2)) ** 4 * 0.05; o.rotation.y = ry0 + Math.sin(k * 0.35) * 0.5;
    }
  };
}

// ------------------------------------------------------------------ townsfolk on a path graph
// nodes: { id: [x, z, look?] } (look = angle to face when pausing). edges: ['a-b', ...]
// Walkers steer: they turn at a limited rate, ease round corners, slow down to turn,
// give way to each other, and linger when they stop.
export function makeCrowd(parent, { y, nodes, edges, people, rand, talk }) {
  const adj = {}; for (const e of edges) { const [a, b] = e.split('-'); (adj[a] ??= []).push(b); (adj[b] ??= []).push(a); }
  const ids = Object.keys(adj);
  const walkers = [];
  for (const p of people) {
    const c = spawn(p.key, { height: p.height ?? 1.65 + rand() * 0.2 });
    const start = p.at ?? ids[Math.floor(rand() * ids.length)];
    const [x, z] = nodes[start]; c.position.set(x, y, z); parent.add(c);
    const anims = c.userData.animations || [];
    const mixer = new THREE.AnimationMixer(c.children[0]);
    const act = n => mixer.clipAction(THREE.AnimationClip.findByName(anims, n) || anims[0]);
    if (p.chair) seatInChair(c, p.chair);
    const w = { obj: c, mixer, walk: act(p.chair ? 'wheelchair-move-forward' : p.run ? 'sprint' : 'walk'), idle: act(p.chair ? 'wheelchair-sit' : 'idle'), from: start, to: start, pause: rand() * 4, speed: p.run ? 2.2 : 0.85 + rand() * 0.3, v: 0, cur: null, name: p.name, look: null };
    w.walk.timeScale = w.speed / 1.25;
    mixer.update(rand() * 2);
    walkers.push(w);
    if (talk) talk(w, p);
  }
  const fade = (w, a) => { if (w.cur === a) return; a.reset().fadeIn(0.45).play(); w.cur?.fadeOut(0.45); w.cur = a; };
  const pick = w => { const opts = adj[w.to].filter(n => n !== w.from); const list = opts.length ? opts : adj[w.to]; w.from = w.to; w.to = list[Math.floor(rand() * list.length)]; };
  return {
    walkers,
    update(dt, camLocal) {
      for (const w of walkers) {
        const o = w.obj;
        if (camLocal) o.visible = o.position.distanceTo(camLocal) < 50; // far away: not drawn, not animated (still walks)
        if (o.visible) w.mixer.update(dt);
        if (w.hold > 0) { // someone is talking to them: stop and face the camera
          w.hold -= dt; w.v = 0; fade(w, w.idle);
          if (camLocal) turnTo(o, Math.atan2(camLocal.x - o.position.x, camLocal.z - o.position.z), dt, 2.5);
          continue;
        }
        if (w.pause > 0) { w.pause -= dt; w.v = 0; fade(w, w.idle); if (w.look != null) turnTo(o, w.look, dt, 1.4); continue; }
        const [tx, tz] = nodes[w.to]; const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
        if (d < 0.6) {
          const here = nodes[w.to];
          if (here[2] != null && rand() < 0.35) { w.pause = 4 + rand() * 6; w.look = here[2]; } else w.look = null;
          pick(w); continue;
        }
        // give way: someone close in front → slow down and drift right
        let block = 0;
        const fx = Math.sin(o.rotation.y), fz = Math.cos(o.rotation.y);
        for (const u of walkers) { if (u === w) continue; const ux = u.obj.position.x - o.position.x, uz = u.obj.position.z - o.position.z, ud = Math.hypot(ux, uz); if (ud < 1.3 && (ux * fx + uz * fz) / (ud || 1) > 0.5) block = Math.max(block, 1 - ud / 1.3); }
        const want = Math.atan2(dx, dz) + block * 0.7;
        const diff = turnTo(o, want, dt, 2.0);
        const target = w.speed * Math.max(0.15, Math.cos(Math.min(Math.abs(diff), Math.PI / 2))) * (1 - block * 0.8);
        w.v += (target - w.v) * Math.min(1, dt * 2.5); // ease in and out of walking
        fade(w, w.v > 0.25 ? w.walk : w.idle);
        w.walk.timeScale = Math.max(0.4, w.v / 1.25);
        o.position.x += Math.sin(o.rotation.y) * w.v * dt; o.position.z += Math.cos(o.rotation.y) * w.v * dt;
      }
    },
  };
}
// turn toward ry at most "rate" rad/s, easing in the last bit. Returns the remaining difference.
export function turnTo(o, ry, dt, rate = 2) {
  let diff = ry - o.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const step = Math.sign(diff) * Math.min(Math.abs(diff) * Math.min(1, dt * 4), rate * dt);
  o.rotation.y += step; return diff;
}
