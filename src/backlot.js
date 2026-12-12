// Cactus Bay: the Crew Camp, behind the carnival.
// The town slab stops at x -35 and the sand is 1.1 m below. A painted hoarding runs along the carnival's west edge.
// You can't see over it, only the things that rise above it: festoon bulbs on tall poles, a wind spinner and campfire smoke.
// There's one gap, with an open gate and timber steps down to the sand.
// Down there: three caravans round a fire, the crew on their break, a washing line of costumes, spare reindeer under a
// tarp, the generator that runs the Big Wheel, Geraldine's bed, a box of things dropped from the wheel,
// and a ladder up to a deckchair on a caravan roof.
import * as THREE from 'three';
import { textSprite } from './world.js';
import { box, mat, smoke, cat, tortoise } from './life.js';
import { spawn } from './assets.js';

export const BACKLOT_KEYS = ['holiday/reindeer', 'pirate/barrel'];

export function buildBacklot({ g, Y, solids, floors, interact, local, api, life }) {
  const G = 0;                    // the sand
  const FX = -34.8;               // the hoarding line (on the slab, at its edge)
  const GATE = [26.6, 29.4];      // the gap
  const lot = (x0, x1, z0, z1) => solids.push({ box: { x0, x1, z0, z1, lo: -0.5, hi: 2.4 } }); // blocks down on the sand only
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const glow = c => new THREE.MeshBasicMaterial({ color: c });

  // ------------------------------------------------------------------ the hoarding
  // painted carnival side (faded stripes), raw plywood and struts on the camp side
  const H = 2.4;
  const stripes = [0xc8553d, 0xf1e4c8, 0x2f8f8a, 0xf1e4c8, 0xe0b040, 0xf1e4c8];
  let k = 0;
  for (let z = 13.6; z < 46; z += 1.2) {
    const z1 = Math.min(46, z + 1.2), zc = (z + z1) / 2;
    if (zc > GATE[0] && zc < GATE[1]) continue;
    put(box(0.06, H, z1 - z - 0.02, stripes[k++ % stripes.length]), FX + 0.03, Y + H / 2, zc);
    put(box(0.04, H, z1 - z - 0.02, 0xb99a6e), FX - 0.03, Y + H / 2, zc);
  }
  for (let z = 13.6; z <= 46.01; z += 2.4) {
    if (z > GATE[0] - 0.2 && z < GATE[1] + 0.2) continue;
    put(box(0.12, H + 0.15, 0.12, 0x6b4a33), FX - 0.1, Y + (H + 0.15) / 2, z);
    const strut = put(box(0.08, 1.6, 0.08, 0x6b4a33), FX - 0.55, Y + 0.7, z); strut.rotation.z = -0.55; // on the camp side
  }
  put(box(0.1, 0.12, 46 - 13.6, 0x6b4a33), FX - 0.06, Y + H + 0.02, (13.6 + 46) / 2); // capping rail
  solids.push({ box: { x0: FX - 0.2, x1: FX + 0.15, z0: 13.6, z1: GATE[0] } }, { box: { x0: FX - 0.2, x1: FX + 0.15, z0: GATE[1], z1: 46 } });
  // the gate: posts, an arch board, one leaf swung open toward the camp, a lantern
  for (const z of GATE) put(box(0.18, H + 0.6, 0.18, 0x6b4a33), FX, Y + (H + 0.6) / 2, z);
  put(box(0.14, 0.5, GATE[1] - GATE[0] + 0.3, 0x2b2420), FX + 0.05, Y + H + 0.45, (GATE[0] + GATE[1]) / 2);
  { const s = textSprite('CREW CAMP', { size: 0.34, bg: '#2b2420', fg: '#f1e4c8' }); put(s, FX + 0.14, Y + H + 0.45, (GATE[0] + GATE[1]) / 2, Math.PI / 2); }
  { const leaf = new THREE.Group(); const b = box(0.05, 1.7, 1.3, 0xc8553d); b.position.set(0, 0.85, 0.65); leaf.add(b);
    const bar = box(0.07, 0.1, 1.3, 0xf1e4c8); bar.position.set(0, 1.2, 0.65); leaf.add(bar);
    put(leaf, FX - 0.05, Y, GATE[1] - 0.05, Math.PI / 2 + 1.25 + Math.PI); }
  { const lan = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), glow(0xffd58a)); put(lan, FX + 0.25, Y + H + 0.05, GATE[0] + 0.1); }

  // the retaining wall the slab makes, faced in stone so it reads as a wall, not a cut
  put(box(0.12, Y, 52 - 1.75, 0xb79a72), -35.06, Y / 2, (1.75 + 52) / 2);
  for (let z = 3; z < 52; z += 1.6) put(box(0.14, 0.06, 1.5, 0x9e8460), -35.07, Y * 0.55, z);

  // ------------------------------------------------------------------ steps down
  const SX0 = -37.6, SX1 = -34.5;
  floors.push({ x0: SX0, x1: SX1, z0: GATE[0] + 0.15, z1: GATE[1] - 0.15, y0: G, y1: Y, axis: 'x' });
  const N = 5;
  for (let i = 0; i < N; i++) { // treads, each sitting on a block down to the sand
    const top = Y - (i + 0.5) * (Y / N), x = -35.2 - i * 0.48;
    put(box(0.5, top, GATE[1] - GATE[0] - 0.2, 0x8a6b4e), x, top / 2, (GATE[0] + GATE[1]) / 2);
    put(box(0.52, 0.05, GATE[1] - GATE[0] - 0.1, 0xb5865a), x, top + 0.02, (GATE[0] + GATE[1]) / 2);
  }
  for (const z of [GATE[0] + 0.05, GATE[1] - 0.05]) { // rope rail on posts
    const pts = [];
    for (let i = 0; i <= 3; i++) { const x = -35 - i * 0.85, y = Y - (i / 3) * Y; put(box(0.07, 0.95, 0.07, 0x6b4a33), x, y + 0.47, z); pts.push(new THREE.Vector3(x, y + 0.9, z)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.025, 4), mat(0xc9b28a)));
  }

  // ------------------------------------------------------------------ the camp floor
  floors.push({ x0: -51, x1: -35.3, z0: 13, z1: 46.5, y: G });
  // ringed by dunes: the camp sits in a hollow, out of sight of the train and the town
  const dune = (x, z, r, h) => { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe8cf98)); d.scale.y = h / r; d.receiveShadow = true; put(d, x, -0.05, z); };
  for (let z = 10; z <= 50; z += 3.3) dune(-54 - (z * 7 % 3), z, 3.2 + (z * 13 % 7) / 5, 1.6 + (z * 5 % 4) / 3);   // west
  for (let x = -51; x <= -38; x += 3.4) dune(x, 10 - (x * 3 % 2), 2.8 + (-x * 7 % 5) / 5, 1.2 + (-x % 3) / 3);       // track side
  for (const x of [-52, -48.5]) dune(x, 49.5, 3, 1.1);                                                                  // sea side: low, with a gap to the water
  for (const [x, z] of [[-52.3, 20], [-51.8, 31], [-52.6, 41], [-44, 12.2]]) { const c = spawn('nature/cactus_short', { height: 1.2 + (x % 1) * -0.6 }); put(c, x, 0.2, z, x); }

  // ------------------------------------------------------------------ caravans
  const caravan = (x, z, ry, body, stripe, name, foot) => {
    const c = new THREE.Group();
    const b = box(4.4, 1.9, 2.1, body); b.position.y = 1.5; c.add(b);
    const roof = box(4.5, 0.14, 2.2, 0xf6efe1); roof.position.y = 2.5; c.add(roof);
    const nose = box(0.5, 1.5, 2.0, body); nose.position.set(2.35, 1.35, 0); nose.rotation.z = 0.35; c.add(nose);
    const band = box(4.42, 0.3, 2.12, stripe); band.position.y = 1.15; c.add(band);
    const skirt = box(4.2, 0.12, 1.9, 0x5a4636); skirt.position.y = 0.52; c.add(skirt);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 10), mat(0x2b2420)); w.rotation.x = Math.PI / 2; w.position.set(-0.3, 0.38, s * 1.0); c.add(w); }
    const hitch = box(1.2, 0.1, 0.1, 0x2b2420); hitch.position.set(3.0, 0.5, 0); c.add(hitch);
    // door on the +z side, warm windows either side
    const door = box(0.8, 1.6, 0.06, stripe); door.position.set(-1.2, 1.35, 1.07); c.add(door);
    const step = box(0.8, 0.12, 0.45, 0x8a6b4e); step.position.set(-1.2, 0.3, 1.3); c.add(step);
    for (const wx of [0.4, 1.6]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.04), glow(0xffd89a)); w.position.set(wx, 1.75, s * 1.07); c.add(w); }
    const awn = box(1.6, 0.06, 1.0, stripe); awn.position.set(-1.0, 2.25, 1.5); awn.rotation.x = 0.25; c.add(awn);
    const lbl = textSprite(name, { size: 0.26, bg: '#' + new THREE.Color(stripe).getHexString(), fg: '#fbf8f1' }); lbl.position.set(-1.2, 2.32, 1.11); c.add(lbl);
    put(c, x, G, z, ry);
    // its footprint (axis-aligned: these caravans only sit at 0, ±90°, 180°)
    const along = Math.abs(Math.cos(ry)) > 0.5, hx = along ? 2.7 : 1.15, hz = along ? 1.15 : 2.7;
    if (foot) solids.push({ box: foot }); else lot(x - hx, x + hx, z - hz, z + hz);
    return c;
  };
  caravan(-41.5, 18.0, 0, 0xf1e4c8, 0x2f8f8a, 'OLA');
  caravan(-48.6, 29.5, Math.PI / 2, 0xf6efe1, 0xc8553d, 'PIM & SONS');
  // the Ringmaster's blocks only low down (hi 1.5), so the ladder at its tail can climb past it onto the roof
  caravan(-41.5, 41, Math.PI, 0xf1e4c8, 0xe0b040, 'RINGMASTER', { x0: -44.3, x1: -39.3, z0: 39.85, z1: 42.15, lo: -0.5, hi: 1.5 });

  // ------------------------------------------------------------------ the fire
  const FIRE = [-42.8, 29.5];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mat(0x8c8478)), FIRE[0] + Math.cos(a) * 0.7, 0.12, FIRE[1] + Math.sin(a) * 0.7); }
  for (const a of [0.3, 1.9, 3.6]) { const l = put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), mat(0x5a3e2a)), FIRE[0] + Math.cos(a) * 0.2, 0.12, FIRE[1] + Math.sin(a) * 0.2); l.rotation.set(Math.PI / 2, 0, a); }
  const flames = [];
  for (const [dx, dz, h, c] of [[0, 0, 0.9, 0xff9a3a], [0.15, 0.1, 0.6, 0xffd36a], [-0.15, -0.05, 0.7, 0xff7a2a]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, h, 5), glow(c)); f.userData.noBake = true; put(f, FIRE[0] + dx, 0.15 + h / 2, FIRE[1] + dz); flames.push([f, h]);
  }
  const fireLight = new THREE.PointLight(0xff9a50, 6, 9, 1.5); fireLight.position.set(FIRE[0], 1.0, FIRE[1]); g.add(fireLight);
  const puff = smoke(g, FIRE[0], 1.1, FIRE[1]);
  life.push(t => { flames.forEach(([f, h], i) => { const s = 0.85 + 0.25 * Math.abs(Math.sin(t * (7 + i * 3) + i)); f.scale.set(1, s, 1); f.position.y = 0.15 + h * s / 2; }); fireLight.intensity = 5 + Math.sin(t * 13) * 0.8 + Math.sin(t * 7.3) * 0.6; puff(t); });
  lot(FIRE[0] - 0.8, FIRE[0] + 0.8, FIRE[1] - 0.8, FIRE[1] + 0.8);
  // log benches round it
  const logs = [[FIRE[0] + 2.1, FIRE[1], 0], [FIRE[0], FIRE[1] - 2.1, Math.PI / 2], [FIRE[0] - 2.1, FIRE[1] + 0.3, 0], [FIRE[0] + 0.2, FIRE[1] + 2.1, Math.PI / 2]];
  for (const [x, z, ry] of logs) { const l = put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.7, 7), mat(0x7a5236)), x, 0.2, z, ry); l.rotation.x = Math.PI / 2; l.castShadow = true; }
  // a kettle on a stone by the fire
  { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.24, 8), mat(0x3c5a73)); put(k, FIRE[0] + 0.9, 0.36, FIRE[1] + 0.5); put(box(0.3, 0.2, 0.3, 0x8c8478), FIRE[0] + 0.9, 0.1, FIRE[1] + 0.5); }

  // the crew, on their break
  local('chars/character-male-e', FIRE[0] + 2.1, FIRE[1] - 0.4, -Math.PI / 2, [
    ['Pausa. La ruota gira da sola.', 'Break time. The wheel goes round fine without me for ten minutes. It is very patient.'],
    ['Sali stasera. Dall\'alto si vede tutto.', 'Come up tonight. From the top you can see the whole bay. Even the bits you have not found yet.'],
  ], 'sit', { name: 'Pim (runs the Big Wheel)', y: G + 0.36 }).face = false;
  local('chars/character-female-c', FIRE[0] + 0.2, FIRE[1] + 2.1, Math.PI, [
    ['Ciao! Vuoi un tè? È sempre pronto.', 'Hello! Tea? The kettle is always on down here. Nobody ever finds us, so we drink it all ourselves.'],
  ], 'sit', { name: 'Marisol (costumes)', y: G + 0.36 }).face = false;
  const kid = local('chars/character-male-f', -45.6, 21.6, Math.PI / 4, [
    ['Compiti. Sul mare.', 'Homework. It is about the sea. I live next to it, so I am doing quite well.'],
  ], 'idle', { name: 'Teodor (homework)', y: G, height: 1.1 });
  put(box(0.6, 0.5, 0.45, 0xb5865a), -45.1, 0.25, 22.1); put(box(0.3, 0.02, 0.22, 0xfbf8f1), -45.1, 0.51, 22.1); lot(-45.4, -44.8, 21.85, 22.35);
  // Rosa juggles
  const rosa = local('chars/character-female-d', -45.8, 36.2, Math.PI * 0.75, [
    ['Tre palle oggi. Quattro domenica.', 'Three balls today. Four on Sunday, if the wind is kind.'],
  ], 'idle', { name: 'Rosa (juggling)', y: G });
  const balls = [0xe0503f, 0xf2c94c, 0x3d9ea8].map(c => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat(c)); b.userData.noBake = true; g.add(b); return b; });
  life.push(t => balls.forEach((b, i) => { const p = ((t * 1.1 + i / 3) % 1), side = (Math.floor(t * 1.1 + i / 3) % 2) ? 1 : -1;
    b.position.set(-45.8 + Math.cos(Math.PI * 0.75) * 0 + side * (0.25 - p * 0.5) * 0.7, G + 1.25 + Math.sin(p * Math.PI) * 0.75, 36.2 - 0.45); }));
  void kid; void rosa;

  // ------------------------------------------------------------------ washing line of costumes
  { const a = new THREE.Vector3(-43.9, 2.0, 19.6), b = new THREE.Vector3(-48.2, 2.0, 25.4);
    for (const p of [a, b]) put(box(0.08, 2.1, 0.08, 0x6b4a33), p.x, 1.05, p.z);
    const mid = a.clone().lerp(b, 0.5).setY(1.85);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 10, 0.012, 3), mat(0xfbf8f1)));
    const clothes = [[0xe0b040, 0.5, 0.7], [0xc8553d, 0.45, 0.9], [0x8e7cc3, 0.6, 0.5], [0xfbf8f1, 0.4, 0.6], [0x2f8f8a, 0.55, 0.8], [0xf4a6b7, 0.35, 0.45]];
    const ry = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    clothes.forEach(([c, w, h], i) => { const t = (i + 1) / (clothes.length + 1), p = new THREE.QuadraticBezierCurve3(a, mid, b).getPoint(t);
      const cl = new THREE.Group(); const m = box(w, h, 0.03, c); m.position.y = -h / 2; cl.add(m); cl.userData.noBake = true; put(cl, p.x, p.y, p.z, ry);
      life.push(tt => { cl.rotation.x = Math.sin(tt * 1.7 + i) * 0.12; }); });
    lot(-48.4, -48.0, 25.2, 25.6); lot(-44.1, -43.7, 19.4, 19.8); }

  // ------------------------------------------------------------------ festoon bulbs on tall poles (seen over the hoarding)
  const poles = [[-37.2, 15.5], [-37.2, 44], [-50, 15.5], [-50, 44]];
  for (const [x, z] of poles) { put(box(0.14, 5.4, 0.14, 0x5a4636), x, 2.7, z); lot(x - 0.15, x + 0.15, z - 0.15, z + 0.15); }
  const bulbM = glow(0xffe2a8);
  const ring = [...poles].map(([x, z]) => new THREE.Vector3(x, 5.3, z));
  [[0, 1], [1, 3], [3, 2], [2, 0], [0, 3]].forEach(([i, j]) => {
    const a = new THREE.Vector3(poles[i][0], 5.3, poles[i][1]), b = new THREE.Vector3(poles[j][0], 5.3, poles[j][1]);
    const curve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(4.2), b);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.015, 3), mat(0x2b2420)));
    const n = Math.round(a.distanceTo(b) / 1.2);
    for (let q = 1; q < n; q++) put(new THREE.Mesh(new THREE.SphereGeometry(0.09, 5, 4), bulbM), ...curve.getPoint(q / n).toArray());
  });
  void ring;
  // a wind spinner on the Ringmaster's caravan: it turns, and it pokes up over the fence
  { put(box(0.07, 3.2, 0.07, 0x5a4636), -39.6, 2.6 + 1.6, 41.6);
    const sp = new THREE.Group(); sp.userData.noBake = true;
    [0xe0503f, 0xf2c94c, 0x3d9ea8, 0xfbf8f1].forEach((c, i) => { const v = box(0.7, 0.05, 0.22, c); v.position.x = 0.35; const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; arm.add(v); sp.add(arm); });
    put(sp, -39.6, 5.8, 41.75); life.push((t, dt) => { sp.rotation.z -= dt * 2.2; }); }

  // ------------------------------------------------------------------ the generator that runs the Big Wheel
  { const gen = put(new THREE.Group(), -37.4, G, 33.5);
    const body = box(1.4, 0.9, 0.9, 0x7fa36b); body.position.y = 0.6; gen.add(body);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 8), mat(0xc8553d)); tank.rotation.z = Math.PI / 2; tank.position.y = 1.25; gen.add(tank);
    const pipe = box(0.08, 0.6, 0.08, 0x2b2420); pipe.position.set(-0.5, 1.4, 0.3); gen.add(pipe);
    const skid = box(1.6, 0.15, 1.0, 0x5a4636); skid.position.y = 0.08; gen.add(skid);
    const lbl = textSprite('BIG WHEEL\nDO NOT SWITCH OFF', { size: 0.22, bg: '#e0b040' }); lbl.position.set(0, 0.6, 0.46); gen.add(lbl);
    body.userData.noBake = true;
    life.push(t => { body.position.x = Math.sin(t * 60) * 0.008; });
    // the fat cable runs to the wall, climbs it and goes off under the hoarding toward the wheel
    const pts = [new THREE.Vector3(-36.8, 0.5, 33.5), new THREE.Vector3(-36, 0.05, 32.5), new THREE.Vector3(-35.2, 0.05, 32.2), new THREE.Vector3(-35.15, Y + 0.05, 32.0), new THREE.Vector3(-34.6, Y + 0.05, 32.0)];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.05, 5), mat(0x2b2420)));
    lot(-38.2, -36.6, 32.9, 34.1);
    interact.push({ obj: gen, label: 'Look at the generator', range: 2.5, height: 1.0, photo: 'the Big Wheel generator', act: () => api.say('Pim', null, 'That is the heart of the wheel. It hums in B flat. We all hum along, after a while.') });
  }

  // ------------------------------------------------------------------ spare reindeer under a tarp
  { const tx = -50.3, tz = 36.6;
    for (let i = 0; i < 3; i++) put(spawn('holiday/reindeer', { height: 1.2 }), tx + i * 0.9, G, tz + (i % 2) * 0.5, Math.PI / 2 + (i - 1) * 0.3);
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.8), mat(0x3c5a73)); tarp.rotation.z = 0.12; put(tarp, tx + 0.6, 1.45, tz + 0.2);
    put(box(0.8, 0.5, 0.6, 0xb5865a), tx + 2.6, 0.25, tz + 0.9);
    const s = textSprite('SPARE ANTLERS', { size: 0.18 }); put(s, tx + 2.6, 0.32, tz + 1.21);
    lot(tx - 0.6, tx + 3.1, tz - 0.8, tz + 1.3);
  }

  // ------------------------------------------------------------------ Geraldine's bed (she's on the tightrope inside)
  { const bx = -49.6, bz = 22.6;
    put(box(1.3, 0.45, 0.9, 0xe2c26a), bx, 0.22, bz); // straw bale
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.08, 10), mat(0xc8553d)); put(dish, bx + 0.9, 0.04, bz + 0.3);
    const plate = textSprite('GERALDINE', { size: 0.16, bg: '#6b4a33', fg: '#f1e4c8' }); put(plate, bx, 0.38, bz + 0.46);
    const t = tortoise(); t.scale.setScalar(0.55); put(t, bx - 0.2, 0.45, bz - 0.1, 0.4); // Geraldine's understudy, napping
    lot(bx - 0.7, bx + 0.7, bz - 0.5, bz + 0.5);
    interact.push({ obj: t, label: 'Say hello to the understudy', range: 2.2, height: 0.6, photo: "Geraldine's understudy", act: () => api.fun("Met Geraldine's understudy", 'Crew Camp, Cactus Bay. Asleep on her straw, ready if she is ever needed. She has never been needed.') });
  }
  // a cat on Pim's caravan roof, watching the fire
  { const c = cat(0x2b2420); put(c, -48.6, 2.58, 28.2, Math.PI / 2); }

  // ------------------------------------------------------------------ under Pim's caravan: a box of things dropped from the wheel
  { const lost = put(new THREE.Group(), -50.35, G, 31.4, Math.PI / 2); // tucked behind Pim's caravan, the side nobody walks round
    const crate = box(0.7, 0.4, 0.5, 0x8a6b4e); crate.position.y = 0.2; lost.add(crate);
    const sh = box(0.28, 0.12, 0.12, 0xc8553d); sh.position.set(-0.12, 0.46, 0); lost.add(sh);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 10), mat(0xe2c26a)); hat.position.set(0.18, 0.45, 0.05); lost.add(hat);
    const lbl = textSprite('DROPPED FROM\nTHE WHEEL', { size: 0.13 }); lbl.position.set(0, 0.22, 0.26); lost.add(lbl);
    interact.push({ obj: lost, label: 'Look in the box', range: 2.0, height: 0.4, photo: 'things dropped from the Big Wheel', act: () => {
      api.say('You', null, 'Three hats, a sandwich (old), sunglasses, a postcard never sent and one red shoe. The museum has the other one.');
      api.fun('Found the other shoe', 'In a box under a caravan in the Crew Camp. Things dropped from the Big Wheel. The museum has its partner.'); } });
  }

  // ------------------------------------------------------------------ a ladder up to a deckchair on the Ringmaster's roof
  { const RX0 = -43.7, RX1 = -39.3, RZ0 = 40.0, RZ1 = 42.0, RY = 2.57;
    floors.push({ x0: RX0 + 0.1, x1: RX1, z0: RZ0, z1: RZ1, y: RY });
    floors.push({ x0: RX1, x1: RX1 + 1.6, z0: 40.55, z1: 41.45, y0: RY, y1: G, axis: 'x' }); // a ladder, gently
    for (const s of [-1, 1]) { const rail = box(0.07, 2.9, 0.07, 0x6b4a33); rail.rotation.z = -0.5; put(rail, RX1 + 0.75, 1.3, 41 + s * 0.4); }
    for (let i = 1; i < 7; i++) { const x = RX1 + 1.55 - i * 0.22, y = i * 0.37; put(box(0.06, 0.05, 0.85, 0xb5865a), x, y, 41); }
    // the chair, a pot of geraniums, a little flag
    const chair = new THREE.Group();
    const seat = box(0.6, 0.05, 0.9, 0x3d9ea8); seat.rotation.x = -0.35; seat.position.y = 0.35; chair.add(seat);
    for (const s of [-1, 1]) { const f = box(0.04, 0.5, 0.04, 0x8a6b4e); f.position.set(s * 0.3, 0.25, 0); chair.add(f); }
    put(chair, -41.3, RY, 41.2, -Math.PI / 2 + 0.4);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.25, 8), mat(0xc8553d)); put(pot, -42.6, RY + 0.12, 40.4);
    const gera = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), mat(0xe0503f)); put(gera, -42.6, RY + 0.38, 40.4);
    interact.push({ obj: chair, label: 'Sit in the deckchair', range: 2.2, height: 0.5, photo: 'the view from the caravan roof', act: () => api.fun('Sat on a caravan roof', 'Up a ladder in the Crew Camp, behind the carnival. The fire below, the bulbs coming on, the whole bay going gold.') });
  }
}
