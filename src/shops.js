// Station Street, Cactus Bay: ten little shops facing the platform. Each one is walk-in: you step in off the street,
// the counter and the keeper are at the back, and every wall has something on it. The left-hand row has a flat
// upstairs with a balcony and somebody living in it; the right-hand row has the rooftop walk (station.js).
// Shop space: opens toward -z, front edge z=0, back wall z=d, floor y=0.
import * as THREE from 'three';
import { spawn } from './assets.js';
import { textSprite } from './world.js';
import { box, mat, lineUp, beachBall, bucket, flamingo, kite, topiaryDuck, hammock, bunting, smoke, cat, parrot, gull, critterTick } from './life.js';

export const SHOP_KEYS = [ // every model this file spawns
  'chars/character-female-b', 'chars/character-female-c', 'chars/character-female-d', 'chars/character-female-e', 'chars/character-male-a',
  'chars/character-male-b', 'chars/character-male-c', 'chars/character-male-d', 'chars/character-male-f', 'chars/character-male-g', 'food/apple',
  'food/banana', 'food/bottle-oil', 'food/bread', 'food/cake-birthday', 'food/cherries', 'food/coconut', 'food/cookie', 'food/croissant', 'food/cup',
  'food/cupcake', 'food/donut-sprinkles', 'food/grapes', 'food/ice-cream-cne', 'food/lemon', 'food/lemon-half', 'food/loaf', 'food/loaf-baguette',
  'food/loaf-round', 'food/lollypop', 'food/muffin', 'food/mussel', 'food/mussel-open', 'food/orange', 'food/pear', 'food/pineapple', 'food/popsicle',
  'food/rollingPin', 'food/strawberry', 'food/sundae', 'food/watermelon', 'furniture/bathroomMirror', 'furniture/bathroomSink', 'furniture/bear',
  'furniture/cardboardBoxClosed', 'furniture/cardboardBoxOpen', 'furniture/ceilingFan', 'furniture/chairRounded', 'furniture/kitchenBlender',
  'furniture/loungeChairRelax', 'furniture/pillow', 'furniture/pillowLong', 'furniture/pottedPlant', 'furniture/stoolBar', 'holiday/bench-short',
  'holiday/rocks-small', 'holiday/snowman', 'nature/cactus_short', 'nature/cactus_tall', 'nature/crop_carrot', 'nature/crop_turnip',
  'nature/flower_purpleA', 'nature/flower_redA', 'nature/flower_yellowA', 'nature/statue_head', 'pirate/bottle', 'pirate/crate', 'pirate/tool-paddle',
];

const posterTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const plane = (w, h, tex) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
const glassM = new THREE.MeshLambertMaterial({ color: 0xcfeff5, transparent: true, opacity: 0.25, depthWrite: false });
const glowM = c => new THREE.MeshBasicMaterial({ color: c });

// a walk-in shop. Returns where things go.
function walkIn({ name, w = 5, d = 4, h = 3.4, wall, trim, stripe = 0xfbf8f1, inner, floor = 0xcdb48a, upstairs = false, hang }) {
  const g = new THREE.Group();
  const P = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const rod = (x, y0, z0, y1, z1, c = 0x2b2420) => { const r = box(0.035, 0.035, Math.hypot(y1 - y0, z1 - z0), c); r.rotation.x = Math.atan2(y1 - y0, z0 - z1); return P(r, x, (y0 + y1) / 2, (z0 + z1) / 2); };
  const innerC = inner ?? new THREE.Color(wall).lerp(new THREE.Color(0xfbf3e4), 0.55).getHex();
  P(box(w, 0.06, d, floor), 0, 0.03, d / 2);
  P(box(w, h, 0.3, wall), 0, h / 2, d - 0.15);
  P(box(w - 0.62, h - 0.9, 0.02, innerC), 0, (h - 0.9) / 2, d - 0.31);
  for (const s of [-1, 1]) {
    P(box(0.3, h, d, wall), s * (w / 2 - 0.15), h / 2, d / 2);
    P(box(0.02, h - 0.9, d - 0.6, innerC), s * (w / 2 - 0.31), (h - 0.9) / 2, d / 2);
    P(box(0.5, h, 0.42, wall), s * (w / 2 - 0.25), h / 2, 0.21);
  }
  P(box(w, 0.9, 0.42, wall), 0, h - 0.45, 0.21);
  // grounding: a darker painted base band round the outside, and a stone sill across the opening
  const baseC = new THREE.Color(wall).multiplyScalar(0.72).getHex();
  for (const s of [-1, 1]) { P(box(0.54, 0.5, 0.46, baseC), s * (w / 2 - 0.25), 0.25, 0.21); P(box(0.04, 0.5, d, baseC), s * (w / 2 + 0.01), 0.25, d / 2); }
  P(box(w - 0.9, 0.05, 0.34, 0xe6dcc6), 0, 0.025, 0.05);
  P(box(w + 0.04, 0.12, 0.46, trim), 0, h - 0.95, 0.21);
  P(box(w - 0.6, 0.05, d - 0.6, innerC), 0, h - 0.92, d / 2); // ceiling
  const roofY = h;
  P(box(w + 0.2, 0.25, d + 0.2, new THREE.Color(wall).multiplyScalar(0.85).getHex()), 0, h + 0.12, d / 2);
  // awning
  const N = Math.max(6, Math.round(w / 0.45)), sw = (w - 0.3) / N;
  for (let i = 0; i < N; i++) {
    const c = i % 2 ? stripe : trim, x = -w / 2 + 0.15 + sw * (i + 0.5);
    const a = box(sw, 0.04, 1.3, c); a.rotation.x = -0.38; P(a, x, h - 1.25, -0.58);
    P(box(sw, 0.28, 0.03, c), x, h - 1.62, -1.18);
  }
  for (const s of [-1, 1]) { // iron arms holding the awning out from the wall
    const ax = s * (w / 2 - 0.35); rod(ax, h - 1.9, 0.0, h - 1.5, -1.15);
    P(box(0.12, 0.12, 0.05, 0x2b2420), ax, h - 1.9, 0.0);
  }
  // counter at the back, shelves behind it
  const counterZ = d - 1.55;
  P(box(w - 1.3, 0.8, 0.6, trim), 0, 0.4, counterZ);
  P(box(w - 1.15, 0.06, 0.72, 0xf3ead8), 0, 0.83, counterZ);
  for (const y of [1.3, 2.1]) P(box(w - 1.0, 0.06, 0.5, 0x8a6b4e), 0, y, d - 0.58);
  for (const s of [-1, 1]) P(box(0.06, 1.2, 0.5, 0x8a6b4e), s * (w / 2 - 0.55), 1.7, d - 0.58);
  // a bulb on a cord
  P(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 3), mat(0x2b2420)), 0, h - 1.2, 1.3);
  P(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glowM(0xffe7a8)), 0, h - 1.52, 1.3);
  // sign over the opening + a hanging sign on a bracket, seen along the street
  const sign = textSprite(name, { size: 0.62, bg: '#fbf8f1' });
  const sw0 = sign.geometry.parameters.width; if (sw0 > w - 0.4) sign.scale.setScalar((w - 0.4) / sw0);
  P(sign, 0, h - 0.45, -0.02, Math.PI);
  if (hang) {
    P(box(0.05, 0.05, 0.9, 0x2b2420), w / 2 - 0.3, h - 0.2, -0.45);
    const hs = textSprite(hang, { size: 0.36, bg: '#' + new THREE.Color(trim).getHexString(), fg: '#fbf8f1' }); const back = hs.clone();
    const hg = new THREE.Group(); hs.position.x = 0.005; hs.rotation.y = Math.PI / 2; back.position.x = -0.005; back.rotation.y = -Math.PI / 2; hg.add(hs, back);
    hg.position.set(w / 2 - 0.3, h - 0.55, -0.75); g.add(hg); g.userData.hang = hg;
    P(box(0.14, 0.3, 0.04, 0x2b2420), w / 2 - 0.3, h - 0.3, -0.02);
    rod(w / 2 - 0.3, h - 0.45, 0.0, h - 0.2, -0.55);
    const half = Math.min(0.35, hs.geometry.parameters.width / 2 - 0.05), top = h - 0.55 + hs.geometry.parameters.height / 2;
    for (const dz of [-half, half]) P(box(0.015, h - 0.2 - top, 0.015, 0x2b2420), w / 2 - 0.3, (h - 0.2 + top) / 2, -0.75 + dz);
  }
  let top = h + 0.25;
  if (upstairs) { // a flat upstairs: windows with shutters, a balcony, a roof with bumps
    const uh = 2.6, y0 = h + 0.25, upC = new THREE.Color(wall).lerp(new THREE.Color(0xfbf3e4), 0.18).getHex();
    P(box(w, uh, d - 0.4, upC), 0, y0 + uh / 2, d / 2 + 0.2);
    for (const x of [-1.45, 1.45]) {
      P(box(0.75, 1.0, 0.04, 0x3c5a73), x, y0 + 1.35, 0.38);
      P(box(0.85, 0.08, 0.15, trim), x, y0 + 0.82, 0.32);
      for (const s of [-1, 1]) { const sh = box(0.36, 1.05, 0.05, trim); P(sh, x + s * 0.58, y0 + 1.35, 0.36, s * 0.25); }
      const box2 = box(0.8, 0.18, 0.2, 0x8a6b4e); P(box2, x, y0 + 0.92, 0.25);
      for (let k = 0; k < 4; k++) P(spawn(['nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA', 'nature/flower_redA'][k], { height: 0.22 }), x - 0.3 + k * 0.2, y0 + 1.0, 0.25);
    }
    P(box(1.05, 2.05, 0.04, 0x5a3b22), 0, y0 + 1.025, 0.38); P(box(1.25, 0.1, 0.1, trim), 0, y0 + 2.1, 0.36);
    P(box(w - 1.0, 0.12, 1.0, 0x9a6b44), 0, y0 + 0.05, -0.1); // balcony, deep enough to stand on
    for (let k = 0; k <= 6; k++) P(box(0.055, 0.9, 0.055, 0x2b2420), -1.5 + k * 0.5, y0 + 0.55, -0.56);
    for (const s of [-1, 1]) P(box(0.055, 0.9, 0.9, 0x2b2420), s * 1.5, y0 + 0.55, -0.12);
    P(box(3.15, 0.08, 0.08, 0x2b2420), 0, y0 + 1.0, -0.56); P(box(3.15, 0.05, 0.05, 0x2b2420), 0, y0 + 0.2, -0.56);
    for (const s of [-1, 1]) P(box(0.08, 0.08, 0.9, 0x2b2420), s * 1.5, y0 + 1.0, -0.12);
    P(box(w + 0.2, 0.22, d + 0.0, new THREE.Color(wall).multiplyScalar(0.85).getHex()), 0, y0 + uh + 0.11, d / 2 + 0.2);
    for (const s of [-1, 1]) { const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10, 1, false, 0, Math.PI), mat(wall)); bump.rotation.x = Math.PI / 2; bump.rotation.z = Math.PI / 2; P(bump, s * (w / 2 - 0.8), y0 + uh + 0.3, 0.45); }
    top = y0 + uh + 0.22;
  } else {
    for (const s of [-1, 1]) { const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10, 1, false, 0, Math.PI), mat(wall)); bump.rotation.x = Math.PI / 2; bump.rotation.z = Math.PI / 2; P(bump, s * (w / 2 - 0.8), h + 0.25, 0.05); }
  }
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 0.9) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 6), mat(0x7a4a30)); v.rotation.x = Math.PI / 2; P(v, x, h + 0.12, -0.3); }
  return { group: g, w, d, h, top, roofY, counterY: 0.86, counterZ, shelfY: [1.33, 2.13], shelfZ: d - 0.58, keeperZ: d - 0.85, wallX: w / 2 - 0.33, balconyY: h + 0.3 };
}

export function buildShops({ g, add, Y, ST_Z, solids, interact, local, api, life, critter, rnd }) {
  const at = (s, o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; s.group.add(o); return o; };
  const sp = (k, h) => spawn(k, { height: h });
  const say = (who, t) => api.say(who, null, t);
  // solid in shop space (converted to station space)
  const solidIn = (s, x0, x1, z0, z1, lo = Y - 0.5, hi = Y + 1.5) => solids.push({ box: { x0: s.x + x0, x1: s.x + x1, z0: ST_Z + z0, z1: ST_Z + z1, lo, hi } });
  const anchor = (s, x, y, z) => { const o = new THREE.Object3D(); at(s, o, x, y, z); return o; };
  const sideThing = (s, side, o, y, z) => at(s, o, side * (s.wallX - 0.02), y, z, -side * Math.PI / 2); // on a side wall, facing in
  const posterOn = (s, side, z, y, w, h, draw) => sideThing(s, side, plane(w, h, posterTex(Math.round(w * 200), Math.round(h * 200), draw)), y, z);
  const shopAt = (x, def, keeper) => {
    const s = walkIn(def); s.x = x; add(s.group, x, Y, ST_Z);
    // walls, pillars, counter: you can walk in the front, not through the walls or behind the counter
    for (const sd of [-1, 1]) { solidIn(s, sd > 0 ? s.w / 2 - 0.31 : -s.w / 2, sd > 0 ? s.w / 2 : -s.w / 2 + 0.31, 0, s.d); solidIn(s, sd > 0 ? s.w / 2 - 0.5 : -s.w / 2, sd > 0 ? s.w / 2 : -s.w / 2 + 0.5, 0, 0.42); }
    solidIn(s, -s.w / 2, s.w / 2, s.counterZ - 0.32, s.d);
    if (keeper) s.keeper = local(keeper.key, x + (keeper.dx ?? 0), ST_Z + s.keeperZ, Math.PI, keeper.lines, keeper.anim ?? 'idle', { name: keeper.name, ...keeper.extra });
    return s;
  };
  const balconyFolk = (s, key, dx, lines, name, anim = 'idle', h = 1.6) => local(key, s.x + dx, ST_Z - 0.3, Math.PI, lines, anim, { name, y: Y + s.balconyY, height: h });
  const fan = (s, z = 1.3) => { const f = spawn('furniture/ceilingFan', { width: 1.1 }); at(s, f, 0.0, s.h - 1.05, z); life.push((t, dt) => { f.rotation.y += dt * 2.2; }); return f; };
  const rug = (s, c, z = 1.1) => at(s, box(s.w - 1.6, 0.015, 1.5, c), 0, 0.07, z);
  const chalk = (lines, w = 0.8, h = 0.6) => plane(w, h, posterTex(Math.round(w * 220), Math.round(h * 220), (c, W, H) => { c.fillStyle = '#2f3b33'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8a6b4e'; c.lineWidth = 10; c.strokeRect(0, 0, W, H); c.fillStyle = '#f6efe1'; c.font = `bold ${Math.round(H / (lines.length + 1.6))}px Trebuchet MS`; lines.forEach((l, i) => c.fillText(l, 14, (i + 1.2) * H / (lines.length + 0.9))); }));
  const aFrame = (s, lines, x, z = -1.0) => { const f = chalk(lines, 0.6, 0.75); const fg = new THREE.Group(); f.position.set(0, 0.55, -0.02); f.rotation.set(-0.2, Math.PI, 0); fg.add(f); const b = box(0.62, 0.8, 0.05, 0x8a6b4e); b.position.set(0, 0.4, 0.12); b.rotation.x = 0.2; fg.add(b); at(s, fg, x, 0, z); return fg; };
  const jar = (r, h, inside) => { const j = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12, 1, true), glassM); gl.position.y = h / 2; j.add(gl); const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.03, 12), mat(0xc9a03a)); lid.position.y = h; j.add(lid); inside?.(j); return j; };

  // =================================================================== LEFT ROW (with flats upstairs)
  // ---- Big Wheel Tickets
  const tix = shopAt(-6.5, { name: 'BIG WHEEL TICKETS', wall: 0xc8553d, trim: 0x8c2f22, stripe: 0xf2c94c, upstairs: true, hang: 'TICKETS' },
    { key: 'chars/character-female-e', name: 'Granny Vee', lines: [
      ['Uno biglietto?', 'One for you? The wheel is lovely at sunset. You can see right across the bay.'],
      ['Dalla cima, vedi tutto. Anche Pricklo.', 'From the top you can see the whole bay. And Old Prickly. Go at sunset.'],
      ['Mia sorella fa la maglia per la ruota.', 'My sister upstairs is knitting the wheel a scarf. She is very proud of it.'],
    ] });
  lineUp(tix, [['food/lollypop', 0.4], ['food/popsicle', 0.35], ['food/lollypop', 0.4], ['food/popsicle', 0.35], ['food/lollypop', 0.4]], tix.shelfY[0], tix.shelfZ);
  lineUp(tix, [['furniture/bear', 0.3], ['furniture/bear', 0.26], ['furniture/bear', 0.3]], tix.shelfY[1], tix.shelfZ, 2.4);
  at(tix, textSprite('PRIZES', { size: 0.22 }), 0, 2.78, tix.shelfZ + 0.22, Math.PI);
  [['THE BIG WHEEL', '(sunset rides)', '#c8553d'], ['REINDEER RIDE', '(all ages)', '#2f8f8a'], ['STRENGTH', '(ring the bell)', '#e0b040']].forEach(([a, b, col], i) =>
    posterOn(tix, -1, 0.65 + i * 0.75, 1.75, 0.6, 0.82, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = '#fbf3e4'; c.font = 'bold 17px Trebuchet MS'; c.fillText(a, 8, 26); c.font = '14px Trebuchet MS'; c.fillText(b, 8, 46); c.strokeStyle = '#fbf3e4'; c.lineWidth = 4; c.beginPath(); c.arc(W / 2, H * 0.66, 34, 0, 7); c.stroke(); for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(W / 2, H * 0.66); c.lineTo(W / 2 + Math.cos(k) * 34, H * 0.66 + Math.sin(k) * 34); c.stroke(); } }));
  for (let k = 0; k < 5; k++) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 12), mat([0xc8553d, 0xf2c94c, 0x2f8f8a][k % 3])); roll.rotation.z = Math.PI / 2; sideThing(tix, 1, roll, 1.1 + (k % 3) * 0.35, 0.7 + Math.floor(k / 3) * 0.6 + (k % 3) * 0.12); }
  { const mini = new THREE.Group(); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 4, 16), mat(0xfbf3e4)); rim.position.y = 0.24; mini.add(rim); for (const s of [-1, 1]) { const l = box(0.02, 0.26, 0.02, 0xc8553d); l.position.set(s * 0.08, 0.12, 0); l.rotation.z = s * 0.3; mini.add(l); }
    at(tix, mini, -1.4, tix.counterY, tix.counterZ - 0.1); life.push(t => { rim.rotation.z = -t * 0.5; }); }
  at(tix, jar(0.12, 0.3, j => { for (let k = 0; k < 4; k++) { const l = sp('food/lollypop', 0.25); l.position.set(-0.04 + (k % 2) * 0.08, 0.05, (k > 1 ? 0.04 : -0.04)); j.add(l); } }), 1.3, tix.counterY, tix.counterZ);
  at(tix, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6, 0, 7, 0, Math.PI / 2), mat(0xc9a03a)), 0.6, tix.counterY, tix.counterZ - 0.15);
  critter(cat(0xd9d4cc), 'cat', -6.5 + 0.2, Y + tix.counterY, ST_Z + tix.counterZ + 0.1, Math.PI);
  rug(tix, 0x8c2f22);
  for (const x of [-1.2, 1.2]) { at(tix, box(0.08, 0.9, 0.08, 0xc9a03a), x, 0, -1.3); at(tix, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xc9a03a)), x, 0.92, -1.3); }
  at(tix, box(2.4, 0.05, 0.05, 0x8c2f22), 0, 0.8, -1.3);
  balconyFolk(tix, 'chars/character-female-c', -0.9, [['Una sciarpa per la ruota. Quasi finita.', 'A cosy for the big wheel. Nearly done. Eleven more gondolas.'], ['Il pappagallo dice tutto quello che dico.', 'This is Rico. He says good morning all day long.']], 'Aunt Wilma', 'interact-right');
  { const cage = new THREE.Group(); for (let k = 0; k < 8; k++) { const bar = box(0.015, 0.5, 0.015, 0xc9a03a); bar.position.set(Math.cos(k / 8 * 6.28) * 0.18, 0.25, Math.sin(k / 8 * 6.28) * 0.18); cage.add(bar); } const lid = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.18, 8), mat(0xc9a03a)); lid.position.y = 0.58; cage.add(lid); at(tix, cage, 1.1, tix.balconyY, -0.25); critter(parrot(), 'parrot', -6.5 + 1.1, Y + tix.balconyY + 0.05, ST_Z - 0.25, Math.PI); }
  // a bracket of string between the flats: washing
  // ---- Snorkel & Sunscreen
  const snork = shopAt(-12, { name: 'SNORKEL & SUNSCREEN', wall: 0x5fb0b7, trim: 0x2f6f78, upstairs: true, hang: 'SNORKELS' },
    { key: 'chars/character-male-a', name: 'Teo', lines: [
      ['Hmf. Snorkla. Kitto. Hmf.', 'Snorkels, kites, buckets. Have a look round.'],
      ['…Kitto? Vento bueno oggi! Vieni, ti mostro!', '…You want a kite? The wind is really good today. Come, I will show you!'],
      ['Il mostro? No. Ho nuotato lì. Niente. …Forse un po\'.', 'Best snorkelling is off the end of the pier. The water is so clear.'],
    ] });
  lineUp(snork, [() => bucket(0x3d9ea8), () => beachBall(0.16), () => bucket(0xf2c94c), () => beachBall(0.16)], snork.shelfY[0], snork.shelfZ);
  lineUp(snork, [['food/bottle-oil', 0.2], ['food/bottle-oil', 0.2], ['food/bottle-oil', 0.2], ['food/bottle-oil', 0.2], ['food/bottle-oil', 0.2]], snork.counterY, snork.counterZ, 2.4);
  at(snork, textSprite('SUNSCREEN', { size: 0.16 }), -1.35, snork.counterY + 0.42, snork.counterZ - 0.37, Math.PI);
  const mask = c => { const m = new THREE.Group(); m.add(box(0.32, 0.18, 0.08, c)); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.12), glowM(0xbfe3f2)); gl.position.z = 0.045; m.add(gl); const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), mat(0xf2c94c)); tube.position.set(0.18, 0.2, 0); m.add(tube); return m; };
  [0xe0503f, 0x2f6f78, 0xf2c94c, 0x8e7cc3].forEach((c, k) => sideThing(snork, -1, mask(c), 1.3 + (k % 2) * 0.45, 0.7 + Math.floor(k / 2) * 0.8));
  [0xf2c94c, 0xe0503f, 0x3d9ea8].forEach((c, k) => { const fl = new THREE.Group(); for (const s of [-1, 1]) { const f = box(0.16, 0.5, 0.03, c); f.position.x = s * 0.1; fl.add(f); } sideThing(snork, 1, fl, 1.5, 0.6 + k * 0.6); });
  { const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.5, 4, 10), mat(0xf28c38)); board.scale.z = 0.18; board.rotation.z = 0.12; at(snork, board, -1.85, 1.05, 2.0); }
  const fl = flamingo(); fl.scale.setScalar(0.9); at(snork, fl, 1.4, 0.06, 1.7, -0.6); solidIn(snork, 0.9, 1.9, 1.3, 2.1);
  fan(snork);
  [[-0.8, 0xe0503f, 0xf2c94c], [0.8, 0x3d9ea8, 0xfbf8f1]].forEach(([x, a, b]) => { const k = kite(a, b); k.scale.setScalar(0.3); at(snork, k, x, snork.h - 1.4, 0.7); });
  for (let k = 0; k < 3; k++) { const bb = beachBall(0.18); at(snork, bb, -0.5 + k * 0.5, snork.h - 1.55 - (k % 2) * 0.1, 2.0); }
  rug(snork, 0x3d9ea8);
  balconyFolk(snork, 'chars/character-male-f', 0.9, [['Shh. Prendo il sole.', 'Shh, sunbathing. Teo downstairs is my little brother.']], 'Nico (Teo\'s brother)', 'sit', 1.25).face = false;
  for (const [k, c] of [[0, 0xe0503f], [1, 0xf2c94c], [2, 0x3d9ea8]]) at(snork, box(0.45, 0.6, 0.02, c), -1.3 + k * 0.5, snork.balconyY + 0.55, -0.36);
  { const b2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.3, 4, 10), mat(0x3d9ea8)); b2.scale.z = 0.18; at(snork, b2, -2.0, snork.balconyY + 0.9, -0.1); b2.rotation.z = -0.2; }

  // ---- The Cactus Barber
  const barber = shopAt(-17.5, { name: 'THE CACTUS BARBER', wall: 0x9dbf8e, trim: 0x4f7a43, upstairs: true, hang: 'SNIP' },
    { key: 'chars/character-male-f', name: 'Señor Espina', dx: -0.9, lines: [
      ['Snip! Kakto anatra. Kakto cavallo. Kakto… teiera!', 'I can make your cactus a duck. A horse. A teapot!'],
            ['Quello sulla sedia? Cliente fisso. Non parla.', 'The one in the chair? A regular. He never says what he wants. I give him the usual.'],
    ] });
  { const ch = spawn('furniture/chairRounded', { height: 1.1 }); at(barber, ch, -0.6, 0.06, 1.35, Math.PI); solidIn(barber, -1.05, -0.15, 0.95, 1.8);
    const cust = sp('nature/cactus_short', 0.75); at(barber, cust, -0.6, 0.52, 1.4); const cape = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 10), mat(0xfbf8f1)); at(barber, cape, -0.6, 0.72, 1.4);
    const scis = new THREE.Group(); for (const s of [-1, 1]) { const b = box(0.02, 0.01, 0.16, 0xc9ccd1); b.rotation.y = s * 0.3; scis.add(b); } at(barber, scis, -0.2, 1.3, 1.35); life.push(t => { scis.children[0].rotation.y = 0.3 + Math.abs(Math.sin(t * 4)) * 0.3; scis.position.y = 1.3 + Math.sin(t * 1.2) * 0.05; }); }
  sideThing(barber, -1, spawn('furniture/bathroomMirror', { height: 0.8 }), 1.4, 1.35);
  sideThing(barber, -1, spawn('furniture/bathroomSink', { height: 0.85 }), 0, 2.15); solidIn(barber, -2.2, -1.6, 1.85, 2.45);
  { const bench = spawn('holiday/bench-short', { width: 1.2 }); at(barber, bench, 1.75, 0, 1.2, -Math.PI / 2); solidIn(barber, 1.5, 2.2, 0.6, 1.8);
    const waiting = sp('nature/cactus_short', 0.6); at(barber, waiting, 1.8, 0.45, 1.0); const mag = box(0.22, 0.28, 0.02, 0xe0503f); at(barber, mag, 1.62, 0.8, 1.0, -Math.PI / 2 + 0.3);
    at(barber, textSprite('NEXT!', { size: 0.18 }), 1.6, 1.25, 1.55, -Math.PI / 2); }
  const topi = (kind) => { const t = new THREE.Group(), c = 0x5f9e4a; const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.12, 8), mat(0xc8553d)); pot.position.y = 0.06; t.add(pot);
    const ball = (r, x, y, z, sx = 1, sy = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, 1); t.add(m); };
    if (kind === 'horse') { ball(0.1, 0, 0.24, 0, 1.4); ball(0.06, 0.12, 0.34, 0); ball(0.03, -0.14, 0.27, 0, 1, 2); } else if (kind === 'teapot') { ball(0.1, 0, 0.24, 0); const sp2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 6), mat(c)); sp2.position.set(0.12, 0.26, 0); sp2.rotation.z = -0.8; t.add(sp2); ball(0.03, 0, 0.36, 0); } else { ball(0.09, 0, 0.22, 0, 1.3, 0.8); ball(0.06, 0.1, 0.32, 0); }
    return t; };
  lineUp(barber, [() => topi('horse'), () => topi('teapot'), () => topi('duck'), () => topi('horse')], barber.shelfY[0], barber.shelfZ);
  lineUp(barber, [['furniture/pottedPlant', 0.4], ['nature/cactus_short', 0.35], ['furniture/pottedPlant', 0.4]], barber.shelfY[1], barber.shelfZ, 2.4);
  { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 12), new THREE.MeshLambertMaterial({ map: posterTex(64, 128, (c) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#c8553d', '#fbf8f1', '#5f9e4a', '#fbf8f1'][k % 4]; c.save(); c.translate(0, k * 16); c.transform(1, 0.4, 0, 1, 0, 0); c.fillRect(-20, 0, 120, 16); c.restore(); } }) }));
    at(barber, pole, barber.w / 2 - 0.25, 1.7, -0.3); life.push((t, dt) => { pole.rotation.y += dt * 1.5; }); }
  { const duck = topiaryDuck(); at(barber, duck, -2.0, 0, -0.55, -0.3); at(barber, sp('nature/cactus_tall', 1.4), 2.0, 0, -0.6); }
  aFrame(barber, ['TODAY:', 'HORSES', '& DUCKS'], 1.3, -1.2);
  balconyFolk(barber, 'chars/character-male-d', 0, [['Sto imparando. Ho fatto un cubo.', 'I am learning. I made a cube today. Tomorrow, a cat.']], 'Lucho (apprentice)', 'interact-right');
  for (const [x, k] of [[-1.2, 'horse'], [1.2, 'teapot']]) { const t = topi(k); t.scale.setScalar(2); at(barber, t, x, barber.balconyY, -0.15); }

  // ---- The Shell Exchange
  const shells = shopAt(-23, { name: 'SHELL EXCHANGE', wall: 0xf0a27a, trim: 0xb5532f, upstairs: true, hang: 'SHELLS' },
    { key: 'chars/character-male-d', name: 'Mr Crane', lines: [
      ['Concha. Pesa. Pesa ancora. Bueno.', 'Shells for postcards. Every shell is weighed twice, to be fair.'],
      ['Krabbi primo. Krabbi sempre primo.', 'The crabs were here first. The crabs are always here first.'],
      ['Tasso di oggi: una conchiglia, tre cartoline. Domani? Chi sa.', 'Today one conch buys three postcards. Fair and square.'],
    ] });
  lineUp(shells, [['food/mussel-open', 0.08], ['food/mussel', 0.1], ['food/mussel-open', 0.08], ['food/mussel-open', 0.08], ['food/mussel', 0.1]], shells.counterY, shells.counterZ);
  lineUp(shells, [['pirate/bottle', 0.4], ['food/mussel-open', 0.1], ['pirate/bottle', 0.4], ['food/mussel-open', 0.1], ['pirate/bottle', 0.4]], shells.shelfY[0], shells.shelfZ);
  { const sc = new THREE.Group(); sc.add(box(0.06, 0.5, 0.06, 0x8a6b4e)); sc.children[0].position.y = 0.25;
    for (const x of [-0.25, 0.25]) { const p = box(0.3, 0.03, 0.3, 0xe0b040); p.position.set(x, 0.42, 0); sc.add(p); }
    const bar = box(0.6, 0.03, 0.03, 0x8a6b4e); bar.position.y = 0.5; sc.add(bar); at(shells, sc, 1.3, shells.counterY, shells.counterZ); life.push(t => { sc.rotation.z = Math.sin(t * 0.8) * 0.05; }); }
  for (const sd of [-1, 1]) { const cs = new THREE.Group(); const base = box(0.5, 0.8, 1.5, 0x8a6b4e); base.position.y = 0.4; cs.add(base); const gl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.35, 1.48), glassM); gl.position.y = 0.98; cs.add(gl);
    for (let k = 0; k < 6; k++) { const m = sp(k % 2 ? 'food/mussel-open' : 'food/mussel', 0.1); m.position.set(-0.1 + (k % 2) * 0.2, 0.82, -0.55 + k * 0.22); m.rotation.y = k; cs.add(m); }
    at(shells, cs, sd * (shells.wallX - 0.28), 0, 1.25); solidIn(shells, sd > 0 ? 1.6 : -2.2, sd > 0 ? 2.2 : -1.6, 0.45, 2.05); }
  posterOn(shells, -1, 1.25, 1.85, 1.0, 0.5, (c, W, H) => { c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, W, H); c.fillStyle = '#b5532f'; c.font = 'bold 20px Trebuchet MS'; c.fillText("TODAY'S RATES", 12, 26); c.fillStyle = '#2b2420'; c.font = '15px Trebuchet MS'; ['1 conch = 3 postcards', '2 cockles = 1 conch', '1 shell = 3 postcards'].forEach((l, i) => c.fillText(l, 12, 50 + i * 20)); });
  { const ab = new THREE.Group(); ab.add(box(0.4, 0.02, 0.25, 0x6b4a33)); for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), mat([0xe0503f, 0xf2c94c, 0x3d9ea8, 0xfbf8f1][r])); b.position.set(-0.15 + k * 0.05 + (r % 2) * 0.04, 0.03, -0.09 + r * 0.06); ab.add(b); } at(shells, ab, -1.1, shells.counterY + 0.02, shells.counterZ, 0.2); }
  { const net = new THREE.Group(); for (let k = 0; k < 7; k++) { const l = box(1.6, 0.01, 0.01, 0x8a6b4e); l.position.z = -0.6 + k * 0.2; net.add(l); const l2 = box(0.01, 0.01, 1.3, 0x8a6b4e); l2.position.x = -0.75 + k * 0.25; net.add(l2); }
    for (let k = 0; k < 5; k++) { const star = new THREE.Group(); for (let a = 0; a < 5; a++) { const arm = box(0.03, 0.02, 0.12, 0xf28c38); arm.position.set(Math.sin(a * 1.256) * 0.05, 0, Math.cos(a * 1.256) * 0.05); arm.rotation.y = a * 1.256; star.add(arm); } star.position.set(-0.6 + k * 0.3, -0.03, -0.4 + (k % 3) * 0.3); net.add(star); }
    at(shells, net, 0, shells.h - 1.0, 1.4); net.rotation.x = 0.08; }
  { const big = sp('food/mussel-open', 0.9); at(shells, big, 0, shells.top, 1.2); big.rotation.x = -0.5; }
  rug(shells, 0xb5532f);
  shells.anchor = anchor(shells, 1.3, 1.3, shells.counterZ);
  interact.push({ obj: shells.anchor, label: 'Swap a shell for a postcard', range: 3, photo: 'the Shell Exchange', act: () => api.fun('Swapped a shell for a postcard', 'The Shell Exchange, Cactus Bay. We queued politely behind three crabs.') });
  critter(cat(0xe08a3c), 'cat', -23 + 1.4, Y + shells.balconyY + 0.95, ST_Z + 0.25, Math.PI);

  // ---- The Slow Post
  const post = shopAt(-28.5, { name: 'THE SLOW POST', wall: 0xe8c48f, trim: 0x2f6fb0, upstairs: true, hang: 'POST' },
    { key: 'chars/character-female-b', name: 'Mrs Ortiz', lines: [
      ['Gerardo! Piano, piano.', 'Gerald is out on his round. He knows every door in town.'],
      ['Cartolina? Arriva… ultima notte. Certo.', 'A postcard? Gerald will carry it. It will get there in its own time.'],
      ['Quella lettera del 1998? Quasi. Quasi!', 'The stamps are on the counter. Pick whichever one you like.'],
    ] });
  for (const y of post.shelfY) for (let i = 0; i < 7; i++) at(post, box(0.32, 0.04 + (i % 3) * 0.03, 0.22, i % 2 ? 0xfbf8f1 : 0xf3e2c0), -1.8 + i * 0.6, y + 0.05, post.shelfZ, (i * 0.37) % 0.4);
  posterOn(post, 1, 1.2, 1.6, 1.5, 1.4, (c, W, H) => { c.fillStyle = '#8a6b4e'; c.fillRect(0, 0, W, H); for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) { c.fillStyle = '#5a3b22'; c.fillRect(8 + k * 41, 8 + r * 45, 37, 40); if ((r * 7 + k) % 3) { c.fillStyle = ['#fbf8f1', '#f3e2c0', '#bfe3f2'][(r + k) % 3]; c.fillRect(12 + k * 41, 22 + r * 45, 29, 20); } } });
  lineUp(post, [['furniture/cardboardBoxClosed', 0.35], ['furniture/cardboardBoxOpen', 0.3]], post.counterY, post.counterZ, 2.4);
  for (let k = 0; k < 4; k++) at(post, spawn('furniture/cardboardBoxClosed', { height: 0.3 + (k % 2) * 0.15 }), -1.75 + (k % 2) * 0.35, 0.06 + Math.floor(k / 2) * 0.42, 1.9 - (k % 2) * 0.2, k * 0.3);
  solidIn(post, -2.2, -1.3, 1.5, 2.3);
  posterOn(post, -1, 0.8, 1.85, 0.6, 0.45, (c, W, H) => { c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9a03a'; c.lineWidth = 8; c.strokeRect(0, 0, W, H); c.fillStyle = '#2b2420'; c.font = '13px Trebuchet MS'; ['GERALD\'S FIRST', 'LETTER, 1962', '(framed)'].forEach((l, i) => c.fillText(l, 12, 26 + i * 18)); });
  { const clk = new THREE.Group(); clk.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16), mat(0xfbf3e4))); clk.children[0].rotation.x = Math.PI / 2; const hand = box(0.02, 0.16, 0.01, 0x2b2420); hand.position.set(0, 0.06, 0.03); clk.add(hand); const snail = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat(0xc98a45)); snail.position.set(0, 0.13, 0.04); clk.add(snail);
    at(post, clk, 0, post.h - 1.35, post.d - 0.33); life.push(t => { hand.rotation.z = -t * 0.02; snail.position.set(Math.sin(-t * 0.02) * -0.13, Math.cos(t * 0.02) * 0.13, 0.04); }); }
  { const box2 = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.1, 14), mat(0xc8553d)); b.position.y = 0.55; box2.add(b); const top = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, 7, 0, Math.PI / 2), mat(0xc8553d)); top.position.y = 1.1; box2.add(top); const slot = box(0.22, 0.03, 0.05, 0x2b2420); slot.position.set(0, 0.92, -0.29); box2.add(slot);
    at(post, box2, -2.0, 0, -0.95); solidIn(post, -2.3, -1.7, -1.25, -0.65);
    post.anchor = anchor(post, -2.0, 0.9, -0.95);
    interact.push({ obj: post.anchor, label: 'Post a card home', range: 2.6, photo: 'the Slow Post', act: () => api.fun('Posted a card with Gerald', 'The Slow Post. Gerald the tortoise has it now, tucked safe in his satchel.') }); }
  { const ps = textSprite('TORTOISE PARKING', { size: 0.22, bg: '#2f6fb0', fg: '#fbf8f1' }); at(post, box(0.04, 1.2, 0.04, 0x2b2420), 1.9, 0.6, -1.0); at(post, ps, 1.9, 1.3, -1.02, Math.PI);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.07, 10), mat(0xfbf3e4)); at(post, bowl, 1.5, 0.04, -0.8); const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 4), mat(0x7fa36b)); leaf.scale.y = 0.35; at(post, leaf, 1.5, 0.09, -0.8); }
  { const coop = new THREE.Group(); const b = box(1.0, 0.6, 0.5, 0xfbf3e4); b.position.y = 0.3; coop.add(b); for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), mat(0x2b2420)); h.position.set(-0.3 + k * 0.3, 0.35, -0.26); h.rotation.y = Math.PI; coop.add(h); } const rf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.3, 4), mat(0x2f6fb0)); rf.position.y = 0.75; rf.rotation.y = Math.PI / 4; coop.add(rf); at(post, coop, -1.0, post.balconyY, -0.05);
    for (const [x, r] of [[-1.3, 0.4], [-0.7, 2.5]]) critter(gull(), 'gull-sit', -28.5 + x, Y + post.balconyY + 0.95, ST_Z - 0.05, r); }
  for (const [x, k] of [[0.6, 'nature/crop_carrot'], [1.0, 'nature/crop_turnip'], [1.4, 'nature/crop_carrot']]) { at(post, box(0.35, 0.25, 0.35, 0xc8553d), x, post.balconyY + 0.12, -0.15); at(post, sp(k, 0.3), x, post.balconyY + 0.25, -0.15); }
  balconyFolk(post, 'chars/character-female-d', 1.0, [['Le carote sono per Gerardo. Per il viaggio.', 'I grow the carrots for Gerald. He works so hard.']], 'Mr Ortiz', 'idle');

  // =================================================================== RIGHT ROW (the rooftop walk is above these)
  // ---- Museum Gift Shop
  const gift = shopAt(6.5, { name: 'MUSEUM GIFT SHOP', wall: 0xe2b97f, trim: 0x6b3f7b, hang: 'GIFTS' },
    { key: 'chars/character-male-g', name: 'Hugo (gift shop)', dx: 0.1, lines: [
      ['Kesto? Primo concha del mare. Sì. Certo.', 'Postcards, snow globes, a little monster to cuddle. Have a look.'],
            ['Il museo? Più grande dentro. E più profondo.', 'The museum is at the end of the street. It is bigger inside than you would think.'],
    ] });
  at(gift, spawn('holiday/rocks-small', { width: 0.5 }), -1.3, gift.counterY, gift.counterZ);
  at(gift, textSprite('ROCK', { size: 0.25 }), -1.3, gift.counterY + 0.45, gift.counterZ - 0.3, Math.PI);
  const plush = () => { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(0x5f9e6a)); b.position.y = 0.1; p.add(b); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat(0x5f9e6a)); hd.position.set(0, 0.2, 0.08); p.add(hd); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), mat(0x1e2426)); e.position.set(s * 0.035, 0.23, 0.15); p.add(e); } return p; };
  lineUp(gift, [plush, plush, plush], gift.counterY, gift.counterZ, 1.4);
  lineUp(gift, [['pirate/bottle', 0.45], ['nature/statue_head', 0.45], ['nature/cactus_short', 0.5], ['pirate/bottle', 0.45]], gift.shelfY[0], gift.shelfZ);
  { const globe = () => { const gg = new THREE.Group(); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 10), mat(0x6b3f7b)); base.position.y = 0.03; gg.add(base); const sm = sp('holiday/snowman', 0.09); sm.position.y = 0.06; gg.add(sm); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), glassM); gl.position.y = 0.14; gg.add(gl); return gg; };
    lineUp(gift, [globe, globe, globe, globe, globe], gift.shelfY[1], gift.shelfZ); at(gift, textSprite('SNOW GLOBES', { size: 0.18 }), 0, gift.shelfY[1] + 0.45, gift.shelfZ + 0.24, Math.PI); }
  { const spin = new THREE.Group(); const pole = box(0.04, 1.5, 0.04, 0x2b2420); pole.position.y = 0.75; spin.add(pole);
    const cards = ['THE BAY', 'GERALD', 'THE BONES', 'THE MOON'];
    cards.forEach((t, k) => { const card = plane(0.3, 0.42, posterTex(90, 126, (c, W, H) => { c.fillStyle = ['#3aa5d0', '#7fa36b', '#f1e6cc', '#2b2420'][k]; c.fillRect(0, 0, W, H); c.fillStyle = k === 2 ? '#2b2420' : '#fbf3e4'; c.font = 'bold 13px Trebuchet MS'; c.fillText(t, 6, H - 10); c.fillStyle = '#f2c94c'; c.beginPath(); c.arc(W / 2, H / 2 - 10, 20, 0, 7); c.fill(); }));
      for (const y of [0.55, 1.05]) { const cc = card.clone(); cc.position.set(Math.sin(k * Math.PI / 2) * 0.12, y, Math.cos(k * Math.PI / 2) * 0.12); cc.rotation.y = k * Math.PI / 2; spin.add(cc); } });
    at(gift, spin, 1.3, 0.06, 1.0); solidIn(gift, 1.05, 1.55, 0.75, 1.25); life.push((t, dt) => { spin.rotation.y += dt * 0.4; }); }
  { const rail = box(0.04, 0.04, 1.4, 0x2b2420); sideThing(gift, -1, rail, 1.9, 1.2); [0x6b3f7b, 0xf2c94c, 0x2f8f8a].forEach((c, k) => { const tee = new THREE.Group(); const b = box(0.36, 0.42, 0.02, c); b.position.y = -0.25; tee.add(b); const sl = box(0.6, 0.12, 0.02, c); sl.position.y = -0.1; tee.add(sl); at(gift, tee, -gift.wallX + 0.12, 1.88, 0.75 + k * 0.45, Math.PI / 2); });
    at(gift, textSprite('I VISITED\nTHE BAY MONSTER', { size: 0.15 }), -gift.wallX + 0.15, 1.6, 1.2, Math.PI / 2); }
  { const mob = new THREE.Group(); for (let k = 0; k < 5; k++) { const b = box(0.12, 0.04, 0.04, 0xf1e6cc); b.position.set(-0.3 + k * 0.15, -0.3 - (k % 2) * 0.1, 0); mob.add(b); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.3, 3), mat(0x555555)); st.position.set(-0.3 + k * 0.15, -0.15, 0); mob.add(st); }
    at(gift, mob, 0, gift.h - 0.95, 2.0); life.push(t => { mob.rotation.y = Math.sin(t * 0.4) * 0.6; }); }
  rug(gift, 0x6b3f7b);

  // ---- Sol & Spoon
  const ice = shopAt(12, { name: 'SOL & SPOON ICE CREAM', wall: 0xf4a6b7, trim: 0xc25b6e, floor: 0xfbf3e4, hang: 'GELATO' },
    { key: 'chars/character-male-b', name: 'Gio', lines: [
      ['Gelato kakto! Non punge. Quasi.', 'Prickly pear ice cream! Pink and cold and sweet.'],
      ['Nuvola? Si chiede. Si aspetta. Arriva.', 'Cloud flavour is today\'s special. Light as anything.'],
    ] });
  { const fz = new THREE.Group(); for (let k = 0; k < 6; k++) { const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), mat([0xf4a6b7, 0x9fd8c8, 0xfbf3e4, 0x6b4a33, 0xf2c94c, 0x9bbf4a][k])); tub.position.set(-1.05 + k * 0.42, 0.05, 0); fz.add(tub); const sc = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), tub.material); sc.scale.y = 0.6; sc.position.set(-1.05 + k * 0.42, 0.1, 0); fz.add(sc); }
    const gl = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.3, 0.5), glassM); gl.position.y = 0.15; fz.add(gl); at(ice, fz, 0, ice.counterY, ice.counterZ); }
  lineUp(ice, [['food/popsicle', 0.3], ['food/cup', 0.2], ['food/popsicle', 0.3], ['food/cup', 0.2], ['food/popsicle', 0.3]], ice.shelfY[0], ice.shelfZ);
  lineUp(ice, [['food/ice-cream-cne', 0.3], ['food/ice-cream-cne', 0.3], ['food/sundae', 0.28], ['food/ice-cream-cne', 0.3]], ice.shelfY[1], ice.shelfZ, 2.4);
  posterOn(ice, -1, 1.2, 1.75, 1.2, 0.9, (c, W, H) => { c.fillStyle = '#2f3b33'; c.fillRect(0, 0, W, H); c.fillStyle = '#f4a6b7'; c.font = 'bold 22px Trebuchet MS'; c.fillText('FLAVOURS', 14, 30); c.fillStyle = '#f6efe1'; c.font = '16px Trebuchet MS'; ['Prickly Pear', 'Sea Salt', 'Vanilla', 'Lemon', 'Strawberry', 'Cloud (special)'].forEach((l, i) => c.fillText('· ' + l, 14, 58 + i * 21)); });
  { const bar = box(0.3, 0.05, 1.7, 0xc25b6e); sideThing(ice, 1, bar, 1.0, 1.15); for (const z of [0.6, 1.6]) { at(ice, spawn('furniture/stoolBar', { height: 0.7 }), 1.5, 0.06, z); } solidIn(ice, 1.75, 2.2, 0.3, 2.0);
    local('chars/character-female-b', 12 + 1.5, ST_Z + 0.6, -Math.PI / 2, [['Mm! Nuvola!', 'Cloud flavour! It is like eating sweet air.']], 'sit', { name: 'Kid with a Cone', y: Y + 0.42, height: 1.1 }).face = false;
    const cone = sp('food/ice-cream-cne', 0.25); at(ice, cone, 1.75, 1.03, 0.65); }
  fan(ice);
  { const tiles = box(ice.w - 0.7, 0.015, ice.d - 0.7, 0xf4a6b7); at(ice, tiles, 0, 0.065, ice.d / 2); }
  aFrame(ice, ['TODAY:', 'CLOUD', 'FLAVOUR'], -1.4, -1.2);
  ice.anchor = anchor(ice, 0, 1.2, ice.counterZ);
  interact.push({ obj: ice.anchor, label: 'Buy an ice cream', range: 3, photo: 'Sol & Spoon', act: () => api.eat('Prickly pear ice cream', 'Sol & Spoon, Cactus Bay. Pink, cold, and melting faster than we could eat it.') });

  // ---- Pan del Sol
  const bakery = shopAt(17.5, { name: 'PAN DEL SOL', wall: 0xf2c94c, trim: 0xb5703f, hang: 'BREAD' },
    { key: 'chars/character-female-d', name: 'Marisol', lines: [
      ['Pane del sole! Cotto sul tetto!', 'Sun bread! Baked on the roof, in the sun. It takes all day. Worth it.'],
      ['Il meteorite? Vietato cucinarci. Peccato.', 'Try the round loaf. Still warm from the roof.'],
      ['Sunny è sul tetto. Gira il pane.', 'Sunny is up on the roof, turning the loaves. Take the stairs behind the hammock shop.'],
    ] });
  lineUp(bakery, [['food/loaf', 0.25], ['food/croissant', 0.12], ['food/cake-birthday', 0.3], ['food/muffin', 0.15], ['food/donut-sprinkles', 0.08]], bakery.counterY, bakery.counterZ);
  lineUp(bakery, [['food/loaf-baguette', 0.12], ['food/loaf', 0.25], ['food/loaf-round', 0.2], ['food/loaf', 0.25]], bakery.shelfY[0], bakery.shelfZ);
  lineUp(bakery, [['food/croissant', 0.12], ['food/cupcake', 0.15], ['food/cookie', 0.06], ['food/croissant', 0.12]], bakery.shelfY[1], bakery.shelfZ, 2.4);
  { const rack = new THREE.Group(); for (const y of [0.4, 0.9, 1.4]) { const sh = box(0.45, 0.04, 1.4, 0x8a6b4e); sh.position.y = y; rack.add(sh); for (let k = 0; k < 4; k++) { const l = sp(k % 2 ? 'food/croissant' : 'food/loaf-round', 0.12); l.position.set(0, y + 0.03, -0.5 + k * 0.33); l.rotation.y = Math.PI / 2; rack.add(l); } }
    for (const z of [-0.7, 0.7]) { const up = box(0.04, 1.6, 0.04, 0x6b4a33); up.position.set(0, 0.8, z); rack.add(up); } at(bakery, rack, -bakery.wallX + 0.25, 0, 1.2); solidIn(bakery, -2.2, -1.7, 0.45, 1.95); }
  { const oven = new THREE.Group(); const body = box(0.9, 1.3, 1.0, 0xb5532f); body.position.y = 0.65; oven.add(body); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8, 0, 7, 0, Math.PI / 2), mat(0xb5532f)); dome.position.y = 1.3; dome.scale.set(0.9, 0.6, 1); oven.add(dome);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12, 0, Math.PI), glowM(0xff9a3d)); mouth.position.set(-0.46, 0.55, 0); mouth.rotation.y = -Math.PI / 2; oven.add(mouth);
    at(bakery, oven, bakery.wallX - 0.45, 0, 1.6); solidIn(bakery, 1.3, 2.2, 1.05, 2.15); life.push(t => mouth.material.color.setHSL(0.07, 1, 0.5 + Math.sin(t * 5) * 0.05 + Math.sin(t * 13) * 0.03));
    const peel = sp('pirate/tool-paddle', 1.4); at(bakery, peel, bakery.wallX - 0.1, 0, 0.75); peel.rotation.z = 0.25; }
  for (let k = 0; k < 3; k++) { const sack = box(0.4, 0.5, 0.3, 0xf3ead8); at(bakery, sack, 1.6 - (k % 2) * 0.2, 0.25 + Math.floor(k / 2) * 0.5, 0.55, k * 0.3); }
  at(bakery, textSprite('FLOUR', { size: 0.14 }), 1.6, 0.35, 0.39, Math.PI);
  critter(cat(0xfbf3e4), 'cat', 17.5 + 1.6, Y + 1.0, ST_Z + 0.55, Math.PI);
  at(bakery, sp('food/rollingPin', 0.05), -0.4, bakery.counterY, bakery.counterZ - 0.2, 0.3);
  { const dough = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xf6e2b8)); dough.scale.y = 0.5; at(bakery, dough, 0.1, bakery.counterY + 0.04, bakery.counterZ - 0.15); life.push(t => { dough.scale.y = 0.5 + Math.sin(t * 0.5) * 0.06; }); }
  { const tbl = box(1.4, 0.7, 0.6, 0x8a6b4e); at(bakery, tbl, -1.2, 0.35, -1.2); for (let k = 0; k < 3; k++) { const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.14, 10), mat(0xc98a45)); at(bakery, bk, -1.65 + k * 0.45, 0.77, -1.2); at(bakery, sp('food/loaf-round', 0.12), -1.65 + k * 0.45, 0.8, -1.2); } solidIn(bakery, -1.95, -0.45, -1.55, -0.85); }
  rug(bakery, 0xb5703f);
  bakery.anchor = anchor(bakery, 0, 1.2, bakery.counterZ);
  interact.push({ obj: bakery.anchor, label: 'Buy sun bread', range: 3, photo: 'Pan del Sol', act: () => api.eat('Sun bread', 'Pan del Sol, Cactus Bay. Baked on the roof. Still warm from the sky.') });
  at(bakery, box(0.6, 1.0, 0.6, 0xb5703f), 1.5, bakery.h + 0.6, 2.6);
  const bakeSmoke = smoke(g, 17.5 + 1.5, Y + bakery.h + 1.2, ST_Z + 2.6);

  // ---- Fruta Fresca
  const fruit = shopAt(23, { name: 'FRUTA FRESCA', wall: 0xf3ead8, trim: 0x5e7f4a, stripe: 0xe0503f, hang: 'FRUIT' },
    { key: 'chars/character-male-c', name: 'Mr Lim', lines: [
      ['Rosso, arancio, giallo, verde…', 'Red, orange, yellow, green… I sort the fruit by colour. It makes the morning feel bright.'],
      ['Succo? Arcobaleno. Tutti i colori. Marrone.', 'Juice? Pick your fruit and I will blend it for you.'],
    ] });
  lineUp(fruit, [['food/watermelon', 0.32], ['food/pineapple', 0.45], ['food/coconut', 0.2], ['furniture/kitchenBlender', 0.4], ['food/banana', 0.12]], fruit.counterY, fruit.counterZ);
  lineUp(fruit, [['food/apple', 0.12], ['food/orange', 0.12], ['food/lemon', 0.12], ['food/pear', 0.13], ['food/grapes', 0.15], ['food/strawberry', 0.1]], fruit.shelfY[0], fruit.shelfZ);
  lineUp(fruit, [['food/cherries', 0.12], ['food/strawberry', 0.1], ['food/cherries', 0.12], ['food/lemon-half', 0.08]], fruit.shelfY[1], fruit.shelfZ, 2.4);
  { const tiers = new THREE.Group(); const kinds = [['food/apple', 0.13], ['food/orange', 0.13], ['food/lemon', 0.13], ['food/pear', 0.14], ['food/grapes', 0.15]];
    kinds.forEach(([k, h], i) => { const step = box(0.7, 0.25 + (4 - i) * 0.0, 0.28, 0x8a6b4e); step.position.set(0, 0.12 + i * 0.0, -0.56 + i * 0.28); step.scale.y = 1 + (4 - i) * 0.6; step.position.y = step.scale.y * 0.125; tiers.add(step); for (let n = 0; n < 4; n++) { const f = sp(k, h); f.position.set(-0.25 + n * 0.17, step.scale.y * 0.25, -0.56 + i * 0.28); tiers.add(f); } });
    at(fruit, tiers, -fruit.wallX + 0.4, 0, 1.25); solidIn(fruit, -2.2, -1.45, 0.6, 1.9); }
  for (let k = 0; k < 3; k++) { const hook = box(0.02, 0.3, 0.02, 0x2b2420); sideThing(fruit, 1, hook, 2.2, 0.7 + k * 0.6); const bn = sp('food/banana', 0.3); at(fruit, bn, fruit.wallX - 0.12, 1.85, 0.7 + k * 0.6, Math.PI / 2); }
  for (const [x, z] of [[1.6, 1.5], [1.85, 1.75], [1.65, 1.95]]) at(fruit, sp('food/watermelon', 0.3), x, 0.06, z, x);
  solidIn(fruit, 1.3, 2.2, 1.2, 2.2);
  posterOn(fruit, 1, 1.0, 1.25, 0.8, 0.55, (c, W, H) => { c.fillStyle = '#2f3b33'; c.fillRect(0, 0, W, H); c.fillStyle = '#f6efe1'; c.font = 'bold 15px Trebuchet MS'; ['SORTED BY COLOUR.', 'ASK FOR A TASTE'].forEach((l, i) => c.fillText(l, 10, 32 + i * 24)); });
  for (const [x, fr] of [[-1.9, 'food/lemon'], [1.9, 'food/orange']]) { at(fruit, spawn('pirate/crate', { height: 0.6 }), x, 0, -0.7); for (let i = 0; i < 5; i++) at(fruit, spawn(fr, { height: 0.14 }), x - 0.3 + (i % 3) * 0.3, 0.6, -0.85 + Math.floor(i / 3) * 0.3); }
  rug(fruit, 0x5e7f4a);

  // ---- Siesta Hammocks
  const ham = shopAt(28.5, { name: 'SIESTA HAMMOCKS', wall: 0xe9a0a0, trim: 0x3d9ea8, hang: 'ZZZ' }, null);
  for (const sd of [-1, 1]) { const hm = hammock(sd < 0 ? 0x3d9ea8 : 0xf2c94c); at(ham, hm, sd * 1.5, 0.9, 1.35, Math.PI / 2); for (const z of [0.3, 2.4]) at(ham, box(0.05, 1.5, 0.05, 0x8a6b4e), sd * 1.5, 0.75, z); }
  solidIn(ham, -2.2, -1.1, 0.25, 2.45); solidIn(ham, 1.1, 2.2, 0.25, 2.45);
  const sleeper = local('chars/character-male-g', 28.5 + 1.5, ST_Z + 1.3, 0, [['Zzz… hammocka? …prova. Zzz.', '(Dozing.) …Mm? Try one. Take your time. There is no hurry here.']], 'sit', { name: 'Hammock Seller', y: Y + 0.7, height: 1.6 });
  sleeper.face = false;
  for (let k = 0; k < 5; k++) at(ham, box(0.5, 0.12, 0.4, [0x3d9ea8, 0xf2c94c, 0xe0503f, 0x7fa36b, 0x8e7cc3][k]), -1.4 + (k % 3) * 0.6, ham.shelfY[k < 3 ? 0 : 1] + 0.1, ham.shelfZ);
  { const lc = spawn('furniture/loungeChairRelax', { width: 0.9 }); at(ham, lc, 0, 0.06, 1.1, Math.PI); solidIn(ham, -0.45, 0.45, 0.5, 1.7);
    for (const [x, k] of [[-0.5, 'furniture/pillow'], [0.4, 'furniture/pillowLong']]) at(ham, sp(k, 0.18), x, 0.06, 2.1, x); }
  at(ham, textSprite('TRY BEFORE YOU BUY', { size: 0.2 }), 0, ham.counterY + 0.6, ham.counterZ - 0.31, Math.PI);
  { const moon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowM(0xfff3b8)); at(ham, moon, 0.6, ham.h - 1.3, 1.6); }
  const zzz = []; for (let k = 0; k < 3; k++) { const z = textSprite('z', { size: 0.25, bg: 'rgba(0,0,0,0)', fg: '#3d9ea8' }); at(ham, z, 1.5, 1.6, 1.3, Math.PI); zzz.push(z); }
  life.push(t => zzz.forEach((z, k) => { const p = (t * 0.3 + k / 3) % 1; z.position.set(1.5 + Math.sin(p * 6) * 0.1, 1.5 + p * 0.9, 1.3); z.scale.setScalar(0.6 + p); z.material.opacity = 1 - p; }));
  rug(ham, 0x3d9ea8);

  // bunting along the fronts (right row only: the left row has balconies)
  g.add(bunting([3.8, 9.2, 14.7, 20.2, 25.7, 31.2].map(x => new THREE.Vector3(x, Y + 3.1, ST_Z - 1.25))));
  for (const x of [-3.8, -9.2, -14.7, -20.2, -25.7, -31.2]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), glowM(0xffd27a)); add(l, x, Y + 3.0, ST_Z - 0.05); }

  return { bakery, bakeSmoke, upperTop: Y + tix.top };
}
