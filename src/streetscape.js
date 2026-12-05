// Station Street, tied together: one continuous ground (paved platform, cobbled street running into the boulevard,
// stone kerbs where surfaces meet), a platform canopy that is visibly held up, party walls so the shop rows read as
// terraces, and soft contact shadows under everyone so people stand on the ground instead of hovering over it.
import * as THREE from 'three';
import { box } from './life.js';

const tex = (draw, rx, ry) => {
  const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = 4; return t;
};
// deterministic little noise so the textures are the same every load
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

// setts: small rounded stones in staggered rows, warm sandstone and terracotta
function cobbles(c) {
  c.fillStyle = '#b88f62'; c.fillRect(0, 0, 256, 256);
  const cols = ['#e2bf8e', '#d9b07c', '#e8c99c', '#cf9f6e', '#dcb688', '#c99568'];
  for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) {
    const x = i * 32 + (j % 2) * 16 + 2, y = j * 32 + 2;
    c.fillStyle = cols[Math.floor(hash(i, j) * cols.length)];
    c.beginPath(); c.roundRect(x, y, 28, 28, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.roundRect(x + 3, y + 3, 16, 8, 4); c.fill();
  }
}
// platform: big pale slabs, offset joints
function slabs(c) {
  c.fillStyle = '#eadbbb'; c.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { c.fillStyle = `rgba(150,120,80,${0.03 + hash(i, j) * 0.07})`; c.fillRect(i * 128 + (j % 2) * 64, j * 64, 128, 64); }
  c.strokeStyle = '#cdb994'; c.lineWidth = 3;
  for (let j = 0; j <= 4; j++) { c.beginPath(); c.moveTo(0, j * 64); c.lineTo(256, j * 64); c.stroke(); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const x = i * 128 + (j % 2) * 64; c.beginPath(); c.moveTo(x, j * 64); c.lineTo(x, j * 64 + 64); c.stroke(); }
}
// soft round shadow for under feet
function blobTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(40,25,10,.7)'); gr.addColorStop(0.5, 'rgba(40,25,10,.38)'); gr.addColorStop(1, 'rgba(40,25,10,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}

export function buildStreetscape({ g, Y, ST_Z }) {
  const flatPlane = (x0, x1, z0, z1, map, y = 0.006) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ map }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, Y + y, (z0 + z1) / 2); m.receiveShadow = true; g.add(m); return m;
  };
  const put = (o, x, y, z) => { o.position.set(x, y, z); o.receiveShadow = true; g.add(o); return o; };
  const STONE = 0xeadfc6, KERB_H = 0.05;
  const kerbX = (x0, x1, z, w = 0.22) => put(box(x1 - x0, KERB_H, w, STONE), (x0 + x1) / 2, Y + KERB_H / 2, z);
  const kerbZ = (z0, z1, x, w = 0.22) => put(box(w, KERB_H, z1 - z0, STONE), x, Y + KERB_H / 2, (z0 + z1) / 2);

  // ---------- ground ----------
  const PZ1 = 7.0, SZ0 = 7.25;
  flatPlane(-35, 67, 2.15, PZ1, tex(slabs, 102 / 4, (PZ1 - 2.15) / 4));               // platform slabs (behind the yellow line)
  put(box(102, 0.03, 0.12, STONE), 16, Y + 0.0, 1.8);                                 // coping stones along the platform edge
  kerbX(-35, 67, (PZ1 + SZ0) / 2, SZ0 - PZ1);                                         // kerb between platform and street
  const cob = (x0, x1, z0, z1, y) => flatPlane(x0, x1, z0, z1, tex(cobbles, (x1 - x0) / 2.4, (z1 - z0) / 2.4), y);
  cob(-35, 40, SZ0, ST_Z + 0.05);                                                     // Station Street
  cob(35, 67, ST_Z + 0.05, 12);                                                       // museum forecourt
  cob(-3, 3, ST_Z + 0.05, 46, 0.026);                                                 // the boulevard, down to the promenade
  for (const s of [-1, 1]) kerbZ(13.6, 45.9, s * 3.06, 0.14);                         // boulevard edges
  for (const s of [-1, 1]) { kerbX(s > 0 ? 3.1 : -34.6, s > 0 ? 34.6 : -3.1, 45.95, 0.16); kerbZ(13.6, 46, s * 34.62, 0.16); } // plaza edges

  // ---------- platform canopy: plinths, capitals, a beam, cross-beams, brackets, fascia, a lighter soffit ----------
  const POSTS = [-13, -6.5, 0, 6.5, 13], PZ = 5.8, RB = Y + 3.475; // roof underside
  const iron = 0x5a4636, cream = 0xf6efe1, timber = 0x9a6b44;
  for (const x of POSTS) {
    put(box(0.42, 0.32, 0.42, 0xd9c9a8), x, Y + 0.16, PZ);
    put(box(0.34, 0.14, 0.34, cream), x, RB - 0.29, PZ);
    put(box(0.16, 0.2, 4.0, timber), x, RB - 0.1, 4.4);                                // cross-beam
    for (const dz of [-0.8, 0.8]) {                                                     // knee braces from post to cross-beam
      const y0 = RB - 0.95, y1 = RB - 0.2, L = Math.hypot(y1 - y0, dz);
      const b = box(0.07, 0.07, L, iron); b.rotation.x = Math.atan2(y1 - y0, -dz); put(b, x, (y0 + y1) / 2, PZ + dz / 2);
    }
  }
  put(box(28.4, 0.22, 0.2, timber), 0, RB - 0.11, PZ);                                // long beam over the posts
  for (const z of [2.27, 6.53]) put(box(30.1, 0.32, 0.07, cream), 0, Y + 3.6, z);    // fascia boards
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(29.8, 0.02, 4.1), new THREE.MeshLambertMaterial({ color: 0xe2c49a, emissive: 0x5a4430 })); put(soffit, 0, RB - 0.012, 4.4);     // underside planks: light, not a black void
  for (let x = -9.75; x <= 9.75; x += 6.5) {                                          // lanterns between the posts
    put(box(0.02, 0.4, 0.02, iron), x, RB - 0.2, PZ);
    put(box(0.22, 0.28, 0.22, iron), x, RB - 0.5, PZ);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), new THREE.MeshBasicMaterial({ color: 0xffe2a6 })); put(glow, x, RB - 0.5, PZ);
  }

  // ---------- party walls: fill the gaps between neighbouring shops so each row is one terrace ----------
  const party = (x, h, c) => {
    put(box(0.5, h, 3.7, c), x, Y + h / 2, ST_Z + 0.3 + 1.85);
    put(box(0.54, 0.5, 3.74, new THREE.Color(c).multiplyScalar(0.72).getHex()), x, Y + 0.25, ST_Z + 0.3 + 1.85);
    put(box(0.6, 0.12, 3.8, new THREE.Color(c).multiplyScalar(0.85).getHex()), x, Y + h + 0.06, ST_Z + 0.3 + 1.85);
  };
  for (const x of [-9.25, -14.75, -20.25, -25.75]) party(x, 6.4, 0xe9d6b2); // left row: shop + flat upstairs
  for (const x of [9.25, 14.75, 20.25, 25.75]) party(x, 3.5, 0xe9d6b2);     // right row: under the rooftop walk boards

  // ---------- contact shadows under people (one instanced draw) ----------
  const MAX = 160;
  const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX);
  blob.frustumCulled = false; blob.renderOrder = 1; blob.count = 0; blob.userData.noBake = true; g.add(blob);
  let people = null;
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const shown = o => { for (let a = o; a && a !== g; a = a.parent) if (!a.visible) return false; return true; };
  return {
    update() {
      if (!people) { people = []; g.traverse(o => { if (o.userData.animations?.length) people.push(o); }); }
      let n = 0;
      for (const o of people) {
        if (n >= MAX || !shown(o)) continue;
        o.getWorldPosition(p); g.worldToLocal(p);
        const r = o.userData.blob ?? 1.0;
        sc.set(r, 1, r); p.y += 0.02; m4.compose(p, q, sc); blob.setMatrixAt(n++, m4);
      }
      blob.count = n; blob.instanceMatrix.needsUpdate = true;
    },
  };
}
