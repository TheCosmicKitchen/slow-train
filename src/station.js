// Cactus Bay: a seaside stop. Platform → boulevard → carnival (left),
// open-air museum (right), promenade, pier → floating pirate restaurant.
// The town is a raised slab level with the train floor, so you can walk straight off.
import * as THREE from 'three';
import { spawn } from './assets.js';
import { textSprite, STATION_X } from './world.js';
import { CAR } from './train.js';
import { LIFE_KEYS, makeShop, lineUp, rng, box, mat, beachBall, bucket, flamingo, kite, topiaryDuck, hammock, bunting, smoke,
  crab, lizard, gull, tortoise, cat, parrot, critterTick, makeCrowd, turnTo, seatInChair } from './life.js';
import { buildMuseum } from './museum.js';
import { buildShops, SHOP_KEYS } from './shops.js';
import { buildTents, TENT_KEYS } from './tents.js';
import { buildMidway } from './midway.js';
import { buildBacklot, BACKLOT_KEYS } from './backlot.js';
import { buildShore, SHORE_KEYS, BEACH_STEPS } from './shore.js';
import { bakeStatic } from './bake.js';
import { buildStreetscape } from './streetscape.js';

export const STATION_KEYS = [...LIFE_KEYS, ...SHOP_KEYS, ...TENT_KEYS, ...BACKLOT_KEYS, ...SHORE_KEYS,
  'commercial/building-f', 'suburban/building-type-c', 'suburban/building-type-k',
  'commercial/detail-parasol-b', 'commercial/detail-awning-wide', 'furniture/tableRound', 'food/tajine', 'food/fish', 'food/coconut-half',
  'food/mussel-open', 'food/cocktail', 'food/pie', 'food/bowl-soup', 'food/ice-cream',
  'nature/statue_head', 'nature/statue_column', 'nature/statue_obelisk', 'nature/tree_palmDetailedTall', 'nature/tree_palmShort', 'nature/cactus_tall', 'nature/cactus_short',
  'holiday/snow-pile', 'holiday/snowman-hat', 'holiday/bench', 'holiday/reindeer', 'holiday/sled', 'holiday/lantern',
  'chars/item-luggage-upright',
  'chars/character-female-a', 'chars/character-male-e', 'chars/character-female-d', 'chars/character-worker', 'chars/character-male-g',
  'chars/character-female-f', 'chars/character-raider', 'chars/character-female-c',
  'pirate/ship-pirate-large', 'pirate/barrel', 'pirate/flag-pirate-high', 'pirate/chest', 'pirate/crate-bottles', 'pirate/cannon', 'pirate/boat-row-small',
];

const flat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const Y = CAR.floor; // town level = train floor
const SLAB_Z1 = 52;  // promenade edge / sea wall

export function buildStation(root, api) {
  const g = new THREE.Group();
  g.position.x = STATION_X;
  const interact = [];
  const npcs = [];
  const solids = [];
  const floors = []; // extra walkable floors with heights (rooftops, the museum's storeys, stairs): station-local
  const spinners = []; // things that animate every frame
  const add = (o, x, y, z, ry = 0, solid = false) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); if (solid) solids.push(o); return o; };

  // ---------- Ground: town slab, platform edge, boulevard, pier, restaurant deck ----------
  const slab = new THREE.Mesh(new THREE.BoxGeometry(70, Y, SLAB_Z1 - 1.75), flat(0xe9cf96));
  slab.position.set(0, Y / 2, (1.75 + SLAB_Z1) / 2); slab.receiveShadow = true; g.add(slab);
  add(new THREE.Mesh(new THREE.BoxGeometry(70, 0.02, 0.3), flat(0xf2c230)), 0, Y + 0.01, 2.0);
  const blvd = new THREE.Mesh(new THREE.BoxGeometry(6, 0.02, SLAB_Z1 - 9), flat(0xd3ad74)); blvd.receiveShadow = true; add(blvd, 0, Y + 0.012, (9 + SLAB_Z1) / 2);
  const prom = new THREE.Mesh(new THREE.BoxGeometry(70, 0.02, 6), flat(0xc9b28a)); prom.receiveShadow = true; add(prom, 0, Y + 0.013, SLAB_Z1 - 3);
  // sea wall railing
  // with two gaps where steps go down to the beach (src/shore.js): BEACH_STEPS
  const inGap = x => BEACH_STEPS.some(([a, b]) => x > a - 0.2 && x < b + 0.2);
  for (let x = -34; x <= 34; x += 2) if (Math.abs(x) > 2 && !inGap(x)) add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), flat(0xf6efe1)), x, Y + 0.5, SLAB_Z1 - 0.2);
  for (const [a, b] of [[-34, BEACH_STEPS[0][0]], [BEACH_STEPS[0][1], -2], [2, BEACH_STEPS[1][0]], [BEACH_STEPS[1][1], 34]]) add(new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.08, 0.08), flat(0xf6efe1)), (a + b) / 2, Y + 1.0, SLAB_Z1 - 0.2);
  for (const [a, b] of [[-35, BEACH_STEPS[0][0]], [BEACH_STEPS[0][1], -1.6], [1.6, BEACH_STEPS[1][0]], [BEACH_STEPS[1][1], 35]]) solids.push({ box: { x0: a, x1: b, z0: SLAB_Z1 - 0.4, z1: SLAB_Z1 + 1 } });

  const wood = flat(0x9a6b44), woodDark = flat(0x6b4a33);
  const PIER = { x0: -1.6, x1: 1.6, z0: SLAB_Z1 - 1, z1: 71 };
  const DECK = { x0: -10, x1: 10, z0: 70, z1: 81 };
  const pier = new THREE.Mesh(new THREE.BoxGeometry(PIER.x1 - PIER.x0, 0.25, PIER.z1 - PIER.z0), wood); pier.receiveShadow = true;
  add(pier, 0, Y - 0.125, (PIER.z0 + PIER.z1) / 2);
  for (let z = SLAB_Z1 + 2; z < PIER.z1; z += 3) for (const x of [-1.5, 1.5]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.2, 6), woodDark), x, Y - 0.7, z);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(DECK.x1 - DECK.x0, 0.35, DECK.z1 - DECK.z0), wood); deck.receiveShadow = true;
  add(deck, 0, Y - 0.175, (DECK.z0 + DECK.z1) / 2);
  const pontoon = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.8, 11.4), flat(0x3b4a52)); add(pontoon, 0, Y - 0.75, (DECK.z0 + DECK.z1) / 2);
  spinners.push(t => { const b = Math.sin(t * 1.3) * 0.04; deck.position.y = Y - 0.175 + b; pontoon.position.y = Y - 0.75 + b; });

  // ---------- Platform ----------
  const roof = new THREE.Mesh(new THREE.BoxGeometry(30, 0.25, 4.2), flat(0xc8553d)); roof.castShadow = true; add(roof, 0, Y + 3.6, 4.4);
  for (const x of [-13, -6.5, 0, 6.5, 13]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 8), flat(0xf6efe1)), x, Y + 1.8, 5.8, 0, true);
  const name = textSprite('CACTUS BAY', { size: 1.6, font: 'bold 64px Trebuchet MS', bg: '#2b2420', fg: '#f6efe1' }); add(name, -7, Y + 3.0, 2.45, Math.PI);
  add(name.clone(), -7, Y + 3.0, 6.35, 0);
  add(textSprite('Seaside · Carnival · Museum · Pirates', { size: 0.75 }), -7, Y + 2.15, 2.45, Math.PI);

  // Station clock
  const clockCanvas = document.createElement('canvas'); clockCanvas.width = clockCanvas.height = 256;
  const clockTex = new THREE.CanvasTexture(clockCanvas); clockTex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ map: clockTex }));
  add(disc, 4, Y + 2.6, 2.38, Math.PI); add(disc.clone(), 4, Y + 2.6, 2.46, 0);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.07, 6, 24), flat(0x2b2420)), 4, Y + 2.6, 2.42);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7), flat(0x2b2420)), 4, Y + 3.3, 2.42);
  function drawClock(secondsLeft, label) {
    const c = clockCanvas.getContext('2d');
    c.fillStyle = '#fbf6ea'; c.beginPath(); c.arc(128, 128, 126, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2b2420'; c.textAlign = 'center';
    c.font = 'bold 26px Trebuchet MS'; c.fillText(label, 128, 82);
    const s = Math.max(0, Math.ceil(secondsLeft));
    c.font = 'bold 72px Trebuchet MS'; c.fillStyle = s <= 15 ? '#c8553d' : '#2b2420';
    c.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 128, 160);
    c.font = '20px Trebuchet MS'; c.fillStyle = '#8a7d6b'; c.fillText('approx.', 128, 196);
    clockTex.needsUpdate = true;
  }
  drawClock(0, 'DEPARTS');

  // Fish cart on the platform
  add(spawn('commercial/detail-parasol-b', { height: 2.8 }), 9, Y, 4.8, 0, true); // has its own table
  add(spawn('food/tajine', { width: 0.45 }), 9, Y + 0.8, 4.8);
  add(spawn('food/fish', { width: 0.4 }), 9.4, Y + 0.8, 4.5, 1);
  add(spawn('food/coconut-half', { width: 0.22 }), 8.6, Y + 0.8, 5.1);
  const stallSign = textSprite('TODAY: GRILLED SARDINES', { size: 0.7 }); add(stallSign, 9, Y + 2.95, 4.8, Math.PI);
  add(stallSign.clone(), 9, Y + 2.95, 4.81, 0);
  interact.push({ obj: stallSign, label: 'Eat the grilled sardines', range: 3, height: -2.1, photo: 'grilled sardines', act: () => api.eat('Grilled sardines', 'On the platform at Cactus Bay, warm off the grill, with the sea right there.') });
  for (const x of [-3, 15]) add(spawn('holiday/bench', { width: 1.8 }), x, Y, 6.6, 0, true);

  // ---------- Carnival (left) ----------
  // Ferris wheel, facing the tracks so you see it from the train
  const wheel = new THREE.Group();
  const R = 8, hubY = Y + R + 2.1;
  const red = flat(0xc8553d), cream = flat(0xf6efe1), teal = flat(0x2f8f8a), gold = flat(0xe0b040);
  // two rims with the cabins hung between them on little axles, so a rider has spokes either side, not through the seat
  const RIM = 0.72;
  for (const z of [-RIM, RIM]) { const t1 = new THREE.Mesh(new THREE.TorusGeometry(R, 0.16, 6, 32), cream); t1.position.z = z; wheel.add(t1); const t2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.1, 6, 24), red); t2.position.z = z; wheel.add(t2); }
  const gondolas = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    for (const z of [-RIM, RIM]) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, R, 0.1), cream); spoke.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, z); spoke.rotation.z = a - Math.PI / 2; wheel.add(spoke); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, RIM * 2, 6), flat(0x5a4636)); pin.rotation.x = Math.PI / 2; pin.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); wheel.add(pin);
    const gd = new THREE.Group();
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.0), [red, teal, gold][i % 3]); cab.position.y = -0.9; cab.castShadow = true;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.5, 4), cream); hat.position.y = -0.2; hat.rotation.y = Math.PI / 4;
    gd.add(cab, hat); gd.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); wheel.add(gd); gondolas.push(gd);
  }
  wheel.position.set(-21, hubY, 32); g.add(wheel);
  // A-frame legs from the deck to the axle (each leg is a box stretched between its two ends)
  const DECK_T = Y + 0.4;
  for (const s of [-1, 1]) for (const dz of [-1.1, 1.1]) {
    const fx = -21 + s * 3.2, tx = -21 + s * 0.2, dx = tx - fx, dy = hubY - DECK_T, L = Math.hypot(dx, dy);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, L, 0.35), red); leg.castShadow = true;
    leg.position.set((fx + tx) / 2, (DECK_T + hubY) / 2, 32 + dz); leg.rotation.z = Math.atan2(-dx, dy); g.add(leg);
    add(box(0.7, 0.08, 0.7, 0x5a4636), fx, DECK_T + 0.04, 32 + dz);                         // foot plate
  }
  for (const s of [-1, 1]) add(box(0.25, 0.25, 2.45, red), -21 + s * 1.7, Y + 4.4, 32);      // cross-ties between the leg pairs
  { const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.9, 12), flat(0x5a4636)); ax.rotation.x = Math.PI / 2; add(ax, -21, hubY, 32);
    for (const dz of [-1.45, 1.45]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 12), gold); cap.rotation.x = Math.PI / 2; add(cap, -21, hubY, 32 + dz); } }
  // the loading deck: a raised wooden platform with a step, a rail and a little operator's booth
  add(box(7.4, 0.4, 3.8, 0xb5865a), -21, Y + 0.2, 32);
  add(box(7.6, 0.08, 4.0, 0x8a6b4e), -21, DECK_T + 0.0, 32);
  add(box(2.6, 0.2, 0.5, 0xb5865a), -21, Y + 0.1, 29.85);                                  // step up, track side
  for (const x of [-24.4, -17.6]) { add(box(0.08, 0.9, 0.08, 0x2b2420), x, DECK_T + 0.45, 30.25); }
  for (const s of [-1, 1]) add(box(1.9, 0.06, 0.06, 0x2b2420), -21 + s * 2.55, DECK_T + 0.88, 30.25);
  { const booth = box(1.1, 1.6, 1.1, 0xf6efe1); add(booth, -24.6, DECK_T + 0.8, 33.2); add(box(1.3, 0.12, 1.3, 0xc8553d), -24.6, DECK_T + 1.66, 33.2);
    add(box(0.7, 0.5, 0.04, 0x3c5a73), -24.6, DECK_T + 1.1, 32.63); add(box(0.8, 0.06, 0.16, 0xc8553d), -24.6, DECK_T + 0.83, 32.6); add(box(1.12, 0.12, 1.12, 0xc8553d), -24.6, DECK_T + 0.06, 33.2); }
  solids.push({ box: { x0: -24.8, x1: -17.2, z0: 30.0, z1: 34.0 } });
  const wheelBoard = box(4.8, 0.9, 0.08, 0x2b2420); add(wheelBoard, -21, Y + 3.05, 31.2); add(textSprite('THE BIG WHEEL', { size: 0.8 }), -21, Y + 3.05, 31.14, Math.PI); // board spans the front legs

  // Riding it: you board the cabin at the bottom, go round once, and it stops for a while at the very top.
  // Your cabin swaps its walls for an open seat with a bar, so you can see out.
  const TAU = Math.PI * 2, BOTTOM = -Math.PI / 2;
  const seat = new THREE.Group(); seat.visible = false;
  { const fl = box(1.2, 0.06, 1.2, 0x5a4636); fl.position.y = -1.37; seat.add(fl);
    const bench = box(1.0, 0.1, 0.36, 0xc8553d); bench.position.set(0, -1.1, -0.36); seat.add(bench); // behind you: you sit facing the sea
    for (const [x, z, w, d] of [[0, -0.58, 1.2, 0.05], [0, 0.58, 1.2, 0.05], [-0.58, 0, 0.05, 1.2], [0.58, 0, 0.05, 1.2]]) { const r = box(w, 0.05, d, 0xe0b040); r.position.set(x, -0.82, z); seat.add(r); }
    for (const x of [-0.58, 0.58]) for (const z of [-0.58, 0.58]) { const post = box(0.05, 1.0, 0.05, 0xf6efe1); post.position.set(x, -0.87, z); seat.add(post); } }
  const ride = { on: false, i: 0, phase: '', t: 0, travel: 0 };
  const angOf = i => i / 12 * TAU + wheel.rotation.z;
  const toBottom = i => ((angOf(i) - BOTTOM) % TAU + TAU) % TAU; // how far it still has to turn (the wheel turns with z falling)
  spinners.push((t, dt) => {
    let w = 0.12;
    if (ride.on) {
      ride.t += dt;
      if (ride.phase === 'load') { w = 0.6; const d = toBottom(ride.i); if (d <= dt * w) { w = d / dt; ride.phase = 'up'; ride.t = 0; ride.travel = 0; } }
      else if (ride.phase === 'up') { w = Math.min(0.3, 0.08 + ride.t * 0.1); ride.travel += dt * w; if (ride.travel >= Math.PI) { w -= (ride.travel - Math.PI) / dt; ride.travel = Math.PI; ride.phase = 'top'; ride.t = 0; api.toast('Right at the top. The wheel stops, and the cabin rocks a little.'); } }
      else if (ride.phase === 'top') { w = 0; if (ride.t > 10) { ride.phase = 'down'; ride.t = 0; api.fun('Rode the Big Wheel', 'It stopped right at the top. All of Cactus Bay underneath, the train waiting at the platform, and the sea going on forever.'); } }
      else if (ride.phase === 'down') { w = Math.min(0.3, 0.08 + ride.t * 0.1); ride.travel += dt * w; if (ride.travel >= TAU) { w -= (ride.travel - TAU) / dt; ride.phase = 'off'; ride.t = 0; } }
      else w = 0;
    }
    wheel.rotation.z -= dt * w;
    for (const gd of gondolas) gd.rotation.z = -wheel.rotation.z;
    if (ride.on && ride.phase === 'top') gondolas[ride.i].rotation.z += Math.sin(ride.t * 2.2) * 0.05 * Math.max(0, 1 - ride.t / 8);
  });
  const rideEye = new THREE.Vector3();
  const boardWheel = () => {
    let best = 0; for (let i = 1; i < 12; i++) if (toBottom(i) < toBottom(best)) best = i;
    Object.assign(ride, { on: true, i: best, phase: 'load', t: 0, travel: 0 });
    const gd = gondolas[best]; gd.children[0].visible = gd.children[1].visible = false; gd.add(seat); seat.visible = true;
    return api.ride({ yaw: Math.PI, exit: [-21, Y, 29.2],
      eye: () => {
        if (ride.phase === 'off' && ride.t > 0.6) { ride.on = false; gd.children[0].visible = gd.children[1].visible = true; seat.visible = false; return null; }
        const a = angOf(ride.i); return rideEye.set(-21 + Math.cos(a) * R, hubY + Math.sin(a) * R - 0.72, 32 - 0.3);
      } });
  };
  interact.push({ obj: wheelBoard, label: 'Ride the Big Wheel', range: 3.6, height: -1.5, photo: 'the Big Wheel', act: () => { if (!ride.on) boardWheel(); } });

  // Carousel with reindeer instead of horses (they were cheaper)
  const caro = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.2, 0.4, 16), cream); base.position.y = 0.2; caro.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3.6, 10), gold); pole.position.y = 2; caro.add(pole);
  for (let i = 0; i < 16; i++) {
    const seg = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.8, 16, 1, false, i / 16 * Math.PI * 2, Math.PI * 2 / 16), i % 2 ? red : cream);
    seg.position.y = 4.4; caro.add(seg);
  }
  const rides = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const r = spawn('holiday/reindeer', { height: 1.3 }); r.position.set(Math.cos(a) * 3, 0.6, Math.sin(a) * 3); r.rotation.y = -a; caro.add(r);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.4), gold); rod.position.set(Math.cos(a) * 3, 2.1, Math.sin(a) * 3); caro.add(rod);
    rides.push(r);
  }
  caro.position.set(-12, Y, 19); g.add(caro);
  solids.push({ box: { x0: -16.2, x1: -7.8, z0: 14.8, z1: 23.2 } });
  spinners.push((t, dt) => { caro.rotation.y += dt * 0.5; rides.forEach((r, i) => r.position.y = 0.6 + Math.sin(t * 2 + i) * 0.25); });
  interact.push({ obj: caro, label: 'Ride the carousel', range: 6.5, height: 1.2, photo: 'the reindeer carousel', act: () => api.fun('Rode the reindeer carousel', 'Round and round on a painted reindeer, with the sea going by.') });

  // Striped tents: built later with their insides (src/tents.js)

  // Ring toss booth
  const booth = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4, 1.1, 1.2), teal); counter.position.y = 0.55; booth.add(counter);
  for (const x of [-1.9, 1.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3, 0.15), cream); p.position.set(x, 1.5, 0); booth.add(p); }
  const aw = spawn('commercial/detail-awning-wide', { width: 4.4 }); aw.position.set(0, 2.4, -0.2); aw.rotation.y = Math.PI; booth.add(aw);
  for (let i = 0; i < 5; i++) { const b = spawn('food/ice-cream', { height: 0.35 }); b.position.set(-1.4 + i * 0.7, 1.1, 0.1); booth.add(b); }
  add(booth, -14, Y, 36, Math.PI); solids.push({ box: { x0: -16.1, x1: -11.9, z0: 35.3, z1: 36.7 } });
  add(textSprite('RING TOSS\n3 rings / 1 spoon', { size: 0.75 }), -14, Y + 3.3, 35.6, Math.PI);
  let tosses = 0;
  interact.push({ obj: booth, label: 'Play ring toss', range: 3.2, height: 1, photo: 'the ring toss', act: () => {
    tosses++;
    if (tosses < 3) api.say('Barker', 'Plinka! Missa! Uno moro?', ['Ooh, so close!', 'One more go! You nearly had it.'][tosses - 1]);
    else { api.say('Barker', 'BRRAVO! Prizzo!', 'A winner! Take the stuffed sea-cactus.'); if (tosses === 3) api.fun('Won a stuffed sea-cactus', 'Third try at ring toss. We named it Spike.'); }
  } });

  // String lights across the boulevard
  const bulbMats = [0xffd27a, 0xff8a7a, 0x9ee6ff].map(c => new THREE.MeshBasicMaterial({ color: c }));
  for (const z of [14, 26, 38]) {
    for (let i = 0; i <= 14; i++) {
      const x = -4 + i * 8 / 14, sag = Math.sin(i / 14 * Math.PI) * 0.8;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), bulbMats[i % 3]), x, Y + 4.6 - sag, z);
    }
    for (const x of [-4, 4]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.8, 6), woodDark), x, Y + 2.4, z, 0, true); add(box(0.32, 0.22, 0.32, 0xd9c9a8), x, Y + 0.11, z); add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), gold), x, Y + 4.85, z); }
    { const pts = []; for (let i = 0; i <= 14; i++) pts.push(new THREE.Vector3(-4 + i * 8 / 14, Y + 4.7 - Math.sin(i / 14 * Math.PI) * 0.8, z));
      add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.012, 4), flat(0x2b2420)), 0, 0, 0); }
  }

  // ---------- Open-air museum (right) ----------
  const arch = (x, z0, z1, label, col, face) => { // two posts on plinths, a lintel, a signboard: an entrance off the boulevard
    for (const z of [z0, z1]) { add(box(0.7, 0.4, 0.7, 0xd9c9a8), x, Y + 0.2, z); add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), flat(col)), x, Y + 2.5, z, 0, true); add(box(0.62, 0.18, 0.62, 0xf6efe1), x, Y + 4.65, z); }
    add(box(0.5, 0.45, z1 - z0 + 1.0, col), x, Y + 4.95, (z0 + z1) / 2);
    const s = textSprite(label, { size: 0.9 }); const sw = s.geometry.parameters.width, sh = s.geometry.parameters.height;
    add(box(0.1, sh + 0.2, sw + 0.3, 0x2b2420), x, Y + 4.95 + 0.25 + sh / 2 + 0.1, (z0 + z1) / 2);
    add(s, x + face * 0.06, Y + 4.95 + 0.25 + sh / 2 + 0.1, (z0 + z1) / 2, face * Math.PI / 2);
    const s2 = s.clone(); add(s2, x - face * 0.06, Y + 4.95 + 0.25 + sh / 2 + 0.1, (z0 + z1) / 2, -face * Math.PI / 2);
  };
  arch(4.3, 16.6, 23.4, 'MUSEUM GARDEN', 0x8c2f22, -1);
  arch(-4.3, 22.6, 29.0, 'CARNIVAL', 0x2f8f8a, 1);
  const exhibit = (obj, x, z, plaque, label) => {
    add(box(1.95, 0.12, 1.95, 0xd9c9a8), x, Y + 0.06, z);                                      // stepped base
    add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 1.5), cream), x, Y + 0.43, z, 0, true);
    add(box(1.72, 0.08, 1.72, 0xf6efe1), x, Y + 0.76, z);                                     // cap
    add(obj, x, Y + 0.8, z);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.05), gold); pl.rotation.x = -0.4; pl.position.set(x, Y + 0.55, z - 0.83); g.add(pl);
    interact.push({ obj: pl, label: `Read: ${label}`, range: 2.5, photo: label, act: () => api.say('Plaque', null, plaque) });
  };
  exhibit(spawn('food/tajine', { width: 2.6 }), 11, 24, 'THE GREAT TAJINE. Made in 1911 for the town\'s first harvest feast. Big enough for everyone.', 'The Great Tajine');
  const bustCol = spawn('nature/statue_column', { height: 1.6 }); const bust = spawn('nature/statue_head', { height: 1.2 }); bust.position.y = 1.6; bustCol.add(bust);
  exhibit(bustCol, 23, 24, 'MAYOR OTTOLINE BRASK, second Mayor of Cactus Bay. She built the sea wall and the pier.', 'Bust of the 2nd Mayor');
  exhibit(spawn('nature/statue_obelisk', { height: 5.5 }), 11, 34, 'THE LIGHTHOUSE. A model of the real one at Lighthouse Point, at the end of the line.', 'The Lighthouse');
  const snowBase = new THREE.Group();
  snowBase.add(spawn('holiday/snow-pile', { width: 1.4 }));
  const sm = spawn('holiday/snowman-hat', { height: 1.0 }); sm.position.set(0.25, 0, 0.1); snowBase.add(sm);
  exhibit(snowBase, 23, 34, 'OUR LOCAL SNOW. A gift from Frostmouth, up the line, in 1987. The whole town takes turns looking after it.', 'Our Local Snow');
  const caseObj = spawn('chars/item-luggage-upright', { height: 0.75 });
  exhibit(caseObj, 17, 42, 'EXHIBIT 14: A BROWN SUITCASE. Arrived on the train, all alone. Has a spoon sticker. If it is yours, please take it home.', 'Exhibit 14');
  interact.push({
    obj: caseObj, label: 'Take the Mysterious Brown Box', range: 2.6, height: 0.4, photo: 'Exhibit 14 (a suitcase)',
    visible: () => caseObj.visible && (api.state.mystery === 'asked' || api.state.mystery === 'clue'),
    act: () => { caseObj.visible = false; api.state.mystery = 'have'; api.say('Museum Guard', 'Ey! Ekzibit fortinna! …Pfff. Nossa visita.', 'Oh! Exhibit Fourteen. …It is yours? Then take it home. It looked lonely in there.'); api.toast('Got <b>Pemberton\'s suitcase</b>. Bring it back to the train!'); },
  });

  // ---------- Promenade + palms ----------
  for (const [k, x, z] of [['nature/tree_palmDetailedTall', -6, 48], ['nature/tree_palmShort', 6, 48], ['nature/tree_palmDetailedTall', -18, 49], ['nature/tree_palmDetailedTall', 28, 48], ['nature/cactus_tall', 14, 49], ['nature/tree_palmShort', -30, 30], ['nature/cactus_tall', 34, 27.5], ['nature/tree_palmDetailedTall', 8.6, 16.4], ['nature/cactus_short', -5.0, 18]]) {
    add(spawn(k, { height: k.includes('palm') ? 7 : 3 }), x, Y, z, x * z);
    solids.push({ box: { x0: x - 0.45, x1: x + 0.45, z0: z - 0.45, z1: z + 0.45 } }); // the trunk only: a whole canopy as a wall left invisible 5 m walls round every palm
  }
  for (const x of [-11, 11, 22]) add(spawn('holiday/bench', { width: 1.8 }), x, Y, 50.5, Math.PI, true);
  for (const x of [-3.5, 3.5]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), woodDark), x, Y + 1.7, 47, 0, true); add(spawn('holiday/lantern', { height: 0.6 }), x, Y + 3.4, 47); }

  // ---------- The Salty Spoon: floating pirate restaurant ----------
  const ship = spawn('pirate/ship-pirate-large', { length: 22 });
  ship.rotation.y = Math.PI / 2; ship.position.set(0, -0.6, 88); g.add(ship);
  spinners.push(t => { ship.rotation.z = Math.sin(t * 0.8) * 0.025; ship.position.y = -0.6 + Math.sin(t * 1.1) * 0.12; });
  solids.push({ box: { x0: -12, x1: 12, z0: 81, z1: 95 } });
  const shipSign = textSprite('THE SALTY SPOON\nFloating Pirate Restaurant', { size: 1.0, bg: '#2b2420', fg: '#ffd38a' });
  add(shipSign, 0, Y + 3.2, 70.3, Math.PI);
  const signHalf = shipSign.geometry.parameters.width / 2;
  for (const x of [-signHalf - 0.1, signHalf + 0.1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 0.25), woodDark), x, Y + 2.0, 70.4, 0, true);
  for (const x of [-9, 9]) add(spawn('pirate/flag-pirate-high', { height: 5 }), x, Y, 80.3);
  add(spawn('pirate/cannon', { length: 1.6 }), -8.6, Y, 72, -Math.PI / 2, true);
  add(spawn('pirate/crate-bottles', { height: 0.9 }), 8.8, Y, 71.2, 0, true);
  add(spawn('pirate/chest', { height: 0.7 }), 8.8, Y, 72.6, -0.4, true);
  add(spawn('pirate/boat-row-small', { length: 3.2 }), 13.5, 0.15, 74, 0.3);
  const dishes = ['food/fish', 'food/mussel-open', 'food/pie', 'food/bowl-soup', 'food/cocktail'];
  let d = 0;
  for (const [tx, tz] of [[-5.5, 74], [0, 76.5], [5.5, 74], [-4, 79], [4, 79]]) {
    add(spawn('furniture/tableRound', { height: 0.8 }), tx, Y, tz, 0, true);
    add(spawn(dishes[d++ % dishes.length], { width: 0.35 }), tx + 0.15, Y + 0.8, tz);
    add(spawn('food/cocktail', { height: 0.25 }), tx - 0.25, Y + 0.8, tz + 0.15);
    for (const a of [0, 2.1, 4.2]) add(spawn('pirate/barrel', { height: 0.6 }), tx + Math.cos(a) * 0.95, Y, tz + Math.sin(a) * 0.95, a, true);
    add(spawn('holiday/lantern', { height: 0.3 }), tx, Y + 0.8, tz - 0.25);
  }

  // ---------- Locals ----------
  // who is what (docs/worlds/cactus.md, People). Anyone not listed is drawn from the town's mix.
  const SPECIES_OF = {
    'Fish Vendor': 'sealion', 'Ottla': 'javelina', 'Barker': 'fennec', 'Sleepy Lady': 'jackrabbit', 'Pip': 'jackrabbit', 'Lifeguard Benny': 'sealion',
    'Granny Vee': 'javelina', 'Aunt Wilma': 'javelina', 'Teo': 'otter', "Nico (Teo's brother)": 'otter', 'Señor Espina': 'javelina', 'Lucho (apprentice)': 'javelina',
    'Mr Crane': 'pelican', 'Mrs Ortiz': 'armadillo', 'Mr Ortiz': 'armadillo', 'Hugo (gift shop)': 'fennec', 'Gio': 'jackrabbit', 'Marisol': 'roadrunner',
    'Mr Lim': 'jackrabbit', 'Hammock Seller': 'sealion', "Dolores (Pim's mum)": 'fennec', 'Madame Ola': 'sandcat', 'Benito (mirror keeper)': 'javelina',
    'The Ringmaster': 'roadrunner', 'Ines (ducks)': 'fennec', 'Tomás (cans)': 'jackrabbit', 'Nell (lucky dip)': 'fennec', 'Santi (helter-skelter)': 'jackrabbit',
    'Pim (runs the Big Wheel)': 'fennec', 'Marisol (costumes)': 'fennec', 'Teodor (homework)': 'fennec', 'Rosa (juggling)': 'fennec',
    'Hut Painter': 'otter', 'Kid Crabbing': 'otter', 'Lookout Lucia': 'pelican', 'Captain Honorario': 'sealion', 'Night Swimmer': 'otter',
    'Sunny (apprentice)': 'roadrunner', 'The Gull Feeder': 'pelican', 'Delphine': 'fennec', 'The Painter': 'otter', 'Abuela Ines': 'fennec', 'Abuelo Tito': 'fennec',
    'Oswaldo, Archivist': 'armadillo', 'Ramon (lift attendant)': 'roadrunner', 'Guard Bruno': 'javelina',
  };
  const local = (key, x, z, ry, lines, anim = 'idle', extra = {}) => {
    const c = spawn(key, { height: extra.height ?? 1.75, species: extra.species ?? SPECIES_OF[extra.name] }); add(c, x, extra.y ?? Y, z, ry);
    if (extra.chair) seatInChair(c, extra.chair);
    const n = { obj: c, anim, face: anim !== 'sit', baseRy: ry, name: extra.name };
    npcs.push(n);
    let i = 0;
    interact.push({ obj: c, label: `Talk to ${extra.name}`, range: 2.8, height: 1.4, photo: extra.name, visible: extra.visible,
      act: () => { const LL = typeof lines === 'function' ? lines() : lines; const l = LL[i++ % LL.length]; api.say(extra.name, l[0], l[1]); n.nod = 1.2; extra.onTalk?.(); } });
    return n;
  };
  local('chars/character-male-e', 10.6, 4.8, -Math.PI / 2, [
    ['Brrah! Fishka kolta, fishka hettó!', 'Sardines, fresh off the grill! A squeeze of lemon?'],
    ['Nim nim. Tajjo vel? Tajjo vel!', 'Caught this morning, just off the pier.'],
  ], 'idle', { name: 'Fish Vendor' });
  local('chars/character-female-a', 2, 22, -Math.PI / 2, [
    ['Ooh, turista! Moozem pa sinistra, carnivolo pa destra!', 'Welcome! Museum on the left, carnival on the right, and pirates at the end of the pier.'],
    ['Snee-ah? Snee kolta. Snee frrrumi.', 'Have a lovely stop. The bay is so blue today.'],
  ], 'idle', { name: 'Ottla' });
  local('chars/character-female-c', -14, 34.4, 0, [
    ['Plinka plinka! Tre ringo, uno spoona!', 'Ring toss! Three rings for one spoon!'],
  ], 'idle', { name: 'Barker' });
  local('chars/character-female-d', 15, 29, Math.PI, [
    ['Dee spoona… spoona, pa? Kossi broonbox!', 'A spoon sticker? The brown box has one! Exhibit fourteen, at the back.'],
    ['Vemmo tajjo grande. Neveri tajjo.', 'Have you seen the Great Tajine? My grandmother helped carry it in.'],
  ], 'idle', { name: 'Museum Fan', onTalk: () => { if (api.state.mystery === 'asked') { api.state.mystery = 'clue'; api.toast('Clue: the suitcase is <b>Exhibit 14</b> in the museum'); } } });
  local('chars/character-worker', 18.6, 42.4, Math.PI, [
    ['Hrm. Ekzibit fortinna. Nossa toucha.', 'Exhibit fourteen. Please do not touch.'],
    ['Broonbox vel arrivo trenno. Pa, trenno!', 'The brown box came in on the train, all by itself. Somebody must miss it.'],
  ], 'idle', { name: 'Museum Guard' });
  local('chars/character-female-f', -3, 6.7, 0, [
    ['Zzz… trenno? Pa, trenno.', '(She is waiting for the next train, with a basket of lemons on her knee. She gives you a little wave.)'],
  ], 'sit', { name: 'Sleepy Lady', y: Y + 0.4 });
  local('chars/character-raider', 1.6, 72.5, Math.PI, [
    ['ARRR! Tabla pa tre? Menu: fishka, fishka, o fishka.', 'Arr! A table for you? Mussels and pie today. Sit by the rail, the view is best.'],
    ['Captaino plata! Mussla, piya, grogga (no grogga).', 'The Captain\'s Plate: mussels, warm pie and a cold glass of orange juice.'],
  ], 'idle', { name: 'Pirate Waiter', onTalk: () => { if (!api.state.ateShip) { api.state.ateShip = true; api.eat('The Captain\'s Plate', 'The Salty Spoon, a pirate ship moored for good. Mussels, pie, and orange juice served as grog.'); } } });

  // Reindeer rescue (only if you miss the train)
  const rescue = new THREE.Group();
  const reindeer = spawn('holiday/reindeer', { height: 1.9 }); reindeer.position.set(-22, Y, 5.5); reindeer.rotation.y = Math.PI / 2;
  const sled = spawn('holiday/sled', { length: 2.2 }); sled.position.set(-24.2, Y, 5.5); sled.rotation.y = Math.PI / 2;
  rescue.add(reindeer, sled); rescue.visible = false; g.add(rescue);
  const driver = local('chars/character-male-g', -20.4, 6.6, -Math.PI / 2, [
    ['Trenno vroom? Rudolfo vroom-vroom. Hop!', 'Missed the train? My reindeer is faster. Through the snow. Hop on.'],
  ], 'idle', { name: 'Reindeer Man', visible: () => rescue.visible });
  driver.obj.visible = false; driver.hiddenUntilRescue = true;
  interact.push({ obj: reindeer, label: 'Ride the reindeer to catch the train', range: 3.5, height: 1.2, visible: () => rescue.visible, act: () => api.rescue() });

  // =====================================================================================
  // Town life: Station Street, a row of little shops facing the platform (seen from the train),
  // each with a thing in it and someone behind the counter. Then critters, and townsfolk.
  // =====================================================================================
  const rnd = rng(7);
  const ST_Z = 9.5;
  // ---------- Pip's lemonade stand, by the boulevard ----------
  add(spawn('pirate/crate', { height: 0.8 }), -5, Y, 16, Math.PI / 2, true);
  for (let i = 0; i < 4; i++) add(spawn('food/lemon', { height: 0.14 }), -5.2 + i * 0.16, Y + 0.8, 15.8);
  add(spawn('food/cup', { height: 0.16 }), -4.7, Y + 0.8, 16.2);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 5), woodDark), -4.4, Y + 0.9, 16.6);
  const pipSign = textSprite('LEMONADE\n1 spoon\nfresh today', { size: 0.36 }); add(pipSign, -4.4, Y + 1.85, 16.6, Math.PI / 2);
  local('chars/character-male-a', -5.9, 16, Math.PI / 2, [
    ['Ho vinto! Ho battuto il trenno!', 'Did you see me racing the train? I waved the whole way!'],
    ['Limonata? Una spoona. Bicchiere… uno.', 'Lemonade? One spoon. I squeezed every lemon myself.'],
  ], 'idle', { name: 'Pip', height: 1.12, onTalk: () => { if (!api.state.pip) { api.state.pip = true; api.eat("Pip's lemonade", 'From Pip, who races the train every morning. Sour and cold and lovely.'); } } });

  // ---------- Gull Watch on the promenade ----------
  const tower = new THREE.Group();
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const l = box(0.18, 2.6, 0.18, 0xfbf8f1); l.position.set(x * 0.9, 1.3, z * 0.9); l.rotation.z = -x * 0.12; l.rotation.x = z * 0.12; tower.add(l); }
  for (const y of [0.8, 1.7]) { const r = box(1.8, 0.1, 0.1, 0xc8553d); r.position.set(0, y, -0.75); tower.add(r); }
  const plat = box(1.7, 0.15, 1.7, 0x9a6b44); plat.position.y = 2.6; tower.add(plat);
  const back = box(1.4, 0.9, 0.1, 0xc8553d); back.position.set(0, 3.1, 0.6); tower.add(back);
  const sign = textSprite('GULL WATCH', { size: 0.4, bg: '#c8553d', fg: '#fbf8f1' }); sign.position.set(0, 2.25, -0.9); sign.rotation.y = Math.PI; tower.add(sign);
  const umb = spawn('commercial/detail-parasol-a', { height: 2.2 }); umb.position.set(0.5, 2.6, 0.4); tower.add(umb);
  add(tower, 18, Y, 49.4); solids.push({ box: { x0: 17, x1: 19, z0: 48.4, z1: 50.4 } });
  const benny = local('chars/character-male-e', 18, 49.5, 0, [
    ['Fuori! FUORI! Gabbiano!', 'Lovely day for it. Mind the gulls, they like chips as much as we do.'],
    ['Patatine… ero così vicino.', 'Swim between the flags, please. And keep an eye on your chips.'],
  ], 'sit', { name: 'Lifeguard Benny', y: Y + 2.68 });
  benny.face = false;
  add(spawn('food/fries', { height: 0.25 }), 18.6, Y + 2.68, 48.9);

  // ---------- Critters ----------
  const life = [];
  const critter = (o, kind, x, y, z, ry = 0, extra = {}) => { add(o, x, y, z, ry); Object.assign(o.userData, extra); life.push(critterTick(o, kind, rnd() * 10)); return o; };
  // Station Street: ten walk-in shops (src/shops.js)
  const { bakery, bakeSmoke, upperTop } = buildShops({ g, add, Y, ST_Z, solids, interact, local, api, life, critter, rnd });
  // the Big Wheel's operator today (the ride itself is up by the wheel)
  local('chars/character-female-c', -23.6, 29.2, Math.PI, [['Pim è in pausa. Oggi giro io.', 'Pim is on their break, so I am running the wheel today. Hold the bar, and wave when you get to the top.'],
    ['In cima si ferma. Sempre.', 'It always stops at the top for a bit. On purpose. That is the best part.']], 'idle', { name: 'Dolores (Pim\'s mum)' });
  const tents = buildTents({ g, Y, solids, interact, local, api, life });
  buildMidway({ g, Y, solids, floors, interact, local, api, life }); // the stall row along the lane, and the helter-skelter (src/midway.js)
  buildBacklot({ g, Y, solids, floors, interact, local, api, life }); // the Crew Camp behind the carnival (src/backlot.js)
  buildShore({ g, Y, solids, floors, interact, local, api, life, critter, rnd }); // the beach, the pier steps, the rock pools and the sea cave (src/shore.js)
  const street = buildStreetscape({ g, Y, ST_Z, solids });
  // crabs queueing at the Shell Exchange, with their savings
  for (let i = 0; i < 5; i++) { const c = critter(crab(), 'crab-wait', -23 - 1.8 + i * 0.55, Y, 8.85, -Math.PI / 2); c.scale.setScalar(0.9 + rnd() * 0.3); }
  for (const x of [-28, -10, 8, 27]) critter(crab(), 'crab', x, Y, 51.2, 0);
  // lizards sunning on roofs and walls
  for (const [x, y, z, r] of [[-11, upperTop, 11.4, 1], [-22, upperTop, 12.5, -0.5], [14.2, Y + 3.66, 12.9, 2], [29.5, Y + 3.66, 12, 0.4], [11, Y + 0.8, 33.3, 0.2], [-18, Y, 47, 1.4]])
    critter(lizard(rnd() < 0.5 ? 0x9bbf4a : 0xd9a441), 'lizard', x, y, z, r);
  // gulls: circling the Gull Watch, sitting on the sea wall
  for (let i = 0; i < 4; i++) { const gl = critter(gull(), 'gull-fly', 18, Y + 7 + i * 0.8, 52, 0, { r: 4 + i * 1.6, speed: 0.3 + i * 0.07 }); gl.scale.setScalar(1.2); }
  for (const x of [-20, -6.4, 10, 25.2]) critter(gull(), 'gull-sit', x, Y + 1.08, SLAB_Z1 - 0.2, rnd() * 6);
  critter(cat(0xe08a3c), 'cat', 6.5 - 1.6, Y + 3.66, ST_Z + 1.6, Math.PI);
  critter(cat(0x8a8f96), 'cat', 28.5 + 1.4, Y + 3.66, ST_Z + 1.2, Math.PI + 0.4);
  critter(cat(0x2b2420), 'cat', -3.2, Y + 0.45, 6.6, Math.PI);
  critter(parrot(), 'parrot', signHalf + 0.1, Y + 4.1, 70.4, Math.PI);

  // Gerald, who carries the post. Very slowly. Up and down Station Street.
  const gerald = tortoise(); add(gerald, -28.5, Y, 8.4, -Math.PI / 2);
  let gDir = 1;
  life.push((t, dt) => {
    gerald.position.x += gDir * 0.18 * dt;
    if (gerald.position.x > 31) { gDir = -1; gerald.rotation.y = Math.PI / 2; }
    if (gerald.position.x < -29) { gDir = 1; gerald.rotation.y = -Math.PI / 2; }
    gerald.children.forEach(c => { if (c.userData.leg) c.position.y = 0.08 + Math.max(0, Math.sin(t * 3 * c.userData.leg)) * 0.04; if (c.userData.head) c.position.z = -0.55 - Math.sin(t * 1.5) * 0.04; });
  });
  interact.push({ obj: gerald, label: 'Say hi to Gerald', range: 2.2, height: 0.4, photo: 'Gerald the post tortoise',
    act: () => api.say('Gerald', null, '(Gerald is carrying the morning post, one careful step at a time. He gives you a slow, friendly blink.)') });

  // kites over the sea, flown from the promenade
  for (const [px, pz, kx, ky, kz, a, b] of [[-26, 47.5, -29, 15, 63, 0xe0503f, 0xf2c94c], [24.5, 47, 27, 12, 61, 0x3d9ea8, 0xfbf8f1]]) {
    const flyer = local('chars/character-female-d', px, pz, 0, [['Vento! Vento bueno!', 'Good wind today! Teo at the snorkel shop showed me how.']], 'holding-right', { name: 'Kite Flyer' });
    flyer.face = false;
    const k = kite(a, b); k.scale.setScalar(1.3); add(k, kx, ky, kz);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(px + 0.3, Y + 1.4, pz + 0.3), k.position.clone()]);
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xfbf8f1 })));
    life.push(t => { k.position.set(kx + Math.sin(t * 0.7 + px) * 1.2, ky + Math.sin(t * 1.1 + px) * 0.6, kz); k.rotation.z = Math.sin(t * 0.9 + px) * 0.25; const p = lineGeo.attributes.position; p.setXYZ(1, k.position.x, k.position.y - 0.6, k.position.z); p.needsUpdate = true; });
  }
  // a fishing boat coming in
  const fboat = spawn('pirate/boat-row-large', { length: 3.4 }); add(fboat, -16, 0.1, 64, 0.4);
  const fisher = local('chars/character-worker', -16, 64, 0.4, [['Pesce! Pesce caldo freddo!', 'Quiet morning. I just like being out here.']], 'sit', { name: 'Fisherman', y: 0.45, height: 1.5 });
  fisher.face = false;
  life.push(t => { const b = Math.sin(t * 1.2) * 0.1; fboat.position.y = 0.1 + b; fisher.obj.position.y = 0.45 + b; fboat.rotation.z = Math.sin(t) * 0.04; });

  // the queue for the Salty Spoon, and people on benches
  for (const [k, x, z] of [['chars/character-male-c', 0.4, 64.6], ['chars/character-female-e', -0.3, 65.7], ['chars/character-male-b', 0.25, 66.8]])
    local(k, x, z, 0, [['Spoona… quando?', 'Worth the wait. The pie here is famous.']], 'idle', { name: 'Hungry Local' });
  local('chars/character-male-e', -0.2, 68.1, 0, [['Pirati! Hanno una rampa. Unica nave con la rampa.', 'Best crew on the coast. I asked for a ramp and they built it in a day. Then they made me an honorary pirate.'], ['Arr. (Honorario.)', 'Arr. (Honorary.)']], 'wheelchair-sit', { name: 'Captain Honorario', chair: 'chars/wheelchair-power' });
  for (const [k, x] of [['chars/character-female-c', -11], ['chars/character-male-d', 22]])
    local(k, x, 50.5, Math.PI, [['Mmm. Mare.', 'Mm. The sea. Sit. Look at it with me.']], 'sit', { name: 'Bench Sitter', y: Y + 0.4 });

  // =====================================================================================
  // The plazas: a carnival square (left of the boulevard) and the museum garden (right)
  // =====================================================================================
  const paving = (x0, x1, z0, z1, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set((x1 - x0) / 4, (z1 - z0) / 4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ map: tex }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.position.set((x0 + x1) / 2, Y + 0.008, (z0 + z1) / 2); g.add(m);
  };
  paving(-34.6, -3.1, 13.6, 45.9, c => { // terracotta tiles with small cream insets at the corners
    const T = ['#D99A6C', '#DFA474', '#D49264', '#E2AA7C'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = T[(i * 3 + j * 5) % 4]; c.fillRect(i * 64, j * 64, 64, 64); }
    c.strokeStyle = '#B87A52'; c.lineWidth = 3; for (let k = 0; k <= 256; k += 64) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 256); c.moveTo(0, k); c.lineTo(256, k); c.stroke(); }
    c.fillStyle = '#F4E3C4'; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { c.beginPath(); c.moveTo(i * 64, j * 64 - 9); c.lineTo(i * 64 + 9, j * 64); c.lineTo(i * 64, j * 64 + 9); c.lineTo(i * 64 - 9, j * 64); c.fill(); }
  });
  paving(3.1, 40, 13.6, 45.9, c => { // pale stone slabs, staggered
    c.fillStyle = '#EEE6D2'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#D3C7AA'; c.lineWidth = 3;
    for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(0, j * 64); c.lineTo(256, j * 64); c.stroke(); for (let i = 0; i < 3; i++) { const x = i * 128 + (j % 2) * 64; c.beginPath(); c.moveTo(x, j * 64); c.lineTo(x, j * 64 + 64); c.stroke(); } }
    c.fillStyle = 'rgba(180,160,120,.18)'; for (let k = 0; k < 60; k++) c.fillRect((k * 97) % 256, (k * 61) % 256, 3, 3);
  });

  // food carts: front faces -z in their own space
  const cart = (x, z, ry, col, label, goods) => {
    const c = new THREE.Group();
    const body = box(1.8, 0.8, 1.0, col); body.position.y = 0.75; c.add(body);
    const top = box(1.95, 0.06, 1.1, 0xfbf8f1); top.position.y = 1.18; c.add(top);
    for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), mat(0x2b2420)); wh.rotation.z = Math.PI / 2; wh.position.set(s * 0.95, 0.32, 0.1); c.add(wh); }
    const um = spawn('commercial/detail-parasol-a', { height: 2.7 }); um.position.set(0, 0, 0.35); c.add(um);
    const sg = textSprite(label, { size: 0.42 }); sg.position.set(0, 0.78, -0.52); sg.rotation.y = Math.PI; c.add(sg);
    goods(c); add(c, x, Y, z, ry);
    const ca = Math.abs(Math.cos(ry)), sa = Math.abs(Math.sin(ry)), hx = 1.1 * ca + 0.6 * sa, hz = 1.1 * sa + 0.6 * ca;
    solids.push({ box: { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz } });
    return c;
  };
  const floss = cart(-21.5, 15.6, 0, 0xf4a6b7, 'CANDY FLOSS\nprickly pear', c => {
    for (let i = 0; i < 5; i++) { const st = box(0.03, 0.45, 0.03, 0xfbf8f1); st.position.set(-0.6 + i * 0.3, 1.42, -0.1); c.add(st); const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), mat(i % 2 ? 0xf4a6b7 : 0x9fd8c8)); fl.position.set(-0.6 + i * 0.3, 1.72, -0.1); c.add(fl); }
  });
  local('chars/character-female-d', -21.5, 16.5, Math.PI, [['Nuvola rosa! Sapore… kakto.', 'Candy floss! Prickly pear flavour. Pink and sweet.']], 'idle', { name: 'Floss Seller' });
  interact.push({ obj: floss, label: 'Buy candy floss', range: 2.6, height: 1.4, photo: 'cactus candy floss', act: () => api.eat('Cactus candy floss', 'From the pink cart in the carnival square. Sticky fingers all afternoon.') });

  const churro = cart(-33.4, 34, -Math.PI / 2, 0xf2c94c, 'CHURROS\nlong ones', c => {
    for (let i = 0; i < 4; i++) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 8), mat(0xfbf8f1)); cup.position.set(-0.55 + i * 0.37, 1.31, -0.15); c.add(cup);
      for (let k = 0; k < 3; k++) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 5), mat(0xc98a45)); ch.position.set(-0.55 + i * 0.37 + (k - 1) * 0.04, 1.55, -0.15); ch.rotation.z = (k - 1) * 0.2; c.add(ch); } }
  });
  local('chars/character-male-b', -34.25, 34, Math.PI / 2, [['Churro lungo, vita lunga.', 'Long churro, long life! Cinnamon or sugar?']], 'idle', { name: 'Churro Man' });
  interact.push({ obj: churro, label: 'Buy a churro', range: 2.6, height: 1.4, photo: 'a very long churro', act: () => api.eat('A very long churro', 'Carnival square. Warm, sugary, and very long.') });

  // Test your strength: a man swings, the puck flies up, the bell goes ding
  const tester = new THREE.Group();
  { const tb = box(1.2, 0.3, 1.2, 0x8a6b4e); tb.position.y = 0.15; tester.add(tb); }
  for (let i = 0; i < 9; i++) { const sgm = box(0.3, 0.5, 0.3, i % 2 ? 0xfbf8f1 : 0xc8553d); sgm.position.y = 0.55 + i * 0.5; tester.add(sgm); }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe0b040)); bell.position.y = 5.05; tester.add(bell);
  const pad = box(0.6, 0.12, 0.5, 0xc8553d); pad.position.set(0, 0.36, -0.65); tester.add(pad);
  const puck = box(0.42, 0.18, 0.12, 0xf2c94c); puck.position.set(0, 0.6, -0.22); tester.add(puck);
  const tsign = textSprite('TEST YOUR STRENGTH', { size: 0.4 }); tsign.position.set(0, 2.6, -0.2); tsign.rotation.y = Math.PI; tester.add(tsign);
  add(tester, -6.5, Y, 36.6); solids.push({ box: { x0: -7.2, x1: -5.8, z0: 35.8, z1: 37.3 } });
  const swinger = local('chars/character-male-d', -6.5, 35.3, 0, [['HNNNG! …Quasi.', 'So close! Here, you have a go.']], 'attack-melee-right', { name: 'Strongman (trying)' });
  swinger.face = false;
  let ding = 0;
  life.push((t, dt) => { const k = (t % 1.8) / 1.8; const up = k < 0.45 ? 0 : k < 0.7 ? (k - 0.45) / 0.25 : 1 - (k - 0.7) / 0.3; puck.position.y = 0.6 + Math.max(0, up) * (Math.floor(t / 1.8) % 4 === 3 ? 4.2 : 2.6); if (puck.position.y > 4.7) ding = 0.4; ding -= dt; bell.scale.setScalar(ding > 0 ? 1.25 : 1); });
  interact.push({ obj: tester, label: 'Test your strength', range: 3, height: 1.5, photo: 'the strength tester', act: () => api.fun('Rang the bell', 'Test Your Strength, Cactus Bay. Took four tries. The bell rang and everyone clapped.') });

  // the balloon seller
  const bseller = local('chars/character-female-b', -6, 41, Math.PI / 2, [['Palloncino? Uno vola via ogni ora.', 'A balloon? Pick a colour. Red is the favourite today.']], 'holding-right', { name: 'Balloon Seller' });
  bseller.face = false;
  const balloons = [];
  [0xe0503f, 0xf2c94c, 0x3d9ea8, 0xf4a6b7, 0x7fa36b, 0x8e7cc3, 0xfbf8f1].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat(c)); b.scale.y = 1.2; const bx = -5.7 + Math.cos(i * 1.3) * 0.45, bz = 41 + Math.sin(i * 1.3) * 0.45, by = Y + 2.7 + (i % 3) * 0.35;
    add(b, bx, by, bz);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-5.65, Y + 1.15, 41), new THREE.Vector3(bx, by - 0.3, bz)]); g.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x5a4e44 })));
    balloons.push([b, bx, by, bz, i]);
  });
  life.push(t => balloons.forEach(([b, bx, by, bz, i]) => { b.position.set(bx + Math.sin(t * 0.9 + i) * 0.08, by + Math.sin(t * 1.3 + i) * 0.06, bz); }));
  interact.push({ obj: bseller.obj, label: 'Buy a balloon', range: 2.6, height: 1.4, photo: 'a balloon', act: () => api.fun('Bought a balloon', 'Carnival square. A red one, tied round a wrist.') });

  // picnic tables, with people eating
  const picnic = (tx, tz, foods, people) => {
    const top = box(2.0, 0.08, 0.9, 0x9a6b44); add(top, tx, Y + 0.76, tz);
    for (const s of [-1, 1]) add(box(0.1, 0.72, 0.8, 0x6b4a33), tx + s * 0.8, Y + 0.36, tz);
    add(spawn('holiday/bench', { width: 1.9 }), tx, Y, tz - 0.85, 0);
    add(spawn('holiday/bench', { width: 1.9 }), tx, Y, tz + 0.85, Math.PI);
    foods.forEach((f, i) => add(spawn(f, { height: 0.22 }), tx - 0.6 + i * 0.6, Y + 0.8, tz + (i % 2 ? 0.15 : -0.15)));
    people.forEach(([k, dx, side]) => local(k, tx + dx, tz + side * 0.75, side < 0 ? 0 : Math.PI, [['Mmm!', 'Mm! Sit, sit. There is room. There is always room.']], 'sit', { name: 'Picnicker', y: Y + 0.4 }));
    solids.push({ box: { x0: tx - 1.05, x1: tx + 1.05, z0: tz - 1.2, z1: tz + 1.2 } });
  };
  picnic(-20.5, 43.2, ['food/fries', 'food/sundae', 'food/cup'], [['chars/character-male-c', -0.4, -1], ['chars/character-female-c', 0.4, 1]]);
  picnic(-16.9, 43.2, ['food/loaf', 'food/watermelon', 'food/cup'], [['chars/character-female-e', 0.3, -1], ['chars/character-male-f', -0.5, 1], ['chars/character-male-a', 0.4, 1]]);
  add(spawn('commercial/detail-parasol-b', { height: 3.0 }), -18.7, Y, 43.2);

  // bunting strung across the carnival
  const top = (x, y, z) => new THREE.Vector3(x, Y + y, z);
  for (const pts of [[top(-12, 5.2, 19), top(-28, 4.6, 20)], [top(-12, 5.2, 19), top(-14, 3.2, 36)], [top(-14, 3.2, 36), top(-9, 4.6, 43)], [top(-14, 3.2, 36), top(-30, 4.6, 42)], [top(-12, 5.2, 19), top(-21.5, 2.7, 15.95)]]) g.add(bunting(pts));

  // ---- the museum garden: more exhibits, cactus beds, a café, visitors, a school tour ----
  const cloud = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.45], [0.4, 0.45, 0.1, 0.35], [-0.4, 0.42, -0.05, 0.33], [0.1, 0.8, 0, 0.32]]) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xffffff)); p.position.set(x, y, z); cloud.add(p); }
  exhibit(cloud, 7.5, 29.5, 'A REAL CLOUD. It drifted down into the garden one still morning in 1974 and decided to stay. Please be gentle with it.', 'A Real Cloud');
  life.push(t => { cloud.position.y = Y + 1.1 + Math.sin(t * 0.8) * 0.12; cloud.rotation.y = t * 0.1; });
  const spoon = new THREE.Group();
  const handle = box(0.22, 0.1, 3.0, 0xc9ccd1); handle.position.z = -0.4; spoon.add(handle);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xc9ccd1)); bowl.scale.set(0.9, 0.35, 1.3); bowl.position.set(0, 0.2, 1.4); bowl.rotation.x = Math.PI; spoon.add(bowl);
  spoon.rotation.x = -0.5; spoon.position.y = 0.9;
  const spoonHolder = new THREE.Group(); spoonHolder.add(spoon);
  exhibit(spoonHolder, 7.5, 40, 'THE FIRST SPOON. Carved from driftwood by the first family to settle the bay. Every spoon in the museum came after it.', 'The First Spoon');
  exhibit(spawn('furniture/chairRounded', { height: 1.1 }), 31, 25, 'A VERY OLD CHAIR. Carved by hand from a ship\'s mast. Delphine polishes it every Tuesday.', 'A Very Old Chair');
  const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.0, 7), mat(0xf6efe1)); tooth.position.y = 1.0; tooth.rotation.z = 0.15; tooth.castShadow = true;
  const toothG = new THREE.Group(); toothG.add(tooth);
  exhibit(toothG, 30.5, 38, 'TOOTH OF THE BAY MONSTER. Found on the beach in 1990. The label says it is a plaster copy. It looks very real.', 'Tooth of the Bay Monster');
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), mat(0xf3e7b5)); moon.position.y = 0.75;
  const moonG = new THREE.Group(); moonG.add(moon);
  exhibit(moonG, 32.5, 33, 'THE SPARE MOON. Kept for cloudy nights. On clear evenings it goes up to the roof to keep the real one company.', 'The Spare Moon');
  // cactus beds along the middle path
  for (const bx of [14, 20]) {
    add(box(2.0, 0.3, 3.0, 0xc9b28a), bx, Y + 0.15, 38); add(box(1.8, 0.04, 2.8, 0x8a6b4e), bx, Y + 0.31, 38);
    for (const [dx, dz] of [[-0.5, -0.9], [0.4, 0], [-0.4, 0.9]]) add(spawn('nature/cactus_short', { height: 0.6 + rnd() * 0.4 }), bx + dx, Y + 0.32, 38 + dz, rnd() * 6);
    for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat([0xe0503f, 0xf2c94c, 0xf4a6b7][k % 3])); add(f, bx - 0.7 + rnd() * 1.4, Y + 0.38, 38 - 1.2 + rnd() * 2.4); }
    solids.push({ box: { x0: bx - 1, x1: bx + 1, z0: 36.5, z1: 39.5 } });
  }
  // museum café
  picnic(27.6, 43.3, ['food/cupcake', 'food/cup', 'food/croissant'], [['chars/character-female-c', -0.4, -1], ['chars/character-male-e', 0.4, -1]]);
  picnic(31.6, 43.3, ['food/cake', 'food/cup', 'food/cup'], [['chars/character-female-f', 0, 1]]);
  add(spawn('commercial/detail-parasol-a', { height: 3.0 }), 27.6, Y, 43.3); add(spawn('commercial/detail-parasol-b', { height: 3.0 }), 31.6, Y, 43.3);
  add(textSprite('MUSEUM CAFÉ', { size: 0.45 }), 29.6, Y + 2.2, 41.6, Math.PI);
  // visitors looking at things
  for (const [k, x, z, ry, line] of [
    ['chars/character-male-g', 7.5, 27.6, 0, ['Nuvola… vera?', 'A real cloud, in a garden. It looks so soft.']],
    ['chars/character-female-a', 29.2, 25, Math.PI / 2, ['Sedia vecchissima.', 'Such an old chair. Look at the carving on the arms.']],
    ['chars/character-male-a', 32.5, 31.2, 0, ['Luna di scorta…', 'A spare moon. I like that someone thought of it.']],
    ['chars/character-female-e', 9.2, 40, -Math.PI / 2, ['La prima spoona!', 'The first spoon! It is smaller than I imagined.']],
  ]) local(k, x, z, ry, [line], 'idle', { name: 'Museum Visitor' });

  // a school tour: a guide and six kids in a line, stopping at each corner
  const tourPts = [[17, 21], [17, 31], [26.5, 31], [27, 22]].map(([x, z]) => new THREE.Vector2(x, z));
  const segs = tourPts.map((p, i) => { const q = tourPts[(i + 1) % tourPts.length]; return { p, q, len: p.distanceTo(q) }; });
  const total = segs.reduce((a, s) => a + s.len, 0);
  const posAt = s => { s = ((s % total) + total) % total; for (const sg of segs) { if (s <= sg.len) { const t = s / sg.len; return [sg.p.x + (sg.q.x - sg.p.x) * t, sg.p.y + (sg.q.y - sg.p.y) * t, Math.atan2(sg.q.x - sg.p.x, sg.q.y - sg.p.y)]; } s -= sg.len; } return [tourPts[0].x, tourPts[0].y, 0]; };
  const corners = []; { let acc = 0; for (const sg of segs) { acc += sg.len; corners.push(acc); } }
  const tour = [];
  const member = (key, h) => {
    const o = spawn(key, { height: h, species: h > 1.4 ? 'pelican' : undefined }); g.add(o); const anims = o.userData.animations || []; const mixer = new THREE.AnimationMixer(o.children[0]); // Maestra Fiorella leads the Hill School kids
    const A = n => mixer.clipAction(THREE.AnimationClip.findByName(anims, n) || anims[0]);
    const m = { o, mixer, walk: A('walk'), idle: A('idle'), cur: null }; m.walk.timeScale = 0.75; tour.push(m); return m;
  };
  const guide = member('chars/character-female-c', 1.75);
  for (const [k, h] of [['chars/character-male-a', 1.05], ['chars/character-female-e', 1.0], ['chars/character-male-f', 1.1], ['chars/character-female-d', 1.0], ['chars/character-male-c', 1.08], ['chars/character-female-b', 1.02]]) member(k, h);
  let tourS = 6, tourPause = 0, stopIdx = 1;
  const TOUR_LINES = [['Bambini! Kesto è… nuvola!', 'Children! This is a real cloud. Gently, gently.'], ['Kesto è la prima spoona.', 'And this is the first spoon. Everyone wave to the spoon.'], ['Non toccate la luna!', 'And this is the spare moon. Hands in pockets, please.'], ['Avanti, avanti!', 'Keep up, everyone! Find your partner!']];
  let tourLine = 0;
  interact.push({ obj: guide.o, label: 'Talk to the Tour Guide', range: 2.6, height: 1.4, photo: 'the school tour', act: () => { const l = TOUR_LINES[tourLine++ % TOUR_LINES.length]; api.say('Tour Guide', l[0], l[1]); } });
  life.push((t, dt) => {
    if (tourPause > 0) tourPause -= dt;
    else { tourS += 0.85 * dt; const stopAt = corners[stopIdx % corners.length] + Math.floor(stopIdx / corners.length) * total; if (tourS >= stopAt) { tourS = stopAt; tourPause = 5; stopIdx++; } }
    tour.forEach((m, i) => {
      m.mixer.update(dt);
      const want = tourPause > 0 ? m.idle : m.walk; if (m.cur !== want) { want.reset().fadeIn(0.25).play(); m.cur?.fadeOut(0.25); m.cur = want; }
      const [x, z, ry] = posAt(tourS - (i === 0 ? 0 : 1.2 + i * 0.9));
      m.o.position.set(x, Y, z);
      turnTo(m.o, i === 0 && tourPause > 0 ? ry + Math.PI : ry, dt, 2.2);
    });
  });

  // =====================================================================================
  // Out: the town slab carries on east past Station Street to the museum.
  // =====================================================================================
  for (const [x0, x1, z0, z1] of [[35, 67, 1.75, 12], [35, 40, 12, SLAB_Z1], [64, 67, 12, SLAB_Z1], [40, 64, 40, SLAB_Z1]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, Y, z1 - z0), flat(0xe9cf96)); m.position.set((x0 + x1) / 2, Y / 2, (z0 + z1) / 2); m.receiveShadow = true; g.add(m);
  }
  { const p2 = new THREE.Mesh(new THREE.BoxGeometry(32, 0.02, 6), flat(0xc9b28a)); p2.receiveShadow = true; add(p2, 51, Y + 0.013, SLAB_Z1 - 3); }
  // the railing stops at x 64.2: past it, steps climb onto the headland (src/shore.js)
  for (let x = 36; x <= 63; x += 2) add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), flat(0xf6efe1)), x, Y + 0.5, SLAB_Z1 - 0.2);
  add(new THREE.Mesh(new THREE.BoxGeometry(29.2, 0.08, 0.08), flat(0xf6efe1)), 49.6, Y + 1.0, SLAB_Z1 - 0.2);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), flat(0xf6efe1)), 64.15, Y + 0.5, SLAB_Z1 - 0.2);
  solids.push({ box: { x0: 35, x1: 64.2, z0: SLAB_Z1 - 0.4, z1: SLAB_Z1 + 1 } }, { box: { x0: 66.5, x1: 67, z0: SLAB_Z1 - 0.4, z1: SLAB_Z1 + 1 } });
  for (const [k, x, z] of [['nature/tree_palmDetailedTall', 37.2, 43.5], ['nature/tree_palmShort', 65.4, 10], ['nature/cactus_tall', 65.4, 31], ['nature/tree_palmDetailedTall', 65.2, 45]]) { add(spawn(k, { height: k.includes('palm') ? 7 : 3 }), x, Y, z, x); solids.push({ box: { x0: x - 0.45, x1: x + 0.45, z0: z - 0.45, z1: z + 0.45 } }); }
  for (const x of [44, 58]) add(spawn('holiday/bench', { width: 1.8 }), x, Y, 50.5, Math.PI, true);
  local('chars/character-female-b', 58, 50.5, Math.PI, [['Il mare canta, di notte.', 'At night the sea hums, right under the museum. A happy sort of hum.']], 'sit', { name: 'Night Swimmer', y: Y + 0.4 });

  // =====================================================================================
  // Up: an outside stair behind Siesta Hammocks, and a walk along the right-hand rooftops
  // (the sun-bread trays on Pan del Sol, washing over Fruta Fresca, a giant cone over Sol & Spoon).
  // =====================================================================================
  const RY = Y + 3.645;
  floors.push({ x0: 3.9, x1: 31.1, z0: 9.5, z1: 13.55, y: RY }, { x0: 24.4, x1: 26.0, z0: 13.4, z1: 15.35, y: RY }, { x0: 26.0, x1: 32.6, z0: 13.75, z1: 15.35, y0: RY, y1: Y, axis: 'x' });
  solids.push({ box: { x0: 24.4, x1: 30.4, z0: 13.6, z1: 15.4, lo: Y - 0.5, hi: Y + 0.6 } });
  { const n = 19, dx = (32.6 - 26) / n; for (let i = 0; i < n; i++) { const top = RY - (RY - Y) * (i + 0.5) / n; const st = box(dx, top - Y, 1.6, 0xd9b98a); st.position.set(26 + (i + 0.5) * dx, (top + Y) / 2, 14.55); g.add(st); }
    const land = box(1.6, RY - Y, 1.95, 0xd9b98a); land.position.set(25.2, (RY + Y) / 2, 14.375); g.add(land);
    for (let i = 0; i <= 6; i++) { const x = 25 + i * 1.25, top = x < 26 ? RY : RY - (RY - Y) * (x - 26) / 6.6; add(box(0.05, 1.0, 0.05, 0x8a6b4e), x, top + 0.5, 15.3); }
    const hr = box(Math.hypot(6.6, RY - Y), 0.06, 0.06, 0x8a6b4e); hr.position.set(29.3, (RY + Y) / 2 + 1.0, 15.3); hr.rotation.z = -Math.atan2(RY - Y, 6.6); g.add(hr);
    add(textSprite('ROOFS ↑', { size: 0.32 }), 33.2, Y + 1.5, 14.6, -Math.PI / 2); }
  for (const x of [9.25, 14.75, 20.25, 25.75]) add(box(0.36, 0.06, 4.1, 0x9a6b44), x, RY - 0.03, 11.55);
  // Pan del Sol's roof: the sun oven
  const trays = [];
  for (let i = 0; i < 6; i++) { const tx = 15.9 + (i % 3) * 1.05, tz = 10.9 + Math.floor(i / 3) * 0.95; const tr = new THREE.Group();
    const leg = box(0.06, 0.55, 0.06, 0x8a6b4e); leg.position.y = 0.27; tr.add(leg); const top = box(0.9, 0.04, 0.6, 0x6b4a33); top.position.y = 0.58; top.rotation.x = -0.35; tr.add(top);
    for (let k = 0; k < 3; k++) { const lf = spawn('food/loaf', { height: 0.13 }); lf.position.set(-0.28 + k * 0.28, 0.6 + 0.02, 0); lf.rotation.x = -0.35; tr.add(lf); }
    add(tr, tx, RY, tz); trays.push(tr); }
  solids.push({ box: { x0: 15.3, x1: 18.6, z0: 10.5, z1: 12.25, lo: RY - 0.5, hi: RY + 1.5 } }, { box: { x0: 18.65, x1: 19.35, z0: 11.75, z1: 12.45, lo: RY - 0.5, hi: RY + 1.5 } });
  const mirrorMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
  for (let i = 0; i < 3; i++) { const mr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.3, 0.04), mirrorMat); mr.position.set(15.9 + i * 1.05, RY + 0.85, 13.15); mr.rotation.x = 0.35; g.add(mr); add(box(0.05, 0.6, 0.05, 0x8a6b4e), 15.9 + i * 1.05, RY + 0.3, 13.25); }
  solids.push({ box: { x0: 15.3, x1: 18.5, z0: 12.95, z1: 13.4, lo: RY - 0.5, hi: RY + 1.5 } });
  life_roof: {
    const sunny = local('chars/character-female-f', 15.0, 12.6, Math.PI / 2, [
      ['Un\'ora di sole per lato!', 'One hour of sun on each side. Want to turn one?'],
      ['Mamma dice: mai girare il pane quando guarda il gabbiano.', 'Mum says turn it slowly, so the crust browns all over.'],
    ], 'interact-right', { name: 'Sunny (apprentice)', y: RY, height: 1.15 });
    sunny.face = false;
    interact.push({ obj: trays[1], label: 'Turn a loaf', range: 2.4, height: 0.6, photo: 'the sun oven on the bakery roof', act: () => { trays[1].children.slice(2).forEach(l => l.rotation.y += Math.PI); api.fun('Turned the sun bread', 'On the roof of Pan del Sol, Cactus Bay. We turned a loaf to face the sun.'); } });
  }
  // washing over Fruta Fresca
  for (const x of [20.9, 25.1]) { add(box(0.07, 2.1, 0.07, 0x8a6b4e), x, RY + 1.05, 13.25); solids.push({ box: { x0: x - 0.1, x1: x + 0.1, z0: 13.15, z1: 13.35, lo: RY - 0.5, hi: RY + 1.5 } }); }
  add(box(4.2, 0.02, 0.02, 0xfbf8f1), 23, RY + 2.0, 13.25);
  const washing = [];
  [0xe0503f, 0xf2c94c, 0x3d9ea8, 0xfbf8f1, 0xf4a6b7, 0x7fa36b].forEach((c, i) => { const cl = box(0.45, 0.6 + (i % 2) * 0.2, 0.02, c); const hold = new THREE.Group(); cl.position.y = -0.35 - (i % 2) * 0.1; hold.add(cl); add(hold, 21.4 + i * 0.66, RY + 2.0, 13.25); washing.push([hold, i]); });
  life.push(t => washing.forEach(([h, i]) => { h.rotation.x = Math.sin(t * 1.6 + i) * 0.25 + 0.15; }));
  { const rack = box(2.6, 0.05, 0.9, 0x8a6b4e); add(rack, 23, RY + 0.55, 11.6); for (const [x, z] of [[-1.2, -0.4], [1.2, -0.4], [-1.2, 0.4], [1.2, 0.4]]) add(box(0.05, 0.55, 0.05, 0x8a6b4e), 23 + x, RY + 0.27, 11.6 + z);
    for (let k = 0; k < 14; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10), mat(k % 3 ? 0xf28c38 : 0xf2d33a)); add(d, 21.9 + (k % 7) * 0.36, RY + 0.59, 11.35 + Math.floor(k / 7) * 0.45); }
    solids.push({ box: { x0: 21.6, x1: 24.4, z0: 11.1, z1: 12.1, lo: RY - 0.5, hi: RY + 1.5 } }); }
  // a giant cone over Sol & Spoon (you can see it from the train)
  { // a roof sign, not a monument: about the size of a person
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 12), mat(0xd9a45b)); cone.rotation.x = Math.PI; add(cone, 12, RY + 1.5, 12.9);
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 10), mat(0xf4a6b7)); add(s1, 12, RY + 2.22, 12.9);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 10), mat(0x9fd8c8)); add(s2, 12, RY + 2.73, 12.9);
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xc8553d)); add(ch, 12, RY + 3.13, 12.9);
    add(box(0.1, 0.9, 0.1, 0x8a6b4e), 12, RY + 0.45, 12.9); solids.push({ box: { x0: 11.7, x1: 12.3, z0: 12.6, z1: 13.2, lo: RY - 0.5, hi: RY + 1.5 } }); }
  // the gift shop roof: a water tank, and a man who feeds the gulls
  { const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 12), mat(0x7a7f86)); add(tank, 5.2, RY + 1.4, 12.6);
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) add(box(0.07, 0.75, 0.07, 0x5a5f66), 5.2 + x, RY + 0.37, 12.6 + z);
    solids.push({ box: { x0: 4.4, x1: 6.0, z0: 11.8, z1: 13.4, lo: RY - 0.5, hi: RY + 1.5 } }); }
  local('chars/character-male-c', 7.6, 11.0, -Math.PI / 2, [['Pane per i gabbiani. Non per Benny.', 'Bread for the gulls. They wait for me every morning.'], ['Da qui vedo il treno arrivare.', 'From up here I watch the train come in. I always wave. You can wave back, if you like.']], 'interact-right', { name: 'The Gull Feeder', y: RY });
  for (const [x, z, r] of [[6.4, 10.3, 0.5], [6.6, 11.8, 2.2], [8.6, 12.4, 3.6]]) critter(gull(), 'gull-sit', x, RY, z, r);
  // Siesta Hammocks' roof: a parasol and a deckchair
  add(spawn('commercial/detail-parasol-a', { height: 2.4 }), 28.0, RY, 12.6); solids.push({ box: { x0: 27.8, x1: 28.2, z0: 12.4, z1: 12.8, lo: RY - 0.5, hi: RY + 1.5 } });
  add(spawn('furniture/chairRounded', { height: 0.9 }), 29.2, RY, 12.6, Math.PI);

  const museum = buildMuseum({ g, Y, solids, interact, local, life, api, floors, critter, rnd });

  // ---------- Townsfolk walking about ----------
  const N = {
    p0: [-12, 3.6], p1: [-9.8, 3.6], p2: [3.2, 3.6], p3: [11.5, 3.6],
    s0: [-33, 7.6], s1: [-28.5, 7.6, 0], s2: [-23, 7.6, 0], s3: [-17.5, 7.6, 0], s4: [-12, 7.6, 0], s4b: [-9.8, 7.6], s5: [-6.5, 7.6, 0], s6: [0, 7.6],
    s7: [3.2, 7.6], s8: [6.5, 7.6, 0], s9: [12, 7.6, 0], s10: [17.5, 7.6, 0], s11: [23, 7.6, 0], s12: [28.5, 7.6, 0], s13: [33, 7.6],
    e0: [-33, 16], e1: [33, 16], e2: [26, 20],
    b1: [0, 14], b2: [0, 20], b3: [0, 26], b4: [0, 32], b5: [0, 38], b6: [0, 46, 0], q0: [0, 52], q1: [0, 63, 0],
    c1: [-19, 26.2, Math.atan2(8, -6)], c2: [-6, 30], c4: [-28, 30], c5: [-24, 38, Math.atan2(3, -6)], c6: [-14, 40, Math.PI],
    m1: [17, 20], m2: [17, 29, Math.atan2(-6, -5)], m3: [17, 38, 0],
    s14: [38, 7.6], s15: [52, 8.4, 0], s16: [61, 7.6, 0], wg: [37.4, 25.5, Math.PI / 2], r8: [40, 46, 0], r9: [52, 46, 0], r10: [62, 46, 0],
    r0: [-33, 46, 0], r1: [-24, 46, 0], r2: [-14, 46, 0], r3: [-4, 46, 0], r4: [4, 46, 0], r5: [14, 46, 0], r6: [22, 46, 0], r7: [30, 46, 0],
  };
  const E = ['p0-p1', 'p1-p2', 'p2-p3', 'p1-s4b', 'p2-s7',
    's0-s1', 's1-s2', 's2-s3', 's3-s4', 's4-s4b', 's4b-s5', 's5-s6', 's6-s7', 's7-s8', 's8-s9', 's9-s10', 's10-s11', 's11-s12', 's12-s13',
    's0-e0', 'e0-c4', 's13-e1', 'e1-e2', 'e2-m1',
    's6-b1', 'b1-b2', 'b2-b3', 'b3-b4', 'b4-b5', 'b5-b6', 'b6-q0', 'q0-q1',
    'b3-c1', 'c1-c4', 'c1-c2', 'c2-b4', 'c2-c6', 'c4-c5', 'c5-c6', 'c5-r1', 'c6-r2',
    'b2-m1', 'm1-m2', 'm2-m3', 'm3-r6',
    'r0-r1', 'r1-r2', 'r2-r3', 'r3-b6', 'b6-r4', 'r4-r5', 'r5-r6', 'r6-r7', 's13-s14', 's14-s15', 's15-s16', 'e1-wg', 'wg-r8', 'r7-r8', 'r8-r9', 'r9-r10'];
  const CHAT = [
    ['Bweh, calda!', 'Hot today! Perfect for the beach.'],
    ['Gerardo ha mia lettera.', 'Gerald has my letter. It will get there. Gerald always gets there.'],
    ['Spoona! Tutto su spoona!', 'Have you eaten at the Salty Spoon? The mussels are wonderful.'],
    ['Turista! Fotto! No, l\'altro lato.', 'Visitors! Would you take our photo? Thank you!'],
    ['Mio kakto è anatra. Volevo cavallo.', 'The barber shaped my cactus into a duck. Isn\'t he sweet?'],
    ['Pip vince sempre.', 'Pip raced the train again this morning. The driver always toots for him.'],
    ['La ruota, stanotte!', 'Ride the big wheel tonight. From the top, Old Prickly looks like he is waving.'],
    ['Krabbi in fila. Più educati di mio cugino.', 'Have you seen the crabs queueing at the Shell Exchange? So polite.'],
    ['Nevo? Nel museo. È nostra.', 'Go up on the museum roof. You can see the whole bay.'],
    ['Treno lento, vita lenta.', 'Slow train, slow life. Sit down. Have a lemonade.'],
  ];
  const NAMES = ['Paz', 'Tomás', 'Inés', 'Bruno', 'Lupe', 'Rafa', 'Nina', 'Coco', 'Dario', 'Elena', 'Félix', 'Rosa', 'Mateo', 'Alma', 'Benito', 'Vera'];
  const KEYS = ['chars/character-female-b', 'chars/character-female-c', 'chars/character-female-d', 'chars/character-female-e', 'chars/character-female-f',
    'chars/character-male-a', 'chars/character-male-b', 'chars/character-male-c', 'chars/character-male-d', 'chars/character-male-e', 'chars/character-male-f', 'chars/character-male-g'];
  const talk = (w, p) => { const line = CHAT[p.i % CHAT.length]; interact.push({ obj: w.obj, label: `Say hi to ${w.name}`, range: 2.6, height: 1.4, photo: w.name, act: () => { w.hold = 5; api.say(w.name, line[0], line[1]); } }); };
  const crowd = makeCrowd(g, { y: Y, nodes: N, edges: E, rand: rnd, talk,
    people: NAMES.map((name, i) => ({ key: KEYS[(i * 5) % KEYS.length], name, i, chair: { 2: 'chars/wheelchair', 9: 'chars/wheelchair-power', 13: 'chars/wheelchair-deluxe' }[i] })) });
  // two kids racing round the carousel
  const ring = {}, ringE = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ring['k' + i] = [-12 + Math.cos(a) * 5.1, 19 + Math.sin(a) * 5.1]; ringE.push(`k${i}-k${(i + 1) % 10}`); }
  const kids = makeCrowd(g, { y: Y, nodes: ring, edges: ringE, rand: rnd,
    people: [{ key: 'chars/character-female-e', height: 1.1, run: true, at: 'k0', name: 'kid' }, { key: 'chars/character-male-f', height: 1.05, run: true, at: 'k5', name: 'kid' }] });
  kids.walkers.forEach(w => { w.pause = 0; w.speed = 2.0; });
  const camLocal = new THREE.Vector3();

  root.add(g);
  root.updateMatrixWorld(true);

  // Blocking boxes in track space (root is at x=0 while building)
  const blocks = solids.map(o => {
    if (o.box) return { x0: o.box.x0 + STATION_X, x1: o.box.x1 + STATION_X, z0: o.box.z0, z1: o.box.z1, lo: o.box.lo, hi: o.box.hi };
    const b = new THREE.Box3().setFromObject(o);
    return { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z };
  });
  // walkable rectangles (track space)
  const S = STATION_X;
  const walk = [
    { x0: S - 34.5, x1: S + 34.5, z0: 1.9, z1: SLAB_Z1 },
    { x0: S + PIER.x0 + 0.3, x1: S + PIER.x1 - 0.3, z0: SLAB_Z1 - 1, z1: PIER.z1 + 0.5 },
    { x0: S + DECK.x0 + 0.3, x1: S + DECK.x1 - 0.3, z0: DECK.z0, z1: DECK.z1 - 0.3 },
    // the east wing (round the museum)
    { x0: S + 34.5, x1: S + 66.5, z0: 1.9, z1: 12 }, { x0: S + 34.5, x1: S + 40, z0: 12, z1: SLAB_Z1 }, { x0: S + 64, x1: S + 66.5, z0: 12, z1: SLAB_Z1 }, { x0: S + 40, x1: S + 64, z0: 40, z1: SLAB_Z1 },
    ...floors.map(f => ({ ...f, x0: f.x0 + S, x1: f.x1 + S })),
  ];

  // merge everything that never moves into a few big meshes (src/bake.js): thousands of draw calls → hundreds.
  // The town is run for a while to see what moves; the fake camera visits the grotto so the Bay Monster's lids count as moving.
  let baked;
  {
    const near = new THREE.Vector3(52, Y - 4.1, 63), far = new THREE.Vector3(0, Y + 1.6, 30);
    baked = bakeStatic(g, {
      keep: [...interact.map(i => i.obj), ...npcs.map(n => n.obj), rescue],
      simulate: (t, dt) => { const c = (t | 0) % 4 < 2 ? near : far; for (const f of spinners) f(t, dt); for (const f of life) f(t, dt); bakeSmoke(t); museum.update(dt, c); },
    });
  }

  return {
    group: g, interact, npcs, blocks, walk, drawClock,
    showRescue() { rescue.visible = true; driver.obj.visible = true; },
    tick(t, dt, cam) {
      for (const f of spinners) f(t, dt);
      for (const f of life) f(t, dt);
      bakeSmoke(t);
      if (cam) { camLocal.copy(cam); g.worldToLocal(camLocal); baked.cull(camLocal); tents.update(camLocal); street.update(); }
      crowd.update(dt, cam ? camLocal : null);
      kids.update(dt, null);
      museum.update(dt, cam ? camLocal : null);
    },
  };
}
