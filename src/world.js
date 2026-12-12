// The world scrolls past the train. Everything here lives in "track space":
// x = distance along the line, the train sits at x = dist.
import * as THREE from 'three';
import { spawn } from './assets.js';
import { TRAIN_SCALE } from './train.js';

export const BIOMES = {
  forest: { name: 'Pinewhistle Woods', ground: 0x86b25c, sky: 0xa9d4f0, mountain: 0x4f7d4a, cap: 0x6f9a5c },
  desert: { name: 'Dustwater Flats', ground: 0xe3b778, sky: 0xf5cf96, mountain: 0xc98a52, cap: 0xd99c62 },
  snow:   { name: 'Frostmouth', ground: 0xeef3f8, sky: 0xc9d8ea, mountain: 0x8c9bb0, cap: 0xffffff },
  sea:    { name: 'Cactus Bay', ground: 0xf1dca6, sky: 0x8fd0ee, mountain: 0xd6a86b, cap: 0xe8bf80 },
};

// The route. Lengths are in metres; the station sits inside the sea segment.
export const ROUTE = [
  { biome: 'forest', len: 760 },
  { biome: 'desert', len: 900 },
  { biome: 'snow', len: 900 },
  { biome: 'sea', len: 700, station: 'Cactus Bay', at: 360 },
  { biome: 'forest', len: 300 },
  { biome: 'snow', len: 300 },
  { biome: 'desert', len: 300 },
];
const ROUTE_LEN = ROUTE.reduce((a, s) => a + s.len, 0);
export const STATION_X = (() => { let x = 0; for (const s of ROUTE) { if (s.station) return x + s.at; x += s.len; } })();

export function segmentAt(x) {
  let rx = ((x % ROUTE_LEN) + ROUTE_LEN) % ROUTE_LEN, start = x - rx;
  for (const s of ROUTE) { if (rx < s.len) return { ...s, start }; rx -= s.len; start += s.len; }
  return { ...ROUTE[0], start };
}
export const biomeAt = x => segmentAt(x).biome;

// Props per biome: [key, fit-height, weight]
const PROPS = {
  forest: [['nature/tree_default', 6, 3], ['nature/tree_oak', 7, 3], ['nature/tree_pineTallA', 9, 3], ['nature/tree_fat', 6, 1], ['nature/rock_largeA', 1.6, 1], ['nature/flower_redA', 0.6, 2], ['nature/flower_yellowB', 0.6, 2], ['nature/log_stack', 1.2, 0.4], ['nature/tent_detailedOpen', 2.4, 0.2]],
  desert: [['nature/cactus_tall', 3.2, 4], ['nature/cactus_short', 1.6, 3], ['nature/rock_largeB', 2.2, 2], ['nature/stone_tallB', 6, 1], ['nature/stone_tallF', 8, 0.6], ['nature/statue_obelisk', 7, 0.08]],
  snow:   [['holiday/tree-snow-a', 7, 3], ['holiday/tree-snow-b', 6, 3], ['holiday/tree-snow-c', 8, 2], ['holiday/rocks-large', 1.6, 1], ['holiday/snowman', 1.8, 0.25], ['holiday/snow-pile', 1, 2], ['holiday/reindeer', 1.6, 0.15]],
  sea:    [['nature/tree_palmTall', 7, 3], ['nature/tree_palmBend', 6, 2], ['nature/cactus_tall', 3, 1.5], ['nature/rock_largeC', 1.8, 1], ['commercial/detail-parasol-a', 2.4, 0.5]],
};
export const PROP_KEYS = [...new Set(Object.values(PROPS).flat().map(p => p[0]))];

function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
const pick = (r, list) => { const t = list.reduce((a, p) => a + p[2], 0); let v = r() * t; for (const p of list) { if ((v -= p[2]) <= 0) return p; } return list[0]; };

export function textSprite(text, { size = 1, bg = '#f6efe1', fg = '#2b2420', font = 'bold 44px Trebuchet MS', pad = 22 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const lines = text.split('\n');
  g.font = font;
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + pad * 2, lh = 52, h = lines.length * lh + pad * 2 - 8;
  c.width = w; c.height = h;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fill();
  g.fillStyle = fg; g.font = font; g.textBaseline = 'top';
  lines.forEach((l, i) => g.fillText(l, pad, pad + i * lh));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 100 * size, h / 100 * size), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return m;
}

const CH = 20;           // chunk length
const TRACK_TILE = 4 * TRAIN_SCALE;
const flat = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const groundMats = Object.fromEntries(Object.entries(BIOMES).map(([k, b]) => [k, flat(b.ground)]));
const waterMat = new THREE.MeshLambertMaterial({ color: 0x3aa5d0, transparent: true, opacity: 0.92 });
const ballastMat = flat(0x8b7d6b);

// hooks (from window.js): isClear(x,z) keeps props off set pieces and vignettes, inGap(x) = viaduct span, inTunnel(x)
const NO_HOOKS = { isClear: () => true, inGap: () => false, inTunnel: () => false };
export function createWorld(root, hooks = NO_HOOKS) {
  const chunks = new Map();

  function buildChunk(i) {
    const g = new THREE.Group();
    const x0 = i * CH;
    const biome = biomeAt(x0 + CH / 2);
    const B = BIOMES[biome];
    const r = rng(i + 1000);
    const gap = hooks.inGap(x0 + CH / 2);   // the viaduct builds its own canyon

    // ground
    // Sea biome: the sea is on the +z side (the town side at Cactus Bay), beyond SHORE.
    const SHORE = 50;
    const groundZ0 = -260, groundZ1 = biome === 'sea' ? SHORE + 2 : 260;
    if (!gap) {
    // the ground, with holes cut where a building goes below it (the museum's archive at Cactus Bay)
    for (const [ax0, ax1, az0, az1] of groundPieces(x0, x0 + CH + 0.05, groundZ0, groundZ1)) {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(ax1 - ax0, az1 - az0), groundMats[biome]);
      ground.rotation.x = -Math.PI / 2; ground.position.set((ax0 + ax1) / 2, 0, (az0 + az1) / 2); ground.receiveShadow = true;
      g.add(ground);
    }
    if (biome === 'sea') {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(CH + 0.05, 300), waterMat);
      water.rotation.x = -Math.PI / 2; water.position.set(x0 + CH / 2, 0.35, SHORE + 150); water.receiveShadow = true; g.add(water);
      const beach = new THREE.Mesh(new THREE.PlaneGeometry(CH + 0.05, 10), flat(0xf6e6bb));
      beach.rotation.x = -Math.PI / 2; beach.position.set(x0 + CH / 2, 0.01, SHORE - 4); g.add(beach);
    }
    }
    // ballast + track
    if (!gap) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(CH + 0.05, 0.12, 3.6), ballastMat);
    bal.position.set(x0 + CH / 2, 0.06, 0); bal.receiveShadow = true; g.add(bal);
    }
    for (let k = Math.ceil(x0 / TRACK_TILE); k * TRACK_TILE < x0 + CH; k++) {
      const t = spawn('train/railroad-straight', { scale: TRAIN_SCALE });
      t.rotation.y = Math.PI / 2; t.position.set(k * TRACK_TILE, 0.12, 0); g.add(t);
    }

    // props
    const nearStation = Math.abs(x0 + CH / 2 - STATION_X) < 110;
    const n = gap ? 0 : biome === 'desert' ? 14 : 22;
    for (let p = 0; p < n; p++) {
      const [key, h] = pick(r, PROPS[biome]);
      const side = r() < 0.5 ? -1 : 1;
      if (nearStation && side > 0) continue;
      const z = side * (6 + Math.pow(r(), 1.6) * 90);
      if (biome === 'sea' && z > 44) continue;
      const px = x0 + r() * CH;
      if (!hooks.isClear(px, z)) continue;
      const o = spawn(key, { height: h * (0.75 + r() * 0.5) });
      o.position.set(px, 0, z); o.rotation.y = r() * Math.PI * 2;
      if (Math.abs(z) > 14) o.traverse(m => { m.castShadow = false; });
      g.add(o);
    }
    // a telegraph pole every chunk, for the sense of speed
    if (!gap && !hooks.inTunnel(x0 + 3)) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), flat(0x6b4a33));
    pole.position.set(x0 + 3, 3, -3.4); g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.4), flat(0x6b4a33)); arm.position.set(x0 + 3, 5.6, -3.4); g.add(arm);
    }

    // far mountains / dunes
    for (let m = 0; m < (gap ? 0 : 3); m++) {
      const side = m === 0 ? 1 : -1;
      if (biome === 'sea' && side > 0) continue;
      const h = 20 + r() * 50, rad = 25 + r() * 30;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6 + Math.floor(r() * 3)), flat(B.mountain));
      const z = side * (170 + r() * 60);
      cone.position.set(x0 + r() * CH, biome === 'desert' ? h / 2 - h * 0.35 : h / 2 - 1, z);
      if (biome === 'desert') cone.scale.y = 0.45;
      g.add(cone);
      if (biome === 'snow' || biome === 'forest') {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.35, h * 0.35, cone.geometry.parameters.radialSegments), flat(biome === 'snow' ? 0xffffff : 0xe9eef2));
        cap.position.set(cone.position.x, h - h * 0.175 - 1 + 0.05, z); g.add(cap);
      }
    }

    // Border signs where the impossible geography switches
    const seg = segmentAt(x0 + CH / 2);
    if (seg.start >= x0 && seg.start < x0 + CH && seg.start > 0 && !hooks.inTunnel(seg.start)) {
      const sign = textSprite(`Now entering\n${B.name.toUpperCase()}`, { size: 1.4 });
      sign.position.set(seg.start, 4.2, -5.2); sign.rotation.y = 0;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 6), flat(0x6b4a33)); post.position.set(seg.start, 1.7, -5.2);
      g.add(sign, post);
      const joke = textSprite(['(somehow)', '(no, really)', '(sorry)', '(local weather)'][i % 4], { size: 0.8, bg: '#2b2420', fg: '#f6efe1' });
      joke.position.set(seg.start + 3.2, 3.0, -5.15); g.add(joke);
    }
    root.add(g);
    return g;
  }

  function update(centers) {
    const want = new Set();
    for (const [a, b] of centers) for (let i = Math.floor(a / CH); i <= Math.floor(b / CH); i++) want.add(i);
    for (const i of want) if (!chunks.has(i)) chunks.set(i, buildChunk(i));
    for (const [i, g] of chunks) if (!want.has(i)) { root.remove(g); chunks.delete(i); free(g); }
  }
  function free(g) {
    g.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material?.map?.isCanvasTexture) { o.material.map.dispose(); o.material.dispose(); } // text signs own theirs
    });
  }
  return { update };
}

// Holes in the ground plane, in track space. Keep in step with MUSEUM in museum.js (station-local x + STATION_X).
const GROUND_HOLES = [{ x0: 40, x1: 64, z0: 12, z1: 40 }];
function groundPieces(x0, x1, z0, z1) {
  let pieces = [[x0, x1, z0, z1]];
  for (const h0 of GROUND_HOLES) {
    const h = { x0: h0.x0 + STATION_X, x1: h0.x1 + STATION_X, z0: h0.z0, z1: h0.z1 };
    const next = [];
    for (const [a0, a1, b0, b1] of pieces) {
      if (h.x1 <= a0 || h.x0 >= a1 || h.z1 <= b0 || h.z0 >= b1) { next.push([a0, a1, b0, b1]); continue; }
      if (h.z0 > b0) next.push([a0, a1, b0, h.z0]);
      if (h.z1 < b1) next.push([a0, a1, h.z1, b1]);
      const m0 = Math.max(b0, h.z0), m1 = Math.min(b1, h.z1);
      if (h.x0 > a0) next.push([a0, h.x0, m0, m1]);
      if (h.x1 < a1) next.push([h.x1, a1, m0, m1]);
    }
    pieces = next;
  }
  return pieces;
}
