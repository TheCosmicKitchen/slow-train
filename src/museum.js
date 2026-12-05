// The Museum of Probably Real Things, Cactus Bay. A proper building at the east end of Station Street.
// Four levels: the archive (basement) → the halls (ground) → the gallery (mezzanine round a double-height atrium)
// → the roof (telescope, moon parking). Past a door in the archive marked "ALSO, NO", a tunnel runs under
// the promenade to a sea grotto where the one truly real exhibit is asleep.
//
// Physics: floors[] are walkable rects with a height (y) or ramps (y0→y1 along an axis). Solids carry lo/hi:
// a solid only stops you when your feet are on that storey. Everything here is in station-local space.
import * as THREE from 'three';
import { spawn } from './assets.js';
import { textSprite } from './world.js';
import { box, mat, makeCrowd, turnTo, gull } from './life.js';

export const MUSEUM = { x0: 40, x1: 64, z0: 12, z1: 40 };

export function buildMuseum({ g, Y, solids, interact, local, life, api, floors, critter, rnd }) {
  const F0 = Y, F1 = Y + 4.5, F2 = Y + 9, FB = Y - 4.5, FC = FB - 0.6;
  const L = { B: [FB - 0.5, FB + 1.5], C: [FC - 0.5, FC + 1.5], G: [F0 - 0.5, F0 + 1.5], U: [F1 - 0.5, F1 + 1.5], R: [F2 - 0.5, F2 + 1.5], ALL: [FC - 1, F2 + 1.5], UP: [F1 - 0.5, F2 + 1.5] };
  const STONE = 0xead7b0, TRIM = 0x6b3f7b, PLASTER = 0xf3e6cf, GOLD = 0xc9a03a, CREAM = 0xfbf3e4, ROCK = 0x5e5a63;

  // ---------------------------------------------------------------- helpers
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  // a box spanning [x0,x1]×[y0,y1]×[z0,z1]; with `lv` it is also solid on that storey
  const block = (x0, x1, y0, y1, z0, z1, c, lv) => {
    const m = box(x1 - x0, y1 - y0, z1 - z0, c); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(m);
    if (lv) solids.push({ box: { x0, x1, z0, z1, lo: lv[0], hi: lv[1] } });
    return m;
  };
  const solid = (x0, x1, z0, z1, lv) => solids.push({ box: { x0, x1, z0, z1, lo: lv[0], hi: lv[1] } });
  const floor = (x0, x1, z0, z1, y) => floors.push({ x0, x1, z0, z1, y });
  const ramp = (x0, x1, z0, z1, y0, y1, axis = 'z') => floors.push({ x0, x1, z0, z1, y0, y1, axis });
  const sign = (text, x, y, z, ry, size = 0.5, opt = {}) => put(textSprite(text, { size, ...opt }), x, y, z, ry);
  const say = (who, text) => api.say(who, null, text);
  const plaqueAt = (text, title, x, y, z, ry, range = 2.4) => {
    const p = box(0.55, 0.36, 0.04, GOLD); put(p, x, y, z, ry); p.rotation.x = -0.35;
    interact.push({ obj: p, label: `Read: ${title}`, range, photo: title, act: () => say('Plaque', text) });
    return p;
  };
  // plinth with an object on top and a plaque on the side facing `ry` (0 = +z)
  const plinth = (x, z, fy, lv, obj, title, text, { ry = 0, h = 0.95, w = 0.9, glass = false } = {}) => {
    block(x - w / 2, x + w / 2, fy, fy + h, z - w / 2, z + w / 2, CREAM, lv);
    block(x - w / 2 - 0.04, x + w / 2 + 0.04, fy + h - 0.05, fy + h, z - w / 2 - 0.04, z + w / 2 + 0.04, 0x8a6b4e);
    if (obj) put(obj, x, fy + h, z);
    if (glass) { const gl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.9, w - 0.06), glassMat); gl.position.set(x, fy + h + 0.45, z); g.add(gl); }
    const dx = Math.sin(ry) * (w / 2 + 0.02), dz = Math.cos(ry) * (w / 2 + 0.02);
    plaqueAt(text, title, x + dx, fy + h * 0.6, z + dz, ry);
  };
  const glassMat = new THREE.MeshLambertMaterial({ color: 0xcfeff5, transparent: true, opacity: 0.22, depthWrite: false });
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const picture = (w, h, tex, frame = 0xb8862f) => {
    const p = new THREE.Group(); p.add(box(w + 0.22, h + 0.22, 0.08, frame));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); pic.position.z = 0.045; p.add(pic); return p;
  };
  // steps that follow a ramp along z (y0 at z0 → y1 at z1). base = floor under a solid stair, or null for floating steps
  const steps = (x0, x1, z0, z1, y0, y1, c, base) => {
    const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.19)), dz = (z1 - z0) / n;
    for (let i = 0; i < n; i++) { const top = y0 + (y1 - y0) * (i + 0.5) / n; block(x0, x1, base ?? top - 0.22, top, z0 + i * dz, z0 + (i + 1) * dz, c); }
  };
  const rail = (pts, y, c = GOLD) => { // posts + top rail through points [x,z]
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
      const r = box(len, 0.06, 0.06, c); r.position.set((ax + bx) / 2, y + 1.0, (az + bz) / 2); r.rotation.y = -Math.atan2(bz - az, bx - ax); g.add(r);
      for (let k = 0; k <= Math.floor(len / 1.2); k++) { const t = k / Math.max(1, Math.floor(len / 1.2)); block(ax + (bx - ax) * t - 0.03, ax + (bx - ax) * t + 0.03, y, y + 1.0, az + (bz - az) * t - 0.03, az + (bz - az) * t + 0.03, c); }
    }
  };
  const light = (c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d, 1.4); l.position.set(x, y, z); g.add(l); return l; };

  // ---------------------------------------------------------------- the building
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = MUSEUM, T = 0.4;
  // floor slabs (visual)
  const tiles = canvasTex(128, 128, (c) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#cdbb98' : '#efe3c8'; c.fillRect(i * 64, j * 64, 64, 64); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  const tileSlab = (x0, x1, z0, z1, y) => { const t = tiles.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 1.6, (z1 - z0) / 1.6);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.3, z1 - z0), [mat(0xcdbb98), mat(0xcdbb98), new THREE.MeshLambertMaterial({ map: t }), mat(0xbfae8c), mat(0xcdbb98), mat(0xcdbb98)]);
    m.position.set((x0 + x1) / 2, y - 0.15, (z0 + z1) / 2); m.receiveShadow = true; m.castShadow = true; g.add(m); };
  // basement floor + ground floor (with the stairwell hole down to the archive)
  block(X0, X1, FB - 0.3, FB, Z0, Z1, 0x8f8676);
  tileSlab(X0 + T, X1 - T, Z0 + T, 20, F0); tileSlab(42.6, X1 - T, 20, 28, F0); tileSlab(X0 + T, X1 - T, 28, Z1 - T, F0);
  // gallery floor: a ring round the atrium (x46..58, z18..34)
  const gal = 0xd9c7a3;
  block(X0 + T, X1 - T, F1 - 0.3, F1, Z0 + T, 18, gal); block(X0 + T, X1 - T, F1 - 0.3, F1, 34, Z1 - T, gal);
  block(X0 + T, 46, F1 - 0.3, F1, 18, 34, gal); block(58, X1 - T, F1 - 0.3, F1, 18, 34, gal);
  // roof slab with the atrium (under the glass dome) and the roof-stair hatch left open
  const roofC = 0xd8c39a;
  block(X0, X1, F2 - 0.3, F2, Z0, 18, roofC); block(X0, X1, F2 - 0.3, F2, 34, Z1, roofC); block(X0, 46, F2 - 0.3, F2, 18, 34, roofC);
  block(58, 61.5, F2 - 0.3, F2, 18, 34, roofC); block(61.5, X1, F2 - 0.3, F2, 18, 22, roofC); block(61.5, X1, F2 - 0.3, F2, 30, 34, roofC);

  // outer walls. Basement band (stone, shows outside as a plinth), then the walls up to the parapet.
  const PLINTH = 0xb9a27c;
  block(X0, 50.2, FB, F0, Z1 - T, Z1, PLINTH, L.ALL); block(52.2, X1, FB, F0, Z1 - T, Z1, PLINTH, L.ALL); block(50.2, 52.2, FB + 2.4, F0, Z1 - T, Z1, PLINTH); // south, door to the tunnel
  solid(50.2, 52.2, Z1 - T, Z1, [F0 - 0.5, F2 + 1.5]);
  block(X0, X1, FB, F0, Z0, Z0 + T, PLINTH); block(X0, X0 + T, FB, F0, Z0, Z1, PLINTH); block(X1 - T, X1, FB, F0, Z0, Z1, PLINTH);
  // north: the front door x50..54
  block(X0, 50, F0, F2 + 1, Z0, Z0 + T, STONE, L.ALL); block(54, X1, F0, F2 + 1, Z0, Z0 + T, STONE, L.ALL); block(50, 54, F0 + 3.4, F2 + 1, Z0, Z0 + T, STONE);
  solid(50, 54, Z0, Z0 + T, L.UP); solid(50, 54, Z0, Z0 + T, L.B);
  // west: the garden door z24..27
  block(X0, X0 + T, F0, F2 + 1, Z0, 24, STONE, L.ALL); block(X0, X0 + T, F0, F2 + 1, 27, Z1, STONE, L.ALL); block(X0, X0 + T, F0 + 3.0, F2 + 1, 24, 27, STONE);
  solid(X0, X0 + T, 24, 27, L.UP); solid(X0, X0 + T, 24, 27, L.B);
  block(X1 - T, X1, F0, F2 + 1, Z0, Z1, STONE, L.ALL);
  block(X0, X1, F0, F2 + 1, Z1 - T, Z1, STONE);
  // purple string course and cornice
  for (const y of [F1 - 0.15, F2 + 0.85]) { block(X0 - 0.06, X1 + 0.06, y, y + 0.22, Z0 - 0.06, Z0 + 0.1, TRIM); block(X0 - 0.06, X1 + 0.06, y, y + 0.22, Z1 - 0.1, Z1 + 0.06, TRIM); block(X0 - 0.06, X0 + 0.1, y, y + 0.22, Z0, Z1, TRIM); block(X1 - 0.1, X1 + 0.06, y, y + 0.22, Z0, Z1, TRIM); }
  // windows: dark glass outside, bright "sky" inside
  const inPane = new THREE.MeshBasicMaterial({ color: 0xbfe3f2 }), outPane = mat(0x3c5a73);
  const win = (x, z, y, nx, nz, inside = true, w = 1.2, h = 2.0) => { // n = outward normal
    const ry = Math.atan2(nx, nz);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), outPane); put(o, x + nx * 0.03, y, z + nz * 0.03, ry);
    if (inside) { const i = new THREE.Mesh(new THREE.PlaneGeometry(w, h), inPane); put(i, x - nx * (T + 0.03), y, z - nz * (T + 0.03), ry + Math.PI); }
    const fr = box(w + 0.2, 0.12, 0.2, TRIM); put(fr, x + nx * 0.06, y - h / 2 - 0.06, z + nz * 0.06, ry);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.1, w / 2 + 0.1, 0.12, 12, 1, false, -Math.PI / 2, Math.PI), mat(TRIM)); top.rotation.x = -Math.PI / 2; const tg = new THREE.Group(); tg.add(top); put(tg, x + nx * 0.06, y + h / 2, z + nz * 0.06, ry);
  };
  for (const x of [42.5, 46.5, 57.5, 61.5]) { win(x, Z0, F0 + 1.9, 0, -1); win(x, Z0, F1 + 2.0, 0, -1, false); }
  for (const x of [43, 47, 51, 55, 59, 61.5]) { win(x, Z1, F1 + 2.0, 0, 1); if (x < 46 || x > 58) win(x, Z1, F0 + 1.9, 0, 1); }
  for (const z of [15, 20, 31, 36]) { win(X0, z, F1 + 2.0, -1, 0); if (z > 28) win(X0, z, F0 + 1.9, -1, 0); win(X1, z, F1 + 2.0, 1, 0); win(X1, z, F0 + 1.9, 1, 0); }
  // inside: plaster walls (thin skins so the stone doesn't show)
  for (const [x0, x1, z0, z1] of [[X0 + T, X1 - T, Z0 + T, Z0 + T + 0.02], [X0 + T, X1 - T, Z1 - T - 0.02, Z1 - T], [X0 + T, X0 + T + 0.02, Z0 + T, Z1 - T], [X1 - T - 0.02, X1 - T, Z0 + T, Z1 - T]]) {
    const lower = block(x0, x1, F0, F1 - 0.3, z0, z1, PLASTER); lower.castShadow = false;
    const upper = block(x0, x1, F1, F2 - 0.3, z0, z1, 0xf0dcc0); upper.castShadow = false;
  }
  // the front: a portico with columns, a pediment and banners
  for (const x of [48.4, 50.3, 53.7, 55.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.6, 12), mat(CREAM)); col.castShadow = true; put(col, x, F0 + 2.3, 10.6);
    block(x - 0.45, x + 0.45, F0, F0 + 0.25, 10.15, 11.05, STONE); block(x - 0.45, x + 0.45, F0 + 4.5, F0 + 4.75, 10.15, 11.05, STONE);
    solid(x - 0.36, x + 0.36, 10.25, 10.95, L.G);
  }
  block(47.6, 56.4, F0 + 4.75, F0 + 5.1, 9.8, Z0, TRIM);
  { const sh = new THREE.Shape(); sh.moveTo(-4.4, 0); sh.lineTo(4.4, 0); sh.lineTo(0, 1.9); sh.lineTo(-4.4, 0);
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false }), mat(STONE)); ped.castShadow = true; put(ped, 52, F0 + 5.1, 9.8); }
  block(48, 56, F0 - 0.02, F0 + 0.06, 8.6, Z0, 0xd3c1a0); block(48.6, 55.4, F0 - 0.02, F0 + 0.12, 9.4, Z0, 0xe2d2b2); // front steps (just paint: the street is level)
  sign('MUSEUM OF PROBABLY REAL THINGS', 52, F0 + 6.0, 9.75, Math.PI, 0.62, { bg: '#fbf3e4', fg: '#6b3f7b' });
  sign('FREE ENTRY · SPOONS WELCOME · NO TOUCHING THE MOON', 52, F0 + 4.45, 9.7, Math.PI, 0.34);
  const banner = (x, text, c) => { const b = textSprite(text, { size: 0.42, bg: c, fg: '#fbf3e4' }); b.scale.set(1, 1, 1); b.rotation.z = Math.PI / 2; put(b, x, F0 + 6.4, Z0 - 0.05, Math.PI); b.rotation.z = -Math.PI / 2; };
  banner(45, 'NOW SHOWING: THE BAY MONSTER (BONES)', '#6b3f7b'); banner(59, 'NEW: A REAL CLOUD (OUTSIDE)', '#2f8f8a');
  // glass dome over the atrium, with a spoon weathervane
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xbfe6f0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  dome.scale.set(1, 0.75, 8 / 6); put(dome, 52, F2, 26);
  for (let i = 0; i < 8; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(6, 0.06, 4, 24, Math.PI), mat(TRIM)); rib.rotation.y = i / 8 * Math.PI; const rg = new THREE.Group(); rg.add(rib); rg.scale.set(1, 0.75, 8 / 6); put(rg, 52, F2, 26); }
  block(45.8, 58.2, F2, F2 + 0.25, 17.8, 18.2, TRIM); block(45.8, 58.2, F2, F2 + 0.25, 33.8, 34.2, TRIM); block(45.8, 46.2, F2, F2 + 0.25, 18, 34, TRIM); block(57.8, 58.2, F2, F2 + 0.25, 18, 34, TRIM);
  const vane = new THREE.Group(); { const pole = box(0.08, 1.4, 0.08, TRIM); pole.position.y = 0.7; vane.add(pole); const sp = box(1.2, 0.05, 0.14, 0xc9ccd1); sp.position.set(0.2, 1.35, 0); vane.add(sp); const bw = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(0xc9ccd1)); bw.scale.set(1.3, 0.4, 1); bw.position.set(0.85, 1.35, 0); vane.add(bw); }
  put(vane, 52, F2 + 4.5, 26);
  life.push(t => { vane.rotation.y = Math.sin(t * 0.13) * 1.5 + Math.sin(t * 0.7) * 0.15; });

  // ---------------------------------------------------------------- walkable floors
  // ground (around the archive stairwell x40.4..42.6 z20..28, and the grand stair x50..54 z26..34)
  floor(X0 + T, X1 - T, Z0 + T, 20, F0); floor(42.6, 50, 20, Z1 - T, F0); floor(54, X1 - T, 20, Z1 - T, F0); floor(50, 54, 20, 26, F0);
  floor(X0 + T, 42.6, 28, Z1 - T, F0); floor(50, 54, 34, Z1 - T, F0);
  floor(49.9, 54.1, Z0 - 0.2, Z0 + T + 0.2, F0); floor(X0 - 0.2, X0 + T + 0.2, 24, 27, F0); // doorways
  // grand stair up to the gallery, and the gallery ring
  ramp(50, 54, 26, 34, F0, F1); steps(50, 54, 26, 34, F0, F1, 0xe8d9b8, F0);
  floor(X0 + T, X1 - T, Z0 + T, 18, F1); floor(X0 + T, X1 - T, 34, Z1 - T, F1); floor(X0 + T, 46, 18, 34, F1);
  floor(58, 61.5, 18, 34, F1); floor(61.5, X1 - T, 18, 22, F1); floor(61.5, X1 - T, 30, 34, F1);
  // roof stair (floating steps) and the roof
  ramp(61.5, 63.6, 22, 30, F1, F2); steps(61.5, 63.6, 22, 30, F1, F2, 0x9a6b44, null);
  floor(X0 + T, X1 - T, Z0 + T, 18, F2); floor(X0 + T, X1 - T, 34, Z1 - T, F2); floor(X0 + T, 46, 18, 34, F2);
  floor(58, 61.5, 18, 34, F2); floor(61.5, X1 - T, 18, 22, F2); floor(61.5, X1 - T, 30, 34, F2);
  // archive stair down, the archive, the tunnel and the grotto
  ramp(X0 + T, 42.6, 20, 28, F0, FB); steps(X0 + T, 42.6, 20, 28, F0, FB, 0x8f8676, FB);
  floor(42.6, X1 - T, Z0 + T, Z1 - T, FB); floor(X0 + T, 42.6, Z0 + T, 20, FB); floor(X0 + T, 42.6, 28, Z1 - T, FB);
  floor(50.3, 52.1, Z1 - T - 0.2, 54, FB); ramp(50.3, 52.1, 54, 58, FB, FC);
  floor(42.5, 61.5, 58, 63, FC); floor(42.5, 46, 63, 75.5, FC); floor(58, 61.5, 63, 75.5, FC);

  // railings round the atrium void (gallery) and the stairwells
  rail([[46, 34], [46, 18], [58, 18], [58, 34], [54, 34]], F1); rail([[50, 34], [46, 34]], F1);
  rail([[50, 26], [50, 34]], F0); rail([[54, 26], [54, 34]], F0); // grand stair balustrades
  rail([[42.6, 20.6], [42.6, 28]], F0); rail([[61.5, 22], [61.5, 30]], F1, 0x8a6b4e); rail([[61.5, 22], [61.5, 30], [X1 - T, 30]], F2, 0x8a6b4e);

  // ================================================================ GROUND: foyer
  sign('THE BAY MONSTER', 52, F0 + 3.9, 19.9, Math.PI, 0.5, { bg: '#6b3f7b', fg: '#fbf3e4' });
  // Delphine's desk
  block(46.3, 48.7, F0, F0 + 1.0, 15.0, 15.9, TRIM, L.G); block(46.25, 48.75, F0 + 1.0, F0 + 1.06, 14.95, 15.95, CREAM);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(GOLD)); put(bell, 48.3, F0 + 1.06, 15.3);
  const guest = box(0.5, 0.05, 0.35, 0x2f6f78); put(guest, 47.2, F0 + 1.09, 15.3, 0.2);
  const GUEST = ['"Lovely. The cloud looked at me." (Paz, aged 7)', '"I have seen better spoons. I have not seen better museums." (anon.)', '"Where is the rest of the monster?" (B.) Reply underneath, in Delphine\'s writing: "There is no rest."', '"Came for the moon. Stayed for the moon." (a couple from Frostmouth)', '"Something downstairs ate my sandwich." (Oswaldo, staff)'];
  let gi = 0;
  interact.push({ obj: guest, label: 'Read the guest book', range: 2.4, photo: 'the museum guest book', act: () => { say('Guest book', GUEST[gi++ % GUEST.length]); if (gi === 1) api.fun('Signed the museum guest book', 'Museum of Probably Real Things. We wrote "The cloud looked at us too."'); } });
  let rang = 0;
  interact.push({ obj: bell, label: 'Ring the desk bell', range: 2.2, photo: 'the desk bell', act: () => { rang++; bell.scale.setScalar(1.3); setTimeout(() => bell.scale.setScalar(1), 150); say('Bell', rang < 3 ? '*ding*' : '*ding* (Far below, something very large goes "mrrr?")'); } });
  local('chars/character-female-f', 47.5, 16.6, Math.PI, () => api.state.metMonster ? [
    ['…Lo hai visto.', '…You saw him. Shh. Not a word. He gets shy.'],
    ['Mangia spoone. Tante spoone.', 'He eats spoons. So many spoons. That is why we collect them.'],
  ] : [
    ['Benvenuti! Gratis. Spoona, se vuoi.', 'Welcome! Entry is free. A spoon, if you like. We collect them. For… the collection.'],
    ['Il mostro? Ossa. Solo ossa. Certo.', 'The Bay Monster? Bones. Only bones. Certainly only bones.'],
    ['Giù? Archivio. Umido. Niente.', 'Downstairs? The archive. Damp. Nothing down there. Nothing at all.'],
    ['Kesto è museo di cose probabilmente vere.', 'Everything here is probably real. I checked most of it.'],
  ], 'idle', { name: 'Delphine' });
  // donation box
  const dbox = new THREE.Group(); { const b = box(0.6, 1.0, 0.45, TRIM); b.position.y = 0.5; dbox.add(b); const s = box(0.3, 0.03, 0.05, 0x2b2420); s.position.set(0, 1.01, 0); dbox.add(s); }
  put(dbox, 56, F0, 14.2); solid(55.65, 56.35, 13.9, 14.5, L.G); sign('DONATIONS\n(SPOONS ONLY)', 56, F0 + 1.45, 13.95, Math.PI, 0.3);
  let spoons = 0;
  interact.push({ obj: dbox, label: 'Drop in a spoon', range: 2.2, height: 1, photo: 'the spoon box', act: () => { spoons++; say('Donation box', spoons === 1 ? '*clink*. Somewhere far below you, something very big sighs happily.' : '*clink*. (A distant, contented "mrrrooo".)'); if (spoons === 1) api.fun('Donated a spoon', 'To the Museum of Probably Real Things. Something under the floor said thank you.'); } });
  // floor plan board
  const mapTex = canvasTex(320, 380, (c, w, h) => {
    c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, w, h); c.fillStyle = '#6b3f7b'; c.font = 'bold 26px Trebuchet MS'; c.fillText('MUSEUM GUIDE', 70, 36);
    c.font = '19px Trebuchet MS'; c.fillStyle = '#2b2420';
    ['ROOF  telescope · moon parking', 'UPSTAIRS  the Mayors · Weather Room', '        · Cactus Bay in miniature', 'HERE  the Bay Monster (bones)', '        · Hall of Spoons · Fish', '        · Things That Fell From the Sky', 'DOWNSTAIRS  archive', '        (staff only) (mostly)', 'FURTHER DOWN  there is no', '        further down'].forEach((l, i) => c.fillText(l, 18, 80 + i * 29));
    c.fillStyle = '#c8553d'; c.beginPath(); c.arc(40, 350, 9, 0, 7); c.fill(); c.fillStyle = '#2b2420'; c.fillText('you are here (probably)', 58, 356);
  });
  const board = picture(1.4, 1.66, mapTex, TRIM); put(board, 59.8, F0 + 1.6, Z0 + T + 0.06);
  interact.push({ obj: board, label: 'Read the museum guide', range: 2.6, photo: 'the museum guide', act: () => say('Museum guide', 'Roof: telescope, moon parking. Upstairs: the Mayors, the Weather Room, Cactus Bay in miniature. Here: the Bay Monster (bones), spoons, fish, things that fell from the sky. Downstairs: archive (staff only) (mostly). Further down: "there is no further down".') });
  put(spawn('holiday/bench', { width: 1.8 }), 61.7, F0, 16.6, -Math.PI / 2); solid(61.2, 62.3, 15.6, 17.6, L.G);
  // the guard by the stairs down, asleep
  const stool = spawn('furniture/stoolBar', { height: 0.5 }); put(stool, 43.9, F0, 18.9);
  const bruno = local('chars/character-worker', 43.9, 18.9, Math.PI / 2, [
    ['Zzz… archivio… nossa visita… zzz.', '(Asleep.) …archive… no visitors… …(still asleep).'],
    ['Hm? Giù? Oswaldo. Non chiedere della porta.', 'Hm? Downstairs is Oswaldo\'s. Do not ask him about the door. Zzz.'],
  ], 'sit', { name: 'Guard Bruno', y: F0 + 0.38 });
  bruno.face = false; solid(43.5, 44.3, 18.5, 19.3, L.G);
  sign('ARCHIVE ↓\nSTAFF ONLY (MOSTLY)', 41.5, F0 + 2.6, 19.95, Math.PI, 0.32, { bg: '#2b2420', fg: '#fbf3e4' });

  // ================================================================ GROUND: the atrium and the Bay Monster's bones
  const bones = new THREE.Group(), BONE = 0xf1e6cc;
  const spine = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25, z = -7 + t * 14, sc = 1 - Math.abs(t - 0.35) * 0.9;
    const v = box(0.34 * sc + 0.1, 0.3 * sc + 0.08, 0.38, BONE); v.position.set(Math.sin(t * 5) * 1.0, Math.sin(t * 7 + 1) * 0.45, z); bones.add(v); spine.push(v);
    if (i > 3 && i < 18) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.95 * sc + 0.2, 0.05, 4, 10, Math.PI * 0.85), mat(BONE)); r.rotation.set(0, Math.PI / 2, s > 0 ? -Math.PI / 2 - 0.2 : Math.PI / 2 + 0.2); r.position.copy(v.position); r.position.x += s * 0.05; r.rotation.z += Math.PI; bones.add(r); }
  }
  { const skull = new THREE.Group(); const cr = box(1.0, 0.8, 1.3, BONE); skull.add(cr); const sn = box(0.7, 0.45, 1.3, BONE); sn.position.set(0, -0.12, -1.1); skull.add(sn);
    for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0x3a3330)); eye.position.set(s * 0.42, 0.12, -0.35); skull.add(eye); const hn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), mat(BONE)); hn.position.set(s * 0.3, 0.6, 0.3); hn.rotation.x = 0.6; skull.add(hn); }
    for (let k = 0; k < 6; k++) { const th = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), mat(0xfffbef)); th.position.set(-0.28 + k * 0.11, -0.42, -1.5 + (k % 2) * 0.1); th.rotation.x = Math.PI; skull.add(th); }
    const jaw = box(0.62, 0.12, 1.2, BONE); jaw.position.set(0, -0.55, -0.9); jaw.rotation.x = 0.18; skull.add(jaw);
    skull.position.set(spine[0].position.x, spine[0].position.y + 0.15, -7.9); bones.add(skull); }
  for (const s of [-1, 1]) for (const zi of [6, 16]) { const fin = box(1.2, 0.06, 0.5, BONE); fin.position.set(spine[zi].position.x + s * 0.9, spine[zi].position.y - 0.5, spine[zi].position.z); fin.rotation.z = s * 0.5; bones.add(fin); }
  put(bones, 52, F0 + 6.0, 26);
  for (const i of [2, 12, 22]) { const p = spine[i].position, len = F2 - (F0 + 6.0 + p.y); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, len, 3), mat(0x555555)); w.position.set(52 + p.x, F0 + 6.0 + p.y + len / 2, 26 + p.z); g.add(w); }
  life.push(t => { bones.rotation.y = Math.sin(t * 0.21) * 0.05; bones.position.y = F0 + 6.0 + Math.sin(t * 0.33) * 0.05; });
  plaqueAt('THE BAY MONSTER (BONES). Assembled 1991 from bones found on the beach. Some of the bones are driftwood. Some of the driftwood is bones. The monster itself is, of course, not real. (Signed, Delphine.)', 'The Bay Monster (bones)', 52, F0 + 0.9, 21.6, Math.PI, 3);
  block(51.7, 52.3, F0, F0 + 0.7, 21.7, 22.2, 0x8a6b4e, L.G);
  for (const [k, x, z] of [['chars/character-male-c', 49.3, 23.2], ['chars/character-female-b', 55.0, 23.4]]) {
    const v = local(k, x, z, Math.atan2(52 - x, 26 - z), [['Oooh.', 'Look at the size of it. Imagine if it was real. (Imagine.)']], 'idle', { name: 'Visitor' }); v.face = false;
    v.obj.children[0].rotation.x = -0.12; // looking up
  }

  // ================================================================ GROUND: Things That Fell From the Sky (west)
  sign('THINGS THAT FELL FROM THE SKY', 44.5, F0 + 3.7, 29.2, Math.PI, 0.38, { bg: '#2f6f78', fg: '#fbf3e4' });
  const meteor = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mat(0x4a403c)); meteor.position.y = 0.32;
  const mG = new THREE.Group(); mG.add(meteor); const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xff8a3d })); glow.position.set(0.12, 0.42, 0.18); mG.add(glow);
  life.push(t => glow.material.color.setHSL(0.06, 1, 0.45 + Math.sin(t * 2) * 0.1));
  plinth(41.5, 30, F0, L.G, mG, 'A Meteorite', 'A METEORITE. Fell on the bandstand, 1962. Still warm. Please do not cook on it. (Marisol has asked.)', { ry: Math.PI / 2 });
  const fish = spawn('food/fish', { width: 0.6 }); fish.rotation.z = 0.3;
  const fG = new THREE.Group(); fG.add(fish); fish.position.y = 0.15;
  plinth(41.5, 32.8, F0, L.G, fG, 'The Rain Fish', 'THE RAIN FISH. It rained fish for nine minutes in 1953. This is the only one who stayed. His name is Neville.', { ry: Math.PI / 2, glass: true });
  const shoe = new THREE.Group(); { const s1 = box(0.3, 0.14, 0.55, 0xc8553d); s1.position.y = 0.07; shoe.add(s1); const s2 = box(0.28, 0.2, 0.22, 0xc8553d); s2.position.set(0, 0.2, 0.15); shoe.add(s2); }
  plinth(41.5, 35.6, F0, L.G, shoe, 'One Shoe', 'ONE SHOE. Fell out of a clear blue sky, 1988. Size 9. If you are missing a left shoe and you were flying in 1988, please see Delphine.', { ry: Math.PI / 2 });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshLambertMaterial({ color: 0x9fd8f0, transparent: true, opacity: 0.7 })); drop.scale.y = 1.25; drop.position.y = 0.32;
  const dG = new THREE.Group(); dG.add(drop);
  plinth(41.5, 38.4, F0, L.G, dG, 'A Frozen Raindrop', 'A FROZEN RAINDROP. From Frostmouth, up the line. Melts a little every summer and refreezes every winter. Older than the town.', { ry: Math.PI / 2 });
  // escaped balloons, gathered against the ceiling (the balloon seller said they all end up here)
  const balloons = [];
  [0xe0503f, 0xf2c94c, 0x3d9ea8, 0xf4a6b7, 0x7fa36b, 0x8e7cc3, 0xfbf8f1, 0xe0503f, 0x3d9ea8].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat(c)); b.scale.y = 1.2;
    const bx = 43.2 + (i % 3) * 0.9, bz = 33 + Math.floor(i / 3) * 1.6, by = F1 - 0.75 - (i % 2) * 0.15; put(b, bx, by, bz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.2, 3), mat(0x5a4e44)); put(st, bx, by - 0.9, bz);
    balloons.push([b, st, bx, by, bz, i]);
  });
  life.push(t => balloons.forEach(([b, st, bx, by, bz, i]) => { const dx = Math.sin(t * 0.5 + i) * 0.1, dy = Math.sin(t * 0.8 + i * 2) * 0.05; b.position.set(bx + dx, by + dy, bz); st.position.set(bx + dx, by + dy - 0.9, bz); }));
  sign('ESCAPED BALLOONS\n(ongoing)', 44.5, F1 - 1.9, 36.2, -Math.PI / 2, 0.28);

  // ================================================================ GROUND: the Hall of Spoons (east)
  sign('THE HALL OF SPOONS', 60.5, F0 + 3.7, 20.4, Math.PI, 0.42, { bg: '#c9a03a', fg: '#2b2420' });
  const spoonTex = canvasTex(1024, 200, (c, w, h) => {
    c.fillStyle = '#7a2638'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 40; k++) { const x = 14 + k * 25 + (r % 2) * 12, y = 20 + r * 46, a = ((k * 7 + r * 3) % 9 - 4) * 0.05;
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = ['#d9dde2', '#c9ccd1', '#e8d08a', '#b8bcc2'][(k + r) % 4]; c.beginPath(); c.ellipse(0, 0, 5, 8, 0, 0, 7); c.fill(); c.fillRect(-1.5, 6, 3, 26); c.restore(); }
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 2.6), new THREE.MeshLambertMaterial({ map: spoonTex })); put(wall, X1 - T - 0.05, F0 + 2.0, 29, -Math.PI / 2);
  block(X1 - T - 0.12, X1 - T - 0.02, F0 + 0.62, F0 + 0.7, 22.2, 35.8, GOLD); block(X1 - T - 0.12, X1 - T - 0.02, F0 + 3.3, F0 + 3.38, 22.2, 35.8, GOLD);
  interact.push({ obj: wall, label: 'Read: The Spoon Wall', range: 4, photo: 'the Spoon Wall', act: () => say('Plaque', 'THE SPOON WALL. 1,204 spoons, each donated by a visitor. Count them. (Please do not count them. People have tried. It is never 1,204.)') });
  const spoon = (len = 0.7, c = 0xc9ccd1) => { const s = new THREE.Group(); const hd = box(0.06, 0.03, len, c); hd.position.set(0, 0.1, -len / 2 + 0.1); s.add(hd); const bw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), mat(c)); bw.scale.set(0.9, 0.35, 1.3); bw.position.set(0, 0.1, 0.2); s.add(bw); s.rotation.y = 0.5; return s; };
  plinth(61.5, 24, F0, L.G, spoon(), 'The Second Spoon', 'THE SECOND SPOON. Came right after the First Spoon. Has never got over it.', { ry: -Math.PI / 2, glass: true });
  const fork = new THREE.Group(); { const h = box(0.06, 0.03, 0.5, 0xc9ccd1); h.position.y = 0.1; fork.add(h); for (let k = 0; k < 3; k++) { const p = box(0.02, 0.03, 0.25, 0xc9ccd1); p.position.set(-0.05 + k * 0.05, 0.1, 0.36); fork.add(p); } fork.rotation.y = -0.4; }
  plinth(61.5, 28.5, F0, L.G, fork, 'A Fork (controversial)', 'A FORK. Controversial. Please do not argue in front of the fork. It can hear you.', { ry: -Math.PI / 2, glass: true });
  plinth(61.5, 33, F0, L.G, null, 'Reserved: a wooden spoon', 'SPACE RESERVED for a wooden spoon from the woods up the line. A very big man there carves them, and is very sorry about it. If you are going that way, we would be so grateful.', { ry: -Math.PI / 2, glass: true });
  plinth(61.5, 37.5, F0, L.G, spoon(1.6, 0xe8d08a), 'The Big Spoon', 'THE BIG SPOON. For soup emergencies. Has been used twice. We do not talk about the second time.', { ry: -Math.PI / 2 });

  // ================================================================ GROUND: the fish (south wall)
  const tankZ0 = 38.4, tankZ1 = Z1 - T - 0.05;
  block(46.4, 57.6, F0, F0 + 0.55, tankZ0 - 0.05, tankZ1, TRIM, L.G); block(46.4, 57.6, F0 + 2.55, F0 + 2.7, tankZ0 - 0.05, tankZ1, TRIM);
  block(46.5, 57.5, F0 + 0.55, F0 + 0.7, tankZ0, tankZ1, 0xe9d7a8);
  const water = new THREE.Mesh(new THREE.BoxGeometry(11, 1.85, tankZ1 - tankZ0), new THREE.MeshLambertMaterial({ color: 0x5fc0d8, transparent: true, opacity: 0.35, depthWrite: false })); put(water, 52, F0 + 1.62, (tankZ0 + tankZ1) / 2);
  for (let k = 0; k < 9; k++) { const sw = box(0.06, 0.6 + (k % 3) * 0.3, 0.06, 0x3f8f4a); put(sw, 46.9 + k * 1.3, F0 + 1.0 + (k % 3) * 0.15, (tankZ0 + tankZ1) / 2 + 0.2); life.push(t => { sw.rotation.z = Math.sin(t * 1.3 + k) * 0.25; }); }
  put(spawn('pirate/chest', { height: 0.35 }), 53.5, F0 + 0.7, (tankZ0 + tankZ1) / 2 + 0.1, 0.4);
  const fishes = [];
  for (let k = 0; k < 8; k++) {
    const f = new THREE.Group(); const c = [0xf28c38, 0xf2c94c, 0x3d9ea8, 0xe0503f, 0x8e7cc3][k % 5];
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(c)); bd.scale.set(1, 0.8, 1.6); f.add(bd);
    const tl = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 4), mat(c)); tl.rotation.x = -Math.PI / 2; tl.position.z = -0.27; f.add(tl);
    put(f, 52, F0 + 1.0 + (k % 4) * 0.35, (tankZ0 + tankZ1) / 2 - 0.1 + (k % 2) * 0.2); fishes.push([f, k]);
  }
  life.push((t, dt) => fishes.forEach(([f, k]) => { const s = 0.25 + k * 0.03, ph = k * 1.7, x = 52 + Math.sin(t * s + ph) * 5, vx = Math.cos(t * s + ph);
    f.position.x = x; f.position.y = F0 + 1.0 + (k % 4) * 0.35 + Math.sin(t * 0.9 + k) * 0.08; turnTo(f, vx > 0 ? Math.PI / 2 : -Math.PI / 2, dt, 3); f.children[1].rotation.y = Math.sin(t * 8 + k) * 0.4; }));
  sign('FISH WHO SAID NO\nTO THE SALTY SPOON', 52, F0 + 3.15, tankZ0 - 0.08, Math.PI, 0.34);
  interact.push({ obj: water, label: 'Tap the glass', range: 2.6, photo: 'the fish who said no', act: () => say('A small sign', 'PLEASE DO NOT TAP THE GLASS. — The Fish') });
  for (const x of [48, 56]) { put(spawn('holiday/bench', { width: 1.8 }), x, F0, 36.2, 0); solid(x - 0.95, x + 0.95, 35.8, 36.6, L.G); }
  local('chars/character-female-e', 47.6, 36.2, 0, [['Shh. Guardo i pesci.', 'Shh. I am watching the fish. The orange one has a plan.']], 'sit', { name: 'Fish Watcher' }).face = false;
  local('chars/character-male-a', 56.4, 36.2, 0, [['Neville è più bravo.', 'I prefer Neville. He fell out of the sky. These ones just swim.']], 'sit', { name: 'Fish Critic' }).face = false;

  // ================================================================ GALLERY: the Mayors (north)
  const face = (draw) => canvasTex(208, 272, (c, w, h) => { draw(c, w, h); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 6; c.strokeRect(0, 0, w, h); });
  const person = (c, bg, skin, coat, extra) => { c.fillStyle = bg; c.fillRect(0, 0, 208, 272); c.fillStyle = coat; c.beginPath(); c.ellipse(104, 272, 86, 80, 0, Math.PI, 0); c.fill();
    c.fillStyle = skin; c.beginPath(); c.ellipse(104, 120, 48, 58, 0, 0, 7); c.fill(); c.fillStyle = '#2b2420'; c.beginPath(); c.arc(86, 112, 5, 0, 7); c.arc(122, 112, 5, 0, 7); c.fill();
    c.strokeStyle = '#2b2420'; c.lineWidth = 3; c.beginPath(); c.arc(104, 140, 14, 0.2, Math.PI - 0.2); c.stroke(); extra?.(c); };
  const portraits = [
    [42.5, null, 'Mayor No. 1', null],
    [46.5, face(c => person(c, '#8e7cc3', '#e8b98f', '#6b3f7b', c => { c.fillStyle = '#c8553d'; c.beginPath(); c.ellipse(104, 70, 70, 40, 0, Math.PI, 0); c.fill(); c.fillRect(34, 70, 140, 26); })), 'Mayor Ottoline Brask', 'MAYOR No. 2, OTTOLINE BRASK. Built the sea wall, the pier and the hair. (Her bust is in the garden.)'],
    [50.5, face(c => { c.fillStyle = '#7fa36b'; c.fillRect(0, 0, 208, 272); c.fillStyle = '#8a6b3c'; c.beginPath(); c.ellipse(104, 200, 80, 56, 0, Math.PI, 0); c.fill(); c.fillStyle = '#9bbf4a'; c.beginPath(); c.ellipse(104, 120, 36, 30, 0, 0, 7); c.fill(); c.fillStyle = '#2b2420'; c.fillRect(70, 50, 68, 46); c.fillRect(54, 92, 100, 8); c.beginPath(); c.arc(92, 116, 4, 0, 7); c.arc(118, 116, 4, 0, 7); c.fill(); }), 'Mayor Gerald', 'MAYOR No. 3, GERALD (a tortoise), 1961–1998. Resigned to carry the post. Still has one letter from 1998 to deliver. Nearly there.'],
    [54.5, face(c => person(c, '#f2c94c', '#d9a06b', '#3d9ea8', c => { c.fillStyle = '#5a3b22'; c.beginPath(); c.ellipse(104, 74, 50, 26, 0, Math.PI, 0); c.fill(); c.fillStyle = '#fff8c0'; c.fillRect(140, 190, 30, 44); c.fillStyle = '#f2e05a'; c.fillRect(140, 200, 30, 34); })), 'Mayor Pip (acting)', 'MAYOR No. 4, PIP. Acting. Self-appointed. Tuesdays only. Beat the train.'],
  ];
  let peeked = false;
  for (const [x, tex, title, text] of portraits) {
    if (tex) { const p = picture(1.3, 1.7, tex); put(p, x, F1 + 2.1, Z0 + T + 0.06); plaqueAt(text, title, x, F1 + 0.95, Z0 + T + 0.1, 0); continue; }
    // No. 1, under a cloth
    const cactusTex = face(c => { c.fillStyle = '#e9cf96'; c.fillRect(0, 0, 208, 272); c.fillStyle = '#5f9e4a'; c.fillRect(80, 60, 48, 212); c.fillRect(40, 120, 30, 20); c.fillRect(40, 80, 20, 60); c.fillRect(138, 140, 30, 20); c.fillRect(148, 96, 20, 64);
      c.fillStyle = '#c8553d'; c.save(); c.translate(104, 170); c.rotate(-0.5); c.fillRect(-60, -10, 120, 20); c.restore(); c.fillStyle = '#e0b040'; c.beginPath(); c.moveTo(84, 60); c.lineTo(90, 36); c.lineTo(104, 52); c.lineTo(118, 36); c.lineTo(124, 60); c.fill();
      c.fillStyle = '#2b2420'; c.beginPath(); c.arc(96, 90, 4, 0, 7); c.arc(114, 90, 4, 0, 7); c.fill(); });
    const p = picture(1.3, 1.7, cactusTex); put(p, x, F1 + 2.1, Z0 + T + 0.06);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 0.06), mat(0x7b6a8f)); put(cloth, x, F1 + 2.05, Z0 + T + 0.14);
    plaqueAt('MAYOR No. 1. We do not discuss Mayor No. 1.', 'Mayor No. 1', x, F1 + 0.95, Z0 + T + 0.1, 0);
    interact.push({ obj: cloth, label: 'Peek under the cloth', range: 2.6, photo: 'Mayor No. 1', visible: () => !peeked, act: () => { peeked = true; cloth.scale.y = 0.25; cloth.position.y = F1 + 2.95;
      say('You', 'It is a portrait of a cactus. Wearing the mayor\'s sash. And a very small crown. (Delphine\'s gift shop cactus "was once a man". Hmm.)'); api.fun('Peeked at Mayor No. 1', 'Upstairs at the museum. Mayor No. 1 was a cactus. We do not discuss it.'); } });
  }
  { const p = picture(1.3, 1.7, face(c => { c.fillStyle = '#e9e1cf'; c.fillRect(0, 0, 208, 272); c.fillStyle = '#9a6b44'; c.fillRect(60, 120, 88, 14); c.fillRect(66, 134, 10, 90); c.fillRect(132, 134, 10, 90); c.fillRect(66, 50, 12, 84); c.fillRect(130, 50, 12, 84); c.fillRect(66, 50, 76, 12); })); put(p, 58.2, F1 + 2.1, Z0 + T + 0.06);
    plaqueAt('MAYOR No. 5 (current). She was out when the painter came. She is usually out. She is very busy being out.', 'Mayor No. 5', 58.2, F1 + 0.95, Z0 + T + 0.1, 0); }
  put(spawn('holiday/bench', { width: 1.8 }), 50.5, F1, 16.4, Math.PI); solid(49.6, 51.4, 16.0, 16.8, L.U);
  // Cactus Bay in miniature (with a tiny train, and a tiny museum, which has a tiny model in it, probably)
  const dio = new THREE.Group(); const DW = 3.6, DD = 2.8;
  { const tb = box(DW + 0.2, 0.9, DD + 0.2, 0x8a6b4e); tb.position.y = 0.45; dio.add(tb);
    const sea = box(DW, 0.04, DD * 0.35, 0x3aa5d0); sea.position.set(0, 0.92, DD * 0.32); dio.add(sea); const sand = box(DW, 0.05, DD * 0.65, 0xe9cf96); sand.position.set(0, 0.92, -DD * 0.17); dio.add(sand);
    const trk = box(DW, 0.02, 0.06, 0x6b4a33); trk.position.set(0, 0.95, -DD / 2 + 0.15); dio.add(trk);
    [0xc8553d, 0x5fb0b7, 0x9dbf8e, 0xf0a27a, 0xe8c48f, 0xe2b97f, 0xf4a6b7, 0xf2c94c, 0xf3ead8, 0xe9a0a0].forEach((c, i) => { const s = box(0.22, 0.2, 0.2, c); s.position.set(-1.25 + i * 0.25 + (i > 4 ? 0.2 : 0), 1.04, -DD / 2 + 0.55); dio.add(s); });
    const mus = box(0.5, 0.35, 0.55, STONE); mus.position.set(1.45, 1.12, -0.5); dio.add(mus); const md = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 6, 0, 7, 0, Math.PI / 2), glassMat); md.position.set(1.45, 1.3, -0.5); dio.add(md);
    const wh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 4, 16), mat(CREAM)); wh.position.set(-1.1, 1.3, -0.1); dio.add(wh); dio.userData.wheel = wh;
    const shp = spawn('pirate/ship-pirate-large', { length: 0.55 }); shp.position.set(0, 0.94, DD * 0.38); shp.rotation.y = Math.PI / 2; dio.add(shp);
    const pr = box(0.06, 0.02, 0.9, 0x9a6b44); pr.position.set(0, 0.95, 0.3); dio.add(pr); }
  const tinyTrain = new THREE.Group(); for (let k = 0; k < 3; k++) { const c = box(0.24, 0.12, 0.1, [0x2b2420, 0xc8553d, 0xc8553d][k]); c.position.x = -k * 0.27; tinyTrain.add(c); } tinyTrain.position.set(0, 1.03, -DD / 2 + 0.15); dio.add(tinyTrain);
  put(dio, 60.8, F1, 15.3); solid(58.9, 62.7, 13.8, 16.8, L.U);
  life.push(t => { tinyTrain.position.x = Math.sin(t * 0.15) * 1.5; dio.userData.wheel.rotation.z = -t * 0.12; });
  sign('CACTUS BAY IN MINIATURE', 60.8, F1 + 1.55, 13.0, 0, 0.32);
  interact.push({ obj: dio, label: 'Look closely at the model', range: 2.8, height: 1, photo: 'Cactus Bay in miniature', act: () => say('You', 'In the tiny museum\'s window, a tiny someone is bent over a tiny model. They look up. They wave. You wave back.') });
  for (const [x, z, ry] of [[47.5, 17.3, 0], [56.6, 17.4, 0.1]]) { const v = local(x < 50 ? 'chars/character-female-c' : 'chars/character-male-g', x, z, ry, [['Da quassù è più grande.', 'From up here it looks bigger. And a bit like it is smiling.']], 'idle', { name: 'Visitor', y: F1 }); v.face = false; }

  // ================================================================ GALLERY: the Weather Room (west)
  sign('THE WEATHER ROOM\n(please close the jars)', 43.2, F1 + 3.4, 18.3, Math.PI, 0.36, { bg: '#2f6f78', fg: '#fbf3e4' });
  const jar = (z, inner, title, text) => {
    const g2 = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.85, 14, 1, true), glassMat); gl.position.y = 0.43; g2.add(gl);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14), mat(GOLD)); lid.position.y = 0.88; g2.add(lid); g2.add(inner);
    plinth(41.4, z, F1, L.U, g2, title, text, { ry: Math.PI / 2 });
  };
  { const rc = new THREE.Group(); for (const [x, y, r] of [[0, 0.68, 0.14], [0.12, 0.66, 0.11], [-0.12, 0.66, 0.11]]) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xdfe5ea)); p.position.set(x, y, 0); rc.add(p); }
    const drops = []; for (let k = 0; k < 7; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 3), new THREE.MeshBasicMaterial({ color: 0x6fb7e6 })); rc.add(d); drops.push(d); }
    life.push(t => drops.forEach((d, k) => { const ph = ((t * 0.9 + k / 7) % 1); d.position.set(-0.1 + (k % 4) * 0.07, 0.58 - ph * 0.55, (k % 3 - 1) * 0.06); }));
    jar(20.5, rc, 'A Small Rain', 'A SMALL RAIN. Caught over the pier, 1979. Has been raining in this jar ever since. Very calming. Do not open on a Tuesday.'); }
  { const lc = new THREE.Group(); const cl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), mat(0x6b6f7a)); cl.position.y = 0.72; cl.scale.set(1.5, 0.8, 1.2); lc.add(cl);
    const bolt = new THREE.Group(); [[0, 0.6, 0.3], [0.04, 0.48, -0.4], [-0.02, 0.36, 0.4], [0.03, 0.24, -0.3]].forEach(([x, y, r]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff27a })); b.position.set(x, y, 0); b.rotation.z = r; bolt.add(b); }); lc.add(bolt);
    life.push(t => { bolt.visible = Math.sin(t * 13) > 0.6 && Math.sin(t * 1.7) > 0.3; });
    jar(24, lc, 'Some Lightning', 'SOME LIGHTNING. Struck the bandstand, 1962, and was quite pleased with itself. Kept for good behaviour.'); }
  { const fc = new THREE.Group(); const puffs = []; for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe6e8ea, transparent: true, opacity: 0.55, depthWrite: false })); fc.add(p); puffs.push(p); }
    life.push(t => puffs.forEach((p, k) => p.position.set(Math.sin(t * 0.3 + k * 2) * 0.13, 0.2 + k * 0.1, Math.cos(t * 0.25 + k) * 0.13)));
    jar(27.5, fc, 'Fog', 'FOG. From Frostmouth, up the line. Sent down in exchange for some of our sun. We think we got the better deal.'); }
  { const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.8, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8 })); sb.position.y = 0.42; sb.rotation.z = 0.35; const sg = new THREE.Group(); sg.add(sb);
    life.push(t => { sb.material.opacity = 0.6 + Math.sin(t * 1.4) * 0.25; });
    jar(31, sg, 'A Sunbeam', 'A SUNBEAM, 1983. Came in through the window and liked it here. Marisol borrows it on cloudy days, for the bread.'); }
  { const wc = new THREE.Group(); const rib = box(0.03, 0.5, 0.01, 0xe0503f); rib.position.y = 0.45; wc.add(rib); const lf = box(0.08, 0.02, 0.06, 0x7fa36b); lf.position.y = 0.3; wc.add(lf);
    life.push(t => { rib.rotation.z = Math.sin(t * 9) * 0.6; rib.rotation.x = Math.sin(t * 6) * 0.3; lf.rotation.y = t * 4; lf.position.x = Math.sin(t * 3) * 0.15; });
    plinth(44.8, 33, F1, L.U, (() => { const g2 = new THREE.Group(); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.85, 14, 1, true), glassMat); gl.position.y = 0.43; g2.add(gl); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14), mat(GOLD)); lid.position.y = 0.88; g2.add(lid); g2.add(wc); return g2; })(), 'Wind', 'WIND. Keep the lid on. (It got out once. There were hats everywhere. Some are still on the roof.)', { ry: -Math.PI / 2 }); }

  // ================================================================ GALLERY: a scarf passing through (east), and up onto the roof, and away
  const scarfTex = canvasTex(64, 256, (c) => { for (let k = 0; k < 16; k++) { c.fillStyle = ['#c8553d', '#f2c94c', '#3d9ea8', '#fbf3e4'][k % 4]; c.fillRect(0, k * 16, 64, 16); } });
  scarfTex.wrapS = scarfTex.wrapT = THREE.RepeatWrapping;
  const sp = [[68, F1 + 2.6, 19.4], [X1, F1 + 2.1, 19.4], [63.1, F1 + 0.06, 20.4], [62.6, F1 + 0.06, 21.7], [63.45, F1 + 1.0, 22.3], [63.45, F2 + 1.0, 29.8], [62.8, F2 + 0.06, 31.6], [60, F2 + 0.06, 32.6], [59.6, F2 + 0.06, 24], [59.6, F2 + 0.06, 14], [59.6, F2 + 1.05, Z0], [59.6, F0 + 3.5, 10.5], [70, F0 + 0.3, 4], [100, 0.4, 2.6]].map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(sp, false, 'catmullrom', 0.2);
  const st2 = scarfTex.clone(); st2.needsUpdate = true; st2.repeat.set(1, 40);
  const scarf = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.07, 5), new THREE.MeshLambertMaterial({ map: st2 })); scarf.scale.y = 1; g.add(scarf);
  sign('NOT AN EXHIBIT', 62.8, F1 + 1.5, 19.0, -Math.PI / 2, 0.3, { bg: '#c8553d', fg: '#fbf3e4' });
  plaqueAt('NOT AN EXHIBIT. A scarf came in through this window on Tuesday and has not stopped coming. We have decided to let it pass through. It goes up the stairs, across the roof, and off towards the line. If you are going that way, it belongs to someone.', 'A scarf, passing through', 62.9, F1 + 1.0, 19.0, -Math.PI / 2);
  const scarfAnchor = new THREE.Object3D(); put(scarfAnchor, 62.7, F1 + 0.3, 21.0);
  interact.push({ obj: scarfAnchor, label: 'Give the scarf a little tug', range: 3, height: 0, photo: 'a very long scarf', visible: () => true, act: () => { say('You', 'You tug. It keeps coming, and coming. You stop. Far off up the line, somebody sneezes.'); if (!api.state.scarfTug) { api.state.scarfTug = true; api.fun('Tugged the very long scarf', 'It came in a museum window in Cactus Bay and went out over the roof. Somebody up the line sneezed.'); } } });

  // ================================================================ GALLERY: the painter, lost property (south)
  const easel = new THREE.Group(); for (const s of [-1, 1]) { const l = box(0.05, 1.7, 0.05, 0x9a6b44); l.position.set(s * 0.35, 0.85, 0); l.rotation.z = s * 0.12; easel.add(l); }
  const paint = canvasTex(160, 120, (c) => { c.fillStyle = '#bfe3f2'; c.fillRect(0, 0, 160, 120); c.fillStyle = '#3aa5d0'; c.fillRect(0, 78, 160, 42); c.fillStyle = '#5f9e4a'; c.beginPath(); c.ellipse(80, 78, 60, 24, 0, Math.PI, 0); c.fill(); c.beginPath(); c.ellipse(132, 54, 18, 14, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(138, 50, 5, 0, 7); c.fill(); c.fillStyle = '#2b2420'; c.beginPath(); c.arc(139, 50, 2.5, 0, 7); c.fill(); c.strokeStyle = '#2b2420'; c.lineWidth = 2; c.beginPath(); c.arc(136, 58, 6, 0.2, Math.PI - 0.2); c.stroke(); });
  const canvasM = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshLambertMaterial({ map: paint })); canvasM.position.set(0, 1.35, 0.05); canvasM.rotation.x = -0.1; easel.add(canvasM);
  put(easel, 48.2, F1, 35.3, Math.PI); solid(47.7, 48.7, 35.0, 35.6, L.U);
  local('chars/character-female-d', 48.2, 36.2, Math.PI, [
    ['Dipingo le ossa.', 'I paint him from the bones.'],
    ['…ma lo dipingo come è.', '…but I paint him how he looks. (On the canvas, the monster is green, round, and smiling.)'],
  ], 'interact-right', { name: 'The Painter', y: F1 });
  const cab = new THREE.Group(); { const b = box(3.8, 2.0, 0.6, 0x8a6b4e); b.position.y = 1.0; cab.add(b); for (const y of [0.7, 1.35]) { const s = box(3.6, 0.04, 0.5, CREAM); s.position.set(0, y, -0.05); cab.add(s); } const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), glassMat); gl.position.set(0, 1.0, -0.31); gl.rotation.y = Math.PI; cab.add(gl); }
  const mitten = new THREE.Group(); { const m1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(0x3d6fb0)); m1.scale.set(1, 1.4, 0.5); mitten.add(m1); const th = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(0x3d6fb0)); th.position.set(0.11, 0.02, 0); mitten.add(th); }
  mitten.position.set(-1.2, 0.85, -0.05); cab.add(mitten);
  const bottle = spawn('pirate/bottle', { height: 0.4 }); bottle.position.set(0.1, 1.38, -0.05); bottle.rotation.z = Math.PI / 2; cab.add(bottle);
  const umb = box(0.06, 0.06, 0.9, 0x2b2420); umb.position.set(1.0, 0.76, -0.05); umb.rotation.y = Math.PI / 2; cab.add(umb);
  const key = box(0.12, 0.02, 0.05, GOLD); key.position.set(-0.4, 0.74, -0.1); cab.add(key);
  put(cab, 60.6, F1, Z1 - T - 0.32); solid(58.6, 62.6, Z1 - T - 0.65, Z1 - T, L.U);
  sign('LOST & PROBABLY FOUND', 60.6, F1 + 2.35, Z1 - T - 0.66, Math.PI, 0.32);
  interact.push({ obj: cab, label: 'Look at the lost property', range: 2.8, height: 1.1, photo: 'Lost & Probably Found', act: () => say('Labels', 'A single blue mitten ("off the 5:15, owner heading north, probably cold"). A key to nothing. An umbrella that only opens indoors. A bottle with a message in it: "To whoever finds this. The lighthouse at the end of the line is lonely. Please visit. — L."') });
  put(spawn('holiday/bench', { width: 1.8 }), 55, F1, 38.8, Math.PI); solid(54.1, 55.9, 38.4, 39.2, L.U);
  local('chars/character-male-d', 55, 38.8, Math.PI, [['Silenzio. Il museo pensa.', 'Shh. The museum is thinking.']], 'sit', { name: 'Old Man on a Bench', y: F1 }).face = false;

  // ================================================================ ROOF: telescope, moon parking, a sunbather, gulls
  const scope = new THREE.Group(); for (const a of [0, 2.1, 4.2]) { const l = box(0.04, 1.2, 0.04, 0x2b2420); l.position.set(Math.cos(a) * 0.25, 0.55, Math.sin(a) * 0.25); l.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); scope.add(l); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.2, 10), mat(GOLD)); tube.position.set(0, 1.25, 0.25); tube.rotation.x = Math.PI / 2 - 0.35; scope.add(tube);
  put(scope, 43.5, F2, 37.2); solid(43.2, 43.8, 36.9, 37.5, L.R);
  const VIEWS = ['The Salty Spoon. The cook is hiding a spoon in his hat. He looks around. He hides another one.', 'Far out at sea: a long green hump. Then another. Then nothing. Then a very happy splash.', 'Back up the line, Old Prickly. From here he is definitely waving.', 'On the horizon, snow. Frostmouth is that way. Somebody up there is missing a mitten.', 'The train. Somebody in the lounge car is looking back at you through a telescope. No. It is a cup.'];
  let vi = 0;
  interact.push({ obj: scope, label: 'Look through the telescope', range: 2.4, height: 1.2, photo: 'the view from the museum roof', act: () => { say('Telescope', VIEWS[vi++ % VIEWS.length]); if (vi === 1) api.fun('Looked through the museum telescope', 'From the roof of the museum. We saw something long and green out at sea. It was happy.'); } });
  block(48.5, 50.5, F2, F2 + 0.02, 35.2, 37.2, 0xfbf3e4); block(48.6, 50.4, F2, F2 + 0.025, 35.3, 37.1, 0xd8c39a);
  sign('MOON PARKING\n(nights only)', 49.5, F2 + 1.0, 35.0, Math.PI, 0.3);
  plaqueAt('MOON PARKING. The Spare Moon is brought up here at night so it can see the real one. They get on well.', 'Moon Parking', 49.5, F2 + 0.4, 37.3, 0);
  for (const x of [54, 56.2]) { const ch = new THREE.Group(); const s1 = box(0.6, 0.05, 1.2, 0x3d9ea8); s1.rotation.x = -0.15; s1.position.y = 0.35; ch.add(s1); const s2 = box(0.6, 0.05, 0.8, 0x3d9ea8); s2.position.set(0, 0.7, 0.75); s2.rotation.x = -1.0; ch.add(s2); put(ch, x, F2, 37); solid(x - 0.35, x + 0.35, 36.3, 38.1, L.R); }
  local('chars/character-female-f', 54, 37.2, 0, [['Zzz… sole… zzz.', '(She is asleep in the sun, on the roof of a museum. She has the best job in Cactus Bay. She does not have a job.)']], 'sit', { name: 'Abuela Ines', y: F2 + 0.15, height: 1.6 }).face = false;
  local('chars/character-male-g', 55.4, 35.4, Math.PI * 0.85, [['Shh. Dorme. Io guardo il mare per lei.', 'Shh, she is sleeping. I watch the sea for both of us. Took the lift. Slow, like the train. Good.'], ['Il mostro? Stamattina. Ha sbadigliato.', 'The Bay Monster? This morning. He yawned. Do not tell Delphine, she will want a plaque.']], 'wheelchair-sit', { name: 'Abuelo Tito', y: F2, chair: 'chars/wheelchair-deluxe' });
  { const pole = box(0.08, 4, 0.08, 0xfbf3e4); put(pole, 45, F2 + 2, 13.5); const fl = textSprite('?', { size: 0.9, bg: '#6b3f7b', fg: '#fbf3e4' }); put(fl, 45.45, F2 + 3.6, 13.5, Math.PI / 2); life.push(t => { fl.rotation.y = Math.PI / 2 + Math.sin(t * 1.5) * 0.2; }); solid(44.8, 45.2, 13.3, 13.7, L.R); }
  for (const [x, z] of [[45, 13.2], [57, 13.2], [63.2, 36], [40.8, 30], [47, 39.2]]) { put(spawn('nature/cactus_short', { height: 0.7 }), x, F2, z, x); }
  for (const [x, z, r] of [[44.2, Z0 + 0.2, 0], [53.5, Z0 + 0.2, 0.4], [X1 - 0.2, 33, 1.6]]) critter(gull(), 'gull-sit', x, F2 + 1.08, z, r);

  // ================================================================ BASEMENT: the archive
  const ARCH = 0x6b5a48;
  const shelf = (x0, x1, z, labels) => {
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 1.6)) block(x - 0.04, x + 0.04, FB, FB + 2.6, z - 0.32, z + 0.32, ARCH);
    for (const y of [0.1, 0.75, 1.4, 2.05]) block(x0, x1, FB + y, FB + y + 0.05, z - 0.32, z + 0.32, 0x8a6b4e);
    solid(x0, x1, z - 0.34, z + 0.34, L.B);
    let k = 0;
    for (const y of [0.15, 0.8, 1.45, 2.1]) for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.62 + (k % 3) * 0.08) {
      const c = [0xc9a26b, 0xb8935e, 0xd9b77e, 0xa98656][k % 4], h = 0.3 + (k % 3) * 0.07; k++;
      if ((k * 7) % 11 === 0) continue;
      block(x - 0.25, x + 0.25, FB + y, FB + y + h, z - 0.26, z + 0.26, c);
    }
    labels.forEach(([text, x, y], i) => { for (const s of [-1, 1]) { const l = textSprite(text, { size: 0.2, bg: '#fbf3e4' }); put(l, x, FB + y, z + s * 0.27, s > 0 ? 0 : Math.PI); } });
  };
  shelf(45, 55, 16, [['SPOONS, MISC.', 46.5, 0.62], ['SNOW (BACKUP)', 50, 1.27], ['MAYOR No.1 — DO NOT', 53.2, 1.92]]);
  shelf(57, 62.6, 16, [['CLOUDS (EMPTY)', 59, 0.62], ['HATS (WIND, 1983)', 60.5, 1.92]]);
  shelf(45, 55, 20.5, [['PROBABLY REAL', 47, 1.27], ['DEFINITELY NOT', 52, 0.62], ['MOON SPARES (SPARE)', 49.5, 1.92]]);
  shelf(57, 62.6, 20.5, [['LETTERS FOR GERALD', 59.5, 1.27]]);
  shelf(45, 55, 25, [['BONES (NOT HIS)', 47.2, 1.92], ['DRIFTWOOD (HIS?)', 52.5, 1.27]]);
  sign('THE ARCHIVE', 52, FB + 3.3, Z0 + T + 0.05, 0, 0.5, { bg: '#2b2420', fg: '#fbf3e4' });
  // Oswaldo at his desk, under a green lamp
  block(46.6, 49.4, FB, FB + 0.8, 30.2, 31.2, 0x6b4a33, L.B); block(46.55, 49.45, FB + 0.8, FB + 0.86, 30.15, 31.25, 0x8a6b4e);
  const lamp = new THREE.Group(); { const st = box(0.04, 0.45, 0.04, GOLD); st.position.y = 0.22; lamp.add(st); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.15, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0x2f7d4a, side: THREE.DoubleSide })); sh.position.y = 0.48; lamp.add(sh); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff1b8 })); bl.position.y = 0.44; lamp.add(bl); }
  put(lamp, 47.1, FB + 0.86, 30.5);
  for (let k = 0; k < 5; k++) block(48.1 + (k % 2) * 0.05, 48.6 + (k % 2) * 0.05, FB + 0.86 + k * 0.05, FB + 0.9 + k * 0.05, 30.4, 30.9, 0xfbf3e4);
  light(0xffd28a, 9, 14, 47.2, FB + 2.2, 30.6);
  light(0xffd28a, 5, 12, 56, FB + 3.4, 18.5);
  local('chars/character-male-c', 48, 31.9, Math.PI, [
    ['Kategoria? …"Forse".', 'Category? Hmm. "Maybe". Everything down here is "Maybe".'],
    ['La porta? Quale porta. Non c\'è porta.', 'The door? Which door. There is no door. (There is a door. It is open a crack. It is breathing.)'],
    ['Delphine scende ogni sera. Con le spoone.', 'Delphine comes down every evening. With a bucket of spoons. I do not ask. I file.'],
  ], 'idle', { name: 'Oswaldo, Archivist', y: FB });
  // the other tooth, on a trolley
  const trolley = new THREE.Group(); { const t1 = box(1.4, 0.06, 0.8, 0x7a7f86); t1.position.y = 0.6; trolley.add(t1); for (const [x, z] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) { const l = box(0.04, 0.6, 0.04, 0x7a7f86); l.position.set(x, 0.3, z); trolley.add(l); }
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.3, 7), mat(0xfffbef)); tooth.rotation.z = Math.PI / 2 + 0.1; tooth.position.set(0, 0.85, 0); trolley.add(tooth); }
  put(trolley, 57.5, FB, 30); solid(56.8, 58.2, 29.6, 30.4, L.B);
  const tag = textSprite('TOOTH No.2\nNOT PLASTIC\nDO NOT PUT UPSTAIRS', { size: 0.2, bg: '#fbf3e4' }); put(tag, 57.5, FB + 1.1, 29.58, Math.PI);
  interact.push({ obj: trolley, label: 'Read the tag on the tooth', range: 2.4, height: 0.9, photo: 'Tooth No. 2', act: () => say('Tag', 'TOOTH No. 2. NOT PLASTIC. DO NOT PUT UPSTAIRS. (Underneath, smaller: "he is growing a new one anyway")') });
  // pipes, drips, wet footprints leading to the door
  for (const z of [14, 27, 36]) block(X0 + T, X1 - T, F0 - 0.65, F0 - 0.5, z, z + 0.15, 0x7a7f86);
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x9fd8f0 })); g.add(drip);
  life.push(t => { const k = (t * 0.7) % 1; drip.position.set(53, F0 - 0.7 - k * (F0 - 0.7 - FB), 27.1); });
  const printMat = new THREE.MeshLambertMaterial({ color: 0x3b4a52, transparent: true, opacity: 0.45 });
  for (let k = 0; k < 9; k++) { const s = k % 2 ? 1 : -1, z = Z1 - 0.9 - k * 0.75; const pr = new THREE.Mesh(new THREE.CircleGeometry(0.22, 8), printMat); pr.rotation.x = -Math.PI / 2; pr.scale.set(0.8, 1.3, 1); put(pr, 51.2 + s * 0.35, FB + 0.01, z);
    for (const d of [-0.12, 0, 0.12]) { const toe = new THREE.Mesh(new THREE.CircleGeometry(0.07, 6), printMat); toe.rotation.x = -Math.PI / 2; put(toe, 51.2 + s * 0.35 + d, FB + 0.011, z - 0.33); } }
  const bucket = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 12), mat(0x7a7f86)); b.position.y = 0.22; bucket.add(b); for (let k = 0; k < 7; k++) { const s = box(0.04, 0.02, 0.4, 0xc9ccd1); s.position.set(Math.sin(k) * 0.12, 0.48, Math.cos(k * 2) * 0.1); s.rotation.set(0.6, k, 0); bucket.add(s); } }
  put(bucket, 53.2, FB, 37.6); solid(52.9, 53.5, 37.3, 37.9, L.B);
  sign('SPOONS\n(FOR HIM)', 53.2, FB + 0.9, 37.25, Math.PI, 0.2);
  // the door: open a crack
  const door = new THREE.Group(); { const d = box(2.0, 2.4, 0.1, 0x5a3b22); d.position.set(1.0, 1.2, 0); door.add(d); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(GOLD)); kn.position.set(1.8, 1.1, -0.08); door.add(kn); }
  put(door, 50.2, FB, Z1 - T - 0.05, 0.9);
  sign('STAFF ONLY.\nALSO, NO.', 51.2, FB + 2.75, Z1 - T - 0.08, Math.PI, 0.3, { bg: '#c8553d', fg: '#fbf3e4' });
  life.push(t => { door.rotation.y = 0.9 + Math.sin(t * 0.5) * 0.05; }); // it's breathing

  // ================================================================ DOWN: the tunnel and the grotto
  for (const [x0, x1] of [[49.7, 50.3], [52.1, 52.7]]) block(x0, x1, FB, FB + 2.6, Z1, 58, ROCK, L.ALL);
  block(49.7, 52.7, FB + 2.5, FB + 2.9, Z1, 58, ROCK);
  steps(50.3, 52.1, 54, 58, FB, FC, ROCK, FC - 0.3); block(50.3, 52.1, FB - 0.3, FB, Z1, 54, 0x4d4a52);
  for (const z of [44, 50]) { const ln = spawn('holiday/lantern', { height: 0.35 }); put(ln, 50.45, FB + 1.8, z); }
  light(0xffc27a, 4, 9, 51.2, FB + 2.0, 47);
  // the cave: floor, walls, ceiling, a pool of glowing water
  const CX0 = 42, CX1 = 62, CZ0 = 58, CZ1 = 76;
  block(CX0, CX1, FC - 1.6, FC - 1.3, CZ0, CZ1, 0x2b3036);
  block(CX0, 46, FC - 1.3, FC, CZ0 + 5, CZ1, ROCK); block(58, CX1, FC - 1.3, FC, CZ0 + 5, CZ1, ROCK); block(CX0, CX1, FC - 1.3, FC, CZ0, CZ0 + 5, ROCK);
  block(CX0 - 0.6, CX0, FC - 1.3, FC + 3.6, CZ0, CZ1, ROCK, L.C); block(CX1, CX1 + 0.6, FC - 1.3, FC + 3.6, CZ0, CZ1, ROCK, L.C); block(CX0 - 0.6, CX1 + 0.6, FC - 1.3, FC + 3.6, CZ1, CZ1 + 0.6, ROCK, L.C);
  block(CX0 - 0.6, 50.3, FC - 1.3, FC + 3.6, CZ0 - 0.6, CZ0, ROCK, L.C); block(52.1, CX1 + 0.6, FC - 1.3, FC + 3.6, CZ0 - 0.6, CZ0, ROCK, L.C); block(50.3, 52.1, FB + 2.5, FC + 3.6, CZ0 - 0.6, CZ0, ROCK);
  block(CX0 - 0.6, CX1 + 0.6, FC + 3.6, FC + 3.9, CZ0 - 0.6, CZ1 + 0.6, 0x45424a);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 13), new THREE.MeshBasicMaterial({ color: 0x2fb8b0, transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; put(pool, 52, FC - 0.35, 69.5);
  life.push(t => { pool.material.color.setHSL(0.48, 0.6, 0.38 + Math.sin(t * 0.6) * 0.04); });
  const rnd2 = rnd;
  for (let k = 0; k < 34; k++) { // rocks along the walls
    const side = k % 4, a = rnd2(); let x, z;
    if (side === 0) { x = CX0 + 0.3; z = CZ0 + a * (CZ1 - CZ0); } else if (side === 1) { x = CX1 - 0.3; z = CZ0 + a * (CZ1 - CZ0); } else if (side === 2) { x = CX0 + a * (CX1 - CX0); z = CZ1 - 0.3; } else { x = CX0 + a * (CX1 - CX0); z = CZ0 + 0.3; if (Math.abs(x - 51.2) < 1.6) continue; }
    const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 + rnd2() * 0.8, 0), mat([ROCK, 0x6e6975, 0x4f4b55][k % 3])); r.castShadow = false; put(r, x, FC + rnd2() * 2.4, z, rnd2() * 6);
  }
  for (let k = 0; k < 22; k++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.12 + rnd2() * 0.2, 0.5 + rnd2() * 1.2, 5), mat(0x6e6975)); s.rotation.x = Math.PI; const x = CX0 + 1 + rnd2() * (CX1 - CX0 - 2), z = CZ0 + 1 + rnd2() * (CZ1 - CZ0 - 2); put(s, x, FC + 3.6 - s.geometry.parameters.height / 2, z); }
  const glowCols = [0x7af0d8, 0xf47ab0, 0xb48af0, 0xf0e07a], glows = [];
  for (let k = 0; k < 30; k++) { const side = k % 3; const x = side === 0 ? 42.6 + rnd2() * 3 : side === 1 ? 58.5 + rnd2() * 3 : 43 + rnd2() * 18, z = side === 2 ? 58.6 + rnd2() * 4 : 63 + rnd2() * 12.5;
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.06 + rnd2() * 0.06, 6, 4), new THREE.MeshBasicMaterial({ color: glowCols[k % 4] })); put(a, x, FC + 0.06, z); glows.push([a, k]); }
  life.push(t => glows.forEach(([a, k]) => a.scale.setScalar(0.8 + Math.sin(t * 1.2 + k) * 0.25)));
  light(0x5fe0d0, 24, 26, 52, FC + 2.6, 66);
  // Delphine's corner
  block(43, 44.2, FC, FC + 0.7, 64.5, 65.5, 0x8a6b4e, L.C); put(spawn('furniture/stoolBar', { height: 0.6 }), 44.6, FC, 66.3);
  const spoons2 = bucket.clone(); put(spoons2, 44.9, FC, 64.2); solid(44.6, 45.2, 63.9, 64.5, L.C);
  sign('THE ACTUAL EXHIBIT.\nPLEASE BE QUIET.\nHE IS SLEEPING.', 44, FC + 1.6, 63.2, Math.PI / 2 + 0.6, 0.3, { bg: '#fbf3e4', fg: '#6b3f7b' });
  const diary = box(0.35, 0.04, 0.26, 0x6b3f7b); put(diary, 43.5, FC + 0.72, 65, 0.3);
  interact.push({ obj: diary, label: "Read Delphine's notebook", range: 2.2, photo: "Delphine's notebook", act: () => say('Notebook', 'Day 3,412. He ate the spoons again. All of them. Then he did the happy noise. Told the town the tooth upstairs is plastic. Nobody must come looking. He is very shy, and very big, and mine. Well. The museum\'s.') });

  // the Bay Monster: big, green, round, asleep
  const MON = 0x5f9e6a, BELLY = 0xb7d99a;
  const mon = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 2.6, 12), mat(MON)); neck.position.set(0, 0.6, 0.6); neck.rotation.x = -0.35; mon.add(neck);
  const head = new THREE.Group(); head.position.set(0, 2.0, 0); mon.add(head);
  { const sk = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), mat(MON)); sk.scale.set(1.15, 0.9, 1.1); head.add(sk);
    const sn = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), mat(MON)); sn.scale.set(1.05, 0.7, 1.0); sn.position.set(0, -0.25, -0.95); head.add(sn);
    for (const s of [-1, 1]) { const ns = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat(0x2b3a2e)); ns.position.set(s * 0.25, -0.05, -1.68); head.add(ns);
      const ey = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), mat(0xfbf8f1)); ey.position.set(s * 0.55, 0.38, -0.7); head.add(ey);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0x1e2426)); pu.position.set(s * 0.6, 0.4, -0.94); head.add(pu); head.userData['pupil' + s] = pu;
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x4f8a5a)); lid.position.copy(ey.position); lid.rotation.x = -Math.PI / 2 + 0.2; head.add(lid); head.userData['lid' + s] = lid;
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 4), mat(0x3d7f68)); fin.position.set(s * 0.95, 0.5, 0.2); fin.rotation.z = -s * 1.0; head.add(fin);
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(0xf29a9a)); ck.scale.set(1, 0.6, 0.4); ck.position.set(s * 0.82, -0.2, -0.85); head.add(ck); }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 4, 12, Math.PI), mat(0x2b3a2e)); mouth.rotation.set(0, 0, Math.PI); mouth.position.set(0, -0.35, -1.52); mouth.rotation.x = 0.3; head.add(mouth);
    const ticket = textSprite('ADMIT ONE', { size: 0.22, bg: '#f2c94c', fg: '#2b2420' }); ticket.position.set(0.15, 0.12, -1.62); ticket.rotation.set(0.2, Math.PI, 0.3); head.add(ticket); }
  for (const [x, z, s] of [[-3.2, 3.5, 0.9], [2.8, 6.2, 0.75], [-1.2, 9.0, 0.55]]) { const hump = new THREE.Mesh(new THREE.TorusGeometry(1.0 * s + 0.3, 0.55 * s, 8, 14, Math.PI), mat(MON)); hump.position.set(x, -0.05, z); hump.rotation.y = 0.4 + x * 0.1; mon.add(hump); }
  { const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 4), mat(0x3d7f68)); tail.position.set(3.6, 0.35, 10.2); tail.rotation.z = -0.9; mon.add(tail); mon.userData.tail = tail; }
  put(mon, 52, FC - 0.55, 63.6, 0); solid(50.7, 53.3, 61.4, 63.2, L.C);
  const bubbles = []; for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + (k % 3) * 0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xcff8f2, transparent: true, opacity: 0.7 })); g.add(b); bubbles.push(b); }
  let awake = 0, blink = 0, camC = null;
  life.push((t, dt) => {
    const breath = Math.sin(t * 0.55);
    head.position.y = 2.0 + breath * 0.08; head.rotation.x = 0.12 + breath * 0.02; mon.children[0].scale.y = 1 + breath * 0.02;
    mon.userData.tail.rotation.y = Math.sin(t * 0.4) * 0.4;
    bubbles.forEach((b, k) => { const ph = (t * 0.35 + k / 8) % 1; b.position.set(52 + (k % 2 ? 0.25 : -0.25) + Math.sin(k * 3 + t) * 0.1, FC + 1.25 + ph * 1.2 + breath * 0.05, 63.6 - 1.55); b.visible = ph < 0.9 && awake < 0.5; });
    // wake a little when you're close: open the eyes, look at you, blink now and then
    const near = camC && Math.hypot(camC.x - 52, camC.z - 63) < 6 && camC.y < FC + 3;
    awake += ((near ? 1 : 0) - awake) * Math.min(1, dt * 0.8);
    blink -= dt; if (blink < -3.5) blink = 0.15;
    const open = awake * (blink > 0 ? 0.1 : 1);
    for (const s of [-1, 1]) { head.userData['lid' + s].rotation.x = -Math.PI / 2 + 0.2 + open * 1.1; const p = head.userData['pupil' + s]; p.visible = open > 0.35; if (camC) { p.position.x = s * 0.6 + THREE.MathUtils.clamp((camC.x - 52) * 0.02, -0.08, 0.08); } }
  });
  interact.push({ obj: head, label: 'Say hello to the Bay Monster', range: 4.5, photo: 'the Bay Monster (real)', act: () => {
    const first = !api.state.metMonster; api.state.metMonster = true;
    say('The Bay Monster', first ? 'Mrrrrrooooo. (It opens one enormous, gentle eye. It looks at you for a long time. Then it does a very small, happy noise, and goes back to sleep.)' : 'Mrrr. (It has a museum ticket stuck to its nose. It seems proud of it.)');
    if (first) api.fun('Met the Bay Monster', 'Under the museum, under the sea wall, in a cave that glows. He is real. He is very big and very gentle. Delphine knows. We are not telling anyone.');
  } });


  // ---------------------------------------------------------------- the lift (NW corner, all four storeys)
  // A brass cage in a shaft at x 40.4..42.4, z 14.8..17.0, open to the east. Press the button: same spot, next floor.
  {
    const LX0 = 40.4, LX1 = 42.4, LZ0 = 14.8, LZ1 = 17.0, CX = 41.4, CZ = 15.9;
    const STOPS = [[F0, 'the ground floor', 'GROUND'], [F1, 'the gallery', 'GALLERY'], [F2, 'the roof', 'ROOF'], [FB, 'the archive', 'ARCHIVE']];
    const BRASS = 0xc9a03a;
    for (const [fy] of STOPS) {
      const lv = [fy - 0.5, fy + 1.5];
      // side cages (north and south), with a grille of bars
      for (const z of [LZ0, LZ1]) { block(LX0, LX1, fy, fy + 0.08, z - 0.05, z + 0.05, BRASS, lv); block(LX0, LX1, fy + 2.5, fy + 2.6, z - 0.05, z + 0.05, BRASS);
        for (let x = LX0 + 0.1; x < LX1; x += 0.22) block(x - 0.015, x + 0.015, fy + 0.08, fy + 2.5, z - 0.015, z + 0.015, BRASS); }
      for (const x of [LX1 - 0.05]) for (const z of [LZ0, LZ1]) block(x - 0.06, x + 0.06, fy, fy + 2.6, z - 0.06, z + 0.06, 0x8a6b4e, lv);
      block(LX0, LX1, fy + 2.6, fy + 2.7, LZ0, LZ1, BRASS); // a canopy over each landing
      block(LX0 + 0.05, LX1 - 0.05, fy + 0.005, fy + 0.03, LZ0 + 0.06, LZ1 - 0.06, 0x6b3f7b); // a little purple carpet
      // the button and a floor dial
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), new THREE.MeshBasicMaterial({ color: 0xff7a4a })); btn.rotation.z = Math.PI / 2; put(btn, LX0 + 0.06, fy + 1.15, CZ + 0.6);
      block(LX0, LX0 + 0.04, fy + 1.0, fy + 1.3, CZ + 0.45, CZ + 0.75, BRASS);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14, 0, Math.PI), new THREE.MeshLambertMaterial({ color: CREAM, side: THREE.DoubleSide })); dial.rotation.y = Math.PI / 2; put(dial, LX0 + 0.05, fy + 2.15, CZ);
      const needle = box(0.02, 0.2, 0.02, 0x2b2420); needle.position.set(LX0 + 0.07, fy + 2.15, CZ); g.add(needle);
      life.push(t => { needle.rotation.x = Math.sin(t * 0.25) * 1.2; });
    }
    sign('THE LIFT\n(slow, like the train)', LX1 + 0.05, F0 + 2.95, CZ, Math.PI / 2, 0.26);
    STOPS.forEach(([fy, , short], i) => {
      const [ny, nlabel, nshort] = STOPS[(i + 1) % STOPS.length];
      const a = new THREE.Object3D(); put(a, LX0 + 0.3, fy + 1.15, CZ + 0.6);
      interact.push({ obj: a, label: `Lift: ${short} → ${nshort}`, range: 2.0, photo: 'the museum lift', act: () => api.lift(ny, nlabel, CX, CZ) });
      sign(short, LX1 + 0.05, fy + 2.4, CZ, Math.PI / 2, 0.22, { bg: '#6b3f7b', fg: '#fbf3e4' });
    });
    local('chars/character-male-b', 43.3, 17.6, -Math.PI / 2, [['Ascensore! Su, giù, sotto. Mai di lato.', 'The lift! Up, down, under. Never sideways. I have asked.'], ['Costruito nel 1911. Per un pianoforte. Il pianoforte non è mai arrivato.', 'Built in 1911 for a piano. The piano never came. The lift stayed anyway. Good lift.']], 'idle', { name: 'Ramon (lift attendant)' });
  }

  // ---------------------------------------------------------------- visitors walking about inside
  const NAMES_G = ['Lola', 'Teodoro', 'Pilar', 'Hugo', 'Marta', 'Quique'], NAMES_U = ['Sara', 'Iker', 'Cata', 'Leo'];
  const KEYS = ['chars/character-female-f', 'chars/character-male-b', 'chars/character-female-c', 'chars/character-male-d', 'chars/character-female-e', 'chars/character-male-f'];
  const LINES = [['Ssst. Museo.', 'Shh. Museum voice.'], ['Il pesce Neville!', 'Have you seen Neville? The rain fish. He has a name.'], ['Lassù, la luna di scorta.', 'They park the spare moon on the roof. At night. Go up and see.'], ['Mille spoone…', 'One thousand two hundred and four spoons. I counted. It was one thousand two hundred and six.'], ['Che sciarpa lunga!', 'There is a scarf upstairs that comes in through a window. Nobody knows whose.'], ['Le ossa si muovono?', 'Did the bones just move? No. No, they did not.']];
  const talkTo = (w, p) => { const l = LINES[p.i % LINES.length]; interact.push({ obj: w.obj, label: `Say hi to ${w.name}`, range: 2.6, height: 1.4, photo: w.name, act: () => { w.hold = 5; api.say(w.name, l[0], l[1]); } }); };
  const GN = { f0: [52, 14.6], f1: [45, 17.6], f2: [58.6, 17.6], a0: [48, 21.8, Math.atan2(4, 4)], a1: [56.2, 21.8, Math.atan2(-4, 4)], w0: [44.2, 24.5], w1: [44.2, 31, -Math.PI / 2], w2: [44.2, 37.2, -Math.PI / 2],
    s0: [48, 37.4, 0], s1: [52, 37.5, 0], s2: [56, 37.4, 0], e0: [59.4, 22.5], e1: [59.4, 26.2, Math.PI / 2], e2: [59.4, 30.8, Math.PI / 2], e3: [59.4, 35.4, Math.PI / 2] };
  const GE = ['f1-f0', 'f0-f2', 'f1-w0', 'w0-a0', 'f0-a0', 'f0-a1', 'f2-a1', 'a1-e0', 'f2-e0', 'e0-e1', 'e1-e2', 'e2-e3', 'e3-s2', 's2-s1', 's1-s0', 's0-w2', 'w2-w1', 'w1-w0', 'a0-s0', 'a1-s2'];
  const UN = { g0: [44.2, 15.4], g1: [48.5, 15.0, Math.PI], g2: [54.5, 15.0, Math.PI], g3: [57.4, 17.2, 0], g4: [43.6, 22, -Math.PI / 2], g5: [43.6, 29, -Math.PI / 2], g6: [43.6, 36.6], g7: [50.5, 37.2, Math.PI], g8: [57, 37.2, Math.PI], g9: [59.8, 36.2], g10: [59.8, 26, -Math.PI / 2], g11: [59.8, 19.4] };
  const UE = ['g0-g1', 'g1-g2', 'g2-g3', 'g0-g4', 'g4-g5', 'g5-g6', 'g6-g7', 'g7-g8', 'g8-g9', 'g9-g10', 'g10-g11', 'g11-g3'];
  const crowdG = makeCrowd(g, { y: F0, nodes: GN, edges: GE, rand: rnd, talk: talkTo, people: NAMES_G.map((name, i) => ({ key: KEYS[i % KEYS.length], name, i, chair: i === 2 ? 'chars/wheelchair' : undefined })) });
  const crowdU = makeCrowd(g, { y: F1, nodes: UN, edges: UE, rand: rnd, talk: talkTo, people: NAMES_U.map((name, i) => ({ key: KEYS[(i + 3) % KEYS.length], name, i: i + 2, chair: i === 1 ? 'chars/wheelchair-power' : undefined })) });

  return {
    update(dt, camLocal) { camC = camLocal; crowdG.update(dt, camLocal); crowdU.update(dt, camLocal); },
  };
}
