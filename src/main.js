import * as THREE from 'three';
import { loadAll, spawn } from './assets.js';
import { tickAnthros } from './anthro.js';
import { buildTrain, CAR, DOOR } from './train.js';
import { createWorld, PROP_KEYS, BIOMES, ROUTE, STATION_X, segmentAt, biomeAt } from './world.js';
import { buildStation, STATION_KEYS } from './station.js';
import { PS1, installPS1Chunks, makePS1, crunch } from './ps1.js';
import { createWindow, worldHooks, WINDOW_KEYS, LEG, SIGHTS, PORTER } from './window.js';

// ---------------------------------------------------------------- setup
installPS1Chunks(innerWidth / innerHeight);
const renderer = new THREE.WebGLRenderer({ antialias: !PS1 });
const ps1 = makePS1(renderer);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PS1 ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; // PS1: hard, pixelly shadows
renderer.shadowMap.autoUpdate = false; // redrawn at 30 fps (see frame()), not every frame
let shadowTick = 0;
const FAR_PEOPLE = 50; // people further than this from the camera are not drawn or animated
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BIOMES.forest.sky);
scene.fog = new THREE.Fog(BIOMES.forest.sky, PS1 ? 30 : 60, 300);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1800);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); ps1.resize(); });

const hemi = new THREE.HemisphereLight(0xfff4e0, 0x8a7a60, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffefd2, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(PS1 ? 1024 : 2048, PS1 ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 140 }); // PS1 fog hides shadows past ~30 m anyway
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// No GPU? With hardware acceleration off, WebGL runs on the CPU (SwiftShader) and everything crawls. Go low-fi and say so.
// ?lofi forces it, to test.
const GPU = (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })();
const SOFTWARE_GL = /swiftshader|llvmpipe|software|basic render/i.test(GPU) || new URLSearchParams(location.search).has('lofi');
if (SOFTWARE_GL) { renderer.setPixelRatio(0.6); renderer.shadowMap.enabled = false; sun.castShadow = false; }

const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- assets
const TRAIN_KEYS = [
  'train/train-locomotive-passenger-a', 'train/train-electric-city-b', 'train/train-electric-city-c', 'train/railroad-straight',
  'furniture/benchCushion', 'furniture/kitchenBar', 'furniture/kitchenCoffeeMachine', 'furniture/pottedPlant', 'furniture/coatRackStanding',
  'chars/character-male-c', 'chars/character-robot', 'chars/character-alien', 'chars/character-female-b',
  'food/croissant', 'food/cup-coffee', 'food/sandwich', 'food/soda-can', 'food/donut-sprinkles', 'food/cup-tea', 'food/muffin', 'food/cookie-chocolate',
];
const KEYS = [...new Set([...TRAIN_KEYS, ...PROP_KEYS, ...STATION_KEYS, ...WINDOW_KEYS])];
await loadAll(KEYS, (d, n) => { $('loading').textContent = `Loading luggage… ${d}/${n}`; });

// ---------------------------------------------------------------- state
const state = { mystery: 'none', ateShip: false, eaten: new Set() };
const book = [{ kind: 'ticket', tag: 'Ticket', text: 'ADMIT ONE · Lounge Car · Seat 14B. Pinewhistle Woods → Cactus Bay.' }];
let photos = 0;

const train = buildTrain();
scene.add(train.group);
const worldRoot = new THREE.Group(); scene.add(worldRoot);
const world = createWorld(worldRoot, worldHooks);

const api = {
  state,
  say, toast,
  eat(name, where) { if (state.eaten.has(name)) return say('You', null, `Already had the ${name}. Still thinking about it.`); state.eaten.add(name); book.push({ kind: 'food', tag: 'Ate', text: `<b>${name}</b> — ${where}` }); toast(`Scrapbook: ate <b>${name}</b>`); },
  fun(title, text) { book.push({ kind: 'food', tag: 'Did', text: `<b>${title}</b> — ${text}` }); toast(`Scrapbook: <b>${title}</b>`); },
  rescue,
  // ride something: r.eye() gives the station-local eye position each frame, or null when it is over; then you step off at r.exit [x, fy, z]
  ride(r) { if (player.onTrain || player.ride) return false; player.ride = r; if (r.yaw != null) { player.yaw = r.yaw; player.pitch = 0; } return true; },
  get riding() { return !!player.ride; },
  // the museum lift: same spot, another floor
  lift(fy, label, x, z) { player.fy = fy; if (x != null && !player.onTrain) { player.pos.x = STATION_X + x; player.pos.z = z; } toast(`The lift creaks gently up to <b>${label}</b>.`); },
  // the porter points: which window to look out of
  announce(side) {
    const el = $('look'); el.className = 'hud show ' + (side < 0 ? 'L' : side > 0 ? 'R' : 'C');
    el.textContent = side < 0 ? '◀ LEFT WINDOWS' : side > 0 ? 'RIGHT WINDOWS ▶' : '▲ AHEAD';
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 6000);
  },
};
const station = buildStation(worldRoot, api);
// Lamp pool. Three.js rebuilds every shader in the scene whenever the number of lights changes, which froze the game for
// half a second each time the town came into view. So the town's point lights are taken out and replaced by a fixed
// pool that always exists: each frame the pool moves to the few lamps nearest you and copies their colour and strength.
const LAMPS = [], POOL = [];
{
  station.group.updateMatrixWorld(true);
  const found = []; station.group.traverse(o => { if (o.isPointLight) found.push(o); });
  for (const l of found) { const parent = l.parent; parent.remove(l); LAMPS.push({ l, parent, at: l.position.clone() }); }
  for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(0xffffff, 0, 1, 1.5); scene.add(p); POOL.push(p); }
}
const lampTmp = new THREE.Vector3();
function updateLamps(cam) {
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const near = [];
  if (station.group.visible) for (const L of LAMPS) {
    if (!shown(L.parent) || L.l.intensity <= 0) continue;
    L.parent.localToWorld(lampTmp.copy(L.at));
    const d = lampTmp.distanceTo(cam) - L.l.distance;
    if (d < 25) near.push({ L, d, x: lampTmp.x, y: lampTmp.y, z: lampTmp.z });
  }
  near.sort((a, b) => a.d - b.d);
  POOL.forEach((p, i) => { const n = near[i];
    if (!n) { p.intensity = 0; return; }
    p.position.set(n.x, n.y, n.z); p.color.copy(n.L.l.color); p.distance = n.L.l.distance; p.decay = n.L.l.decay;
    p.intensity = n.L.l.intensity * THREE.MathUtils.clamp(1 - n.d / 25, 0, 1); }); // fades out with distance, so a swap doesn't pop
}
const windowScript = createWindow(worldRoot, api);
// warm lamps in the carriage, noticeable in the tunnel
const carLamp = new THREE.PointLight(0xffc27a, 0, 14, 1.5); carLamp.position.set(0, CAR.floor + 2.3, 0); train.car.add(carLamp);

// ---------------------------------------------------------------- passengers on the train
const interact = [...station.interact.map(i => ({ ...i }))];
const npcs = [...station.npcs];
const bay = (x, side) => train.bays.find(b => b.x === x && b.side === side);
const PASSENGER_SPECIES = { 'Mr. Pemberton': 'badger', 'Aunt Hedda': 'arcticfox' };
function seat(key, b, dir, name, lines) {
  const c = spawn(key, { height: 1.55, species: PASSENGER_SPECIES[name] });
  c.position.set(b.x + dir * 0.72, CAR.floor + 0.38, b.z - b.side * 0.15); // the sit pose is a floor sit: lift by the cushion height
  c.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  train.car.add(c);
  const n = { obj: c, anim: 'sit', face: false, name };
  npcs.push(n);
  interact.push({ obj: c, label: `Talk to ${name}`, range: 2.4, height: 1.0, photo: name, act: () => { lines(); n.nod = 1; } });
  return n;
}
let robotI = 0, knitI = 0, alienI = 0;
seat('chars/character-male-c', bay(-4.4, -1), 1, 'Mr. Pemberton', () => {
  const m = state.mystery;
  if (m === 'none') { say('Mr. Pemberton', null, 'My suitcase got off at Cactus Bay last Tuesday. Without me. Brown, spoon sticker. If you see it, I would be ever so grateful.'); state.mystery = 'asked'; toast('Mystery: <b>The Case of the Early Suitcase</b>'); }
  else if (m === 'asked' || m === 'clue') say('Mr. Pemberton', null, segmentAt(dist).station || dist > STATION_X - 50 ? 'Cactus Bay! Someone there must have seen it. Ask a local, and hurry back.' : 'Cactus Bay is the stop after the snow. A brown suitcase. Spoon sticker. You can\'t miss it.');
  else if (m === 'have') { say('Mr. Pemberton', null, 'My suitcase! In a MUSEUM? Exhibit fourteen?! …I am quite flattered actually. Here, have a spoon.'); state.mystery = 'solved'; book.push({ kind: 'mystery', tag: 'Mystery solved', text: '<b>The Case of the Early Suitcase.</b> It was Exhibit 14 at the Cactus Bay open-air museum. Reward: a spoon.' }); toast('Mystery solved! Scrapbook: <b>a spoon</b>'); }
  else say('Mr. Pemberton', null, 'Exhibit fourteen. Me! Well, my suitcase. Same thing really.');
});
seat('chars/character-robot', bay(4.4, 1), -1, 'Unit 7', () => {
  const facts = ['NEXT STOP: CACTUS BAY. THE SEA IS VERY BLUE TODAY.', 'THERE IS TEA IN THE LOUNGE CAR. PLEASE HAVE SOME.', 'I LIKE THE SNOW PART BEST. IT IS VERY QUIET.', 'I HAVE CLEANED ALL THE WINDOWS. ENJOY THE VIEW.'];
  say('Unit 7', null, facts[robotI++ % facts.length]);
});
seat('chars/character-female-b', bay(-2.1, 1), 1, 'Aunt Hedda', () => {
  const l = ['Desert, then snow, then the sea. I never get tired of this line.', 'I am knitting a scarf for the whole train. Would you hold this end for me?', 'Get off at Cactus Bay and see the carnival. Just listen out for the whistle.'];
  say('Aunt Hedda', null, l[knitI++ % l.length]);
});
{ // alien tourist standing at the window
  const c = spawn('chars/character-alien', { height: 1.55 });
  c.position.set(1.4, CAR.floor, -1.0); c.rotation.y = Math.PI; train.car.add(c);
  const n = { obj: c, anim: 'idle', face: true, baseRy: Math.PI, name: 'Zib' };
  npcs.push(n);
  interact.push({ obj: c, label: 'Talk to Zib', range: 2.4, height: 1.2, photo: 'Zib', act: () => {
    const l = ['Your trains are so slow and so friendly. I love them.', 'I have taken so many photos of that cactus. He is my favourite.', '(Zib takes a photo of you. You are now in someone else\'s scrapbook.)'];
    say('Zib', null, l[alienI++ % l.length]); n.nod = 1;
  } });
}
// snacks on the tables
const SNACKS = { forest: ['Pine Muffin', 'food/muffin'], desert: ['Date Cake', 'food/cookie-chocolate'], snow: ['Frostmouth Hot Chocolate', 'food/cup-tea'], sea: ['Sugar Doughnut', 'food/donut-sprinkles'] };
const tableFood = [['food/croissant', 'food/cup-coffee'], ['food/sandwich', 'food/soda-can'], ['food/donut-sprinkles', 'food/cup-tea'], ['food/muffin', 'food/cup-coffee']];
train.bays.forEach((b, i) => {
  const f = tableFood[i % tableFood.length];
  const a = spawn(f[0], { width: 0.22 }); a.position.set(b.x - 0.2, b.tableTop, b.z); train.car.add(a);
  const c = spawn(f[1], { height: 0.14 }); c.position.set(b.x + 0.25, b.tableTop, b.z + 0.1); train.car.add(c);
  interact.push({ obj: a, label: 'Order the local snack', range: 2.2, height: 0, photo: 'lunch', act: () => {
    const [name] = SNACKS[biomeAt(dist)];
    api.eat(name, `somewhere over ${BIOMES[biomeAt(dist)].name}, Lounge Car table ${i + 1}.`);
  } });
});

// character animations
for (const n of npcs) {
  const anims = n.obj.userData.animations || [];
  if (!anims.length) continue;
  n.mixer = new THREE.AnimationMixer(n.obj.children[0]);
  const clip = THREE.AnimationClip.findByName(anims, n.anim) || anims[0];
  n.mixer.clipAction(clip).play();
  const yes = THREE.AnimationClip.findByName(anims, 'emote-yes');
  if (yes && n.anim !== 'sit') { n.emote = n.mixer.clipAction(yes); n.emote.setLoop(THREE.LoopOnce); }
  n.mixer.update(Math.random() * 2);
}

// ---------------------------------------------------------------- train simulation
const CRUISE = 24, BRAKE = 2.2, ACCEL = 1.6, STOP_TIME = 120;
// For now the train waits for you: no departure clock until you've been off and come back aboard,
// then a short "all aboard". (Timed stops come back once we know how much there is to do.)
const WAIT_FOR_PLAYER = true, BOARD_TIME = 10;
let steppedOff = false;
let dist = 0, speed = CRUISE, phase = 'cruise', stopTimer = 0, doors = 0, departedStation = false, missed = false, missedShown = false;
const player = { onTrain: true, pos: new THREE.Vector3(-1.2, 0, 0.2), yaw: -Math.PI / 2 - 0.5, pitch: -0.05, fy: CAR.floor }; // fy = height of the floor under your feet
const EYE = 1.5; // a little above the townsfolk (~1.5 m, see CHAR_SCALE in assets.js)
const QS = new URLSearchParams(location.search);
if (QS.has('at')) dist = +QS.get('at');   // debug: start at a distance along the line, e.g. ?at=1900
// ?station parks at Cactus Bay for a long stop (15 min) so there's time to explore. T still skips.
if (QS.has('station')) { dist = STATION_X; speed = 0; phase = 'stopped'; stopTimer = 900; doors = 1; }

function stepTrain(dt) {
  if (phase === 'cruise') {
    speed = Math.min(CRUISE, speed + ACCEL * dt);
    const remain = STATION_X - dist;
    if (!departedStation && remain > 0 && remain <= speed * speed / (2 * BRAKE) + 0.5) phase = 'braking';
  } else if (phase === 'braking') {
    const remain = STATION_X - dist;
    speed = Math.sqrt(Math.max(0, 2 * BRAKE * remain));
    if (remain < 0.02 || speed < 0.05) { dist = STATION_X; speed = 0; phase = 'stopped'; stopTimer = STOP_TIME; steppedOff = false; toast(WAIT_FOR_PLAYER ? 'Arrived at <b>Cactus Bay</b>. Doors open. The train will wait for you.' : 'Arrived at <b>Cactus Bay</b>. Doors open. Don\'t miss the train!'); }
  } else if (phase === 'stopped') {
    if (WAIT_FOR_PLAYER) {
      if (!player.onTrain) steppedOff = true;
      // waiting: hold the clock until you're back aboard after a look round; step off again and it waits again
      if (!player.onTrain || !steppedOff) stopTimer = Math.max(stopTimer, BOARD_TIME + 30);
      else if (stopTimer > BOARD_TIME) { stopTimer = BOARD_TIME; toast('All aboard! The train leaves in a few seconds.'); }
    }
    stopTimer -= dt;
    if (stopTimer <= 0) { phase = 'cruise'; departedStation = true; speed = 0; if (!player.onTrain) missed = true; }
  }
  dist += speed * dt;
  const wantOpen = phase === 'stopped' && stopTimer > 2;
  doors = THREE.MathUtils.clamp(doors + (wantOpen ? 1 : -1) * dt * 1.5, 0, 1);
  train.setDoors(doors);
}

// ---------------------------------------------------------------- input
const keys = new Set();
let locked = false, bookOpen = false;
addEventListener('keydown', e => {
  if (e.code === 'Tab') { e.preventDefault(); toggleBook(); return; }
  keys.add(e.code);
  if (bookOpen) return;
  if (e.code === 'KeyE') doInteract();
  if (e.code === 'KeyF') photoPending = true;
  if (e.code === 'KeyT') skipAhead();
  if (e.code === 'KeyB') $('beats').classList.toggle('off');
});
addEventListener('keyup', e => keys.delete(e.code));
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; });
renderer.domElement.addEventListener('click', () => { if (!bookOpen && !locked) renderer.domElement.requestPointerLock(); });
addEventListener('mousemove', e => {
  // fallback for browsers that refuse pointer lock (like the app's built-in pane): hold the mouse button and drag
  if (!locked && !(e.buttons & 1)) return;
  if (bookOpen) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.35, 1.35);
});
function toggleBook() {
  bookOpen = !bookOpen;
  $('book').classList.toggle('open', bookOpen);
  if (bookOpen) { renderBook(); document.exitPointerLock(); } else renderer.domElement.requestPointerLock();
}
function skipAhead() {
  if (phase === 'cruise' && !departedStation && STATION_X - dist > 260) { dist = STATION_X - 260; toast('Skipped ahead (mockup)'); }
  else if (phase === 'stopped' && WAIT_FOR_PLAYER) { if (player.onTrain) { steppedOff = true; } else toast('Get back on the train to leave.'); }
  else if (phase === 'stopped' && stopTimer > 15) { stopTimer = 15; toast('Skipped to departure (mockup)'); }
}

// ---------------------------------------------------------------- movement & collision
const PR = 0.28; // player radius
function inRect(x, z, r, pad = 0) { return x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad; }
// floors: rects with a height (y), or ramps (y0 at the low x/z edge → y1 at the high edge, along axis)
const floorY = (r, x, z) => r.axis ? r.y0 + (r.y1 - r.y0) * THREE.MathUtils.clamp(r.axis === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0), 0, 1) : (r.y ?? CAR.floor);
const STEP = 0.55;
function floorAt(walk, x, z, cy) {
  // of the floors within a step of your feet, stand on the highest (so you step up onto the foot of a stair)
  let best = null;
  for (const r of walk) { if (!inRect(x, z, r)) continue; const y = floorY(r, x, z); if (Math.abs(y - cy) <= STEP && (best == null || y > best)) best = y; }
  return best;
}
// a block only stops you when your feet are within its storey (lo ≤ fy < hi); default: the town level
const onLevel = (b, fy) => fy >= (b.lo ?? CAR.floor - 0.5) && fy < (b.hi ?? CAR.floor + 1.5);
function pushOut(p, boxes, fy = CAR.floor) {
  for (const b of boxes) {
    if (!onLevel(b, fy)) continue;
    if (p.x > b.x0 - PR && p.x < b.x1 + PR && p.z > b.z0 - PR && p.z < b.z1 + PR) {
      const dx0 = p.x - (b.x0 - PR), dx1 = (b.x1 + PR) - p.x, dz0 = p.z - (b.z0 - PR), dz1 = (b.z1 + PR) - p.z;
      const m = Math.min(dx0, dx1, dz0, dz1);
      if (m === dx0) p.x = b.x0 - PR; else if (m === dx1) p.x = b.x1 + PR; else if (m === dz0) p.z = b.z0 - PR; else p.z = b.z1 + PR;
    }
  }
}
const doorCorridor = () => ({ x0: dist + DOOR.x0 + 0.25, x1: dist + DOOR.x1 - 0.25, z0: CAR.W / 2 - 0.4, z1: 2.2 });

function movePlayer(dt) {
  if (player.ride) {
    const e = player.ride.eye(dt);
    if (e) { player.pos.x = STATION_X + e.x; player.pos.z = e.z; player.fy = e.y - EYE; if (player.ride.face) player.yaw = player.ride.face(); return; }
    const [x, fy, z] = player.ride.exit; player.pos.x = STATION_X + x; player.pos.z = z; player.fy = fy; player.ride = null;
  }
  let f = 0, s = 0;
  if (!bookOpen) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
  }
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 6.5 : 3.2;
  const len = Math.hypot(f, s) || 1;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const dx = (fx * f + Math.cos(player.yaw) * s) / len * sp * dt;
  const dz = (fz * f - Math.sin(player.yaw) * s) / len * sp * dt;
  const p = player.pos;
  const atStation = phase === 'stopped' && Math.abs(dist - STATION_X) < 0.1;

  if (player.onTrain) {
    const nx = p.x + dx, nz = p.z + dz;
    const inDoor = doors > 0.85 && nx > DOOR.x0 + 0.25 && nx < DOOR.x1 - 0.25;
    p.x = THREE.MathUtils.clamp(nx, -CAR.L / 2 + 0.3, CAR.L / 2 - 0.3);
    p.z = THREE.MathUtils.clamp(nz, -CAR.W / 2 + 0.3, inDoor ? CAR.W / 2 + 0.6 : CAR.W / 2 - 0.3);
    pushOut(p, train.obstacles);
    if (p.z > CAR.W / 2 + 0.05 && atStation) { player.onTrain = false; p.x += dist; }
    if (doors < 0.85 && p.z > CAR.W / 2 - 0.3) p.z = CAR.W / 2 - 0.3;
  } else {
    const walk = [...station.walk];
    if (doors > 0.85 && atStation) walk.push(doorCorridor());
    let y;
    if ((y = floorAt(walk, p.x + dx, p.z, player.fy)) != null) { p.x += dx; player.fy = y; }
    if ((y = floorAt(walk, p.x, p.z + dz, player.fy)) != null) { p.z += dz; player.fy = y; }
    pushOut(p, station.blocks, player.fy);
    if (doors > 0.85 && atStation && inRect(p.x, p.z, doorCorridor()) && p.z < CAR.W / 2) { player.onTrain = true; p.x -= dist; player.fy = CAR.floor; }
    // doors closing on you: you get pushed onto the platform
    if (doors <= 0.85 && p.z < 2.2 && Math.abs(player.fy - CAR.floor) < 0.3) p.z = 2.2;
  }
}

function cameraTrackX() { return player.onTrain ? dist + player.pos.x : player.pos.x; }
function placeCamera() {
  const p = player.pos;
  camera.position.set(player.onTrain ? p.x : p.x - dist, (player.onTrain ? CAR.floor : player.fy) + EYE + (moving ? Math.sin(bob) * 0.03 : 0), p.z);
  camera.rotation.set(0, 0, 0, 'YXZ');
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw; camera.rotation.x = player.pitch;
  if (player.onTrain && speed > 1) camera.position.y += Math.sin(clockT * 17) * 0.006 * speed / CRUISE; // rails
}

// ---------------------------------------------------------------- interaction
let target = null;
const tmp = new THREE.Vector3(), fwd = new THREE.Vector3();
function scanTargets(maxRange, needAct = true) {
  camera.getWorldDirection(fwd);
  let best = null, bestScore = -Infinity;
  for (const it of interact) {
    if (it.visible && !it.visible()) continue;
    if (!it.obj.visible) continue;
    it.obj.getWorldPosition(tmp); tmp.y += it.height || 0;
    const d = tmp.distanceTo(camera.position);
    const range = maxRange ?? it.range;
    if (d > range) continue;
    tmp.sub(camera.position).normalize();
    const dot = tmp.dot(fwd);
    if (dot < (maxRange ? 0.93 : 0.8) && d > 1.0) continue;
    const score = dot * 3 - d * (maxRange ? 0.05 : 0.6);
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best;
}
function doInteract() { if (target && !player.ride) target.act(); }

// ---------------------------------------------------------------- UI helpers
let subTimer = 0;
function say(who, gib, tr) {
  const el = $('subtitle');
  el.innerHTML = `<span class="who">${who}:</span> ` + (gib ? `<span class="gib">“${gib}”</span><span class="tr">(you think that means: ${tr})</span>` : tr);
  el.classList.add('show'); subTimer = 6;
}
if (SOFTWARE_GL) setTimeout(() => toast('Running without a graphics card, so it is <b>low-res with no shadows</b>. Turn on hardware acceleration in your browser settings for the full view.'), 1500);
function toast(html) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html;
  $('toasts').appendChild(t); setTimeout(() => t.remove(), 4500);
}
function gameTime() { const m = 10 * 60 + 40 + Math.floor(clockT / 6); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }
function placeName() { const tx = cameraTrackX(); return Math.abs(tx - STATION_X) < 120 && (!player.onTrain || speed < 5) ? 'Cactus Bay' : BIOMES[biomeAt(tx)].name; }

let photoPending = false;
const shot = document.createElement('canvas'); shot.width = 360; shot.height = 240;
function takePhoto() {
  const c = renderer.domElement, ar = 1.5;
  let sw = c.width, sh = sw / ar; if (sh > c.height) { sh = c.height; sw = sh * ar; }
  const g = shot.getContext('2d');
  g.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, shot.width, shot.height);
  const subj = scanTargets(25);
  const where = placeName();
  const onTrainNote = player.onTrain && speed > 1 ? ', from the train' : '';
  const cap = subj?.photo && subj.photo !== 'lunch' ? `${subj.photo} · ${where}` : `${where}${onTrainNote}`;
  book.push({ kind: 'photo', src: shot.toDataURL('image/jpeg', 0.85), cap: `${cap} · ${gameTime()}` });
  photos++;
  $('photocount').textContent = `${photos} photo${photos > 1 ? 's' : ''} · Tab for scrapbook`;
  const fl = $('flash'); fl.style.transition = 'none'; fl.style.opacity = 0.85; requestAnimationFrame(() => { fl.style.transition = 'opacity .35s'; fl.style.opacity = 0; });
}
function renderBook() {
  $('bookgrid').innerHTML = book.map((e, i) => {
    const rot = ((i * 37) % 9 - 4) * 0.8;
    if (e.kind === 'photo') return `<div class="polaroid" style="transform:rotate(${rot}deg)"><img src="${e.src}"><div class="cap">${e.cap}</div></div>`;
    return `<div class="sticker ${e.kind}" style="transform:rotate(${rot}deg)"><span class="tag">${e.tag}</span>${e.text}</div>`;
  }).join('');
}

// Route HUD
const routeStops = ROUTE.slice(0, 5);
function updateHUD() {
  const seg = segmentAt(cameraTrackX());
  let acc = 0;
  $('route').innerHTML = routeStops.map((s, i) => {
    const here = (dist >= acc && dist < acc + s.len); acc += s.len;
    return `<span class="stop ${here ? 'here' : ''} ${s.station ? 'station' : ''}">${s.station || BIOMES[s.biome].name}</span>`;
  }).join('<span class="sep">—</span>');
  const st = $('status'); st.classList.remove('urgent');
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  if (missed && player.onTrain === false) { st.textContent = missedShown ? 'You missed the train! Ask around the platform for a ride.' : 'The train is leaving without you…'; st.classList.add('urgent'); }
  else if (phase === 'stopped') {
    if (WAIT_FOR_PLAYER && stopTimer > BOARD_TIME) st.textContent = player.onTrain ? 'Cactus Bay · doors open · the train waits while you look round' : 'Cactus Bay · the train waits for you · climb back aboard when you are ready';
    else if (stopTimer < 25) { st.textContent = `ALL ABOARD! Departs in ${mmss(stopTimer)}`; st.classList.add('urgent'); }
    else st.textContent = `Cactus Bay · doors open · departs in ${mmss(stopTimer)}`;
  } else if (phase === 'braking') st.textContent = 'Now arriving: Cactus Bay';
  else if (!departedStation) st.textContent = `${gameTime()} · ${BIOMES[seg.biome].name} · next stop Cactus Bay in about ${mmss((STATION_X - dist) / CRUISE + 6)}`;
  else st.textContent = `${gameTime()} · ${BIOMES[seg.biome].name} · next stop: not built yet (mockup)`;
  $('prompt').innerHTML = target && !bookOpen ? `<kbd>E</kbd> ${target.label}` : '';
}

// ---------------------------------------------------------------- beat track (debug view of the window script, B to toggle)
const BEAT_END = STATION_X;
const pct = x => (x / BEAT_END * 100).toFixed(2) + '%';
{
  let acc = 0, segs = '';
  for (const s of ROUTE) { if (acc >= BEAT_END) break; const w = Math.min(s.len, BEAT_END - acc); segs += `<i class="seg ${s.biome}" style="left:${pct(acc)};width:${pct(w)}"></i>`; acc += s.len; }
  let bi = 0;
  const marks = LEG.map(b => b.tier === 'big'
    ? `<b class="big" style="left:${pct(b.x)}${b.x1 ? ';width:' + pct(b.x1 - b.x) : ''}"><span style="bottom:${bi++ % 2 ? 34 : 20}px">${b.label}</span></b>`
    : `<b class="${b.tier} ${b.side < 0 ? 'L' : 'R'}" style="left:${pct(b.x)}" title="${b.id}"></b>`).join('');
  $('beats').innerHTML = `<div class="bar">${segs}${marks}<em id="beatNow"></em></div><div class="key">big moment · <span class="m">●</span> medium · <span class="s">●</span> small (above = left window, below = right) · B hides</div>`;
}
let lastBeatNote = null;
function updateBeats() {
  $('beatNow').style.left = pct(Math.min(dist, BEAT_END));
  SIGHTS.forEach((b, i) => { const li = $('sights').children[i + 1]; if (li) li.classList.toggle('seen', dist > (b.x1 ?? b.x)); });
}
$('sights').innerHTML = '<b>Sights on the line</b>' + SIGHTS.map(b => `<span>${b.sight}<small>${b.side < 0 ? 'left' : b.side > 0 ? 'right' : 'ahead'}</small></span>`).join('');

// ---------------------------------------------------------------- missed train → reindeer
function rescue() {
  const fade = $('fade');
  fade.textContent = 'The reindeer runs. Through the desert, through the snow, bells jingling all the way. You catch the train just in time.';
  fade.classList.add('on');
  setTimeout(() => {
    player.onTrain = true; player.pos.set(-0.5, 0, 0.2); player.yaw = Math.PI / 2; player.fy = CAR.floor;
    missed = false; station.npcs.forEach(n => { if (n.hiddenUntilRescue) n.obj.visible = false; });
    book.push({ kind: 'missed', tag: 'Missed the train', text: '<b>Cactus Bay.</b> The train left without us. A man with a reindeer said "hop". We hopped.' });
    toast('Back on the train! Scrapbook: <b>Missed the train</b>');
    setTimeout(() => fade.classList.remove('on'), 400);
  }, 3200);
}

// ---------------------------------------------------------------- snow
const SNOW_N = 1600;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_N * 3);
for (let i = 0; i < SNOW_N; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 80; snowPos[i * 3 + 1] = Math.random() * 25; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 80; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0, depthWrite: false });
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; scene.add(snow);

// ---------------------------------------------------------------- loop
const timer = new THREE.Clock();
let clockT = 0, bob = 0, moving = false, lastClockDraw = -1;
const skyCol = new THREE.Color(BIOMES.forest.sky), want = new THREE.Color(), tunnelCol = new THREE.Color(0x14110f);
let fogFar = 300, underT = 0;

// frame profiler: window.__prof holds per-section ms totals, frame count and the slowest frames (always on, it's cheap)
const PROF = window.__prof = { n: 0, sec: {}, long: [], reset() { this.n = 0; this.sec = {}; this.long = []; } };
let profT = 0, profF = 0, profCur = null;
const prof = name => { const t = performance.now(); if (profCur) PROF.sec[profCur] = (PROF.sec[profCur] || 0) + t - profT; if (profCur) profF[profCur] = t - profT; profCur = name; profT = t; };
function frame() { tick(); requestAnimationFrame(frame); }
window.__tick = (dtFixed) => tick(dtFixed); // profiling: step one frame by hand
function tick(dtFixed) {
  const frameStart = performance.now(); profF = {}; profCur = null; prof('move');
  const dt = dtFixed ?? Math.min(timer.getDelta(), 0.05);
  clockT += dt;
  stepTrain(dt);
  movePlayer(dt);
  moving = !player.ride && (keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD'));
  if (moving) bob += dt * 9;

  prof('world'); worldRoot.position.x = -dist;
  const tx = cameraTrackX();
  // only as far as the fog lets you see (PS1 fog ends at 190 m): every chunk is ~100 objects to update and cull each frame
  const AHEAD = PS1 ? 210 : 300, BEHIND = PS1 ? 110 : 160;
  world.update(player.onTrain ? [[dist - BEHIND, dist + AHEAD]] : [[dist - BEHIND, dist + AHEAD], [player.pos.x - BEHIND, player.pos.x + AHEAD * 0.7]]);
  prof('window'); windowScript.update(dt, dist, tx, skyCol);
  const dark = windowScript.darkness(tx);
  // the town only exists (drawn, animated) when the train or you are near it
  station.group.visible = Math.abs(tx - STATION_X) < 400 || Math.abs(dist - STATION_X) < 400;
  prof('station'); if (station.group.visible) station.tick(clockT, dt, camera.position); prof('misc');
  placeCamera();
  // photo mode for screenshots: window.__cam = { p: [x,y,z], t: [x,y,z] } (scene coords, train at origin)
  if (window.__cam) { camera.position.set(...window.__cam.p); camera.lookAt(...window.__cam.t); }

  // missed train
  if (missed && !player.onTrain && !missedShown && dist - STATION_X > 90) { missedShown = true; station.showRescue(); toast('You missed the train! There is someone with a reindeer by the platform.'); }

  // station clock
  if (phase === 'stopped' && (!WAIT_FOR_PLAYER || stopTimer <= BOARD_TIME) && Math.ceil(stopTimer) !== lastClockDraw) { lastClockDraw = Math.ceil(stopTimer); station.drawClock(stopTimer, 'DEPARTS'); }

  // sky & fog by biome (the train window shows the biome you're in)
  const B = BIOMES[biomeAt(tx)];
  want.set(B.sky); skyCol.lerp(want, Math.min(1, dt * 1.5));
  scene.background.copy(skyCol).lerp(tunnelCol, dark); scene.fog.color.copy(scene.background);
  const isSnow = biomeAt(tx) === 'snow';
  fogFar = THREE.MathUtils.lerp(fogFar, PS1 ? (isSnow ? 110 : 190) : (isSnow ? 170 : 300), dt); // PS1: the world fades out early
  scene.fog.far = THREE.MathUtils.lerp(fogFar, 70, dark);
  // underground (the museum archive, the grotto): the daylight fades as you go down
  underT += ((!player.onTrain && player.fy < CAR.floor - 1.5 ? 1 : 0) - underT) * Math.min(1, dt * 1.5);
  hemi.intensity = 1.6 * (1 - 0.82 * dark) * (1 - 0.72 * underT); sun.intensity = 2.2 * (1 - 0.97 * dark) * (1 - 0.9 * underT); carLamp.intensity = 9 * dark;
  updateBeats();
  snowMat.opacity = THREE.MathUtils.lerp(snowMat.opacity, isSnow && dark < 0.5 ? 0.95 : 0, dt * 1.5);

  // snow particles stream past the train
  const rel = player.onTrain ? speed : 0;
  for (let i = 0; i < SNOW_N; i++) {
    let x = snowPos[i * 3] - rel * dt, y = snowPos[i * 3 + 1] - dt * (2 + (i % 5) * 0.3);
    if (y < 0) y += 25; if (x < -40) x += 80;
    snowPos[i * 3] = x; snowPos[i * 3 + 1] = y;
  }
  snowGeo.attributes.position.needsUpdate = true;
  snow.position.set(camera.position.x, 0, camera.position.z);

  // sun follows the camera so shadows are always local
  // (snapped to a 1 m grid so the shadow map doesn't swim; redrawn every other frame)
  const sx = Math.round(camera.position.x), sz = Math.round(camera.position.z);
  sun.position.set(sx + 30, 60, sz + 20);
  sun.target.position.set(sx, 0, sz);
  if ((shadowTick++ & 1) === 0) renderer.shadowMap.needsUpdate = true;

  updateLamps(camera.position);
  prof('npcs'); tickAnthros(clockT, dt); const camW = camera.position;
  for (const n of npcs) {
    if (!n.hiddenUntilRescue) {
      n.obj.getWorldPosition(tmp);
      n.obj.visible = Math.hypot(camW.x - tmp.x, camW.y - tmp.y, camW.z - tmp.z) < FAR_PEOPLE;
      if (!n.obj.visible) continue;
    }
    n.mixer?.update(dt);
    if (n.nod > 0 && n.emote) { n.emote.reset().fadeIn(0.15).play(); setTimeout(() => n.emote.fadeOut(0.4), 900); n.nod = 0; }
    if (n.face) {
      n.obj.getWorldPosition(tmp);
      const d = Math.hypot(camW.x - tmp.x, camW.z - tmp.z), near = Math.abs(camW.y - tmp.y - 1.5) < 1.6;
      n.watching = near && d < (n.watching ? 4.2 : 3.0); // hysteresis: no flicking back and forth at the edge
      const targetRy = n.watching ? Math.atan2(camW.x - tmp.x, camW.z - tmp.z) : n.baseRy;
      let diff = targetRy - n.obj.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      n.obj.rotation.y += Math.sign(diff) * Math.min(Math.abs(diff) * Math.min(1, dt * 3), dt * 1.8);
    }
  }

  prof('interact'); target = bookOpen || player.ride ? null : scanTargets();
  if (subTimer > 0 && (subTimer -= dt) <= 0) $('subtitle').classList.remove('show');
  updateHUD();

  prof('render'); ps1.render(scene, camera); prof(null);
  { const ft = performance.now() - frameStart; PROF.n++; if (ft > 25) { PROF.long.push({ ms: +ft.toFixed(1), t: +clockT.toFixed(1), ...Object.fromEntries(Object.entries(profF).map(([k, v]) => [k, +v.toFixed(1)])) }); if (PROF.long.length > 60) PROF.long.shift(); } }
  if (photoPending) { photoPending = false; takePhoto(); }
}

// ---------------------------------------------------------------- start
$('loading').style.display = 'none';
$('go').style.display = '';
$('start').addEventListener('click', () => {
  $('start').style.display = 'none';
  renderer.domElement.requestPointerLock();
  say(PORTER, null, '🔔 Welcome aboard the Slow Train! Sights on this stretch: ' + SIGHTS.map(b => b.sight).join(', ') + '. I will tell you which side. Next stop: Cactus Bay.');
});
window.__trip = { station, renderer, get dist() { return dist; }, set dist(v) { dist = v; }, player, get phase() { return phase; }, set stopTimer(v) { stopTimer = v; }, camera, scene, STATION_X };
// compile every shader now, behind the loading screen, with the town showing, instead of mid-ride
// Warm-up render, behind the loading screen: everything in the town drawn once (culling off, hidden things shown), into
// a tiny target. That compiles every shader and uploads every mesh and sign texture now, not in the first second you see the town.
crunch(scene); // sharp texels first: changing a texture's filters re-uploads it, so do it before the warm-up uploads everything
{
  const t0 = performance.now(), culled = [], hidden = [];
  station.group.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  const rt = new THREE.WebGLRenderTarget(64, 64);
  renderer.setRenderTarget(rt); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); renderer.setRenderTarget(null);
  rt.dispose();
  for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true;
  console.log('warm-up:', renderer.info.programs.length, 'shaders,', renderer.info.memory.textures, 'textures,', Math.round(performance.now() - t0) + ' ms');
}
requestAnimationFrame(frame);
setInterval(() => crunch(scene), 4000); // new chunks along the line get sharp texels too

// Hero-shot helper (needs `node serve.mjs`): __shoot('name', dist, [x,y,z], [x,y,z]) with camera and target in TRACK space.
// Parks the train at `dist`, waits for the world to load, renders at 1920 wide and saves shots/name.png.
window.__shoot = async (name, d, p, t, wait = 2000) => {
  const sl = ms => new Promise(r => setTimeout(r, ms)), raf = () => new Promise(r => requestAnimationFrame(r));
  $('start').style.display = 'none';
  dist = d; window.__cam = { p: [p[0] - d, p[1], p[2]], t: [t[0] - d, t[1], t[2]] };
  await sl(wait); dist = d; await raf(); await raf();
  const D = dist, old = renderer.getPixelRatio();
  renderer.setPixelRatio(1920 / innerWidth); renderer.setSize(innerWidth, innerHeight);
  camera.position.set(p[0] - D, p[1], p[2]); camera.lookAt(t[0] - D, t[1], t[2]);
  ps1.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.setPixelRatio(old); renderer.setSize(innerWidth, innerHeight);
  await fetch('/__shot?name=' + name, { method: 'POST', body: url });
  return name + ' @' + Math.round(D);
};
