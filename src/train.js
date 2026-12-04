// The player's lounge car (custom shell, Kenney furniture + food inside)
// plus Kenney train cars coupled in front and behind.
import * as THREE from 'three';
import { spawn } from './assets.js';

export const CAR = { L: 12, W: 3.2, floor: 1.1, H: 2.6 }; // interior box; x along the train
export const DOOR = { x0: -0.8, x1: 0.8 };                // door on +z (platform) side
export const TRAIN_SCALE = 2.3;

const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

export function buildTrain() {
  const train = new THREE.Group();
  const car = new THREE.Group();
  train.add(car);

  const { L, W, floor, H } = CAR;
  const top = floor + H;
  const outer = mat(0x2f6b5a), inner = mat(0xf1e3c6), frame = mat(0x8a5a3c), trim = mat(0xd9b45a);

  const box = (w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); b.receiveShadow = true; car.add(b); return b;
  };

  // floor, ceiling, roof, chassis
  box(L, 0.12, W, 0, floor - 0.06, 0, mat(0x7b3b33));                // carpet
  box(0.5, 0.01, W - 0.3, 0, floor + 0.005, 0, mat(0xb8963c));        // door mat
  box(L, 0.1, W, 0, top + 0.05, 0, inner);
  const roof = box(L + 0.3, 0.35, W + 0.3, 0, top + 0.27, 0, mat(0x5b5f63));
  roof.castShadow = true;
  box(L - 1, 0.7, W - 0.6, 0, floor - 0.47, 0, mat(0x2a2a2c));
  for (const x of [-L / 2 + 1.6, -L / 2 + 2.6, L / 2 - 2.6, L / 2 - 1.6]) for (const z of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 12), mat(0x222222));
    w.rotation.x = Math.PI / 2; w.position.set(x, 0.42, z * (W / 2 - 0.35)); car.add(w);
  }

  // Long walls built from segments: post | window | door
  const winLo = floor + 0.85, winHi = floor + 2.0;
  const glass = new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.08, depthWrite: false });
  function wall(side) {
    const z = side * (W / 2);
    // face order: +x -x +y -y +z -z  -> outside is +z for side=+1
    const mats = side > 0 ? [frame, frame, trim, frame, outer, inner] : [frame, frame, trim, frame, inner, outer];
    const seg = (x0, x1, y0, y1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.1), mats);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; car.add(m);
    };
    let x = -L / 2;
    const plan = [];
    const winW = 1.5, postW = 0.45;
    while (x < L / 2 - 0.01) {
      if (side > 0 && x + postW + winW > DOOR.x0 && x < DOOR.x1) {
        plan.push(['post', x, DOOR.x0]); plan.push(['door', DOOR.x0, DOOR.x1]); x = DOOR.x1; continue;
      }
      const p1 = Math.min(x + postW, L / 2);
      plan.push(['post', x, p1]); x = p1;
      if (x >= L / 2 - 0.01) break;
      const w1 = Math.min(x + winW, L / 2 - postW, side > 0 && x < DOOR.x0 ? DOOR.x0 - postW : Infinity);
      if (w1 - x > 0.4) { plan.push(['win', x, w1]); x = w1; }
    }
    for (const [t, a, b] of plan) {
      if (b - a < 0.01) continue;
      if (t === 'post') seg(a, b, floor, top);
      else if (t === 'win') {
        seg(a, b, floor, winLo); seg(a, b, winHi, top);
        const g = new THREE.Mesh(new THREE.PlaneGeometry(b - a, winHi - winLo), glass);
        g.position.set((a + b) / 2, (winLo + winHi) / 2, z); car.add(g);
      } else if (t === 'door') seg(a, b, floor + 2.15, top);
    }
  }
  wall(1); wall(-1);
  // end walls with a (closed) gangway door
  for (const s of [-1, 1]) {
    const x = s * L / 2;
    const mats = [s > 0 ? outer : inner, s > 0 ? inner : outer, frame, frame, frame, frame];
    const e = (z0, z1, y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, y1 - y0, z1 - z0), mats); m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); car.add(m); };
    e(-W / 2, -0.5, floor, top); e(0.5, W / 2, floor, top); e(-0.5, 0.5, floor + 2.1, top);
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 1.0), mat(0x6b4a33)); d.position.set(x - s * 0.04, floor + 1.05, 0); car.add(d);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.5), mat(0x9fc6d8)); pane.position.set(x - s * 0.05, floor + 1.5, 0); car.add(pane);
  }
  // sliding doors (two panels)
  const doorMat = mat(0x2f6b5a);
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.15, 0.06), doorMat);
  const doorR = doorL.clone();
  doorL.position.set(-0.4, floor + 1.075, W / 2 - 0.1); doorR.position.set(0.4, floor + 1.075, W / 2 - 0.1);
  car.add(doorL, doorR);
  // "LOUNGE" lettering stand-in + ceiling lamps
  for (let i = -2; i <= 2; i++) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.25), new THREE.MeshBasicMaterial({ color: 0xfff1c9 }));
    lamp.position.set(i * 2.3, top - 0.03, 0); car.add(lamp);
  }
  const lampLight = new THREE.PointLight(0xffe2b0, 6, 9, 1.5); lampLight.position.set(0, top - 0.4, 0); car.add(lampLight);

  // Seat bays: two benches facing each other with a table at the window.
  const bays = [];
  const obstacles = []; // in train frame: {x0,x1,z0,z1}
  const bayXs = [-4.4, -2.1, 2.1, 4.4];
  for (const bx of bayXs) for (const side of [-1, 1]) {
    if (side > 0 && Math.abs(bx) < 1.2) continue;
    const zc = side * (W / 2 - 0.55);
    for (const dir of [-1, 1]) {
      const bench = spawn('furniture/benchCushion', { width: 1.0 });
      bench.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      bench.position.set(bx + dir * 0.75, floor, zc);
      car.add(bench);
    }
    // simple window table: white cloth, red runner, one leg
    const table = new THREE.Group();
    const topM = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.9), mat(0xfbf6ea)); topM.position.y = 0.72;
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.052, 0.92), mat(0xb8433a)); runner.position.y = 0.72;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.7, 6), mat(0x6b4a33)); leg.position.y = 0.35;
    table.add(topM, runner, leg);
    table.position.set(bx, floor, zc + side * 0.15);
    car.add(table);
    bays.push({ x: bx, z: zc + side * 0.15, side, tableTop: floor + 0.72 });
    obstacles.push({ x0: bx - 1.05, x1: bx + 1.05, z0: side > 0 ? 0.55 : -W / 2, z1: side > 0 ? W / 2 : -0.55 });
  }
  // bar counter at the front end
  const bar = spawn('furniture/kitchenBar', { height: 1.0 }); bar.rotation.y = Math.PI / 2; bar.position.set(L / 2 - 0.5, floor, -1.0); car.add(bar);
  const coffee = spawn('furniture/kitchenCoffeeMachine', { height: 0.4 }); coffee.rotation.y = Math.PI / 2; coffee.position.set(L / 2 - 0.5, floor + 1.0, -1.2); car.add(coffee);
  obstacles.push({ x0: L / 2 - 1.0, x1: L / 2, z0: -W / 2, z1: -0.4 });
  const plant = spawn('furniture/pottedPlant', { height: 0.9 }); plant.position.set(-L / 2 + 0.4, floor, W / 2 - 0.4); car.add(plant);
  const rack = spawn('furniture/coatRackStanding', { height: 1.8 }); rack.position.set(-L / 2 + 0.4, floor, -W / 2 + 0.4); car.add(rack);

  // Kenney cars coupled on. Their length runs along z, so turn them.
  const coupled = [];
  const addCar = (key, x, flip) => {
    const c = spawn(key, { scale: TRAIN_SCALE });
    c.rotation.y = flip ? -Math.PI / 2 : Math.PI / 2;
    c.position.set(x, 0, 0);
    train.add(c); coupled.push(c);
  };
  addCar('train/train-locomotive-passenger-a', L / 2 + 0.5 + 1.3 * TRAIN_SCALE, false);
  addCar('train/train-electric-city-b', -L / 2 - 0.5 - 1.35 * TRAIN_SCALE, false);
  addCar('train/train-electric-city-c', -L / 2 - 1.0 - 4.05 * TRAIN_SCALE, false);

  return {
    group: train, car, bays, obstacles, coupled,
    setDoors(open01) { // 0 closed .. 1 open
      doorL.position.x = -0.4 - open01 * 0.85;
      doorR.position.x = 0.4 + open01 * 0.85;
    },
  };
}
