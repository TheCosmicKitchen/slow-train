// Cactus Bay carnival: the three striped tents, now with insides.
//  teal  (-28, 20): Madame Ola's Fortunes. A crystal ball, a cat who knows, fortunes that are mostly about soup.
//  red   ( -9, 43): The Hall of Mirror. Singular. They had a budget.
//  gold  (-30, 42): The Smallest Circus. Crabs, a lizard, a tortoise on a tightrope, a ringmaster who means it.
// Each tent is an open cylinder with a doorway facing the square, ring solids round the wall, a warm lamp inside.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { spawn } from './assets.js';
import { textSprite } from './world.js';
import { box, mat, beachBall, crab, lizard, gull, tortoise, cat, bunting } from './life.js';

export const TENT_KEYS = ['furniture/tableRound', 'furniture/chairRounded', 'furniture/rugRound', 'furniture/lampRoundTable', 'furniture/pillow',
  'holiday/lantern', 'pirate/barrel', 'nature/cactus_short', 'food/cupcake'];

const dbl = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });

export function buildTents({ g, Y, solids, interact, local, api, life }) {
  let mirrorCheck = () => {};
  const R = 2.6, H = 2.3;
  const tent = (x, z, col, doorTo, name) => {
    const t = new THREE.Group(); t.position.set(x, Y, z); g.add(t);
    const door = Math.atan2(doorTo[0] - x, doorTo[1] - z), gap = 0.8; // radians either side… total 1.6 rad doorway
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 24, 1, true, door + gap, Math.PI * 2 - gap * 2), dbl(0xf6efe1)); wall.position.y = H / 2; t.add(wall);
    // a coloured band at the hem, and stripes on the roof
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, 0.35, 24, 1, true, door + gap, Math.PI * 2 - gap * 2), dbl(col)); hem.position.y = 0.18; t.add(hem);
    for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(R + 0.4, 2.2, 12, 1, true, i / 12 * Math.PI * 2, Math.PI / 6), dbl(i % 2 ? col : 0xf6efe1)); s.position.y = H + 1.1; t.add(s); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), mat(0x8a6b4e)); pole.position.y = H + 1.1; t.add(pole); // the king pole stops at the roof, so the floor is clear
    const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 3), mat(col)); pennant.rotation.z = Math.PI / 2; pennant.position.set(0.35, H + 2.35, 0); t.add(pennant);
    life.push(tt => { pennant.rotation.x = Math.sin(tt * 3 + x) * 0.3; });
    // doorway: tied-back flaps and a sign over it
    const dx = Math.sin(door), dz = Math.cos(door);
    for (const s of [-1, 1]) { const a = door + s * (gap + 0.05); const flap = box(0.5, H, 0.06, col); flap.position.set(Math.sin(a) * (R + 0.15), H / 2, Math.cos(a) * (R + 0.15)); flap.rotation.y = a + s * 0.5; t.add(flap); }
    const sg = textSprite(name, { size: 0.34, bg: '#' + new THREE.Color(col).getHexString(), fg: '#fbf8f1' }); sg.position.set(dx * (R + 0.05), H + 0.25, dz * (R + 0.05)); sg.rotation.y = door; t.add(sg);
    // ring of solids round the wall, leaving the doorway
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * Math.PI * 2; let d = Math.abs(((a - door) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (d < gap) continue;
      const px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R;
      solids.push({ box: { x0: px - 0.3, x1: px + 0.3, z0: pz - 0.3, z1: pz + 0.3 } });
    }
    const lamp = new THREE.PointLight(0xffc27a, 5, 6, 1.6); lamp.position.y = H - 0.2; t.add(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.copy(lamp.position); t.add(bulb);
    // put things in tent space: (u, v) where +v is toward the door
    const put = (o, side, back, y = 0, faceDoor = true) => { // side: across the doorway, back: distance from centre away from the door (−) or toward it (+)
      const px = Math.cos(door) * side + dx * back, pz = -Math.sin(door) * side + dz * back;
      o.position.set(px, y, pz); if (faceDoor) o.rotation.y = door; t.add(o); return o;
    };
    const world = (side, back) => [x + Math.cos(door) * side + dx * back, z - Math.sin(door) * side + dz * back];
    return { t, door, put, world };
  };

  // ------------------------------------------------------------------ Madame Ola's Fortunes
  {
    const T = tent(-28, 20, 0x2f8f8a, [-20, 24], "MADAME OLA'S FORTUNES");
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), mat(0x8e3b5e)); rug.rotation.x = -Math.PI / 2; T.put(rug, 0, -0.3, 0.015, false);
        const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.75, 0.7, 14), mat(0x6b3f7b)); T.put(cloth, 0, -0.5, 0.38);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9fd8f0, transparent: true, opacity: 0.85 })); T.put(ball, 0, -0.5, 0.92);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.06, 10), mat(0xc9a03a)); T.put(stand, 0, -0.5, 0.76);
    const glow = new THREE.PointLight(0x7fd3ff, 2, 3, 2); T.put(glow, 0, -0.5, 1.05);
    life.push(tt => { const k = 0.5 + Math.sin(tt * 1.7) * 0.5; ball.material.color.setHSL(0.55 + Math.sin(tt * 0.3) * 0.1, 0.7, 0.6 + k * 0.15); glow.intensity = 1.2 + k * 1.6; });
    // candles, cards, a cat who knows
    for (const [s, b] of [[-0.45, -0.3], [0.45, -0.3]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6), mat(0xfbf3e4)); T.put(c, s, b, 0.8); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffb347 })); T.put(fl, s, b, 0.9); life.push(tt => fl.scale.setScalar(1 + Math.sin(tt * 11 + s) * 0.25)); }
    for (let k = 0; k < 3; k++) { const card = box(0.1, 0.005, 0.15, [0xe0503f, 0xfbf3e4, 0xf2c94c][k]); T.put(card, -0.18 + k * 0.18, -0.15, 0.77); card.rotation.y += (k - 1) * 0.3; }
    const kitty = cat(0x2b2420); T.put(kitty, 0.9, -0.9, 0.0); life.push(tt => { kitty.rotation.y = T.door + Math.sin(tt * 0.4) * 0.6; });
    // stars and moons hanging from the roof
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, r = 0.9 + (k % 3) * 0.45; const s = new THREE.Mesh(k % 3 ? new THREE.OctahedronGeometry(0.08) : new THREE.TorusGeometry(0.09, 0.03, 4, 10, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: 0xf2c94c }));
      s.position.set(Math.sin(a) * r, H - 0.3 - (k % 3) * 0.25, Math.cos(a) * r); T.t.add(s); life.push(tt => { s.rotation.y = tt * 0.6 + k; }); }
    // shelves of jars: "bottled futures"
    for (const s of [-1, 1]) { const sh = box(0.9, 0.05, 0.3, 0x8a6b4e); T.put(sh, s * 1.5, -1.6, 1.2); sh.rotation.y = T.door - s * 0.6;
      for (let k = 0; k < 3; k++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), new THREE.MeshLambertMaterial({ color: [0xf2c94c, 0x9fd8c8, 0xe0503f][k], transparent: true, opacity: 0.7 })); T.put(j, s * 1.5 + (k - 1) * 0.25 * (s > 0 ? 0.8 : 0.8), -1.6 + (k - 1) * 0.15 * s, 1.31); } }
    const lbl = textSprite('BOTTLED FUTURES\n(do not shake)', { size: 0.13 }); T.put(lbl, 0, -2.2, 1.65);
    const [ox, oz] = T.world(0, -1.25);
    const ola = local('chars/character-female-c', ox, oz, T.door, [
      ['Siediti. Dammi la mano. …Interessante.', 'Sit. Give me your hand. …Interesting. You have hands.'],
      ['Vedo… una zuppa. Una zuppa importante.', 'I see… a soup. An important soup. Further down the line. Do not refuse the soup.'],
      ['Il gatto sa tutto. Io so quasi tutto.', 'The cat knows everything. I know nearly everything. Between us we are never wrong about Tuesdays.'],
    ], 'sit', { name: 'Madame Ola', y: Y + 0.3, height: 1.6 });
    ola.face = false;
    const FORTUNES = ['You will see a moon you were not expecting. It will be parked.', 'A tortoise is carrying something for you. Be patient. Be very patient.', 'There is a soup in your future. Say yes to the soup.',
      'Someone on this train has your other mitten.', 'You will be asked to count spoons. Lose count gracefully.', 'Something long and green is thinking about you, fondly, from under the bay.'];
    let fi = 0;
    const anchor = new THREE.Object3D(); T.put(anchor, 0, -0.5, 1.0);
    interact.push({ obj: anchor, label: 'Have your fortune told', range: 2.2, photo: "Madame Ola's crystal ball", act: () => {
      api.say('Madame Ola', null, `(She stares into the ball for a long time.) "${FORTUNES[fi++ % FORTUNES.length]}"`);
      if (fi === 1) api.fun('Had our fortune told', "Madame Ola's tent, Cactus Bay. There is a soup in our future. The cat agreed.");
    } });
  }

  // ------------------------------------------------------------------ The Hall of Mirror (singular)
  {
    const T = tent(-9, 43, 0xc8553d, [-12, 35], 'THE HALL OF MIRROR');
    const fr = box(1.5, 2.15, 0.12, 0xc9a03a); T.put(fr, 0, -2.05, 0);
    fr.position.y = 1.12;
    const mirror = new Reflector(new THREE.PlaneGeometry(1.3, 1.95), { textureWidth: 512, textureHeight: 768, color: 0xc8d4d8, clipBias: 0.003 });
    T.put(mirror, 0, -1.98, 1.12);
    // a real mirror re-renders the whole scene, so it only switches on when you're close; otherwise a silver pane
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.95), new THREE.MeshLambertMaterial({ color: 0xb7c9cf })); pane.userData.noBake = true; T.put(pane, 0, -1.98, 1.12);
    const mw = new THREE.Vector3(); mirror.updateMatrixWorld(true); mirror.getWorldPosition(mw); g.worldToLocal(mw);
    mirrorCheck = cam => { const on = cam.distanceTo(mw) < 7; mirror.visible = on; pane.visible = !on; };
    mirrorCheck(new THREE.Vector3(1e4, 0, 0));
    for (const s of [-1, 1]) { const orn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xc9a03a)); T.put(orn, s * 0.75, -2.0, 2.25); }
    const note = textSprite('THE HALL OF MIRROR\n(we had a budget.\nit is a very good mirror.)', { size: 0.15 }); T.put(note, 1.25, -1.2, 1.5); note.rotation.y = T.door - 0.6;
    // a queue rope, and a lizard admiring himself
    for (const s of [-1, 1]) { const p = box(0.06, 0.9, 0.06, 0xc9a03a); T.put(p, s * 0.9, -0.6, 0.45); }
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.025, 4, 12, Math.PI), mat(0xc8553d)); T.put(rope, 0, -0.6, 0.85); rope.rotation.x = Math.PI; rope.scale.y = 0.25;
    const liz = lizard(0x9bbf4a); T.put(liz, 0.3, -1.55, 0, false); liz.rotation.y = T.door + Math.PI;
    life.push(tt => { liz.position.y = Math.abs(Math.sin(tt * 2.5)) * 0.03; liz.rotation.z = Math.sin(tt * 0.8) * 0.15; });
    // trick mirrors that are just painted: tall-thin and short-wide silhouettes on the walls
    for (const [s, w, h] of [[-1, 0.4, 1.9], [1, 1.0, 0.9]]) { const m = box(w, h, 0.05, 0xb7c9cf); T.put(m, s * 1.9, -0.9, 0.2 + h / 2); m.rotation.y = T.door - s * 1.0;
      const lab = textSprite(s < 0 ? 'TALL' : 'WIDE', { size: 0.13 }); T.put(lab, s * 1.85, -0.85, 0.2 + h + 0.15); lab.rotation.y = T.door - s * 1.0; }
    const [bx, bz] = T.world(1.3, 0.8);
    local('chars/character-male-d', bx, bz, T.door + Math.PI * 0.75, [
      ['Uno specchio. Uno. Ma che specchio.', 'One mirror. One. But what a mirror. People come back every year to see if they have changed.'],
      ['Il drago? È una lucertola. Si piace molto.', 'The dragon? That is a lizard. He comes every day. He likes what he sees.'],
    ], 'idle', { name: 'Benito (mirror keeper)' });
    const anchor = new THREE.Object3D(); T.put(anchor, 0, -1.5, 1.2);
    interact.push({ obj: anchor, label: 'Look in the mirror', range: 2.0, photo: 'the Hall of Mirror', act: () => {
      api.say('The Mirror', null, '(It is you. You look like someone on holiday. The lizard is in it too, looking pleased.)');
      api.fun('Looked in the Hall of Mirror', 'One mirror, red tent, Cactus Bay. We looked well. So did the lizard.');
    } });
  }

  // ------------------------------------------------------------------ The Smallest Circus
  {
    const T = tent(-30, 42, 0xe0b040, [-23, 37], 'THE SMALLEST CIRCUS');
    // the ring: a low red kerb with sawdust
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 24), mat(0xc8553d)); ring.rotation.x = Math.PI / 2; T.put(ring, 0, -0.5, 0.08, false);
    const dust = new THREE.Mesh(new THREE.CircleGeometry(0.88, 24), mat(0xe8cf9a)); dust.rotation.x = -Math.PI / 2; T.put(dust, 0, -0.5, 0.02, false);
    const [rx, rz] = [0, -0.5];
    // a crab balancing on a beach ball
    const bb = beachBall(0.14); const cr = crab(); cr.scale.setScalar(0.8);
    const act1 = new THREE.Group(); act1.add(bb); cr.position.y = 0.28; act1.add(cr); T.put(act1, rx, rz, 0, false);
    life.push(tt => { const a = tt * 0.5; act1.position.set(Math.cos(T.door) * Math.cos(a) * 0.55 + Math.sin(T.door) * (rz + Math.sin(a) * 0.55), 0.02, -Math.sin(T.door) * Math.cos(a) * 0.55 + Math.cos(T.door) * (rz + Math.sin(a) * 0.55)); bb.rotation.z = -tt * 2; cr.rotation.z = Math.sin(tt * 3) * 0.2; cr.rotation.y = -a; });
    // a lizard on a pedestal, jumping through a hoop
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.25, 10), mat(0xf2c94c)); T.put(ped, -0.35, -0.75, 0.12, false);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 6, 16), mat(0xe0503f)); T.put(hoop, 0, -0.75, 0.45); hoop.rotation.y = T.door + Math.PI / 2;
    const ped2 = ped.clone(); T.put(ped2, 0.35, -0.75, 0.12, false);
    const jl = lizard(0xd9a441); T.t.add(jl);
    life.push(tt => { const k = (tt * 0.4) % 2, u = k < 1 ? k : 2 - k, s = -0.35 + u * 0.7; const along = (k < 1 ? 1 : -1);
      const [px, pz] = [Math.cos(T.door) * s + Math.sin(T.door) * -0.75, -Math.sin(T.door) * s + Math.cos(T.door) * -0.75];
      jl.position.set(px, 0.25 + Math.sin(u * Math.PI) * 0.3, pz); jl.rotation.y = T.door + along * Math.PI / 2; });
    // the tightrope, and Gerald's cousin Geraldine on it, in a top hat, very slowly
    for (const s of [-1, 1]) { const p = box(0.05, 1.0, 0.05, 0x8a6b4e); T.put(p, s * 1.2, -1.5, 0.5); }
    const tr = box(2.4, 0.015, 0.015, 0xfbf3e4); T.put(tr, 0, -1.5, 1.0);
    const tor = tortoise(); tor.scale.setScalar(0.45); T.t.add(tor);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), mat(0x2b2420)); hat.position.set(0, 0.42, -0.3); tor.add(hat);
    const pole = box(0.6, 0.015, 0.015, 0xe0503f); pole.position.y = 0.3; tor.add(pole);
    life.push(tt => { const s = Math.sin(tt * 0.05) * 1.0; tor.position.set(Math.cos(T.door) * s + Math.sin(T.door) * -1.5, 1.01, -Math.sin(T.door) * s + Math.cos(T.door) * -1.5); tor.rotation.y = T.door + Math.PI / 2 * (Math.cos(tt * 0.05) > 0 ? -1 : 1); tor.rotation.z = Math.sin(tt * 1.3) * 0.08; });
    // bleachers for the audience: stepped benches by the door, with two cactus spectators and a gull
    for (let k = 0; k < 2; k++) { const b = box(1.6, 0.25 + k * 0.25, 0.35, k ? 0xc8553d : 0xf2c94c); for (const s of [-1, 1]) { const bb2 = b.clone(); T.put(bb2, s * 1.35, 0.9 + k * 0.3, (0.25 + k * 0.25) / 2); bb2.rotation.y = T.door - s * 0.7; } }
    for (const [s, k] of [[-1.4, 0], [1.2, 1]]) { const c = spawn('nature/cactus_short', { height: 0.45 }); T.put(c, s, 0.9 + k * 0.3, 0.25 + k * 0.25); }
    const gl = gull(); T.put(gl, 1.5, 0.85, 0.25, false); gl.rotation.y = T.door + Math.PI;
    // pennants inside
    const pts = []; for (let k = 0; k <= 8; k++) { const a = T.door + 0.9 + k / 8 * (Math.PI * 2 - 1.8); pts.push(new THREE.Vector3(Math.sin(a) * (R - 0.2), H - 0.1 - Math.sin(k / 8 * Math.PI) * 0.3, Math.cos(a) * (R - 0.2))); }
    const bt = bunting(pts); T.t.add(bt);
    const [mx, mz] = T.world(-1.2, -0.2);
    local('chars/character-male-g', mx, mz, T.door + 0.8, [
      ['Signore e signori! E crostacei!', 'Ladies and gentlemen! And crustaceans! The Smallest Circus! Mind the performers. They are small.'],
      ['Geraldine attraversa la corda. Dal 2019.', 'Geraldine has been crossing the tightrope since 2019. She is halfway. It is very tense.'],
      ['Il leone? Era un gatto. Se n\'è andato.', 'We had a lion. It was a cat. It left. Cats do that.'],
    ], 'idle', { name: 'The Ringmaster' });
    const anchor = new THREE.Object3D(); T.put(anchor, 0, -0.5, 0.6);
    let clapped = false;
    interact.push({ obj: anchor, label: 'Applaud', range: 2.6, photo: 'the Smallest Circus', act: () => {
      api.say('The Ringmaster', null, '(The crab bows. The lizard bows. Geraldine does not bow; she is concentrating.)');
      if (!clapped) { clapped = true; api.fun('Watched the Smallest Circus', 'Gold tent, Cactus Bay. A crab on a ball, a lizard through a hoop, a tortoise halfway along a tightrope since 2019.'); }
    } });
  }
  return { update: cam => mirrorCheck(cam) };
}
