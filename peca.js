import * as THREE from 'three';

// The piece: the last A of the FRANÇA logo has no crossbar, so it is an arrow.
// It is cut in three layers, one for each front: black ceramic, cork, white ceramic.

const TAU = Math.PI * 2;

/* ---------- letters, measured on the logo (its own pixels, 1275 x 360) ---------- */
const arc = (cx, cy, rx, ry, a0, a1, n = 36) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});
const bend = (p, c, e, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t; return [u * u * p[0] + 2 * u * t * c[0] + t * t * e[0], u * u * p[1] + 2 * u * t * c[1] + t * t * e[1]];
});
export const LOGO = { w: 1275, h: 360 };
export const LETTERS = {
  F: [[[25, 119], [195.5, 119], ...bend([183, 140], [175, 153], [158, 153]), [25, 153]],
      [[25, 298], ...bend([25, 216], [25, 182], [59, 182]), [160, 182], ...bend([148, 203], [140, 216.5], [124, 216.5]), [60, 216.5], [60, 298]]],
  R: [[[219, 119], ...arc(331, 177, 58.5, 58.5, -90, 90), [388, 298], [341, 298], [254, 206.5], ...arc(327, 178.5, 28, 28, 90, -90), [219, 150.5]]],
  A: [[[515, 117], [622.5, 298], [585, 298], [515, 181], [446, 298], [408, 298]]],
  N: [[[645, 117], [795, 235], [795, 119], [829, 119], [829, 302], [679, 185], [679, 298], [645, 298]]],
  C: [[...arc(953, 207, 101, 91, -41, -296, 60), ...bend([997.3, 288.8], [1010, 284], [1014, 277]), [1024.5, 259.8], [990, 259.8], ...arc(953, 207.3, 67.3, 61.7, -303, -40, 50)],
      [[919.2, 313], [960.6, 313], [940.6, 347], [899.6, 347]]],
};
export const ARROW = [[1138.5, 116], [1249, 298], [1209.5, 298], [1138.5, 181], [1067.5, 298], [1028, 298]];
// the point the needle turns on, and where the arrow sits in the logo
export const PIVOT = [1138.5, 216];
const U = .01; // one logo pixel in scene units

function shapes(polys, [ox, oy]) {
  return polys.map(p => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2((x - ox) * U, (oy - y) * U))));
}
const T = .17, BEVEL = .022;
function slab(polys, origin, depth = T, seg = 4) {
  const g = new THREE.ExtrudeGeometry(shapes(polys, origin), { depth: depth - BEVEL * 2, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: seg, curveSegments: 1 });
  return g.translate(0, 0, -depth / 2 + BEVEL);
}
// the small arrows of the field and the road: one light mesh, face and edge in two materials
export const smallArrow = () => new THREE.ExtrudeGeometry(shapes([ARROW], PIVOT), { depth: .26, bevelThickness: .03, bevelSize: .03, bevelOffset: -.03, bevelSegments: 1 }).translate(0, 0, -.13);

/* ---------- textures ---------- */
function canvasTexture(size, draw, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(.62, .62);
  return t;
}
// pressed granules, the same cork as the mug: chips drawn into the colour map and the height map
function corkMaps() {
  const size = 1024, chips = [], tones = ['#c48a52', '#bd824a', '#cb935c', '#b27641', '#c78e57', '#bb7f48'];
  for (let i = 0; i < 14000; i++) {
    const r = 4 + Math.random() ** 2 * 13, n = 5 + (Math.random() * 3 | 0), t = Math.random() * TAU;
    chips.push({ x: Math.random() * size, y: Math.random() * size, tone: tones[Math.random() * tones.length | 0], h: 110 + Math.random() * 120 | 0,
      pts: Array.from({ length: n }, (_, k) => { const a = t + k / n * TAU, q = r * (.55 + Math.random() * .5); return [Math.cos(a) * q, Math.sin(a) * q * .75]; }) });
  }
  const holes = Array.from({ length: 1500 }, () => [Math.random() * size, Math.random() * size, .6 + Math.random() ** 3 * 3.6, Math.random() * TAU]);
  const paint = height => g => {
    g.fillStyle = height ? '#777' : '#b87c46'; g.fillRect(0, 0, size, size);
    for (const c of chips) {
      for (const ox of c.x < 24 ? [0, size] : c.x > size - 24 ? [0, -size] : [0]) for (const oy of c.y < 24 ? [0, size] : c.y > size - 24 ? [0, -size] : [0]) {
        g.beginPath(); c.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](c.x + ox + x, c.y + oy + y)); g.closePath();
        g.fillStyle = height ? `rgb(${c.h},${c.h},${c.h})` : c.tone; g.fill();
        g.lineWidth = .9; g.strokeStyle = height ? '#4a4a4a' : 'rgba(92,54,24,.34)'; g.stroke();
      }
    }
    for (const [x, y, r, a] of holes) {
      g.beginPath(); g.ellipse(x, y, r * 1.5, r * .7, a, 0, TAU);
      g.fillStyle = height ? '#000' : 'rgba(58,32,14,.82)'; g.fill();
    }
  };
  return { map: canvasTexture(size, paint(false), true), bumpMap: canvasTexture(size, paint(true)), bumpScale: 1.6 };
}

/* ---------- soft boxes: the mug's product-photo studio ---------- */
function studio() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0c0c0c);
  const box = (w, h, x, y, z, v) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(5, 9, -8, 3, 4, 9); box(1.6, 10, 8, 1, 1, 7); box(14, 9, 0, 2, 11, 1.5); box(9, 6, 0, 9, 1, 5); box(12, 3, 0, -7, 5, 1.2); box(3, 8, 5, 2, -8, 6);
  return s;
}

export function buildPiece(renderer) {
  const black = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1b, roughness: .5, clearcoat: .25, clearcoatRoughness: .4 });
  const cork = new THREE.MeshStandardMaterial({ ...corkMaps(), roughness: 1 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf3f2ef, roughness: .46, clearcoat: .25, clearcoatRoughness: .35 });
  const stack = [black, cork, white];

  // three slabs, front to back; pose() opens them and lifts one out
  const layered = (polys, origin) => {
    const group = new THREE.Group(), geo = slab(polys, origin);
    const slabs = stack.map(m => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; group.add(o); return o; });
    const pose = (gap, lift = [0, 0, 0]) => slabs.forEach((o, i) => o.position.set(0, lift[i] * .62, (1 - i) * (T + gap)));
    pose(0); return { group, pose };
  };
  const arrow = layered([ARROW], PIVOT);
  arrow.group.rotation.order = 'XZY'; // tilt of the table, then the needle on it, then the roll around the arrow's own axis

  // the other five letters, each turning on its own middle, white face to the reader
  const letters = Object.values(LETTERS).map(polys => {
    const xs = polys.flat().map(p => p[0]), mid = [(Math.min(...xs) + Math.max(...xs)) / 2, PIVOT[1]];
    // mirrored drawing, because the white face is the back of the stack
    const o = layered(polys.map(p => p.map(([x, y]) => [2 * mid[0] - x, y])), mid);
    return { group: o.group, x: (mid[0] - PIVOT[0]) * U };
  });

  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(studio(), .02).texture; pm.dispose();
  return { arrow, letters, env, envIntensity: .72, materials: { black, cork, white } };
}
