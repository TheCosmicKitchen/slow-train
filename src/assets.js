// Loads Kenney CC0 models once and hands out clones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { anthroize } from './anthro.js';

const PACKS = {
  train: 'assets/train/Models/GLB format/',
  suburban: 'assets/suburban/Models/GLB format/',
  commercial: 'assets/commercial/Models/GLB format/',
  chars: 'assets/characters/Models/GLB format/',
  holiday: 'assets/holiday/Models/GLB format/',
  food: 'assets/food/Models/GLB format/',
  nature: 'assets/nature/Models/GLTF format/',
  furniture: 'assets/furniture/Models/',
  pirate: 'assets/pirate/Models/GLB format/',
};

const templates = new Map(); // key -> { scene, animations, box }
const gltf = new GLTFLoader();

export async function loadAll(keys, onProgress) {
  let done = 0;
  await Promise.all(keys.map(async key => {
    const [pack, name] = key.split('/');
    let scene, animations = [];
    try {
      if (pack === 'furniture') {
        const base = PACKS.furniture;
        const mtl = await new MTLLoader().setPath(base).loadAsync(name + '.mtl');
        mtl.preload();
        scene = await new OBJLoader().setMaterials(mtl).setPath(base).loadAsync(name + '.obj');
      } else {
        const g = await gltf.loadAsync(encodeURI(PACKS[pack] + name + '.glb'));
        scene = g.scene; animations = g.animations;
      }
    } catch (e) {
      console.warn('failed to load', key, e);
      scene = new THREE.Group();
    }
    scene.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if ('metalness' in m) { m.metalness = 0; m.roughness = 1; }
      for (const m of mats) if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestFilter; m.map.generateMipmaps = false; }
    });
    scene.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
    templates.set(key, { scene, animations, box: new THREE.Box3().setFromObject(scene) });
    onProgress?.(++done, keys.length);
  }));
}

/**
 * Clone a model. opts:
 *  height / width / length: fit that dimension (width = x, length = z, before rotation)
 *  scale: uniform scale (if no fit given)
 *  ground: lift so the model's lowest point sits at y=0 (default true)
 * Returns a Group with userData.animations (for characters).
 */
// Scale rule: the Kenney people are toy-proportioned (big heads, ~1 m wide), so at 1.75 m they dwarf doors and rails
// built to human size. Every character model is drawn at 86% of the height asked for: adults ~1.5 m, kids ~0.95 m.
// Build to them: doors >= 1.0 x 2.0 m, rails ~0.95 m, balconies ~1 m deep, counters ~0.85 m.
export const CHAR_SCALE = 0.86;
export function spawn(key, opts = {}) {
  const t = templates.get(key);
  const outer = new THREE.Group();
  if (!t) { console.warn('not loaded:', key); return outer; }
  const inner = t.animations.length ? SkeletonUtils.clone(t.scene) : t.scene.clone(true);
  const size = t.box.getSize(new THREE.Vector3());
  let s = opts.scale ?? 1;
  if (opts.height) s = opts.height / size.y;
  else if (opts.width) s = opts.width / size.x;
  else if (opts.length) s = opts.length / size.z;
  if (key.startsWith('chars/character')) s *= CHAR_SCALE;
  inner.scale.setScalar(s);
  if (opts.ground !== false) inner.position.y = -t.box.min.y * s;
  outer.add(inner);
  outer.userData.animations = t.animations;
  outer.userData.size = size.clone().multiplyScalar(s);
  // everyone on the line is animal folk (docs/worlds/LINE.md); Zib the visitor and Unit 7 the robot stay as they are.
  // character-female-a is the Kenney figure with crutches: the anthro keeps them.
  if (/^chars\/character-(male|female)-/.test(key) && opts.anthro !== false) anthroize(outer, { species: opts.species, seed: opts.seed, crutches: key.endsWith('female-a') });
  return outer;
}

export function sizeOf(key) {
  const t = templates.get(key);
  return t ? t.box.getSize(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1);
}
