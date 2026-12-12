// Cactus Bay: the beach below the promenade.
// The town slab ends in a sea wall at z 52. Below it now lies a strip of sand that slopes into the water,
// with two sets of steps down from the promenade (gaps in the railing) and steps up the sides of the pier.
// The pier splits the beach into two coves:
//   west: a row of beach huts against the wall (one is an honesty-box tea hut, one is being painted),
//         windbreak pockets with people on towels, a sandcastle, a kid crabbing at the pier's foot, rock pools at the end
//   east: lifeguard flags, the Tuesday Club's sandcastle, an upturned boat with a cat asleep under it,
//         and a rocky headland. Under it is a sea cave, glowing at the back, with something green curled in its pool.
//         A path from the museum's side of the promenade climbs over the top to a lookout bench.
// Heights: sand by(z), 0.5 at the wall down to 0.38 where the walkable part stops; the water is at 0.35.
import * as THREE from 'three';
import { textSprite } from './world.js';
import { box, mat, crab, gull, cat, bucket, beachBall } from './life.js';
import { spawn } from './assets.js';

export const SHORE_KEYS = ['pirate/boat-row-small', 'holiday/bench'];
export const BEACH_STEPS = [[-16.4, -13.6], [29.2, 32.0]]; // gaps in the promenade railing (x ranges)

const WALL = 52, WET = 58.6;
export const by = z => z < 59 ? 0.5 - (Math.max(z, 52.2) - 52.2) * 0.019 : 0.38 - (z - 59) * 0.04;

export function buildShore({ g, Y, solids, floors, interact, local, api, life, critter, rnd }) {
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const low = (x0, x1, z0, z1, hi = 2.2) => solids.push({ box: { x0, x1, z0, z1, lo: -0.5, hi } }); // blocks on the beach only
  const glow = c => new THREE.MeshBasicMaterial({ color: c });
  const ROCK = [0x8c8478, 0x9e9486, 0x7a7266];
  const rock = (x, z, r, y = null, k = 0) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(ROCK[k % 3])); m.scale.y = 0.7; m.castShadow = true; m.receiveShadow = true; return put(m, x, y ?? by(z) + r * 0.25, z, k * 1.7); };

  // ------------------------------------------------------------------ sand
  const sandGeo = (x0, x1, z0, z1, f) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 12).rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + (z0 + z1) / 2; p.setY(i, f(z)); }
    geo.translate(0, 0, (z0 + z1) / 2); geo.computeVertexNormals(); return geo;
  };
  const sand = new THREE.Mesh(sandGeo(-36, 76, WALL - 0.1, 70, by), mat(0xe6cf9c)); sand.position.x = 20; sand.receiveShadow = true; g.add(sand);
  const wet = new THREE.Mesh(sandGeo(-36, 59.5, WET - 1.2, 61, z => by(z) + 0.004), mat(0xc9ae7e)); wet.position.x = 11.75; // stops at the headland wet.receiveShadow = true; g.add(wet);
  // the wall's face below the promenade, in stone, with a tide line
  put(box(102, 0.62, 0.2, 0xb79a72), 16, 0.5 + 0.31 - 0.25, WALL + 0.05);
  put(box(102, 0.05, 0.21, 0x7d8a6a), 16, 0.6, WALL + 0.06);
  // foam where the sea meets the sand: two strips that wash in and out
  const foams = [0, 1].map(i => { const f = new THREE.Mesh(new THREE.PlaneGeometry(95.5, 0.35), new THREE.MeshBasicMaterial({ color: 0xf4f1e8, transparent: true, opacity: 0.8 })); f.rotation.x = -Math.PI / 2; f.userData.noBake = true; return put(f, 11.75, 0.365, 60); });
  life.push(t => foams.forEach((f, i) => { const k = Math.sin(t * 0.7 + i * 2.2); f.position.z = 59.9 + k * 0.45 + i * 0.4; f.material.opacity = 0.45 + 0.35 * (1 - Math.abs(k)); }));

  // the walkable beach: one ramp in z, west of the headland. The pier's legs block it at beach level, so you cross on the pier.
  floors.push({ x0: -35.2, x1: 59.5, z0: 52.2, z1: WET, y0: by(52.2), y1: by(WET), axis: 'z' });
  low(-1.75, 1.75, 52, 62, 0.9);

  // ------------------------------------------------------------------ steps down from the promenade
  for (const [a, b] of BEACH_STEPS) {
    floors.push({ x0: a + 0.15, x1: b - 0.15, z0: WALL - 0.4, z1: 54.4, y0: Y, y1: by(54.4), axis: 'z' });
    for (let i = 0; i < 4; i++) { const top = Y - (i + 1) * ((Y - 0.45) / 4.5), z = WALL + 0.25 + i * 0.55;
      put(box(b - a - 0.1, top, 0.56, 0xc9b28a), (a + b) / 2, top / 2, z); }
    for (const x of [a, b]) { put(box(0.12, 1.0, 0.12, 0xf6efe1), x, Y + 0.5, WALL - 0.2); put(box(0.1, 0.9, 0.1, 0xf6efe1), x, 0.9, 54.2);
      const rail = box(0.06, 0.06, 2.6, 0xf6efe1); rail.rotation.x = Math.atan2(Y + 1.0 - 1.35, 2.4); put(rail, x, (Y + 1.0 + 1.35) / 2, WALL + 1.0); }
    low(a - 0.3, a, WALL, 54.4, 3); low(b, b + 0.3, WALL, 54.4, 3);
  }

  // ------------------------------------------------------------------ steps up the sides of the pier
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -4.3 : 1.3, x1 = s < 0 ? -1.3 : 4.3;
    floors.push({ x0, x1, z0: 55.0, z1: 56.3, y0: s < 0 ? by(55.6) : Y, y1: s < 0 ? Y : by(55.6), axis: 'x' });
    for (let i = 0; i < 4; i++) { const top = by(55.6) + (i + 1) * ((Y - by(55.6)) / 4.5), x = s * (1.6 + 2.4 - i * 0.6 - 0.3);
      put(box(0.62, top, 1.3, 0x9a6b44), x, top / 2, 55.65); }
    put(box(0.08, 1.0, 0.08, 0x6b4a33), s * 4.2, by(55) + 0.5, 54.9); put(box(0.08, 1.0, 0.08, 0x6b4a33), s * 1.7, Y + 0.5, 54.9);
    const r = box(2.6, 0.06, 0.06, 0x6b4a33); r.rotation.z = s * Math.atan2(Y - by(55), 2.5); put(r, s * 2.95, (by(55) + Y) / 2 + 0.95, 54.9);
  }

  // ================================================================== WEST COVE
  // beach huts against the wall
  const HUTS = [[-33.0, 0x3d9ea8], [-30.6, 0xf2c94c], [-28.2, 0xe0503f], [-25.8, 0x7fa36b], [-23.4, 0xf4a6b7]];
  HUTS.forEach(([x, col], i) => {
    const h = new THREE.Group();
    for (let k = 0; k < 4; k++) { const pl = box(0.5, 2.0, 2.0, k % 2 ? col : 0xfbf8f1); pl.position.set(-0.75 + k * 0.5, 1.0, 0); h.add(pl); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.9, 4), mat(0xf6efe1)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.45; roof.scale.z = 0.95; h.add(roof);
    const step = box(1.8, 0.14, 0.5, 0x8a6b4e); step.position.set(0, 0.07, 1.2); h.add(step);
    const num = textSprite(String(i + 1), { size: 0.22, bg: '#fbf8f1' }); num.position.set(0, 2.05, 1.02); h.add(num);
    const open = i === 1 || i === 3;
    if (open) { const dark = box(1.2, 1.6, 0.04, 0x3a2e26); dark.position.set(0, 0.95, 1.0); h.add(dark);
      for (const sd of [-1, 1]) { const d = box(0.6, 1.6, 0.05, col); d.position.set(sd * 1.05, 0.95, 1.25); d.rotation.y = sd * 1.2; h.add(d); } }
    else { const d = box(1.2, 1.6, 0.05, col); d.position.set(0, 0.95, 1.02); h.add(d); }
    put(h, x, by(53.6), 53.6);
    low(x - 1.05, x + 1.05, WALL, 54.7);
  });
  // hut 2: an honesty-box tea hut
  { const x = -30.6, z = 54.9, y = by(z);
    const shelf = box(1.1, 0.06, 0.4, 0x8a6b4e); put(shelf, x, y + 0.9, 54.2);
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.2, 8), mat(0xc8553d)); put(kettle, x - 0.3, y + 1.03, 54.2);
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.09, 8), mat([0xfbf8f1, 0x3d9ea8, 0xf2c94c][k])), x + k * 0.18, y + 0.98, 54.2);
    const tin = box(0.22, 0.16, 0.16, 0x3c5a73); put(tin, x + 0.42, y + 0.36, z);
    put(box(0.5, 0.3, 0.4, 0x8a6b4e), x + 0.42, y + 0.15, z);
    const sg = textSprite('TEA\nhelp yourself\none coin in the tin', { size: 0.2 }); put(sg, x, y + 1.45, 54.62);
    interact.push({ obj: tin, label: 'Have a cup of tea', range: 2.2, height: 0.4, photo: 'the honesty-box tea hut', act: () => api.eat('Honesty-box tea', 'Beach hut no. 2, Cactus Bay. Strong, sweet, and drunk on the step with sand between your toes.') });
  }
  // hut 4: being repainted
  local('chars/character-male-a', -25.8 + 1.2, 55.2, Math.PI * 0.85, [
    ['Ogni primavera. Il mare si prende il verde.', 'Every spring I paint her. By autumn the sea has taken the green back. It is a fair deal.'],
  ], 'idle', { name: 'Hut Painter', y: by(55.2) });
  { const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), mat(0x7fa36b)); put(tin, -24.2, by(55) + 0.08, 55); }

  // windbreak pockets: striped cloth on poles, a towel and somebody in each
  const windbreak = (x0, z0, x1, z1, cols) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 1.1)), ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; put(box(L / n, 0.85, 0.03, cols[i % cols.length]), x, by(z) + 0.55, z, ry); }
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; put(box(0.05, 1.15, 0.05, 0x8a6b4e), x, by(z) + 0.5, z); }
    low(Math.min(x0, x1) - 0.1, Math.max(x0, x1) + 0.1, Math.min(z0, z1) - 0.1, Math.max(z0, z1) + 0.1, 1.5);
  };
  const towel = (x, z, ry, c) => put(box(0.9, 0.02, 1.8, c), x, by(z) + 0.01, z, ry);
  windbreak(-20.5, 54.0, -20.5, 57.5, [0xe0503f, 0xfbf8f1]); windbreak(-20.5, 57.5, -17.5, 57.5, [0xe0503f, 0xfbf8f1]);
  towel(-18.9, 55.6, 0.2, 0x3d9ea8);
  local('chars/character-female-f', -18.9, 55.5, Math.PI * 0.9, [['Leggo. Da tre estati. Stesso libro.', 'Reading. Same book for three summers now. I keep falling asleep at the good part.']], 'sit', { name: 'Reader on a Towel', y: by(55.5) + 0.02 }).face = false;
  windbreak(-11.0, 56.8, -7.0, 56.8, [0x3d9ea8, 0xf2c94c]); windbreak(-11.0, 56.8, -11.0, 54.0, [0x3d9ea8, 0xf2c94c]);
  towel(-9.4, 55.0, -0.1, 0xf4a6b7); towel(-8.2, 55.2, 0.1, 0xf2c94c);
  local('chars/character-male-c', -9.4, 55.0, 0.3, [['Ssst. Il sole lavora.', 'Shh. The sun is working on me. Come back in an hour and I will be a different colour.']], 'sit', { name: 'Sunbather', y: by(55) + 0.02 }).face = false;
  put(spawn('commercial/detail-parasol-a', { height: 2.4 }), -7.6, by(55.6), 55.6);
  { const b = beachBall(0.25); put(b, -6.6, by(56.4) + 0.25, 56.4); }
  // a sandcastle and its architect
  const castle = (x, z, s, flag) => {
    const c = new THREE.Group(), S = mat(0xd8bb83);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * s, 1.05 * s, 0.35 * s, 8), S); base.position.y = 0.17 * s; c.add(base);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, tw = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.24 * s, 0.6 * s, 6), S); tw.position.set(Math.cos(a) * 0.65 * s, 0.6 * s, Math.sin(a) * 0.65 * s); c.add(tw);
      const tp = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.25 * s, 6), S); tp.position.set(tw.position.x, 1.0 * s, tw.position.z); c.add(tp); }
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.38 * s, 0.9 * s, 6), S); keep.position.y = 0.75 * s; c.add(keep);
    const moat = new THREE.Mesh(new THREE.RingGeometry(1.1 * s, 1.35 * s, 16), mat(0x5fb3b0)); moat.rotation.x = -Math.PI / 2; moat.position.y = 0.012; c.add(moat);
    if (flag) { const pole = box(0.02, 0.5, 0.02, 0x2b2420); pole.position.y = 1.45 * s; c.add(pole); const f = box(0.2, 0.12, 0.01, flag); f.position.set(0.1, 1.6 * s, 0); c.add(f); }
    put(c, x, by(z), z); low(x - 1.3 * s, x + 1.3 * s, z - 1.3 * s, z + 1.3 * s, 1.2); return c;
  };
  castle(-13.2, 56.2, 0.8, 0xe0503f);
  local('chars/character-female-e', -12.0, 57.1, -Math.PI * 0.7, [['Questa è la torre del re. Lui è un granchio.', 'That tower is for the king. The king is a crab. He has not moved in yet.']], 'idle', { name: 'Sandcastle Architect', y: by(57.1), height: 1.05 });
  { const b = bucket(0xe0503f); put(b, -11.4, by(56.3), 56.3); }
  // crabbing at the pier's foot
  local('chars/character-male-f', -2.6, 57.4, Math.PI * 0.5, [['Shh. Ho quasi preso Gianni.', 'Shh. I have nearly got Gianni. He is the big one. I always put him back.']], 'holding-right', { name: 'Kid Crabbing', y: by(57.4), height: 1.0 }).face = false;
  { const b = bucket(0xf2c94c); put(b, -3.3, by(57.8), 57.8); const c2 = crab(); c2.scale.setScalar(0.7); put(c2, -3.3, by(57.8) + 0.27, 57.8); }
  // rock pools at the west end
  const POOLS = [[-31.8, 57.4, 1.2], [-28.6, 58.0, 0.9]];
  const rp = new THREE.Group(); g.add(rp);
  for (const [px, pz, r] of POOLS) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshLambertMaterial({ color: 0x4fa8a6 })); w.rotation.x = -Math.PI / 2; put(w, px, by(pz) + 0.03, pz);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; rock(px + Math.cos(a) * (r + 0.2), pz + Math.sin(a) * (r + 0.2), 0.28 + (i % 3) * 0.12, null, i); }
    for (let i = 0; i < 3; i++) put(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat([0xe0503f, 0xf4a6b7, 0xf2c94c][i])), px + (i - 1) * 0.35, by(pz) + 0.05, pz + (i % 2) * 0.3 - 0.15);
    low(px - r - 0.4, px + r + 0.4, pz - r - 0.4, pz + r + 0.4, 1.2);
  }
  { const star = new THREE.Group(); for (let i = 0; i < 5; i++) { const arm = box(0.05, 0.03, 0.2, 0xe08a3c); arm.position.set(Math.sin(i * 1.2566) * 0.09, 0, Math.cos(i * 1.2566) * 0.09); arm.rotation.y = i * 1.2566; star.add(arm); }
    put(star, -31.6, by(57.4) + 0.05, 57.6); rp.add(star);
    interact.push({ obj: star, label: 'Look in the rock pool', range: 2.6, height: 0.2, photo: 'the rock pools', act: () => api.fun('Went rock pooling', 'West end of the beach, Cactus Bay. A starfish, three anemones, and a very small fish who looked back.') }); }
  for (const [x, z, r] of [[-35.2, 54.5, 1.3], [-35.6, 57, 1.6], [-34.8, 59.5, 1.2], [-33.6, 61, 1.0], [-36.2, 55.8, 1.4]]) rock(x, z, r, null, x * 3 | 0);
  low(-36.5, -34.3, 52, 61, 2.5);
  for (let i = 0; i < 3; i++) critter(crab(), 'crab', -30 + i * 1.6, by(56.5) + 0.02, 56.5 - i * 0.6, i);

  // ================================================================== EAST COVE
  // lifeguard flags: Benny's "swim between the flags"
  for (const x of [12, 24]) { put(box(0.06, 2.2, 0.06, 0xfbf8f1), x, by(57.8) + 1.1, 57.8);
    const f = new THREE.Group(); const top = box(0.6, 0.2, 0.02, 0xe0503f); top.position.set(0.3, 0.1, 0); const bot = box(0.6, 0.2, 0.02, 0xf2c94c); bot.position.set(0.3, -0.1, 0); f.add(top, bot); f.userData.noBake = true;
    put(f, x, by(57.8) + 1.95, 57.8); life.push(t => { f.rotation.y = Math.sin(t * 1.3 + x) * 0.35; }); }
  castle(17.5, 55.6, 1.15, 0x3d9ea8);
  { const sg = textSprite('BUILT BY\nTHE TUESDAY CLUB', { size: 0.2 }); put(sg, 17.5, by(54.1) + 0.45, 54.15, Math.PI); put(box(0.05, 0.5, 0.05, 0x8a6b4e), 17.5, by(54.1) + 0.2, 54.2); }
  // an upturned boat, and a cat asleep in the shade under it
  { const boat = spawn('pirate/boat-row-small', { length: 3.0 }); boat.rotation.z = Math.PI; put(boat, 37, by(54.6) + 0.62, 54.6, 0.15); boat.rotation.z = Math.PI;
    put(box(0.18, 0.25, 0.18, 0x8a6b4e), 36, by(54.6) + 0.12, 54.2); put(box(0.18, 0.25, 0.18, 0x8a6b4e), 38, by(54.6) + 0.12, 55.0);
    const c = cat(0xe08a3c); c.scale.setScalar(0.9); put(c, 37.1, by(54.6), 54.6, 1.4);
    low(35.4, 38.6, 53.8, 55.4, 1.2);
    interact.push({ obj: c, label: 'Look under the boat', range: 2.2, height: 0.2, photo: 'a cat under a boat', act: () => api.fun('Found the boat cat', 'Under an upturned rowing boat on the east beach. Asleep in the only shade for miles, and not getting up for anyone.') }); }
  for (let i = 0; i < 3; i++) critter(gull(), 'gull-sit', 44 + i * 2.3, by(57.5), 57.5 - (i % 2) * 0.8, rnd() * 6);

  // ================================================================== THE HEADLAND AND THE SEA CAVE
  // a rocky lump at the east end (x 59.5..74). The cave mouth faces west; you walk in on the sand.
  // The top is a lookout, reached by a path from the end of the museum's promenade.
  const CY = by(57.5), TOP = 2.75;           // cave floor, headland top
  const C = { x0: 60.5, x1: 70.5, z0: 54.6, z1: 60.6 }; // inside the cave
  floors.push({ x0: 59.0, x1: C.x1 - 0.6, z0: 55.4, z1: 59.8, y: CY });             // in through the mouth
  { const fl = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0 + 1.5, C.z1 - C.z0 + 1.0), mat(0xb29a72)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; put(fl, (C.x0 + C.x1) / 2 + 0.5, CY + 0.012, (C.z0 + C.z1) / 2); } // damp sand floor, over the sea plane
  // walls: rocks round the cave, a roof slab over it
  for (let x = C.x0; x <= C.x1 + 0.5; x += 1.4) { rock(x, C.z0 - 0.5, 1.1, CY + 0.6, x | 0); rock(x + 0.5, C.z1 + 0.6, 1.2, CY + 0.6, (x | 0) + 1); rock(x, C.z0 - 0.4, 0.9, CY + 1.8, (x | 0) + 2); rock(x + 0.4, C.z1 + 0.5, 0.9, CY + 1.8, x | 0); }
  for (let z = C.z0; z <= C.z1; z += 1.3) { rock(C.x1 + 0.6, z, 1.2, CY + 0.6, z | 0); rock(C.x1 + 0.5, z + 0.5, 0.9, CY + 1.8, (z | 0) + 1); }
  // the mouth: big rocks either side, leaving a gap at z 55.6..59.6
  for (const [z, r] of [[54.2, 1.5], [53.4, 1.3], [61.0, 1.6], [62.2, 1.3]]) { rock(60.0, z, r, CY + 0.7, z | 0); rock(60.4, z, r * 0.8, CY + 2.0, (z | 0) + 1); }
  const roof = box(C.x1 - C.x0 + 1.6, 0.5, C.z1 - C.z0 + 2.2, 0x7a7266); put(roof, (C.x0 + C.x1) / 2 + 0.3, TOP - 0.25, (C.z0 + C.z1) / 2);
  for (let i = 0; i < 9; i++) rock(C.x0 + 0.6 + (i % 5) * 2.2, C.z0 - 0.3 + Math.floor(i / 5) * 6.6, 0.9, TOP - 0.1, i); // lumps along the top edges
  { const lip = box(1.0, 0.7, 4.6, 0x7a7266); put(lip, 60.2, TOP - 0.6, 57.6); } // over the mouth
  low(59.6, 64.1, 53.0, 55.4, 2.4); low(66.6, C.x1 + 1.2, 53.0, 55.4, 2.4); // with a gap for the path up low(59.6, C.x1 + 1.2, 59.8, 62.8, 2.4); low(C.x1 - 0.6, C.x1 + 1.2, 53, 62.8, 2.4);
  low(59.5, 74, 59.8, 70, 2.4); // the headland's seaward bulk
  // inside: dim, teal-lit from a pool at the back
  const poolM = new THREE.MeshBasicMaterial({ color: 0x2fb8b0 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 12), poolM); pool.rotation.x = -Math.PI / 2; put(pool, 68.4, CY + 0.03, 57.6);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; rock(68.4 + Math.cos(a) * 1.9, 57.6 + Math.sin(a) * 1.9, 0.3, CY + 0.1, i); }
  low(66.4, 70.5, 55.6, 59.6, 2.4);
  const caveLight = new THREE.PointLight(0x5fe0d0, 5, 9, 1.5); caveLight.position.set(67.5, CY + 1.2, 57.6); g.add(caveLight);
  life.push(t => { poolM.color.setHSL(0.48, 0.6, 0.4 + Math.sin(t * 0.6) * 0.05); caveLight.intensity = 4.5 + Math.sin(t * 0.6) * 0.8; });
  const glows = [];
  for (let i = 0; i < 14; i++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), glow([0x7af0d8, 0xf47ab0, 0xb48af0][i % 3])); put(a, 61.2 + (i * 0.37 % 1) * 5, CY + 0.06 + (i % 4) * 0.35, i % 2 ? C.z0 + 0.35 : C.z1 - 0.35); a.userData.noBake = true; glows.push(a); }
  life.push(t => glows.forEach((a, i) => a.scale.setScalar(0.8 + Math.sin(t * 1.3 + i) * 0.3)));
  // something green, curled in the pool, wagging very slowly. (It is the end of a tail. It goes down under the rock, a long way, toward the museum.)
  const tail = new THREE.Group(); tail.userData.noBake = true;
  const segs = [];
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.32 - i * 0.04, 10, 6), mat(0x5f9e6a)); s.scale.y = 0.7; s.position.set(i * 0.38, 0.05 + Math.sin(i * 0.8) * 0.12, 0); tail.add(s); segs.push(s); }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 4), mat(0x3d7f68)); tip.rotation.z = -Math.PI / 2; tip.position.set(2.4, 0.15, 0); tail.add(tip);
  put(tail, 67.4, CY, 57.6, 0.6);
  let wag = 0;
  life.push((t, dt) => { wag = Math.max(0, wag - dt); const amp = 0.25 + wag * 0.4; tail.rotation.y = 0.6 + Math.sin(t * (0.5 + wag)) * amp; segs.forEach((s, i) => { s.position.z = Math.sin(t * 0.8 + i * 0.6) * 0.08 * i; }); });
  interact.push({ obj: tail, label: 'Say hello to the tail', range: 3.0, height: 0.3, photo: 'a tail in the sea cave', act: () => {
    wag = 2.5;
    api.say('You', null, 'A green tail, curled in a glowing pool. It wags when you talk to it. It goes down under the rock, a long way. Toward the museum.');
    api.fun('Met a tail in the sea cave', 'Under the headland at the east end of the beach. Whoever it belongs to is very big, very asleep and, judging by the wag, quite pleased to meet you.'); } });
  // a bottle on a ledge, with a note
  { const ledge = box(0.9, 0.12, 0.4, 0x7a7266); put(ledge, 64.0, CY + 1.0, C.z1 - 0.2);
    const bottle = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.3, 8), mat(0x6fb39a)); b.rotation.z = Math.PI / 2; bottle.add(b);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), mat(0xfbf3e4)); roll.rotation.z = Math.PI / 2; bottle.add(roll);
    put(bottle, 64.0, CY + 1.12, C.z1 - 0.2);
    interact.push({ obj: bottle, label: 'Read the note in the bottle', range: 2.2, height: 0.2, photo: 'a message in a bottle', act: () => {
      api.say('Note', null, '"To whoever finds this: you found it! That was the whole plan. Have a lovely day. Love, a girl on a boat, 1987."');
      api.fun('Found a message in a bottle', 'On a ledge in the sea cave, Cactus Bay. Sent in 1987 by a girl on a boat. It said well done for finding it.'); } }); }

  // the lookout on top: a path from the end of the museum's promenade (x 64..66.5, y = town level) up over the rocks
  floors.push({ x0: 64.3, x1: 66.4, z0: 51.0, z1: 54.4, y0: Y, y1: TOP, axis: 'z' });
  floors.push({ x0: C.x0 + 0.3, x1: 72.5, z0: 54.4, z1: 61.4, y: TOP });
  for (let i = 0; i < 6; i++) { const z = 51.8 + i * 0.5, y = Y + (i + 1) * (TOP - Y) / 6.4; put(box(2.1, 0.12, 0.55, 0x9e9486), 65.35, y, z); put(box(2.1, y, 0.5, 0x8c8478), 65.35, y / 2, z); }
  put(box(12.4, 0.12, 7.4, 0x9e9486), (C.x0 + 72.5) / 2 + 0.2, TOP + 0.01, 57.9); // the flat top, worn smooth
  for (const [x, z] of [[61, 54.6], [72.4, 54.6], [72.4, 61.3], [61, 61.3], [66.5, 61.3], [61, 57.9]]) put(box(0.1, 0.9, 0.1, 0x6b4a33), x, TOP + 0.45, z);
  { const rope = (a, b) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(TOP + 0.65), b), 8, 0.02, 3), mat(0xc9b28a)));
    const P = (x, z) => new THREE.Vector3(x, TOP + 0.85, z);
    rope(P(61, 54.6), P(61, 57.9)); rope(P(61, 57.9), P(61, 61.3)); rope(P(61, 61.3), P(66.5, 61.3)); rope(P(66.5, 61.3), P(72.4, 61.3)); rope(P(72.4, 61.3), P(72.4, 54.6)); }
  const bench = spawn('holiday/bench', { width: 1.8 }); put(bench, 67, TOP, 60.4, Math.PI);
  local('chars/character-female-c', 67.4, 60.4, Math.PI, [['Da qui si vede dove finisce il mare. Non finisce.', 'From up here you can see where the sea ends. It does not. I check every evening.']], 'sit', { name: 'Lookout Lucia', y: TOP + 0.4 }).face = false;
  const flag = new THREE.Group(); { const p = box(0.08, 4, 0.08, 0xfbf8f1); p.position.y = 2; flag.add(p); const f = box(0.9, 0.55, 0.02, 0x3d9ea8); f.position.set(0.45, 3.65, 0); flag.add(f); }
  flag.userData.noBake = true; put(flag, 71.6, TOP, 55.4); life.push(t => { flag.rotation.y = Math.sin(t * 0.9) * 0.3; });
  interact.push({ obj: bench, label: 'Sit and watch the sea', range: 2.4, height: 0.5, photo: 'the view from the headland', act: () => api.fun('Watched the sea from the headland', 'On the rocks at the end of Cactus Bay beach. The pirate ship rocking, the kites, the whole town behind you.') });
  void WET;
}
