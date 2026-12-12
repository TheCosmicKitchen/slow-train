// Static batching. A built town is thousands of little meshes (every box, bottle and bun), which means thousands of
// draw calls a frame, twice over with shadows. bakeStatic() finds the meshes that never move and merges them by
// material, per 16 m cell (so frustum culling still works), into a handful of big meshes.
//
// What stays live (not merged): anything that moves or hides while the town runs (found by running the town's own
// tick for a while and watching), characters and anything they carry, anything you can interact with, hidden things,
// transparent things, custom shaders (the mirror), multi-material meshes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PLAIN = new Set(['MeshLambertMaterial', 'MeshBasicMaterial', 'MeshStandardMaterial', 'MeshPhongMaterial']);
// what a material looks like: two materials with the same look can share one batch (the town makes lots of identical copies)
const look = m => [m.type, m.color?.getHex(), m.emissive?.getHex(), m.map?.uuid, m.side, m.flatShading, m.vertexColors, m.opacity, m.alphaTest, m.depthWrite, m.depthTest, m.fog, m.toneMapped, m.wireframe, m.roughness, m.metalness].join(',');
const state = m => [m.color?.getHex(), m.emissive?.getHex(), m.opacity, m.visible].join(',');

// Plain colour, no texture: the colour can live in the vertices instead, so every such mesh in a cell shares one batch
// whatever its colour (that's most of the town: boxes, cylinders and cones in a hundred shades).
const VC_TYPES = new Set(['MeshLambertMaterial', 'MeshBasicMaterial']);
const isBlack = c => !c || (c.r === 0 && c.g === 0 && c.b === 0);
const paintable = m => VC_TYPES.has(m.type) && !m.map && !m.emissiveMap && isBlack(m.emissive) && !m.alphaTest && m.depthWrite && m.depthTest && !m.wireframe;
const vcMats = new Map();
const vcMat = m => { const k = [m.type, m.side, m.flatShading, m.fog].join(','); if (!vcMats.has(k)) vcMats.set(k, new THREE[m.type]({ vertexColors: true, side: m.side, flatShading: m.flatShading, fog: m.fog })); return vcMats.get(k); };
export function bakeStatic(root, { keep = [], simulate, steps = 48, cell = 24, smallShadow = 0.22 } = {}) {
  const t0 = performance.now();
  root.updateMatrixWorld(true);
  const shown = o => { for (let p = o; p && p !== root.parent; p = p.parent) if (!p.visible) return false; return true; };

  // 1. who can't be baked, by structure
  const pinned = new Set();
  const pin = o => o.traverse(c => pinned.add(c));
  for (const o of keep) if (o) pin(o);
  root.traverse(o => { if (o.userData.animations?.length || o.isSkinnedMesh || o.userData.noBake) pin(o); });

  // 2. who moves: snapshot, run the town, compare
  const snap = new Map();
  root.traverse(o => { if (o.isMesh && !pinned.has(o)) snap.set(o, { m: o.matrixWorld.clone(), v: shown(o) }); });
  const mstate = new Map(); for (const o of snap.keys()) if (!Array.isArray(o.material)) mstate.set(o.material, state(o.material));
  for (let i = 0; i < steps; i++) {
    simulate?.(i * 0.61 + 0.3, 0.61);
    root.updateMatrixWorld(true);
    for (const [o, s] of snap) if (!s.moved && (!o.matrixWorld.equals(s.m) || shown(o) !== s.v || (!Array.isArray(o.material) && state(o.material) !== mstate.get(o.material)))) { s.moved = true; o.userData.bakeMoved = true; } // moved, hid, or its colour changed
  }

  // 3. group the still, plain, visible, opaque meshes
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map(), sphere = new THREE.Sphere(), local = new THREE.Matrix4(), ws = new THREE.Vector3();
  let skipped = 0;
  for (const [o, s] of snap) {
    const m = o.material, geo = o.geometry;
    if (s.moved || !s.v || Array.isArray(m) || !PLAIN.has(m.type) || m.transparent || o.isInstancedMesh || !o.frustumCulled
      || geo.morphAttributes?.position || !geo.attributes.position || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) { skipped++; continue; }
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    sphere.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld);
    const cast = o.castShadow && sphere.radius >= smallShadow; // tiny props don't need to cast
    local.multiplyMatrices(inv, o.matrixWorld);
    const c = sphere.center.clone(); root.worldToLocal(c);
    const vc = paintable(m) && (!m.vertexColors || geo.attributes.color);
    const attrs = vc ? 'vc' : ['position', 'normal', 'uv', 'color'].filter(a => geo.attributes[a]).join('+');
    const key = `${vc ? 'VC,' + [m.type, m.side, m.flatShading, m.fog].join(',') : look(m)}|${Math.floor(c.x / cell)},${Math.floor(c.z / cell)},${Math.floor(c.y / cell)}|${cast}|${o.receiveShadow}|${attrs}|${!!geo.index}`;
    if (!groups.has(key)) groups.set(key, { mat: vc ? vcMat(m) : m, vc, cast, recv: o.receiveShadow, items: [] });
    groups.get(key).items.push({ o, mat4: local.clone(), neg: local.determinant() < 0 });
  }

  // 4. merge
  let merged = 0, made = 0;
  for (const gr of groups.values()) {
    if (gr.items.length < 2) continue;
    const geos = [];
    for (const it of gr.items) {
      const src = it.o.geometry, g2 = new THREE.BufferGeometry();
      for (const a of gr.vc ? ['position', 'normal'] : ['position', 'normal', 'uv', 'color']) if (src.attributes[a]) g2.setAttribute(a, src.attributes[a].clone());
      if (gr.vc) { // the material's colour, times any vertex colours the mesh already had
        const n = src.attributes.position.count, col = new Float32Array(n * 3), mc = it.o.material.color, sc = it.o.material.vertexColors ? src.attributes.color : null;
        for (let k = 0; k < n; k++) { col[k * 3] = mc.r * (sc ? sc.getX(k) : 1); col[k * 3 + 1] = mc.g * (sc ? sc.getY(k) : 1); col[k * 3 + 2] = mc.b * (sc ? sc.getZ(k) : 1); }
        g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      if (src.index) g2.setIndex(src.index.clone());
      if (!g2.attributes.normal) g2.computeVertexNormals();
      g2.applyMatrix4(it.mat4);
      if (it.neg && g2.index) { const ix = g2.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } }
      geos.push(g2);
    }
    const geo = mergeGeometries(geos, false);
    if (!geo) continue;
    for (const g2 of geos) g2.dispose();
    const mesh = new THREE.Mesh(geo, gr.mat); mesh.castShadow = gr.cast; mesh.receiveShadow = gr.recv; mesh.name = 'baked';
    mesh.matrixAutoUpdate = false; root.add(mesh); mesh.updateMatrix();
    for (const it of gr.items) it.o.parent?.remove(it.o);
    merged += gr.items.length; made++;
  }
  // 4b. what's left live but never moved keeps its matrix as it is (no recomposing it from position/rotation/scale every frame)
  let frozen = 0;
  for (const [o, s] of snap) if (!s.moved && o.parent && !pinned.has(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; frozen++; }
  // 5. empty groups left behind stop updating their matrices every frame
  const empties = [];
  root.traverse(o => { if (o !== root && !o.isMesh && !o.isLight && o.children.length === 0 && !pinned.has(o) && o.type === 'Group') empties.push(o); });
  for (const o of empties) o.parent?.remove(o);
  // 6. the small things that move (critters, kites, smoke…): the caller can stop drawing them when the camera is far
  const movers = new Map();
  for (const [o, s] of snap) if (s.moved && s.v) { let top = o; while (top.parent && top.parent !== root) top = top.parent; if (top.parent === root && !pinned.has(top) && top.visible) movers.set(top, true); }
  const box = new THREE.Box3(), sph = new THREE.Sphere();
  const far = [...movers.keys()].map(o => { box.setFromObject(o); box.getBoundingSphere(sph); const c = sph.center.clone(); root.worldToLocal(c); return { o, off: c.sub(o.position), r: sph.radius }; }).filter(m => m.r < 8);
  const stats = { merged, into: made, live: snap.size - merged, frozen, skipped, movers: far.length, ms: Math.round(performance.now() - t0) };
  console.info('bakeStatic', stats);
  // call every frame with the camera in root space
  const tmp = new THREE.Vector3();
  stats.cull = (cam, dist = 45) => { for (const m of far) m.o.visible = tmp.copy(m.o.position).add(m.off).distanceTo(cam) < dist + m.r; };
  return stats;
}
