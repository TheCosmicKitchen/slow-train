// The window script: what passes the window, and when.
// A leg is planned once, up front, as a list of beats along the track (like a song):
//   big beats are authored set pieces (tunnel → reveal, viaduct, first sight of the sea),
//   small/medium beats are vignettes picked from a per-biome library and spaced by pacing rules.
// Everything is seeded, so every player on the train sees the same cow at the same moment.
import * as THREE from 'three';
import { spawn } from './assets.js';
import { ROUTE, STATION_X, BIOMES, biomeAt, segmentAt, textSprite } from './world.js';

// ---------------------------------------------------------------- pacing (seconds at cruise speed)
// Compressed for the prototype: the doc's real numbers are 30–60 s between small beats and 2+ min between big ones.
export const PACE = {
  speed: 24,
  smallGap: [5, 9],          // something small passes at least this often
  quietBefore: 4,             // nothing right before a big moment…
  quietAfter: 6,              // …and a breather after it, so it can sink in
  mediumFromBig: 7,          // medium moments keep their distance from big ones
};
const S = s => s * PACE.speed;  // seconds → metres
// Porter Pim reads out the sights over the train speakers: a chime, which side, a little ahead of time.
export const PORTER = 'Porter Pim';

// ---------------------------------------------------------------- authored set pieces (positions follow ROUTE)
const segStart = i => ROUTE.slice(0, i).reduce((a, s) => a + s.len, 0);
export const TUNNEL = { x0: segStart(1) - 130, x1: segStart(1) + 20 };            // forest → desert, through a hill
export const VIADUCT = { x0: segStart(2) + 320, x1: segStart(2) + 480, depth: 40 }; // over a frozen lake in the snow
export const LANDMARK = { x: segStart(1) + 760, z: -420, from: TUNNEL.x1 - 4, to: segStart(2) + 260 }; // Old Prickly
const SEA_AT = segStart(3);

const flat = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });
const rng = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// ---------------------------------------------------------------- characters with animations
function char(key, h, anim = 'idle') {
  const obj = spawn(key, { height: h });
  const clips = obj.userData.animations || [];
  const mixer = clips.length ? new THREE.AnimationMixer(obj.children[0]) : null;
  let cur = null;
  const play = (name, speed = 1) => {
    if (!mixer) return;
    const clip = THREE.AnimationClip.findByName(clips, name) || THREE.AnimationClip.findByName(clips, 'idle') || clips[0];
    const a = mixer.clipAction(clip); a.timeScale = speed;
    if (a === cur) return;
    cur?.fadeOut(0.25); a.reset().fadeIn(0.25).play(); cur = a;
  };
  play(anim);
  mixer?.update(Math.random() * 2);
  return { obj, mixer, play };
}

// ---------------------------------------------------------------- vignette library
// tier: small | medium. side: forced side (-1 left, +1 right) or 0. z: [min,max] distance from the track.
// build(r, beat) → { g, tick(dt, dist) }, positioned in track space around beat.x / beat.z
const V = {};
const vig = (id, def) => (V[id] = { id, w: 1, tier: 'small', side: 0, z: [12, 24], clear: 12, ...def });

// ---- forest
vig('kidRace', { biome: 'forest', w: 3, z: [8, 11], rect: b => ({ x0: b.x - 8, x1: b.x + 85, z0: b.z - 5, z1: b.z + 5 }), quip: ['Zib', 'A small human is racing us. I believe he is winning.'],
  build(r, b) {
    const g = new THREE.Group(), kid = char('chars/character-male-a', 1.0, 'sprint');
    kid.obj.rotation.y = -Math.PI / 2; g.add(kid.obj); let waved = false;
    return { g, tick(dt, dist) {
      // starts running when the train is 50 m behind him, at 60% of train speed, gives up after 70 m
      const run = THREE.MathUtils.clamp(dist - (b.x - 50), 0, 120);
      const ran = Math.min(run * 0.6, 70);
      kid.obj.position.set(b.x + ran, 0, b.z);
      if (run * 0.6 >= 70 && !waved) { waved = true; kid.play('emote-yes'); kid.obj.rotation.y = b.z > 0 ? 0 : Math.PI; }
      else if (run <= 0) kid.play('idle');
      else if (!waved) kid.play('sprint', 1.3);
      kid.mixer?.update(dt);
    } };
  } });
vig('campfire', { biome: 'forest', w: 2, z: [16, 26],
  build(r, b) {
    const g = new THREE.Group();
    const tent = spawn('nature/tent_detailedOpen', { height: 2.6 }); tent.position.set(b.x - 3, 0, b.z + Math.sign(b.z) * 3); tent.rotation.y = Math.PI; g.add(tent);
    const fire = spawn('nature/campfire_logs', { height: 0.5 }); fire.position.set(b.x, 0, b.z); g.add(fire);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.1, 5), flat(0xff9a3c, { emissive: 0xff6a00, emissiveIntensity: 0.9 })); flame.position.set(b.x, 0.7, b.z); g.add(flame);
    const a = char('chars/character-female-c', 1.5, 'sit'), c = char('chars/character-male-d', 1.5, 'sit');
    a.obj.position.set(b.x - 1.6, 0.2, b.z); a.obj.rotation.y = Math.PI / 2; c.obj.position.set(b.x + 1.6, 0.2, b.z); c.obj.rotation.y = -Math.PI / 2; g.add(a.obj, c.obj);
    let t = 0;
    return { g, tick(dt) { t += dt; flame.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.2, 1); a.mixer?.update(dt); c.mixer?.update(dt); } };
  } });
vig('farmer', { biome: 'forest', w: 2, z: [14, 22], clear: 18, quip: ['Aunt Hedda', 'He waves at every train. Every single one. I have checked.'],
  build(r, b) {
    const g = new THREE.Group(), s = Math.sign(b.z);
    const house = spawn('suburban/building-type-c', { height: 6 }); house.position.set(b.x + 6, 0, b.z + s * 10); house.rotation.y = s > 0 ? Math.PI : 0; g.add(house);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const w = spawn('nature/crops_wheatStageB', { height: 1.1 }); w.position.set(b.x - 10 + i * 2.2, 0, b.z + s * (1 + j * 2.2)); g.add(w); }
    const f = char('chars/character-worker', 1.6, 'idle'); f.obj.position.set(b.x + 2, 0, b.z - s * 3); f.obj.rotation.y = s > 0 ? 0 : Math.PI; g.add(f.obj);
    let t = 0;
    return { g, tick(dt, dist) { t += dt; const near = Math.abs(dist - b.x) < 40; if (near && (t % 1.6) < dt) f.play('emote-yes'); if (!near) f.play('idle'); f.mixer?.update(dt); } };
  } });
vig('canoe', { biome: 'forest', w: 1.5, z: [18, 28], clear: 14,
  build(r, b) {
    const g = new THREE.Group();
    const pond = new THREE.Mesh(new THREE.CircleGeometry(8, 9), flat(0x3aa5d0)); pond.rotation.x = -Math.PI / 2; pond.position.set(b.x, 0.03, b.z); g.add(pond);
    for (let i = 0; i < 4; i++) { const l = spawn('nature/lily_large', { height: 0.1 }); l.position.set(b.x + (r() - .5) * 10, 0.05, b.z + (r() - .5) * 10); g.add(l); }
    const boat = spawn('nature/canoe', { length: 3.4 }); const who = char('chars/character-female-d', 1.3, 'sit');
    who.obj.position.set(0, 0.05, 0); boat.add(who.obj); boat.position.set(b.x, 0.05, b.z); g.add(boat);
    let t = 0;
    return { g, tick(dt) { t += dt; boat.position.set(b.x + Math.cos(t * 0.3) * 4, 0.05 + Math.sin(t * 2) * 0.04, b.z + Math.sin(t * 0.3) * 4); boat.rotation.y = -t * 0.3; who.mixer?.update(dt); } };
  } });
vig('fairyRing', { biome: 'forest', w: 1, z: [12, 20], quip: ['Zib', 'Is that a portal? Can I go? I will be back by dinner.'],
  build(r, b) {
    const g = new THREE.Group();
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, m = spawn('nature/mushroom_redGroup', { height: 0.7 }); m.position.set(b.x + Math.cos(a) * 3, 0, b.z + Math.sin(a) * 3); g.add(m); }
    const d = char('chars/character-male-f', 1.2, 'idle'); d.obj.position.set(b.x, 0, b.z); g.add(d.obj);
    let t = 0;
    return { g, tick(dt) { t += dt; d.obj.rotation.y = t * 4; d.obj.position.y = Math.abs(Math.sin(t * 6)) * 0.3; d.mixer?.update(dt); } };
  } });

// ---- desert
vig('tumbleweed', { biome: 'desert', w: 3, z: [8, 18],
  build(r, b) {
    const g = new THREE.Group(), weeds = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 + r() * 0.4, 0), flat(0x9a7a4a, { wireframe: true }));
      m.userData.o = r() * 30; weeds.push(m); g.add(m);
    }
    let t = 0;
    return { g, tick(dt) { t += dt; weeds.forEach((m, i) => { const x = b.x - 20 + ((t * (3 + i) + m.userData.o) % 60); m.position.set(x, 0.7 + Math.abs(Math.sin(t * 3 + i)) * 0.6, b.z + i * 2.5 * Math.sign(b.z)); m.rotation.z = -t * (3 + i); }); } };
  } });
vig('oasis', { biome: 'desert', w: 2, z: [16, 26], clear: 14,
  build(r, b) {
    const g = new THREE.Group();
    const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 8), flat(0x3fb3d6)); pond.rotation.x = -Math.PI / 2; pond.position.set(b.x, 0.03, b.z); g.add(pond);
    for (const [dx, dz] of [[-5, 3], [4, -4], [6, 4]]) { const p = spawn('nature/tree_palmTall', { height: 7 + r() * 2 }); p.position.set(b.x + dx, 0, b.z + dz); p.rotation.y = r() * 6; g.add(p); }
    const para = spawn('commercial/detail-parasol-a', { height: 2.4 }); para.position.set(b.x - 2, 0, b.z - Math.sign(b.z) * 5); g.add(para);
    const who = char('chars/character-female-e', 1.5, 'sit'); who.obj.position.set(b.x - 2, 0.3, b.z - Math.sign(b.z) * 5); who.obj.rotation.y = Math.sign(b.z) > 0 ? 0 : Math.PI; g.add(who.obj);
    return { g, tick(dt) { who.mixer?.update(dt); } };
  } });
vig('bigHead', { biome: 'desert', w: 1.5, z: [18, 28], quip: ['Aunt Hedda', 'Somebody lost their head out here. Again.'],
  build(r, b) {
    const g = new THREE.Group();
    const h = spawn('nature/statue_head', { height: 8 }); h.position.set(b.x, -2.2, b.z); h.rotation.set(0.15, Math.sign(b.z) > 0 ? Math.PI : 0, 0.2); g.add(h);
    const sign = textSprite('PLEASE DO\nNOT LICK', { size: 0.7 }); sign.position.set(b.x - 5, 1.6, b.z - Math.sign(b.z) * 4); if (b.z < 0) sign.rotation.y = 0; else sign.rotation.y = Math.PI; g.add(sign);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 5), flat(0x6b4a33)); post.position.set(b.x - 5, 0.6, b.z - Math.sign(b.z) * 4); g.add(post);
    return { g, tick() {} };
  } });
vig('freight', { biome: 'desert', tier: 'medium', w: 3, side: -1, z: [15, 15], clear: 4,
  porter: { lead: 5, sight: 'The spoon freight', text: 'Freight train coming the other way, on the left! Give the driver a wave. He loves a wave.' },
  rect: b => ({ x0: b.x - 520, x1: b.x + 320, z0: b.z - 3, z1: b.z + 3 }),
  build(r, b) {
    const g = new THREE.Group();
    const bal = new THREE.Mesh(new THREE.BoxGeometry(840, 0.12, 3.2), flat(0x8b7d6b)); bal.position.set(b.x - 100, 0.06, b.z); g.add(bal);
    for (const dz of [-0.72, 0.72]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(840, 0.16, 0.12), flat(0x5a5048)); rail.position.set(b.x - 100, 0.2, b.z + dz); g.add(rail); }
    const consist = new THREE.Group();
    const keys = ['train/train-diesel-a', 'train/train-carriage-container-red', 'train/train-carriage-lumber', 'train/train-carriage-tank', 'train/train-carriage-container-blue', 'train/train-carriage-coal', 'train/train-carriage-container-green', 'train/train-carriage-box', 'train/train-carriage-flatbed-wood'];
    let off = 0;
    keys.forEach(k => { const c = spawn(k, { scale: 2.3 }); c.rotation.y = -Math.PI / 2; const len = c.userData.size.z; c.position.x = off + len / 2; off += len + 0.3; consist.add(c); });
    consist.position.z = b.z; consist.position.y = 0.12; g.add(consist);
    // it heads the other way at 15 m/s; timed to pass the window right at beat.x
    return { g, tick(dt, dist) { consist.position.x = b.x - (dist - b.x) * (15 / PACE.speed) - 10; } };
  } });

// ---- snow
vig('reindeer', { biome: 'snow', tier: 'medium', w: 2, z: [14, 22], clear: 4, quip: ['Zib', 'The deer are coming with us! Are they paying?'],
  rect: b => ({ x0: b.x - 40, x1: b.x + 150, z0: Math.min(b.z, b.z + Math.sign(b.z) * 10) - 4, z1: Math.max(b.z, b.z + Math.sign(b.z) * 10) + 4 }),
  build(r, b) {
    const g = new THREE.Group(), herd = [];
    for (let i = 0; i < 7; i++) { const d = spawn('holiday/reindeer', { height: 1.7 }); d.rotation.y = Math.PI / 2; d.userData.dx = -i * 3.5 - r() * 2; d.userData.dz = Math.sign(b.z) * (r() * 8); d.userData.ph = r() * 6; herd.push(d); g.add(d); }
    let t = 0;
    return { g, tick(dt, dist) {
      t += dt;
      // they run alongside at 85% of train speed for a stretch, then trot off
      const run = THREE.MathUtils.clamp(dist - (b.x - 40), 0, 170);
      herd.forEach(d => { const x = b.x + d.userData.dx + Math.min(run, 140) * 0.85; d.position.set(x, run > 0 && run < 165 ? Math.abs(Math.sin(t * 9 + d.userData.ph)) * 0.45 : 0, b.z + d.userData.dz); d.rotation.z = run > 0 ? Math.sin(t * 9 + d.userData.ph) * 0.08 : 0; });
    } };
  } });
vig('snowmen', { biome: 'snow', w: 3, z: [10, 16], clear: 16, quip: ['Aunt Hedda', 'Somebody up here has a lot of free time.'],
  build(r, b) {
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) { const s = spawn(i % 3 === 0 ? 'holiday/snowman-hat' : 'holiday/snowman', { height: 1.6 + r() * 0.4 }); s.position.set(b.x - 12 + i * 3.2, 0, b.z); s.rotation.y = Math.sign(b.z) > 0 ? Math.PI : 0; if (i === 7) { s.rotation.z = Math.PI / 2.2; s.position.y = 0.4; } g.add(s); }
    return { g, tick() {} };
  } });
vig('sledding', { biome: 'snow', w: 2, z: [20, 30], clear: 16,
  build(r, b) {
    const g = new THREE.Group(), s = Math.sign(b.z);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(14, 9, 7), flat(0xf4f8fb)); hill.position.set(b.x, 4.5, b.z + s * 8); g.add(hill);
    const sled = spawn('holiday/sled', { length: 1.6 }), kid = char('chars/character-female-a', 1.0, 'sit'); kid.obj.position.y = 0.2; sled.add(kid.obj); g.add(sled);
    let t = 0;
    return { g, tick(dt) { t += dt; const k = (t * 0.25) % 1, a = 1.2; const rr = 1 + k * 13; sled.position.set(b.x + Math.cos(a) * rr, Math.max(0, 9 - k * 9 * 1.05) * (1 - k) + 0.05, b.z + s * 8 - s * Math.sin(a) * rr); sled.rotation.y = s > 0 ? -a : a; kid.mixer?.update(dt); } };
  } });
vig('gingerbread', { biome: 'snow', w: 1.5, z: [14, 22],
  build(r, b) {
    const g = new THREE.Group();
    const tree = spawn('holiday/tree-decorated-snow', { height: 5 }); tree.position.set(b.x, 0, b.z); g.add(tree);
    const m = spawn('holiday/gingerbread-man', { height: 1.1 }), w = spawn('holiday/gingerbread-woman', { height: 1.1 });
    m.position.set(b.x - 2, 0, b.z - Math.sign(b.z) * 3); w.position.set(b.x + 2, 0, b.z - Math.sign(b.z) * 3); g.add(m, w);
    ['holiday/present-a-cube', 'holiday/present-b-round', 'holiday/present-a-rectangle'].forEach((k, i) => { const p = spawn(k, { height: 0.5 }); p.position.set(b.x - 1 + i, 0, b.z - Math.sign(b.z) * 1.5); g.add(p); });
    let t = 0;
    return { g, tick(dt) { t += dt; m.position.y = Math.abs(Math.sin(t * 5)) * 0.4; w.position.y = Math.abs(Math.sin(t * 5 + 1.5)) * 0.4; m.rotation.y = w.rotation.y = Math.sin(t * 2) * 0.6 + (b.z > 0 ? Math.PI : 0); } };
  } });

// ---- sea
vig('pirateShip', { biome: 'authored', tier: 'medium', w: 3, side: 1, z: [95, 95], clear: 0, quip: ['Zib', 'Pirates! Do you think they do photos?'],
  build(r, b) {
    const g = new THREE.Group(), ship = spawn('pirate/ship-pirate-medium', { length: 18 });
    ship.rotation.y = Math.PI / 2; g.add(ship); let t = 0;
    return { g, tick(dt, dist) { t += dt; ship.position.set(b.x - 40 + Math.max(0, dist - (b.x - 200)) * 0.25, 0.2 + Math.sin(t * 1.3) * 0.25, b.z); ship.rotation.z = Math.sin(t * 1.1) * 0.05; } };
  } });
vig('rowboat', { biome: 'sea', w: 2, side: 1, z: [62, 70], clear: 0,
  build(r, b) {
    const g = new THREE.Group(), boat = spawn('pirate/boat-row-small', { length: 3.4 }), who = char('chars/character-male-e', 1.3, 'sit');
    who.obj.position.y = 0.2; boat.add(who.obj); g.add(boat); let t = 0;
    return { g, tick(dt) { t += dt; boat.position.set(b.x + Math.sin(t * 0.2) * 6, 0.35 + Math.sin(t * 1.7) * 0.1, b.z); boat.rotation.z = Math.sin(t * 1.4) * 0.06; who.mixer?.update(dt); } };
  } });
vig('wreck', { biome: 'sea', w: 1.5, side: -1, z: [22, 30], clear: 14, quip: ['Aunt Hedda', 'A shipwreck. On land. On the wrong side of the train. Of course.'],
  build(r, b) {
    const g = new THREE.Group(), w = spawn('pirate/ship-wreck', { length: 16 }); w.position.set(b.x, -0.5, b.z); w.rotation.set(0, 0.4, 0.15); g.add(w);
    return { g, tick() {} };
  } });

export const WINDOW_KEYS = [
  'chars/character-male-a', 'chars/character-male-d', 'chars/character-male-e', 'chars/character-male-f', 'chars/character-female-a', 'chars/character-female-c', 'chars/character-female-d', 'chars/character-female-e', 'chars/character-worker',
  'nature/tent_detailedOpen', 'nature/campfire_logs', 'nature/crops_wheatStageB', 'nature/lily_large', 'nature/canoe', 'nature/mushroom_redGroup', 'nature/tree_palmTall', 'nature/statue_head',
  'suburban/building-type-c', 'commercial/detail-parasol-a',
  'train/train-diesel-a', 'train/train-carriage-container-red', 'train/train-carriage-lumber', 'train/train-carriage-tank', 'train/train-carriage-container-blue', 'train/train-carriage-coal', 'train/train-carriage-container-green', 'train/train-carriage-box', 'train/train-carriage-flatbed-wood',
  'holiday/reindeer', 'holiday/snowman', 'holiday/snowman-hat', 'holiday/sled', 'holiday/tree-decorated-snow', 'holiday/gingerbread-man', 'holiday/gingerbread-woman', 'holiday/present-a-cube', 'holiday/present-b-round', 'holiday/present-a-rectangle',
  'pirate/ship-pirate-medium', 'pirate/boat-row-small', 'pirate/ship-wreck',
];

// ---------------------------------------------------------------- planning the leg
export function planLeg(seed = 7) {
  const r = rng(seed);
  const beats = [
    { tier: 'big', id: 'tunnel', label: 'Tunnel', sight: 'Pinewhistle Tunnel', x: TUNNEL.x0, x1: TUNNEL.x1, side: 0,
      say: { at: TUNNEL.x0 - S(7), side: 0, who: PORTER, text: 'Tunnel ahead! Hold on to your hats. Hold on to Zib.' } },
    { tier: 'big', id: 'reveal', label: 'Old Prickly', sight: 'Old Prickly', x: TUNNEL.x1 + 10, side: -1,
      say: { at: TUNNEL.x1 + S(1.5), side: -1, who: PORTER, text: 'On the left, ladies and gentlemen: Old Prickly. Largest cactus in the world. Probably.' } },
    { tier: 'big', id: 'viaduct', label: "Hedda's Viaduct", sight: "Hedda's Viaduct", x: VIADUCT.x0, x1: VIADUCT.x1, side: 1,
      say: { at: VIADUCT.x0 - S(8), side: 1, who: PORTER, text: "Hedda's Viaduct coming up. Look down on the right. Or don't." } },
    { tier: 'big', id: 'sea', label: 'The sea', sight: 'The sea', x: SEA_AT, side: 1,
      say: { at: SEA_AT + S(1), side: 1, who: PORTER, text: 'And there it is, on the right: the sea. Cactus Bay in two minutes. Ish.' } },
  ];
  const bigs = beats.slice();
  // the sea reveal comes with a pirate ship sailing alongside (authored, but built like a vignette)
  beats.push({ tier: 'medium', id: 'pirateShip', label: 'pirateShip', sight: 'A pirate ship', x: SEA_AT + S(5), z: 95, side: 1, v: V.pirateShip, seed: seed * 31 + 5,
    say: { at: SEA_AT + S(7), who: 'Zib', text: V.pirateShip.quip[1] } });
  const end = STATION_X - 160;
  const used = new Set(), mediumIn = new Set();
  let x = S(5), side = 1;
  const blockedBy = x => bigs.find(b => x > b.x - S(PACE.quietBefore) && x < (b.x1 ?? b.x) + S(PACE.quietAfter));
  while (true) {
    x += S(PACE.smallGap[0] + r() * (PACE.smallGap[1] - PACE.smallGap[0]));
    const blk = blockedBy(x); if (blk) x = (blk.x1 ?? blk.x) + S(PACE.quietAfter) + S(1 + r() * 2);
    if (x > end) break;
    const biome = biomeAt(x), seg = segmentAt(x);
    const nearBig = bigs.some(b => Math.abs(x - b.x) < S(PACE.mediumFromBig) || (b.x1 && Math.abs(x - b.x1) < S(PACE.mediumFromBig)));
    let pool = Object.values(V).filter(v => v.biome === biome && !used.has(v.id) && (v.tier !== 'medium' || (!nearBig && !mediumIn.has(seg.start))));
    if (!pool.length) { Object.values(V).filter(v => v.biome === biome).forEach(v => used.delete(v.id)); continue; }
    // the sea is on the right: land-only scenes go left there
    const tot = pool.reduce((a, v) => a + v.w, 0); let pickv = r() * tot, v = pool[0];
    for (const p of pool) if ((pickv -= p.w) <= 0) { v = p; break; }
    side = v.side || -side;
    const zz = v.z[0] + r() * (v.z[1] - v.z[0]);
    if (biome === 'sea' && side > 0 && !v.side) side = -1;
    const b = { tier: v.tier, id: v.id, label: v.id, x, z: side * zz, side, v, seed: Math.floor(r() * 1e9) };
    if (v.quip && r() < 0.7) b.say = { at: x + S(0.5), who: v.quip[0], text: v.quip[1] };
    if (v.porter) { b.sight = v.porter.sight; b.say = { at: x - S(v.porter.lead), who: PORTER, text: v.porter.text, side }; }
    beats.push(b); used.add(v.id); if (v.tier === 'medium') mediumIn.add(seg.start);
  }
  beats.sort((a, b) => a.x - b.x);
  return beats;
}
export const LEG = planLeg(6);   // seed 6: a nicely varied leg (kid race, freight, reindeer, pirates)
export const SIGHTS = LEG.filter(b => b.sight);

// ---------------------------------------------------------------- terrain hooks for world.js
const rects = LEG.filter(b => b.v).map(b => b.v.rect ? b.v.rect(b) : (b.v.clear ? { x0: b.x - b.v.clear, x1: b.x + b.v.clear, z0: b.z - b.v.clear, z1: b.z + b.v.clear } : null)).filter(Boolean);
export const inTunnel = x => x > TUNNEL.x0 && x < TUNNEL.x1;
export const inGap = x => x >= VIADUCT.x0 && x < VIADUCT.x1;
export const worldHooks = {
  inTunnel, inGap,
  isClear(x, z) {
    if (x > TUNNEL.x0 - 10 && x < TUNNEL.x1 + 10 && Math.abs(z) < 80) return false;
    if (x > LANDMARK.x - 40 && x < LANDMARK.x + 40 && Math.abs(z - LANDMARK.z) < 40) return false;
    return !rects.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  },
};

// ---------------------------------------------------------------- set pieces
function buildTunnel() {
  const g = new THREE.Group(), L = TUNNEL.x1 - TUNNEL.x0, hw = 4.6, hh = 7.4;
  // a hill with a tunnel-shaped notch, extruded along the track
  const sh = new THREE.Shape();
  sh.moveTo(-90, 0); sh.lineTo(-hw, 0); sh.lineTo(-hw, hh - 1.5); sh.lineTo(-hw + 1.5, hh); sh.lineTo(hw - 1.5, hh); sh.lineTo(hw, hh - 1.5); sh.lineTo(hw, 0); sh.lineTo(90, 0);
  sh.lineTo(40, 30); sh.lineTo(8, 44); sh.lineTo(-20, 38); sh.lineTo(-55, 22); sh.lineTo(-90, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, steps: 6 });
  // lean the ends back above the portal, so it reads as a hillside and not a sliced loaf
  const pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const y = pa.getY(i), z = pa.getZ(i), f = Math.max(0, y - hh - 1) * 1.4;
    const k = z / L;                                   // 0 at the entry end, 1 at the exit end
    pa.setZ(i, z + f * (1 - k) - f * k);
  }
  geo.computeVertexNormals();
  const hill = new THREE.Mesh(geo, flat(0x5f8a52, { side: THREE.DoubleSide }));
  hill.rotation.y = Math.PI / 2; hill.position.set(TUNNEL.x0, 0, 0);   // shape x → -z, extrude z → +x
  hill.position.x = TUNNEL.x0; g.add(hill);
  // pines on the hill, so it reads as Pinewhistle and not a green blob
  const ridge = [[-90, 0], [-55, 22], [-20, 38], [8, 44], [40, 30], [90, 0]];
  const hAt = sx => { for (let i = 1; i < ridge.length; i++) { const [a, ha] = ridge[i - 1], [b, hb] = ridge[i]; if (sx <= b) return ha + (hb - ha) * (sx - a) / (b - a); } return 0; };
  const tr = rng(99);
  for (let i = 0; i < 70; i++) {
    const sx = -85 + tr() * 170, lean = Math.max(0, hAt(sx) - hh - 1) * 1.4, x = TUNNEL.x0 + lean + tr() * Math.max(1, L - 2 * lean);
    const t = spawn(tr() < 0.6 ? 'nature/tree_pineTallA' : 'nature/tree_default', { height: 6 + tr() * 5 });
    t.position.set(x, hAt(sx) - 0.8, -sx); g.add(t);
  }
  // inner walls: dark stone, with little lamps
  // (planes, not a box, so the end stays open: the light at the end of the tunnel is the point)
  const dark = flat(0x2e2a28, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(L, hh), dark); w.position.set(TUNNEL.x0 + L / 2, hh / 2, s * (hw - 0.02)); g.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(L, hw * 2), dark); ceil.rotation.x = Math.PI / 2; ceil.position.set(TUNNEL.x0 + L / 2, hh - 0.02, 0); g.add(ceil);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (let x = TUNNEL.x0 + 10; x < TUNNEL.x1; x += 16) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.1), lampMat); l.position.set(x, 4.2, s * (hw - 0.06)); g.add(l); }
  // stone portals at both ends
  const stone = flat(0x9c8f80);
  for (const px of [TUNNEL.x0, TUNNEL.x1]) {
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, hh + 1, 1.6), stone); p.position.set(px, (hh + 1) / 2, s * (hw + 0.8)); g.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, hw * 2 + 3.2), stone); top.position.set(px, hh + 0.6, 0); g.add(top);
  }
  const sign = textSprite('PINEWHISTLE TUNNEL\n(it goes through)', { size: 0.9 }); sign.position.set(TUNNEL.x0 - 0.8, hh + 2.6, 0); sign.rotation.y = -Math.PI / 2; g.add(sign);
  return g;
}
function buildViaduct() {
  const g = new THREE.Group(), { x0, x1, depth } = VIADUCT, L = x1 - x0, W = 520;
  const rock = flat(0x8c9bb0), stone = flat(0xb7aa98);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, W), flat(0xeef3f8)); floor.rotation.x = -Math.PI / 2; floor.position.set(x0 + L / 2, -depth, 0); g.add(floor);
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(L - 30, 140), flat(0xbfe3f2)); ice.rotation.x = -Math.PI / 2; ice.position.set(x0 + L / 2, -depth + 0.05, 30); g.add(ice);
  for (const cx of [x0, x1]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(2, depth, W), rock); wall.position.set(cx + (cx === x0 ? 1 : -1), -depth / 2, 0); g.add(wall); }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 0.8, 4.4), stone); deck.position.set(x0 + L / 2, -0.3, 0); g.add(deck);
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(L, 0.12, 3.6), flat(0x8b7d6b)); ballast.position.set(x0 + L / 2, 0.06, 0); g.add(ballast);
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.5, 0.2), stone); rail.position.set(x0 + L / 2, 0.35, s * 2.1); g.add(rail); }
  for (let x = x0 + 20; x < x1; x += 20) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, depth, 3.6), stone); pier.position.set(x, -depth / 2 - 0.7, 0); g.add(pier);
  }
  for (let x = x0 + 10; x < x1; x += 20) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.9, 5, 12, Math.PI), stone); arch.position.set(x, -9.5, 0); g.add(arch);
  }
  // skaters on the frozen lake, very small, very far down
  const skaters = [0, 1, 2, 3].map(i => { const c = char(['chars/character-female-c', 'chars/character-male-d', 'chars/character-female-a', 'chars/character-male-a'][i], 1.6, 'idle'); c.i = i; g.add(c.obj); return c; });
  const sign = textSprite("HEDDA'S VIADUCT\n(she is very proud)", { size: 0.9 }); sign.position.set(x0 - 2, 3.4, -3.2); sign.rotation.y = -Math.PI / 2; g.add(sign);
  let t = 0;
  g.userData.tick = dt => { t += dt; skaters.forEach(c => { const a = t * 0.5 + c.i * 1.6, rr = 14 + c.i * 5; c.obj.position.set(x0 + L / 2 + Math.cos(a) * rr, -depth + 0.05, 34 + Math.sin(a) * rr * 0.6); c.obj.rotation.y = -a; c.mixer?.update(dt); }); };
  return g;
}
function buildLandmark() {
  // Old Prickly: a cactus the size of a hill, on a mesa. Ignores fog; we fake haze by fading it into the sky.
  const g = new THREE.Group();
  const green = new THREE.MeshLambertMaterial({ color: 0x5d8a4e, flatShading: true, fog: false });
  const sand = new THREE.MeshLambertMaterial({ color: 0xc98a52, flatShading: true, fog: false });
  const mesa = new THREE.Mesh(new THREE.CylinderGeometry(70, 95, 40, 7), sand); mesa.position.y = 20; g.add(mesa);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 150, 8), green); trunk.position.y = 40 + 75; g.add(trunk);
  const top = new THREE.Mesh(new THREE.SphereGeometry(16, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), green); top.position.y = 190; g.add(top);
  for (const [s, y, len, up] of [[-1, 100, 34, 50], [1, 125, 28, 40]]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, len, 7), green); arm.rotation.z = Math.PI / 2; arm.position.set(s * (16 + len / 2), y, 0); g.add(arm);
    const rise = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, up, 7), green); rise.position.set(s * (16 + len), y + up / 2 - 4, 0); g.add(rise);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(9, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), green); cap.position.set(s * (16 + len), y + up - 4, 0); g.add(cap);
  }
  g.position.set(LANDMARK.x, 0, LANDMARK.z); g.scale.setScalar(1.8);
  g.userData.mats = [[green, new THREE.Color(0x5d8a4e)], [sand, new THREE.Color(0xc98a52)]];
  return g;
}

// ---------------------------------------------------------------- runtime
export function createWindow(root, api) {
  const tunnel = buildTunnel(), viaduct = buildViaduct(), landmark = buildLandmark();
  root.add(tunnel, viaduct, landmark);
  const live = new Map();
  const said = new Set();
  const tmpC = new THREE.Color();

  function update(dt, dist, camTx, sky) {
    // vignettes: spawn ahead (beyond the fog), drop once well behind
    for (const b of LEG) {
      if (!b.v) continue;
      const inRange = b.x > dist - 260 && b.x < dist + 420;
      if (inRange && !live.has(b)) { const inst = b.v.build(rng(b.seed), b); root.add(inst.g); live.set(b, inst); }
      else if (!inRange && live.has(b)) { root.remove(live.get(b).g); live.delete(b); }
    }
    for (const inst of live.values()) inst.tick(dt, dist);
    viaduct.userData.tick(dt);
    // announcements
    for (const b of LEG) if (b.say && !said.has(b) && dist >= b.say.at && dist < b.say.at + 60) { said.add(b); api.say(b.say.who, null, b.say.who === PORTER ? '🔔 ' + b.say.text : b.say.text); if (b.say.who === PORTER) api.announce?.(b.say.side ?? b.side); }
    // Old Prickly: only after the tunnel reveal; hazy far away, clearer as we get close
    landmark.visible = camTx > LANDMARK.from && camTx < LANDMARK.to;
    const d = Math.hypot(LANDMARK.x - camTx, LANDMARK.z);
    const haze = THREE.MathUtils.clamp((d - 150) / 900, 0, 0.75);
    for (const [m, base] of landmark.userData.mats) m.color.copy(base).lerp(tmpC.copy(sky), haze);
  }
  // 0 = daylight, 1 = deep in the tunnel
  function darkness(tx) {
    const edge = 14;
    if (tx <= TUNNEL.x0 || tx >= TUNNEL.x1) return 0;
    return Math.min(1, (tx - TUNNEL.x0) / edge, (TUNNEL.x1 - tx) / edge);
  }
  return { update, darkness, beats: LEG };
}
