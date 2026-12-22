import * as THREE from 'three';
import { TAU, lathe, materials, logoPrint } from './materiais.js?v=1';

// The piece is a potted plant, alive: it grows, bends, blooms and shows its roots. Three parts, one for each front:
// the stake gives direction (consultoria), the flower attracts (marketing), the root holds (comercial).
const { clamp, lerp } = THREE.MathUtils;
const smooth = t => t * t * (3 - 2 * t), ramp = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1));

/* ---------- poses ---------- */
// x,y: position in viewport fractions; s: scale; rx,ry,rz: tilt, turn and roll
// g: growth 0..1; b: bloom; k: the stake is in; d: bent over; e: the pot is off; aim: leans to the line being read
export const rest = { x: .5, y: .5, s: 1, rx: .22, ry: 0, rz: 0, g: 1, b: 0, k: 1, d: 0, e: 0, lost: 0, aim: 0, wall: 0, la: 0 };
export const S = {
  hero: { m: { x: .6, y: .73, s: .62 }, a: [
    [0, { x: .765, y: .515, s: 1.12, rx: .24, ry: -.3, rz: -.05 }],
    [1, { x: .75, y: .55, s: 1.05, ry: .35, rz: 0, k: 0, d: .35, b: .5 }]] },
  // in full flower and falling over, until the stake arrives
  atencao: { m: { x: .5, y: .48, s: .54 }, a: [
    [0, { x: .72, y: .53, s: 1.08, ry: .15, k: 0, d: 1, b: 1, wall: 1 }],
    [.25, {}],
    [.72, { k: 1, d: 0, ry: -.25 }],
    [1, {}]] },
  frentes: { m: { x: .5, y: .45, zoom: .52 }, a: [
    [0, { x: .74, y: .53, s: 1.08, ry: -.3, b: .4, k: 1, wall: 1 }],
    [.1, { b: 0 }],
    [.2, { k: .45, s: 1.4, y: .56, ry: .1, rx: .16 }],
    [.33, { k: 1 }],
    [.40, { ry: -.1 }],
    [.48, { b: .1, s: 1.75, y: .95, ry: -.4, rx: .34, wall: 0 }, { s: .64 }],
    [.6, { b: 1, ry: -.8 }, { s: .64 }],
    [.65, {}, { s: .64 }],
    [.75, { e: 1, s: 1.4, y: .26, rx: .06, ry: -1.1, b: .6 }, { s: .46, y: .36 }],
    [.88, { ry: -.6 }, { s: .46, y: .36 }],
    [.98, { e: 0, s: 1.05, y: .54, rx: .22, b: 0 }],
    [1, {}]] },
  // from the seedling to the flower
  metodo: { m: { x: .5, y: .37, zoom: .48 }, a: [
    [0, { x: .74, y: .30, s: 1.85, rx: .4, ry: -.3, g: .02, b: 0, k: 0 }, { y: .285, s: .8 }],
    [.2, { g: .1 }, { y: .285, s: .8 }],
    [.36, { g: .34, k: 1, y: .47, s: 1.24 }],
    [.5, { g: .4 }],
    [.64, { g: .82, y: .52, s: 1.12, ry: .1 }],
    [.77, { g: .9 }],
    [.9, { g: 1, b: 1, ry: .4 }],
    [1, {}]] },
  quem: { m: { x: .86, y: .66, s: .34 }, a: [
    [0, { x: .25, y: .68, s: .74, rx: .22, ry: 0, g: .3, b: 0, k: 0, aim: 1, wall: 1 }],
    [1, { g: .95 }]] },
  // the whole of it, from above
  sobre: { m: { x: .56, y: .435, s: .72 }, a: [
    [0, { x: .76, y: .56, s: 1.45, rx: 1.12, ry: -.4, g: 1, b: .7, k: 1, la: .5 }],
    [1, { ry: 1.3, b: 1, la: -.3 }]] },
  duvidas: { m: { x: .86, y: .15, s: .22 }, a: [
    [0, { x: .2, y: .745, s: .62, rx: .22, ry: .2, b: 0, k: 0, d: 0, aim: 1, wall: 1 }],
    [1, {}]] },
  contato: { m: { x: .62, y: .43, s: .44 }, a: [
    [0, { x: .79, y: .53, s: 1.02, rx: .2, ry: -.2, b: 0, k: 0, d: .22, e: 0 }],
    [1, {}]] },
  fim: { m: {}, a: [[0, { x: .5, y: .35, s: .6, rx: .2, ry: .3, b: 1, k: 1, la: .3 }]] },
};
// what each need brings: the stake, the flower, the root
export const FACE = [{ k: 1, b: 0, e: 0, y: 0, s: 0, d: -.22 }, { k: 0, b: 1, e: 0, y: 0, s: 0, d: -.1 }, { k: 0, b: 0, e: 1, y: -.11, s: -.24, d: -.1 }];
export const END = { h: 5.3, w: 3.6 };

/* ---------- textures ---------- */
const canvas = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const leafMap = bump => canvas(512, 1024, g => {
  if (bump) { g.fillStyle = '#888'; g.fillRect(0, 0, 512, 1024); }
  else { const f = g.createLinearGradient(0, 1024, 0, 0); f.addColorStop(0, '#3c6a2f'); f.addColorStop(.35, '#285626'); f.addColorStop(1, '#386a30'); g.fillStyle = f; g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 1600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(20,50,18,.10)' : 'rgba(150,190,100,.08)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 1024, 3 + Math.random() * 12, 2 + Math.random() * 6, Math.random() * 3, 0, TAU); g.fill(); } }
  g.lineCap = 'round'; g.strokeStyle = bump ? '#333' : 'rgba(150,184,108,.5)';
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = 930 - i * 98; g.lineWidth = bump ? 11 : 4.5; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + s * 130, y - 46, 256 + s * 250, y - 150); g.stroke(); }
  g.strokeStyle = bump ? '#111' : '#b9d18e'; g.lineWidth = bump ? 22 : 13; g.beginPath(); g.moveTo(256, 1024); g.lineTo(256, 20); g.stroke();
}, !bump);
const soilMap = bump => { const t = canvas(512, 512, g => {
  g.fillStyle = bump ? '#555' : '#2a1d14'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = Math.random(); g.fillStyle = bump ? `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})` : `hsl(${18 + v * 12},${28 + v * 14}%,${6 + v * v * 17}%)`; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 1 + Math.random() ** 3 * 9, 1 + Math.random() ** 3 * 7, v * 6, 0, TAU); g.fill(); }
}, !bump); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.4); return t; };

/* ---------- geometry ---------- */
// a blade from the origin along +z, folded on its rib, arching down to the tip
function blade(L, W, fold, arch, stalk, nu = 12, nv = 26) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + .5, w = Math.sin(Math.PI * Math.pow(v, .78)) ** .85 * W + .004, a = arch * v;
    const z = stalk + L * (Math.sin(a) / arch), y = -L * (1 - Math.cos(a)) / arch + Math.abs(u) ** 1.4 * w * fold + Math.sin(v * 17 + u * 1.5) * Math.abs(u) * W * .05;
    p.setXYZ(i, u * w, y, z);
  }
  g.computeVertexNormals(); return g;
}
function merge(list) {
  const pos = [], nor = [], idx = []; let n = 0;
  for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + n); n += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/* ---------- the plant: base of the pot at y = 0 ---------- */
const SOIL = 1.36, RINGS = 44, SIDES = 9;
// height on the stem, size and angle of each leaf: the golden angle keeps one from shading another
const LEAVES = [{ h: .1, size: .4, turn: .2 }, { h: .1, size: .4, turn: 3.34 }, ...Array.from({ length: 15 }, (_, i) => ({ h: .22 + i * .19, size: [.72, 1.02, 1.22, 1.34, 1.38, 1.36, 1.3, 1.22, 1.14, 1.05, .95, .84, .72, .6, .48][i], turn: i * 2.39996 + .5 }))];
const FLOWERS = [{ h: 9, turn: 0, size: 1.15, tilt: .3 }, { h: 2.5, turn: 1.2, size: .9, tilt: 1.0 }, { h: 2.25, turn: 3.7, size: .86, tilt: 1.05 }, { h: 1.85, turn: 5.6, size: .8, tilt: 1.1 }, { h: 1.6, turn: 2.4, size: .74, tilt: 1.15 }];

export function build({ renderer, viewH }) {
  const M = materials(renderer), { black, white, cork } = M;
  const group = new THREE.Group(), all = new THREE.Group(), pot = new THREE.Group(); group.add(all); all.position.y = -2.2; all.add(pot);
  const add = (to, geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  /* pot */
  add(pot, lathe([[0, 0], [.72, 0], [.755, .015], [.77, .05], [.775, .13], [0, .13]]), cork);
  add(pot, lathe([[.6, .13], [.775, .13], [.8, .145], [.812, .18], [.97, 1.44], [.985, 1.5], [.978, 1.53], [.955, 1.545], [.925, 1.54], [.91, 1.51], [.76, .28], [0, .26]]), black);
  const w = 1.12, r0 = .888, lb = new THREE.CylinderGeometry(.939, .901, w / 3.542, 48, 1, true, -w / r0 / 2, w / r0);
  const print = add(pot, lb, logoPrint()); print.position.y = .86; print.castShadow = false;

  /* earth: what is seen in the pot, and the ball that comes out of it */
  const earth = new THREE.MeshStandardMaterial({ map: soilMap(false), bumpMap: soilMap(true), bumpScale: 3, roughness: 1 });
  const ball = new THREE.LatheGeometry([[0, .3], [.4, .3], [.6, .33], [.72, .42], [.76, .6], [.82, .95], [.87, 1.28], [.86, 1.35], [.7, SOIL], [.4, SOIL + .03], [0, SOIL + .06]].map(p => new THREE.Vector2(...p)), 64);
  { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 11 + y * 7) * Math.sin(z * 12 - y * 5) * .022 + Math.sin(x * 27 - z * 21 + y * 17) * .009; p.setXYZ(i, x * (1 + n), y + n * .8, z * (1 + n)); } ball.computeVertexNormals(); }
  add(all, ball, earth);
  const tubes = [];
  for (let i = 0; i < 30; i++) {
    let a = rnd() * TAU, y = 1.3 - rnd() * .35; const pts = [], n = 6 + (rnd() * 5 | 0), turn = (rnd() - .5) * .8, long = i % 3 === 0;
    for (let j = 0; j < n; j++) { const R = y > .42 ? lerp(.76, .885, clamp((y - .5) / .8, 0, 1)) : .62 * (1 - (.42 - y) * .5); pts.push(new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R)); a += turn + (rnd() - .5) * .35; y -= (long ? .2 : .13) * (.7 + rnd() * .6); }
    const c = new THREE.CatmullRomCurve3(pts), R = .011 + rnd() * .016, t = new THREE.TubeGeometry(c, 34, R, 6), p = t.attributes.position; // thinner to the end
    for (let k = 0; k < p.count; k++) { const u = Math.floor(k / 7) / 34, q = c.getPointAt(Math.min(u, 1)), f = 1 - u * .8; p.setXYZ(k, q.x + (p.getX(k) - q.x) * f, q.y + (p.getY(k) - q.y) * f, q.z + (p.getZ(k) - q.z) * f); }
    tubes.push(t);
  }
  const roots = add(all, merge(tubes), new THREE.MeshStandardMaterial({ color: 0xd9c7a3, roughness: .75 }));

  /* stake and its two ties */
  const stake = new THREE.Group(); all.add(stake); const wood = new THREE.MeshStandardMaterial({ color: 0xc99a63, roughness: .7 });
  add(stake, lathe([[0, .55], [.04, .7], [.04, 4.12], [.036, 4.14], [0, 4.15]]), wood); add(stake, lathe([[.0415, 3.95], [.0415, 4.135], [.036, 4.155], [0, 4.16]]), white); stake.position.set(-.13, 0, -.09);
  const ties = [2.35, 3.35].map(h => { const o = add(all, new THREE.TorusGeometry(.115, .017, 10, 40), white); o.rotation.x = Math.PI / 2; o.userData.h = h; return o; });

  /* stem: rebuilt every frame from its curve, so it bends anywhere */
  const green = new THREE.MeshPhysicalMaterial({ color: 0x54803c, roughness: .55, clearcoat: .15 });
  const sg = new THREE.BufferGeometry(), sp = new Float32Array((RINGS + 1) * SIDES * 3), sn = new Float32Array(sp.length), si = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; si.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('normal', new THREE.BufferAttribute(sn, 3).setUsage(THREE.DynamicDrawUsage)); sg.setIndex(si);
  const stem = add(all, sg, green); stem.frustumCulled = false;

  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; all.add(m); return m; };
  const leaves = many(blade(1, .25, .34, 1.15, .12), new THREE.MeshPhysicalMaterial({ map: leafMap(false), bumpMap: leafMap(true), bumpScale: 1.4, roughness: .46, clearcoat: .35, clearcoatRoughness: .4, side: THREE.DoubleSide }), LEAVES.length);
  const stalks = many(new THREE.CylinderGeometry(.014, .02, .17, 7).rotateX(Math.PI / 2).translate(0, 0, .075), green, LEAVES.length);
  const petals = many(blade(.36, .135, .3, .9, .015, 8, 14), new THREE.MeshPhysicalMaterial({ color: 0xfbfaf5, roughness: .6, side: THREE.DoubleSide, sheen: .4 }), FLOWERS.length * 6);
  const hearts = many(new THREE.SphereGeometry(.052, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe3b341, roughness: .8 }), FLOWERS.length);
  const YOUNG = new THREE.Color(2.3, 2.0, 1.2), OLD = new THREE.Color(1, 1, 1), tint = new THREE.Color();

  /* ---------- one frame of life ---------- */
  const curve = Array.from({ length: RINGS + 1 }, () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(0, 1, 0) }));
  const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Y = UP, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qt = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3();
  const on = (h, L) => { const f = clamp(h / L, 0, 1) * RINGS, i = Math.min(f | 0, RINGS - 1), t = f - i; P.lerpVectors(curve[i].p, curve[i + 1].p, t); T.lerpVectors(curve[i].t, curve[i + 1].t, t).normalize(); };
  function grow(o, time) {
    const L = .16 + o.g * 2.8, held = o.held, fat = .55 + .45 * o.g;
    curve[0].p.set(0, SOIL - .08, 0);
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS, k = u * L / 2.96; // stiff at the foot, soft at the top
      const ax = Math.sin(u * 5.2 + .4) * .16 * (1 - held * .75) * o.g + o.droop * 2.05 * Math.pow(u, 1.35) + o.bx * k * 1.5, az = Math.cos(u * 4.1) * .1 * (1 - held * .7) * o.g + o.droop * .35 * u + o.bz * k * 1.5;
      const c = curve[i]; c.t.set(Math.sin(ax), Math.cos(ax) * Math.cos(az), Math.sin(az)).normalize();
      if (i) c.p.copy(curve[i - 1].p).addScaledVector(c.t, (L + .08) / RINGS);
      n1.crossVectors(c.t, X.set(0, 0, 1)).normalize(); X.set(1, 0, 0); n2.crossVectors(n1, c.t);
      const R = lerp(.058, .02, u) * fat;
      for (let j = 0; j < SIDES; j++) { const a = j / SIDES * TAU, x = Math.cos(a), z = Math.sin(a), at = (i * SIDES + j) * 3; for (const [d, key] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const nn = n1[key] * x + n2[key] * z; sn[at + d] = nn; sp[at + d] = c.p[key] + nn * R; } }
    }
    sg.attributes.position.needsUpdate = sg.attributes.normal.needsUpdate = true;

    LEAVES.forEach((l, i) => {
      const age = clamp((L - l.h) / .85, 0, 1), size = smooth(clamp((L - l.h + .1) / .7, 0, 1)) * l.size * lerp(.8, 1, o.g);
      on(l.h, L); q.setFromUnitVectors(UP, T); q2.setFromAxisAngle(Y, l.turn); q.multiply(q2);
      const flutter = Math.sin(time * 1.7 + i * 1.9) * .035 + o.wind * Math.sin(time * 9 + i) * .12;
      qt.setFromAxisAngle(X, lerp(-1.25, -.42, smooth(age)) + o.droop * .75 + flutter); q.multiply(qt);
      m.compose(v.copy(P), q, sc.setScalar(Math.max(size, .0001))); leaves.setMatrixAt(i, m); stalks.setMatrixAt(i, m);
      leaves.setColorAt(i, tint.lerpColors(YOUNG, OLD, smooth(clamp((L - l.h) / 1.3, 0, 1))));
    });
    leaves.instanceMatrix.needsUpdate = stalks.instanceMatrix.needsUpdate = leaves.instanceColor.needsUpdate = true;

    let n = 0; petals.visible = hearts.visible = o.b > .01;
    if (petals.visible) FLOWERS.forEach((f, i) => {
      const open = ramp(o.b, i * .09, .62 + i * .09), size = Math.max(f.size * (.25 + .75 * open) * ramp(o.b, i * .06, .12 + i * .06) * (L > f.h - .2 || !i ? 1 : 0), .0001);
      on(i ? f.h : L, L); q.setFromUnitVectors(UP, T); q2.setFromAxisAngle(Y, f.turn); q.multiply(q2); qt.setFromAxisAngle(X, f.tilt + o.droop * .3); q.multiply(qt);
      v.set(0, i ? .3 : .06, 0).applyQuaternion(q).add(P); m.compose(v, q, sc.setScalar(size)); hearts.setMatrixAt(i, m);
      for (let j = 0; j < 6; j++) { const r = q.clone().multiply(q2.setFromAxisAngle(Y, j / 6 * TAU)).multiply(qt.setFromAxisAngle(X, lerp(-1.5, -.34 - (j % 2) * .1, open))); m.compose(v, r, sc); petals.setMatrixAt(n++, m); }
    });
    petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
    ties.forEach(t => { const h = t.userData.h - SOIL, s = held * ramp(L, h, h + .25); on(h, L); t.visible = s > .02; t.position.set((P.x - .13) / 2, P.y, (P.z - .09) / 2); t.scale.setScalar(Math.max(s, .01) * (.8 + P.distanceTo(v.set(-.13, P.y, -.09)) * 1.6)); });
  }

  const bend = { x: 0, z: 0, vx: 0, vz: 0 }; let was = 0, flower = 0;
  return {
    group, env: M.env, envIntensity: .8, radius: 1.7, reach: 3.7, wallZ: -1.5,
    update(o, c) {
      const { dt, time } = c, inFaq = c.y > c.tops.duvidas.top - c.vh * .5 && c.y < c.tops.contato.top - c.vh * .5;
      flower += ((inFaq && c.asks.some(d => d.open) ? 1 : 0) - flower) * (1 - Math.exp(-dt * 3)); // an answer opens, so does the plant
      // the plant answers its own movement, the wind of the scroll and the reader's hand
      const turn = clamp((group.rotation.y - was) / Math.max(dt, .008), -7, 7); was = group.rotation.y;
      const held = ramp(o.k, .75, 1), soft = 1 - held * .72;
      const tx = (c.look.x * 2.6 + c.ptr.x * .35 + Math.sin(time * .8) * .035) * soft, tz = (-c.vel * .16 + c.look.y * .6 + c.ptr.y * .15 + Math.cos(time * .67) * .03) * soft;
      bend.vx += ((tx - bend.x) * 42 - bend.vx * 5.5 - turn * .5 * soft) * dt; bend.vz += ((tz - bend.z) * 42 - bend.vz * 5.5) * dt;
      bend.x = clamp(bend.x + bend.vx * dt, -1, 1); bend.z = clamp(bend.z + bend.vz * dt, -.8, .8);
      const s = Math.sin(group.rotation.y), k = Math.cos(group.rotation.y); // bends to the reader's side whatever way the pot is turned
      grow({ g: clamp(o.g, 0, 1), b: clamp(o.b + flower, 0, 1), droop: clamp(o.d, 0, 1) * (1 - held), held, bx: bend.x * k - bend.z * s, bz: bend.x * s + bend.z * k, wind: clamp(Math.abs(c.vel), 0, 1.5) }, time);

      stake.visible = o.k > .01; stake.position.y = 4.6 * (1 - ramp(o.k, 0, .85));
      const e = clamp(o.e, 0, 1); pot.position.y = -2.1 * smooth(e); pot.rotation.z = .1 * smooth(e); roots.visible = e > .005;
    },
  };
}
