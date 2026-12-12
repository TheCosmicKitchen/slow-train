// Cactus Bay carnival: the midway and the helter-skelter.
// From the CARNIVAL arch, a lane runs west towards the Big Wheel. Its north side is a row of three game stalls, backs to
// the square, so the ring toss, the strongman and the red tent become a back corner you go round to find
// (round the east end, or down the narrow alley between the last stall and the wheel deck).
// Where the lane bends round the carousel stands the helter-skelter (clear of the wheel's cabins). Climb the stairs inside, look out from the top, take a mat and slide down.
import * as THREE from 'three';
import { textSprite } from './world.js';
import { box, mat } from './life.js';

export function buildMidway({ g, Y, solids, floors, interact, local, api, life }) {
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const solid = (x0, x1, z0, z1, extra = {}) => solids.push({ box: { x0, x1, z0, z1, ...extra } });
  const dbl = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, flatShading: true });

  // ------------------------------------------------------------------ the stall row
  const Z0 = 29.8, Z1 = 31.1, W = 2.4, ZC = Z0 + 0.15; // counter front, back wall, stall width, counter centre
  const anchor = (x, y, z) => { const o = new THREE.Object3D(); put(o, x, y, z); return o; }; // where a game's prompt points
  const stall = (x, col, label) => {
    put(box(W, 2.5, 0.12, 0xe9dcc0), x, Y + 1.25, Z1);
    for (const s of [-1, 1]) put(box(0.12, 2.5, Z1 - Z0, 0xe9dcc0), x + s * (W / 2 - 0.06), Y + 1.25, (Z0 + Z1) / 2);
    put(box(W - 0.24, 0.06, Z1 - Z0, 0xa58463), x, Y + 0.03, (Z0 + Z1) / 2);
    put(box(W, 1.0, 0.3, col), x, Y + 0.5, ZC);
    put(box(W + 0.1, 0.06, 0.42, 0xf6efe1), x, Y + 1.03, ZC);
    for (let i = 0; i < 6; i++) { const st = box(W / 6, 0.05, 1.2, i % 2 ? col : 0xf6efe1); st.rotation.x = -0.35; put(st, x - W / 2 + W / 12 + i * W / 6, Y + 2.42, Z0 - 0.05); }
    const s = textSprite(label, { size: 0.5 }); const sw = s.geometry.parameters.width, sh = s.geometry.parameters.height;
    put(box(Math.max(W, sw + 0.3), sh + 0.25, 0.06, 0x2b2420), x, Y + 3.0, Z0 + 0.42);
    put(s, x, Y + 3.0, Z0 + 0.38, Math.PI);
    solid(x - W / 2, x + W / 2, Z0, Z1 + 0.06);
  };

  // Hook-a-duck: a trough with little ducks going round
  const DX = -8.9; stall(DX, 0x2f8f8a, 'HOOK-A-DUCK');
  put(box(2.0, 0.28, 0.5, 0x2f8f8a), DX, Y + 1.2, ZC);
  put(box(1.9, 0.02, 0.4, 0x9ee6ff), DX, Y + 1.33, ZC);
  const ducks = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat(0xf2c94c)); b.scale.set(1.3, 0.9, 1); d.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(0xf2c94c)); h.position.set(0.07, 0.08, 0); d.add(h);
    const k = box(0.05, 0.02, 0.03, 0xe07a3a); k.position.set(0.12, 0.08, 0); d.add(k);
    put(d, DX, Y + 1.38, ZC); ducks.push(d);
  }
  life.push(t => ducks.forEach((d, i) => { const a = t * 0.5 + i / 7 * Math.PI * 2; d.position.set(DX + Math.cos(a) * 0.82, Y + 1.38 + Math.sin(t * 3 + i) * 0.01, ZC + Math.sin(a) * 0.14); d.rotation.y = -a - Math.PI / 2; }));
  for (let i = 0; i < 4; i++) put(box(0.02, 0.7, 0.02, 0x8a6b4e), DX - 1.0 + i * 0.12, Y + 1.4, Z0 + 0.5); // the hook poles, leaning in a corner
  local('chars/character-female-e', DX + 0.85, Z0 + 0.8, Math.PI, [['Pesca una papera! Vincono tutte.', 'Hook a duck! Every duck wins something.']], 'idle', { name: 'Ines (ducks)' });
  let hooked = 0;
  interact.push({ obj: anchor(DX - 0.2, Y + 1.4, ZC), label: 'Hook a duck', range: 2.8, height: 0, photo: 'hook-a-duck', act: () => {
    hooked++;
    if (hooked === 1) { api.say('Ines', 'Numero sette! Premio!', 'Number seven! That wins… a smaller duck. Look after him.'); api.fun('Hooked a duck', 'Hook-a-duck on the carnival midway. Number seven. The prize was a smaller duck.'); }
    else api.say('Ines', 'Ancora? Brava.', ['Another one! Number two. You get a sticker.', 'Number eleven. Ooh, the lucky one. A whistle!', 'You are a natural. Take a lollipop.'][(hooked - 2) % 3]);
  } });

  // Tin can alley: six cans on a shelf, and they really do fall over
  const TX = -11.5; stall(TX, 0xc8553d, 'TIN CAN ALLEY');
  put(box(1.8, 0.06, 0.4, 0x8a6b4e), TX, Y + 1.3, Z1 - 0.3);
  put(box(1.8, 1.24, 0.06, 0x2b2420), TX, Y + 0.67, Z1 - 0.48);
  const cans = [];
  [[-0.24, 0], [0, 0], [0.24, 0], [-0.12, 1], [0.12, 1], [0, 2]].forEach(([dx, row], i) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8), mat([0xc9ccd1, 0xe0b040, 0x3d9ea8][i % 3])); c.castShadow = true; c.userData.noBake = true; // they only move when you throw
    const base = new THREE.Vector3(TX + dx, Y + 1.44 + row * 0.22, Z1 - 0.3); c.position.copy(base); g.add(c); cans.push([c, base, i]);
  });
  let canT = -1, throws = 0;
  life.push((t, dt) => {
    if (canT < 0) return; canT += dt;
    for (const [c, base, i] of cans) {
      const k = Math.min(1, canT * 3), down = canT < 3.2;
      c.rotation.x = down ? k * Math.PI / 2 * (i % 2 ? 1 : -1) : 0;
      c.position.set(base.x + (down ? Math.sin(i * 1.7) * 0.25 * k : 0), down ? Y + 1.43 + 0.1 * (1 - k) + (base.y - Y - 1.44) * (1 - k) : base.y, base.z + (down ? 0.08 * k : 0));
    }
    if (canT > 3.2) canT = -1;
  });
  local('chars/character-male-e', TX + 0.85, Z0 + 0.8, Math.PI, [['Tre palle, sei lattine.', 'Three balls, six cans. Aim for the bottom row.']], 'idle', { name: 'Tomás (cans)' });
  interact.push({ obj: anchor(TX - 0.15, Y + 1.5, Z1 - 0.3), label: 'Throw at the cans', range: 3.0, height: 0, photo: 'Tin Can Alley', act: () => {
    if (canT >= 0) return;
    throws++;
    if (throws === 1) return api.say('Tomás', 'Sopra! Più basso.', 'Just over the top! Aim a little lower.');
    canT = 0;
    if (throws === 2) { api.say('Tomás', 'TUTTE! Bravissimo!', 'All six! Bottom row, just like I said.'); api.fun('Knocked down all six cans', 'Tin Can Alley on the carnival midway. Second throw, bottom row, and they all came down.'); }
    else api.say('Tomás', 'Ancora tutte!', 'All of them again. I am going to need heavier cans.');
  } });

  // Lucky dip: a tub of sawdust with something in it for everyone
  const LX = -14.1; stall(LX, 0xe0b040, 'LUCKY DIP');
  { const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.5, 10), mat(0x8a6b4e)); put(tub, LX - 0.4, Y + 1.31, ZC + 0.05);
    const dust = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.03, 10), mat(0xe8cf9a)); put(dust, LX - 0.4, Y + 1.55, ZC + 0.05);
    for (let i = 0; i < 5; i++) put(box(0.12, 0.09, 0.1, [0xc8553d, 0x3d9ea8, 0xf4a6b7, 0x7fa36b, 0xf2c94c][i]), LX + 0.35 + (i % 3) * 0.16, Y + 1.11 + Math.floor(i / 3) * 0.1, Z1 - 0.3); // prizes waiting on a shelf
    interact.push({ obj: dust, label: 'Have a lucky dip', range: 2.6, height: 0, photo: 'the lucky dip', act: (() => {
      const PRIZES = ['a tin whistle', 'a postcard of the Big Wheel', 'a ring with a little crab on it', 'a paper fortune. It says: "You will be on time."', 'a yo-yo, painted like a cactus'];
      let n = 0; return () => { const p = PRIZES[n % PRIZES.length]; n++; api.say('You', null, `Hand in the sawdust… it's ${p}.`); if (n === 1) api.fun('Lucky dip', `The midway lucky dip. Out of the sawdust came ${p}`); };
    })() });
  }
  local('chars/character-female-c', LX + 0.85, Z0 + 0.8, Math.PI, [['Mano nella segatura!', 'Hand in the sawdust, and take the first thing you touch. No peeking.']], 'idle', { name: 'Nell (lucky dip)' });

  // the backs of the stalls, seen from the square behind: plywood, struts and a pointing sign
  for (const x of [DX, TX, LX]) { put(box(0.08, 2.3, 0.08, 0x8a6b4e), x - 0.6, Y + 1.15, Z1 + 0.1); put(box(0.08, 2.3, 0.08, 0x8a6b4e), x + 0.6, Y + 1.15, Z1 + 0.1); }

  // ------------------------------------------------------------------ the helter-skelter
  const CX = -21.5, CZ = 21.5, TR = 1.3, TOP = 6.2, PLAT = Y + TOP + 0.08;
  const RIN = 1.35, ROUT = 2.55, RMID = 1.95, TURN = Math.PI * 3.5; // the slide makes 1¾ turns, starting east, ending south
  const slideY = th => Y + TOP + 0.05 - th / TURN * (TOP - 0.25);
  // the tower: red and cream stripes, round
  for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR + 0.05, TOP, 4, 1, true, i / 12 * Math.PI * 2, Math.PI / 6), dbl(i % 2 ? 0xc8553d : 0xf6efe1)); put(s, CX, Y + TOP / 2, CZ); }
  put(box(0.14, 2.1, 1.0, 0x2b2420), CX + TR + 0.02, Y + 1.05, CZ);                   // doorway, east
  put(box(0.2, 0.2, 1.2, 0xe0b040), CX + TR + 0.05, Y + 2.2, CZ);
  solid(CX - TR - 0.05, CX + TR + 0.1, CZ - TR - 0.05, CZ + TR + 0.05);
  // the platform at the top, with rails (open where the slide starts) and a striped canopy
  put(box(3.0, 0.16, 3.0, 0x8a6b4e), CX, PLAT - 0.08, CZ);
  for (const [x, z, w, d] of [[0, -1.45, 3.0, 0.06], [0, 1.45, 3.0, 0.06], [-1.45, 0, 0.06, 3.0], [1.45, -0.95, 0.06, 1.1], [1.45, 0.95, 0.06, 1.1]]) put(box(w, 0.06, d, 0xe0b040), CX + x, PLAT + 0.95, CZ + z);
  for (const x of [-1.45, 1.45]) for (const z of [-1.45, 1.45]) put(box(0.08, 2.3, 0.08, 0xf6efe1), CX + x, PLAT + 1.15, CZ + z);
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.6, 8, 1, true, i / 8 * Math.PI * 2, Math.PI / 4), dbl(i % 2 ? 0xc8553d : 0xf6efe1)); put(s, CX, PLAT + 3.0, CZ); }
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 3), mat(0x2f8f8a)); flag.rotation.z = Math.PI / 2; put(flag, CX + 0.35, PLAT + 4.1, CZ);
  put(box(0.05, 0.9, 0.05, 0x8a6b4e), CX, PLAT + 4.0, CZ);
  life.push(t => { flag.rotation.x = Math.sin(t * 3) * 0.3; });
  // the slide: a striped ribbon with a lip on the outside
  {
    const M = 160, pos = [], col = [], lip = [];
    const c1 = new THREE.Color(0xf2c94c), c2 = new THREE.Color(0xc8553d);
    for (let i = 0; i < M; i++) {
      const a0 = i / M * TURN, a1 = (i + 1) / M * TURN, y0 = slideY(a0), y1 = slideY(a1), c = Math.floor(i / 8) % 2 ? c2 : c1;
      const P = (r, a, y) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
      pos.push(...P(RIN, a0, y0), ...P(ROUT, a0, y0), ...P(ROUT, a1, y1), ...P(RIN, a0, y0), ...P(ROUT, a1, y1), ...P(RIN, a1, y1));
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
      lip.push(...P(ROUT, a0, y0), ...P(ROUT, a0, y0 + 0.35), ...P(ROUT, a1, y1 + 0.35), ...P(ROUT, a0, y0), ...P(ROUT, a1, y1 + 0.35), ...P(ROUT, a1, y1));
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sg.computeVertexNormals();
    const slide = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); slide.castShadow = slide.receiveShadow = true; g.add(slide);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lip, 3)); lg.computeVertexNormals();
    const lm = new THREE.Mesh(lg, dbl(0xf6efe1)); lm.castShadow = true; g.add(lm);
    // posts under the lowest turn, and solids wherever it's too low to walk under
    for (const deg of [30, 90, 150, 210]) { const a = deg / 180 * Math.PI + Math.PI * 2, h = slideY(a) - Y; if (h > 0.5) { put(box(0.14, h, 0.14, 0xf6efe1), CX + Math.cos(a) * 2.45, Y + h / 2, CZ + Math.sin(a) * 2.45); } }
    for (let a = Math.PI * 2; a < TURN - 0.35; a += 0.3) if (slideY(a) - Y < 2.2) { const x = CX + Math.cos(a) * RMID, z = CZ + Math.sin(a) * RMID; solid(x - 0.55, x + 0.55, z - 0.55, z + 0.55); }
    put(box(1.4, 0.06, 1.0, 0x3d9ea8), CX + 0.9, Y + 0.03, CZ - RMID); // the landing mat
  }
  // the mats, at the top
  const mats = new THREE.Group();
  for (let i = 0; i < 5; i++) { const m = box(0.7, 0.04, 0.5, [0x3d9ea8, 0xc8553d, 0xf2c94c][i % 3]); m.position.set(Math.sin(i) * 0.03, i * 0.045, 0); mats.add(m); }
  put(mats, CX + 0.9, PLAT + 0.02, CZ - 1.0);

  // climbing up: round and round the stairs inside the tower
  const eye = new THREE.Vector3();
  let climbs = 0, slides = 0;
  const stairs = down => { let t = 0; climbs++; api.toast(down ? 'Back down the stairs, round and round.' : climbs === 1 ? 'Up the stairs inside, round and round.' : 'Up the stairs again.');
    const k = () => down ? 1 - t / 3.2 : t / 3.2;
    return api.ride({ exit: down ? [CX + TR + 0.6, Y, CZ] : [CX + 0.55, PLAT, CZ + 0.4],
      face: () => Math.PI - k() * Math.PI * 4 + (down ? Math.PI : 0),
      eye: dt => { t += dt; if (t > 3.2) return null; const a = k() * Math.PI * 4; return eye.set(CX + Math.cos(a) * 0.6, Y + 1.5 + (PLAT - Y) * k(), CZ + Math.sin(a) * 0.6); } }); };
  const climb = () => stairs(false);
  // sliding down: you pick up speed as you go
  const slideDown = () => { let th = 0, t = 0, end = 0; slides++;
    return api.ride({ exit: [CX + 1.7, Y, CZ - RMID - 0.1],
      face: () => Math.PI - Math.min(th, TURN),
      eye: dt => {
        t += dt;
        if (th < TURN) { th = Math.min(TURN, th + dt * (1.1 + t * 0.45)); if (th >= TURN && slides === 1) api.fun('Went down the helter-skelter', 'Carnival, Cactus Bay. Up the stairs inside, onto a mat, and round and round all the way down. Twice as fast as it looks.'); }
        else if ((end += dt) > 0.5) return null;
        return eye.set(CX + Math.cos(th) * RMID, slideY(th) + 0.85, CZ + Math.sin(th) * RMID);
      } }); };
  const door = new THREE.Object3D(); put(door, CX + TR + 0.2, Y + 1.0, CZ);
  interact.push({ obj: door, label: 'Climb the helter-skelter', range: 2.4, height: 0.5, photo: 'the helter-skelter', act: climb });
  const hatch = box(0.7, 0.04, 0.7, 0x5a4636); put(hatch, CX - 0.6, PLAT + 0.01, CZ + 0.6);
  interact.push({ obj: hatch, label: 'Take the stairs back down', range: 1.6, height: 0.3, act: () => stairs(true) });
  interact.push({ obj: mats, label: 'Take a mat and slide down', range: 2.2, height: 0.3, photo: 'the view from the helter-skelter', act: slideDown });
  local('chars/character-male-a', CX + 2.3, CZ + 1.1, Math.PI / 2, [['Tappeto in cima. Seduto, piedi avanti.', 'The mats are at the top. Sit on one, feet first, and hold the front edge.'],
    ['Da lassù si vede la grotta.', 'From up there you can see right along the beach to the cave on the point.']], 'idle', { name: 'Santi (helter-skelter)' });

  floors.push({ x0: CX - 1.38, x1: CX + 1.38, z0: CZ - 1.38, z1: CZ + 1.38, y: PLAT });
}
