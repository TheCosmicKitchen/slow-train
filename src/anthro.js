// Anthro folk: animal villagers built in code on the Kenney character skeleton, so every Kenney clip
// (walk, idle, sit, wheelchair…) still plays. The Kenney mesh is thrown away; the bones are moved to
// villager proportions (a big round head, a soft pear body, short round limbs) and each species is built
// from smooth rounded parts in vertex colours, every part rigidly weighted to one bone.
// One SkinnedMesh per person = one draw call. The designs are our own, in a soft, round, friendly style.
//
// Species are folk only (see docs/worlds/LINE.md: a species is folk or plain, never both).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // faceted, PS1 low poly
const KENNEY_HIP = 0.176; // Kenney hip height, model units
const ARM_TILT = 0.55;    // Kenney's clips lower the arms ~45°; ours hang a little further at rest
const BONES = ['root', 'leg-left', 'leg-right', 'torso', 'arm-left', 'arm-right', 'head', 'ear-left', 'ear-right', 'tail'];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

// ---------------------------------------------------------------- colours
const C = { black: 0x2a2220, white: 0xfffaf2, blush: 0xf2a0a0, pink: 0xe9a3a3, nose: 0x3a2a26, beak: 0xf0a640, pouch: 0xf6c46a, hoof: 0x4a3f3a };
const CLOTH = [0x3fa7a0, 0xe0674f, 0xf2bb48, 0xf6ead2, 0x4a6fa8, 0xee93a6, 0x9db35a, 0x7cc3e6, 0x9a6a9a, 0xf0d9a8, 0xc8553d, 0x5a9a6e];

// ---------------------------------------------------------------- species (metres for an adult)
// h: height to the top of the head (ears extra). w: body width. head: head diameter as a share of h.
export const SPECIES = {
  jackrabbit: { h: 1.2, w: 0.9, head: 0.42, fur: [0xc9a27a, 0xb8916c, 0xd8b48c], belly: 0xf3e3cc, face: 'rabbit', tail: 'puff' },
  otter:      { h: 1.14, w: 1.05, head: 0.4, fur: [0x8a5e3e, 0x7a5236, 0x9a6a46], belly: 0xe2c49c, face: 'otter', tail: 'otter', hat: true },
  fennec:     { h: 1.02, w: 0.9, head: 0.44, fur: [0xeec58e, 0xe5b77c, 0xf3d1a0], belly: 0xfbf0de, face: 'fennec', tail: 'brush' },
  javelina:   { h: 1.16, w: 1.2, head: 0.42, fur: [0x7a706a, 0x6a625c, 0x857a72], belly: 0xb3a89e, face: 'javelina', tail: 'nub', hat: true },
  sealion:    { h: 1.4, w: 1.35, head: 0.36, fur: [0x9a7250, 0x8a6446, 0xa87c58], belly: 0xd2b088, face: 'sealion', tail: null, flippers: true, hat: true },
  roadrunner: { h: 1.12, w: 0.9, head: 0.4, fur: [0x8c7a60, 0x7e6c54], belly: 0xf3e8d2, face: 'roadrunner', tail: 'feathers', bird: true, legC: 0x6a7a8a },
  pelican:    { h: 1.26, w: 1.1, head: 0.38, fur: [0xfaf6ee, 0xf2ece0], belly: 0xffffff, face: 'pelican', tail: 'feathers', bird: true, legC: 0x8a8f93 },
  armadillo:  { h: 1.0, w: 1.1, head: 0.42, fur: [0xd6b9a0, 0xc9ab92], belly: 0xf2dcc6, face: 'armadillo', tail: 'banded', shell: 0xa88c74, hat: true },
  sandcat:    { h: 0.98, w: 0.95, head: 0.46, fur: [0xe2c49a, 0xd8b88a], belly: 0xfaf0e0, face: 'sandcat', tail: 'ringed' },
  // passengers on the train (docs/worlds/LINE.md): Mr Pemberton is a badger, Aunt Hedda an arctic fox
  badger:     { h: 1.12, w: 1.2, head: 0.42, fur: [0x6a6662, 0x5e5a56], belly: 0x3a3634, face: 'badger', tail: 'nub', hat: true },
  arcticfox:  { h: 1.08, w: 0.95, head: 0.43, fur: [0xfaf8f4, 0xf2efe8], belly: 0xffffff, face: 'arcticfox', tail: 'brush' },
};
// rough share of each folk in Cactus Bay (docs/worlds/cactus.md)
export const CACTUS_MIX = { jackrabbit: 18, otter: 16, fennec: 14, javelina: 14, sealion: 12, roadrunner: 10, pelican: 8, armadillo: 8, sandcat: 1 };
let cast = CACTUS_MIX, seq = 0;
export function setCast(mix) { cast = mix; }
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export function pickSpecies(r = hash(++seq)) {
  const tot = Object.values(cast).reduce((a, b) => a + b, 0); let x = r * tot;
  for (const [k, v] of Object.entries(cast)) { if ((x -= v) <= 0) return k; }
  return Object.keys(cast)[0];
}

// ---------------------------------------------------------------- shapes (all soft and round)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const G = {
  // low poly on purpose: few facets, read as shapes not blobs (any segment counts asked for are capped here)
  ball: (r, ws = 7, hs = 5) => new THREE.SphereGeometry(r, Math.min(ws, 7), Math.min(hs, 5)),
  dome: (r, ws = 7, hs = 3) => new THREE.SphereGeometry(r, Math.min(ws, 7), Math.min(hs, 3), 0, Math.PI * 2, 0, Math.PI / 2),
  caps: (r, len, seg = 6) => new THREE.CapsuleGeometry(r, Math.max(0.001, len), 1, Math.min(seg, 6)),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, Math.min(seg, 6), 1),
  // a soft pear: wide round bottom, narrower shoulders (y from 0 up to h)
  pear: (rb, rt, h, seg = 7) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) { const t = i / 4, y = t * h; const r = t < 0.25 ? rb * Math.sin((0.25 + t * 3) * Math.PI / 2) : rb + (rt - rb) * ((t - 0.25) / 0.75) ** 1.3; pts.push(new THREE.Vector2(Math.max(0.001, i === 4 ? rt * 0.6 : r), y)); }
    pts.unshift(new THREE.Vector2(0.001, 0)); pts.push(new THREE.Vector2(0.001, h * 1.02));
    return new THREE.LatheGeometry(pts, seg);
  },
  ring: (R, r, seg = 7) => new THREE.TorusGeometry(R, r, 3, Math.min(seg, 7)),
};
function part(list, bone, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) { list.push({ bone, geo, color, pos, rot, scl }); }

// ---------------------------------------------------------------- faces
// Heads are drawn around a centre (0, yc, 0) on the head bone. D = head diameter. +z is forward.
function face(L, D, yc, opts = {}) {
  const r = D / 2, ex = opts.eyeX ?? 0.2, ey = opts.eyeY ?? -0.02, sz = opts.sz ?? 1;
  const zOn = (x, y) => r * sz * Math.sqrt(Math.max(0.05, 1 - (x / r) ** 2 - (y / r) ** 2));
  for (const s of [-1, 1]) {
    const x = s * ex * D, y = ey * D, z = zOn(x, y);
    part(L, 'head', G.ball(D * 0.06, 8, 6), C.black, [x, yc + y, z - D * 0.012], [0, 0, 0], [0.85, 1.2, 0.55]);
    part(L, 'head', G.ball(D * 0.02, 6, 4), C.white, [x + D * 0.018, yc + y + D * 0.03, z + D * 0.012]);
    if (!opts.noBlush) part(L, 'head', G.ball(D * 0.06, 8, 5), C.blush, [s * D * 0.3, yc - D * 0.13, zOn(s * D * 0.3, -D * 0.13) - D * 0.02], [0, 0, 0], [1.2, 0.6, 0.3]);
  }
}
const FACES = {
  rabbit(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1, 0.95, 0.95]);
    part(L, 'head', G.ball(D * 0.2), belly, [0, yc - D * 0.16, D * 0.36], [0, 0, 0], [1.2, 0.85, 0.7]);
    part(L, 'head', G.ball(D * 0.05), C.pink, [0, yc - D * 0.08, D * 0.47]);
    face(L, D, yc, { sz: 0.95 });
    return (b, s) => { part(L, b, G.caps(D * 0.1, D * 0.62), fur, [0, D * 0.4, 0], [0, 0, -s * 0.12], [1, 1, 0.55]); part(L, b, G.caps(D * 0.055, D * 0.5), C.pink, [0, D * 0.4, D * 0.035], [0, 0, -s * 0.12], [1, 1, 0.3]); };
  },
  fennec(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1.05, 0.92, 0.95]);
    part(L, 'head', G.ball(D * 0.2), belly, [0, yc - D * 0.15, D * 0.38], [0, 0, 0], [1.1, 0.75, 0.9]);
    part(L, 'head', G.ball(D * 0.055), C.nose, [0, yc - D * 0.1, D * 0.55]);
    face(L, D, yc, { sz: 0.95 });
    return (b, s) => { part(L, b, G.cone(D * 0.24, D * 0.62), fur, [0, D * 0.26, 0], [0, 0, -s * 0.35], [1, 1, 0.45]); part(L, b, G.cone(D * 0.15, D * 0.45), C.pink, [0, D * 0.22, D * 0.04], [0, 0, -s * 0.35], [1, 1, 0.25]); };
  },
  arcticfox(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1.05, 0.92, 0.95]);
    part(L, 'head', G.ball(D * 0.18), belly, [0, yc - D * 0.15, D * 0.38], [0, 0, 0], [1.1, 0.75, 0.9]);
    part(L, 'head', G.ball(D * 0.05), C.nose, [0, yc - D * 0.1, D * 0.54]);
    face(L, D, yc, { sz: 0.95 });
    return (b, s) => part(L, b, G.cone(D * 0.15, D * 0.3), fur, [0, D * 0.12, 0], [0, 0, -s * 0.25], [1, 1, 0.5]);
  },
  sandcat(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1.12, 0.92, 0.95]);
    part(L, 'head', G.ball(D * 0.17), belly, [0, yc - D * 0.15, D * 0.36], [0, 0, 0], [1.3, 0.7, 0.8]);
    part(L, 'head', G.ball(D * 0.04), C.pink, [0, yc - D * 0.09, D * 0.48]);
    face(L, D, yc, { sz: 0.95, eyeX: 0.21 });
    return (b, s) => part(L, b, G.cone(D * 0.17, D * 0.24), fur, [0, D * 0.06, 0], [0, 0, -s * 0.85], [1, 1, 0.5]);
  },
  otter(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1.05, 0.95, 1]);
    part(L, 'head', G.ball(D * 0.24), belly, [0, yc - D * 0.15, D * 0.33], [0, 0, 0], [1.35, 0.8, 0.8]);
    part(L, 'head', G.ball(D * 0.07), C.nose, [0, yc - D * 0.07, D * 0.52], [0, 0, 0], [1.3, 0.9, 0.8]);
    face(L, D, yc, {});
    return (b) => part(L, b, G.ball(D * 0.09, 8, 6), fur, [0, 0, 0], [0, 0, 0], [1, 1, 0.55]);
  },
  javelina(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [1.05, 0.95, 1]);
    part(L, 'head', G.caps(D * 0.17, D * 0.12), fur, [0, yc - D * 0.12, D * 0.42], [Math.PI / 2, 0, 0], [1.15, 1, 1]);
    part(L, 'head', G.ball(D * 0.15, 10, 6), C.pink, [0, yc - D * 0.12, D * 0.62], [0, 0, 0], [1.1, 0.85, 0.3]);
    for (const s of [-1, 1]) part(L, 'head', G.ball(D * 0.03), C.nose, [s * D * 0.05, yc - D * 0.12, D * 0.665]);
    part(L, 'head', G.ball(D * 0.16), 0x4a4440, [0, yc + D * 0.42, -D * 0.12], [0, 0, 0], [0.6, 0.9, 1.6]); // a soft tuft of mane
    part(L, 'head', G.ball(D * 0.22, 10, 6), belly, [0, yc - D * 0.3, D * 0.05], [0, 0, 0], [2.0, 0.5, 1.6]); // pale collar
    face(L, D, yc, { eyeY: 0.04 });
    return (b, s) => part(L, b, G.cone(D * 0.09, D * 0.17), fur, [0, D * 0.06, 0], [0, 0, -s * 0.45], [1, 1, 0.5]);
  },
  sealion(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [0.95, 1.05, 1]);
    part(L, 'head', G.ball(D * 0.26), belly, [0, yc - D * 0.14, D * 0.32], [0, 0, 0], [1.25, 0.8, 0.9]);
    part(L, 'head', G.ball(D * 0.07), C.nose, [0, yc - D * 0.06, D * 0.54], [0, 0, 0], [1.4, 0.8, 0.8]);
    for (const s of [-1, 1]) for (const k of [0, 1]) part(L, 'head', G.caps(0.004, D * 0.22, 3), C.white, [s * D * 0.28, yc - D * (0.12 + k * 0.05), D * 0.46], [0, 0, s * (1.4 + k * 0.25)]);
    face(L, D, yc, { eyeY: 0.04 });
    return () => {};
  },
  roadrunner(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0]);
    part(L, 'head', G.ball(D * 0.3), belly, [0, yc - D * 0.2, D * 0.18], [0, 0, 0], [1.2, 0.8, 1]);
    part(L, 'head', G.cone(D * 0.12, D * 0.62, 8), 0xc9b48a, [0, yc - D * 0.06, D * 0.72], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
    for (const s of [-1, 1]) part(L, 'head', G.ball(D * 0.09, 8, 5), 0x7cb8e0, [s * D * 0.3, yc + D * 0.02, D * 0.3], [0, 0, 0], [1, 0.6, 0.5]); // the blue patch behind the eye
    face(L, D, yc, { eyeX: 0.22, noBlush: true });
    return (b, s) => { if (s > 0) for (let i = 0; i < 3; i++) part(L, b, G.caps(D * 0.05, D * (0.32 - i * 0.07)), 0x4a4440, [-D * 0.18 * 0, D * 0.12, -D * (0.06 + i * 0.1)], [-0.55 - i * 0.3, 0, 0]); };
  },
  pelican(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0]);
    part(L, 'head', G.caps(D * 0.09, D * 0.8), C.beak, [0, yc - D * 0.02, D * 0.75], [Math.PI / 2, 0, 0], [1.2, 1, 0.55]);
    part(L, 'head', G.ball(D * 0.22, 10, 7), C.pouch, [0, yc - D * 0.2, D * 0.66], [0, 0, 0], [0.75, 0.75, 1.9]);
    part(L, 'head', G.ball(D * 0.18), 0xf6d77a, [0, yc + D * 0.36, -D * 0.06], [0, 0, 0], [1, 0.5, 1.2]); // pale yellow crown
    face(L, D, yc, { eyeX: 0.21, eyeY: 0.05, noBlush: true });
    return () => {};
  },
  armadillo(L, D, yc, fur, belly, S) {
    part(L, 'head', G.ball(D / 2), fur, [0, yc, 0], [0, 0, 0], [0.95, 0.92, 1]);
    part(L, 'head', G.cone(D * 0.17, D * 0.45, 10), fur, [0, yc - D * 0.12, D * 0.55], [Math.PI / 2, 0, 0]);
    part(L, 'head', G.ball(D * 0.05), C.nose, [0, yc - D * 0.12, D * 0.78]);
    part(L, 'head', G.dome(D * 0.42, 10, 6), S.shell, [0, yc + D * 0.18, -D * 0.04], [0, 0, 0], [0.95, 0.55, 1]); // head plate
    face(L, D, yc, {});
    return (b, s) => part(L, b, G.cone(D * 0.1, D * 0.3), fur, [0, D * 0.12, 0], [0, 0, -s * 0.3], [1, 1, 0.45]);
  },
  badger(L, D, yc, fur, belly) {
    part(L, 'head', G.ball(D / 2), C.black, [0, yc, 0], [0, 0, 0], [1, 0.95, 1]);
    part(L, 'head', G.ball(D / 2), C.white, [0, yc + D * 0.01, D * 0.01], [0, 0, 0], [0.34, 0.97, 1.0]); // the white stripe, nose to crown
    for (const s of [-1, 1]) part(L, 'head', G.ball(D * 0.17), C.white, [s * D * 0.3, yc - D * 0.17, D * 0.26], [0, 0, 0], [1, 0.8, 1]); // white cheeks
    part(L, 'head', G.ball(D * 0.17), C.white, [0, yc - D * 0.14, D * 0.4], [0, 0, 0], [1.1, 0.8, 1]);
    part(L, 'head', G.ball(D * 0.06), C.nose, [0, yc - D * 0.08, D * 0.56]);
    face(L, D, yc, { eyeX: 0.19, noBlush: true });
    return (b) => part(L, b, G.ball(D * 0.08, 8, 6), C.white, [0, 0, 0], [0, 0, 0], [1, 1, 0.55]);
  },

};
// where the ear bones sit on each head, as a share of D from the head centre: [x, y]
const EAR_AT = { rabbit: [0.15, 0.4], fennec: [0.24, 0.34], arcticfox: [0.22, 0.36], sandcat: [0.34, 0.3], otter: [0.3, 0.32], javelina: [0.28, 0.32], sealion: [0.3, 0.3], roadrunner: [0, 0.45], pelican: [0.2, 0.3], armadillo: [0.24, 0.34], badger: [0.3, 0.32] };

// ---------------------------------------------------------------- tails (tail bone at the hips, -z back)
const TAILS = {
  puff: (L, H, fur, belly) => part(L, 'tail', G.ball(H * 0.07), belly, [0, H * 0.01, -H * 0.02]),
  brush: (L, H, fur, belly) => { // plump, curving down and back, pale tip
    part(L, 'tail', G.ball(H * 0.11, 10, 8), fur, [0, -H * 0.05, -H * 0.13], [0.6, 0, 0], [0.8, 1.7, 0.8]);
    part(L, 'tail', G.ball(H * 0.075, 8, 6), belly, [0, -H * 0.2, -H * 0.2], [0.6, 0, 0], [1, 1.1, 1]);
  },
  otter: (L, H, fur) => part(L, 'tail', G.caps(H * 0.06, H * 0.26), fur, [0, -H * 0.1, -H * 0.13], [-2.2, 0, 0], [1.1, 1, 0.75]),
  nub: (L, H, fur) => part(L, 'tail', G.ball(H * 0.035), fur, [0, 0, -H * 0.01]),
  feathers: (L, H, fur) => { for (const s of [-1, 0, 1]) part(L, 'tail', G.ball(H * 0.12, 8, 6), s ? fur : 0x5a5048, [s * H * 0.045, H * 0.05, -H * 0.13], [-0.5, s * 0.2, 0], [0.35, 0.12, 1.3]); },
  banded: (L, H, fur) => { for (let i = 0; i < 4; i++) part(L, 'tail', G.ball(H * (0.05 - i * 0.008)), i % 2 ? fur : 0xa88c74, [0, -H * (0.02 + i * 0.04), -H * (0.05 + i * 0.045)]); },
  ringed: (L, H, fur) => { for (let i = 0; i < 6; i++) part(L, 'tail', G.ball(H * 0.045, 8, 6), i === 5 ? C.black : i % 2 ? fur : 0x9a7a58, [0, -H * (0.03 + i * 0.03), -H * (0.05 + i * 0.04)]); },
};

// ---------------------------------------------------------------- build one person onto a Kenney clone
const personRand = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const anthros = new Set();
/**
 * Turn a freshly spawned Kenney character (from spawn()) into an anthro villager.
 * opts: species, seed, kid, crutches, cloth: [c1, c2]
 */
export function anthroize(outer, opts = {}) {
  const inner = outer.children[0];
  const body = inner.getObjectByProperty('isSkinnedMesh', true);
  if (!body) return outer;
  const kb = body.skeleton.bones, byName = Object.fromEntries(kb.map(b => [b.name, b]));
  const container = byName.root.parent;
  const s = inner.scale.x; // metres per Kenney unit
  const seed = opts.seed ?? Math.floor(hash(++seq) * 1e6) + 1, R = personRand(seed);
  const sp = SPECIES[opts.species] ? opts.species : pickSpecies(R());
  const S = SPECIES[sp];
  const asked = (outer.userData.size?.y ?? 1.45); // the Kenney height spawn produced (already CHAR_SCALEd)
  const kid = opts.kid ?? asked < 1.15;
  const H = S.h * (asked / 1.45) * (0.95 + R() * 0.1);
  const fur = S.fur[Math.floor(R() * S.fur.length)], belly = S.belly;
  const cl = opts.cloth ?? [CLOTH[Math.floor(R() * CLOTH.length)], CLOTH[Math.floor(R() * CLOTH.length)]];
  // villager proportions: a big round head, a short pear body, stubby legs
  const D = H * S.head * (kid ? 1.12 : 1), w = S.w;
  const legL = H * 0.17, torL = H - legL - D * 0.92;
  const hipX = H * 0.06 * w, shX = H * 0.1 * w, armL = H * 0.17;
  const yc = D * 0.44; // head centre above the neck

  // bones: Kenney's seven moved to these proportions (units = metres / s), plus ears and a tail
  for (const b of kb) b.quaternion.identity();
  byName['leg-left'].position.set(hipX / s, legL / s, 0);
  byName['leg-right'].position.set(-hipX / s, legL / s, 0);
  byName.torso.position.set(0, legL / s, 0);
  byName['arm-left'].position.set(shX / s, torL * 0.78 / s, 0);
  byName['arm-right'].position.set(-shX / s, torL * 0.78 / s, 0);
  byName.head.position.set(0, torL * 0.95 / s, 0);
  const head = byName.head, root = byName.root;
  const ea = EAR_AT[S.face];
  const earL = new THREE.Bone(); earL.name = 'ear-left'; earL.position.set(ea[0] * D / s, (yc + ea[1] * D) / s, -D * 0.04 / s); head.add(earL);
  const earR = new THREE.Bone(); earR.name = 'ear-right'; earR.position.set(-ea[0] * D / s, (yc + ea[1] * D) / s, -D * 0.04 / s); head.add(earR);
  const tail = new THREE.Bone(); tail.name = 'tail'; tail.position.set(0, legL * 1.15 / s, -H * 0.1 * w / s); root.add(tail);
  const bones = [root, byName['leg-left'], byName['leg-right'], byName.torso, byName['arm-left'], byName['arm-right'], head, earL, earR, tail];

  // parts
  const L = [];
  const legC = S.legC ?? fur;
  for (const b of ['leg-left', 'leg-right']) {
    const r = H * (S.bird ? 0.03 : 0.055) * w;
    part(L, b, G.caps(r, Math.max(0.001, legL - r * 2)), legC, [0, -legL / 2 + r * 0.3, 0]);
    part(L, b, G.ball(H * 0.06 * w, 10, 7), S.flippers ? 0x6a4e38 : S.bird ? legC : fur, [0, -legL + H * 0.025, H * 0.035], [0, 0, 0], [S.flippers ? 1.3 : 1, 0.55, S.flippers ? 1.8 : 1.35]);
  }
  // body: a soft pear in the shirt colour; fur shows at the bottom on some, shorts or a skirt on others
  const rb = H * 0.15 * w, rt = H * 0.1 * w;
  part(L, 'torso', G.pear(rb, rt, torL), cl[0], [0, -legL * 0.06, 0], [0, 0, 0], [1, 1, 0.85]);
  const lower = R();
  if (kid || lower < 0.4) part(L, 'torso', G.pear(rb * 1.03, rt * 1.03, torL * 0.38), lower < 0.2 ? fur : cl[1], [0, -legL * 0.06 - 0.002, 0], [0, 0, 0], [1, 1, 0.87]);
  else if (lower < 0.7) part(L, 'torso', G.cone(rb * 1.25, torL * 0.6, 12), cl[1], [0, torL * 0.13, 0], [0, 0, 0], [1, 1, 0.9]); // a skirt
  if (!kid && R() < 0.35) part(L, 'torso', G.ball(rb * 0.75, 10, 7), cl[1], [0, torL * 0.35, rb * 0.62], [0, 0, 0], [1, 1.2, 0.25]); // an apron bib
  part(L, 'torso', G.ring(rt * 0.95, H * 0.012), cl[1], [0, torL * 0.96, 0], [Math.PI / 2, 0, 0], [1, 0.85, 1]); // a collar
  if (S.shell) { part(L, 'torso', G.ball(rb * 1.08, 12, 8), S.shell, [0, torL * 0.42, -rb * 0.18], [0, 0, 0], [1, 1.25, 0.9]); for (let i = 0; i < 3; i++) part(L, 'torso', G.ring(rb * 1.02, H * 0.012, 14), 0x8a705a, [0, torL * (0.28 + i * 0.16), -rb * 0.18], [Math.PI / 2, 0, 0], [1, 0.9, 1]); }
  if (opts.crutches) for (const sx of [-1, 1]) part(L, 'torso', G.caps(0.014, legL + torL * 0.65), 0xb0b4b8, [sx * (rb + 0.06), (torL * 0.65 - legL) / 2, 0.06]);
  // arms: +x is out for the left arm at rest; short and round, with a soft paw (or a wing, or a flipper)
  for (const [b, sx] of [['arm-left', 1], ['arm-right', -1]]) {
    const r = H * 0.045 * w;
    if (S.bird) part(L, b, G.ball(armL * 0.75, 10, 7), fur, [sx * armL * 0.55, 0, -H * 0.01], [0, 0, 0], [1, 0.3, 0.75]);
    else {
      part(L, b, G.caps(r * 1.15, armL * 0.25), cl[0], [sx * armL * 0.2, 0, 0], [0, 0, Math.PI / 2]); // sleeve
      part(L, b, G.caps(r, armL * 0.7), fur, [sx * armL * 0.5, 0, 0], [0, 0, Math.PI / 2]);
      part(L, b, G.ball(S.flippers ? r * 1.5 : r * 1.25, 9, 7), S.flippers ? 0x6a4e38 : fur, [sx * (armL + r * 0.5), 0, 0], [0, 0, 0], S.flippers ? [1.4, 0.45, 1] : [1, 1, 1]);
    }
  }
  // head
  const ears = FACES[S.face](L, D, yc, fur, belly, S);
  for (const [b, sgn] of [['ear-left', 1], ['ear-right', -1]]) ears(b, sgn);
  if (!kid && R() < 0.3 && S.hat) { // a sun hat, for the folk whose ears or crests don't need the room
    part(L, 'head', G.cone(D * 0.7, D * 0.05, 14), cl[1], [0, yc + D * 0.36, -D * 0.02]);
    part(L, 'head', G.dome(D * 0.3, 12, 6), cl[1], [0, yc + D * 0.36, -D * 0.02], [0, 0, 0], [1, 0.8, 1]);
  }
  if (S.tail) TAILS[S.tail](L, H, fur, belly);

  // bake the parts into one skinned geometry in the container's space (rest pose: identity rotations)
  const restPos = new Map(); // bone -> position in container space (units)
  for (const b of bones) { const p = new THREE.Vector3(); for (let o = b; o && o !== container; o = o.parent) p.add(o.position); restPos.set(b, p); }
  const geos = [];
  const tint = new THREE.Color();
  for (const pt of L) {
    const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo; if (pt.geo.index) pt.geo.dispose();
    g.deleteAttribute('uv');
    _e.set(...pt.rot); _q.setFromEuler(_e);
    _m.compose(_p.set(...pt.pos), _q, _s.set(...pt.scl));
    g.applyMatrix4(_m);
    if (pt.bone === 'arm-left' || pt.bone === 'arm-right') g.applyMatrix4(new THREE.Matrix4().makeRotationZ(pt.bone === 'arm-left' ? -ARM_TILT : ARM_TILT));
    const bp = restPos.get(bones[BI[pt.bone]]);
    g.applyMatrix4(new THREE.Matrix4().makeScale(1 / s, 1 / s, 1 / s).premultiply(new THREE.Matrix4().makeTranslation(bp.x, bp.y, bp.z)));
    const n = g.attributes.position.count;
    tint.setHex(pt.color); const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { col[i * 3] = tint.r; col[i * 3 + 1] = tint.g; col[i * 3 + 2] = tint.b; si[i * 4] = BI[pt.bone]; sw[i * 4] = 1; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    geos.push(g);
  }
  const geo = mergeGeometries(geos, false); geos.forEach(g => g.dispose());
  const inv = bones.map(b => new THREE.Matrix4().makeTranslation(restPos.get(b)).invert());
  const skeleton = new THREE.Skeleton(bones, inv);
  const mesh = new THREE.SkinnedMesh(geo, MAT); mesh.name = 'anthro'; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.bind(skeleton, new THREE.Matrix4());
  for (const o of [...container.children]) if (o.isSkinnedMesh) container.remove(o); // drop the Kenney body + head (shared template geometry)
  container.add(mesh);

  // per-person life: ear twitches, tail swish, and sitting down onto a seat
  const P = { outer, mesh, container, earL, earR, tail, legs: [byName['leg-left'], byName['leg-right']], drop: legL / s - KENNEY_HIP, legU: legL / s, ratio: H / asked, ph: R() * 100, next: R() * 5, tw: 0, sp, seen: -1 };
  mesh.onBeforeRender = () => { P.seen = frameNo; };
  anthros.add(P);
  outer.userData.species = sp; outer.userData.anthro = P;
  return outer;
}

// A Kenney wheelchair is sized for the old chunky figures: shrink it to its rider, and seat the rider on it.
export function fitChair(outer, chair) {
  const P = outer.userData.anthro; if (!P) return;
  chair.scale.setScalar(P.ratio);
  P.drop = P.legU - KENNEY_HIP * P.ratio;
}

// call once a frame: only people drawn last frame get their ears and tails done
let frameNo = 0;
const _v = new THREE.Vector3();
export function tickAnthros(t, dt) {
  frameNo++;
  for (const P of anthros) {
    if (P.seen < frameNo - 2) continue;
    if (!P.outer.parent) { anthros.delete(P); continue; }
    // sitting: Kenney's sit poses put the legs out flat at Kenney's hip height; drop the body by the difference
    let w = 0; for (const l of P.legs) { _v.set(0, -1, 0).applyQuaternion(l.quaternion); w += Math.max(0, 1 + _v.y); } // 0 standing, 1 legs flat
    P.container.position.y = -P.drop * Math.min(1, w / 2);
    // ears: an occasional twitch; tails: a slow swish
    if ((P.next -= dt) < 0) { P.next = 2.5 + Math.random() * 5; P.tw = 1; }
    P.tw = Math.max(0, P.tw - dt * 4);
    const tw = Math.sin(P.tw * Math.PI) * 0.35;
    P.earL.rotation.z = -tw; P.earR.rotation.z = tw * 0.4;
    P.tail.rotation.y = Math.sin(t * 1.3 + P.ph) * 0.35; P.tail.rotation.x = Math.sin(t * 0.7 + P.ph) * 0.1;
  }
}
