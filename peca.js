import * as THREE from 'three';

// The piece is a compass in the mug's materials. It opens in three parts, one for each front:
// black ceramic body (consultoria), white dial with its needle (marketing), cork base (comercial).
// Around it move the letters of the FRANÇA logo.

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
  A2: [[[1138.5, 116], [1249, 298], [1209.5, 298], [1138.5, 181], [1067.5, 298], [1028, 298]]],
};
// the middle of the name, where it turns
export const PIVOT = [637, 207];
const U = .01; // one logo pixel in scene units

function shapes(polys, [ox, oy]) {
  return polys.map(p => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2((x - ox) * U, (oy - y) * U))));
}
const T = .17, BEVEL = .022;
function slab(polys, origin, depth = T, seg = 4) {
  const g = new THREE.ExtrudeGeometry(shapes(polys, origin), { depth: depth - BEVEL * 2, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: seg, curveSegments: 1 });
  return g.translate(0, 0, -depth / 2 + BEVEL);
}
const middle = polys => { const xs = polys.flat().map(p => p[0]); return [(Math.min(...xs) + Math.max(...xs)) / 2, PIVOT[1]]; };
// the six letters as light meshes for the crowds: face and edge in two materials, x = place in the name
export const crowdLetters = () => Object.values(LETTERS).map(polys => {
  const mid = middle(polys);
  return { polys, mid, x: (mid[0] - PIVOT[0]) * U,
    geo: new THREE.ExtrudeGeometry(shapes(polys, mid), { depth: .3, bevelThickness: .025, bevelSize: .025, bevelOffset: -.025, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -.15) };
});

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

/* ---------- the compass ---------- */
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 144);
// a corner [x, y, radius] becomes a small curve; short guard segments keep the faces beside it flat
function turned(corners) {
  const out = [];
  corners.forEach(([x, y, r = 0], i) => {
    const p = new THREE.Vector2(x, y), a = corners[i - 1], b = corners[i + 1];
    if (!r || !a || !b) { out.push([x, y]); return; }
    const da = new THREE.Vector2(a[0] - x, a[1] - y).normalize(), db = new THREE.Vector2(b[0] - x, b[1] - y).normalize();
    const s = p.clone().addScaledVector(da, r), e = p.clone().addScaledVector(db, r), c = new THREE.QuadraticBezierCurve(s, p, e);
    out.push(s.clone().addScaledVector(da, .004).toArray()); for (let k = 0; k <= 7; k++) out.push(c.getPoint(k / 7).toArray()); out.push(e.clone().addScaledVector(db, .004).toArray());
  });
  return lathe(out);
}

// the printed dial: degrees, the four cardinal points in Portuguese and the name of the house
function dialMap() {
  const S = 2048, C = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const draw = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f1efea'; g.fillRect(0, 0, S, S); g.translate(C, C);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#121212';
    for (let d = 0; d < 360; d += 2) {
      g.save(); g.rotate(d * Math.PI / 180);
      const w = d % 90 ? d % 30 ? d % 10 ? 3 : 5 : 9 : 16, l = d % 90 ? d % 30 ? d % 10 ? 34 : 54 : 74 : 92;
      g.fillRect(-w / 2, -C + 40, w, l);
      if (d % 30 === 0 && d % 90) { g.font = '500 56px "Hanken Grotesk", sans-serif'; g.fillText(d, 0, -C + 164); }
      g.restore();
    }
    // the rose: eight thin points, half inked, as on a printed chart
    for (let i = 0; i < 8; i++) {
      const long = i % 2 ? 330 : 520; g.save(); g.rotate(i * Math.PI / 4);
      g.fillStyle = '#c9c5bc'; g.beginPath(); g.moveTo(0, -long); g.lineTo(-52, -70); g.lineTo(0, 0); g.fill();
      g.fillStyle = '#dedad1'; g.beginPath(); g.moveTo(0, -long); g.lineTo(52, -70); g.lineTo(0, 0); g.fill(); g.restore();
    }
    g.fillStyle = '#121212'; g.font = '500 190px "Hanken Grotesk", sans-serif';
    [['N', 0, -1], ['L', 1, 0], ['S', 0, 1], ['O', -1, 0]].forEach(([l, x, y]) => g.fillText(l, x * 725, y * 725 + 12));
    // FRANÇA, small, between the centre and the south
    const k = .34; g.save(); g.translate(-637 * k, 375 - 207 * k); g.scale(k, k);
    for (const polys of Object.values(LETTERS)) for (const p of polys) { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill(); }
    g.restore(); t.needsUpdate = true;
  };
  draw(); document.fonts.load('500 100px "Hanken Grotesk"').then(draw).catch(() => {}); return t;
}

function compass({ black, cork, white }) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xd4d4d4, metalness: 1, roughness: .24, fog: false });
  const copper = new THREE.MeshStandardMaterial({ color: 0xdc7f35, metalness: .45, roughness: .38, fog: false });
  const group = new THREE.Group(); group.rotation.order = 'XZY';
  // modelled lying on a table; turned here so the dial looks at the reader and north is up
  const part = () => { const p = new THREE.Group(), lie = new THREE.Group(); lie.rotation.x = Math.PI / 2; p.add(lie); group.add(p); return [p, lie]; };
  const add = (to, geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

  const [body, b] = part();
  add(b, turned([[0, -.2], [1.5, -.2, .05], [1.5, .02, .03], [1.44, .05, .02], [1.44, .1, .02], [1.52, .13, .03], [1.52, .36, .05], [1.31, .4, .05], [1.25, .12, .02], [0, .1]]), black);
  // grip: a turned bezel is ribbed so a thumb can move it
  const ribs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.026, .026, .17, 8), black, 96), d = new THREE.Object3D();
  for (let i = 0; i < 96; i++) { const a = i / 96 * TAU; d.position.set(Math.sin(a) * 1.522, .245, Math.cos(a) * 1.522); d.updateMatrix(); ribs.setMatrixAt(i, d.matrix); }
  ribs.castShadow = true; b.add(ribs);
  // the loop at north, what tells a compass from a clock
  const stem = add(b, new THREE.CylinderGeometry(.1, .13, .2, 32), black); stem.rotation.x = Math.PI / 2; stem.position.set(0, .08, -1.58);
  const loop = add(b, new THREE.TorusGeometry(.24, .042, 20, 64), steel); loop.rotation.x = Math.PI / 2; loop.position.set(0, .08, -1.89);

  const [base, k] = part();
  const puck = turned([[0, -.5], [1.4, -.5, .06], [1.5, -.42, .05], [1.5, -.2, .03], [0, -.2]]);
  // a lathe stretches its texture towards the centre: the flat faces take the cork straight from above, the side wraps it
  const P = puck.attributes.position, N = puck.attributes.normal, UV = puck.attributes.uv;
  for (let i = 0; i < P.count; i++) Math.abs(N.getY(i)) > .6 ? UV.setXY(i, P.getX(i), P.getZ(i)) : UV.setXY(i, UV.getX(i) * 9.7, P.getY(i));
  add(k, puck, cork);

  const [dial, l] = part();
  const face = new THREE.MeshPhysicalMaterial({ map: dialMap(), roughness: .6, fog: false });
  add(l, turned([[0, .06], [1.24, .06, .015], [1.24, .125, .012], [0, .125]]), white);
  const print = add(l, new THREE.CircleGeometry(1.225, 128), face); print.rotation.x = -Math.PI / 2; print.position.y = .1275; print.castShadow = false;
  const needle = new THREE.Group(); dial.add(needle); needle.position.z = .235;
  // a lozenge folded along its middle, so each half catches the light on one side
  const half = (dir, mat) => {
    const L = 1.0 * dir, w = .125, h = .045, g = new THREE.BufferGeometry();
    const P = [[-w, 0, 0], [0, 0, h], [0, L, 0], [w, 0, 0], [0, 0, -h * .4]], F = [[0, 1, 2], [1, 3, 2], [0, 2, 4], [4, 2, 3]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(f => (dir > 0 ? [f[0], f[1], f[2]].reverse() : f).flatMap(i => P[i])), 3)); g.computeVertexNormals();
    add(needle, g, mat);
  };
  const north = copper.clone(), south = black.clone(); north.side = south.side = THREE.DoubleSide; half(1, north); half(-1, south);
  const cap = add(needle, new THREE.SphereGeometry(.085, 32, 16), steel); cap.scale.z = .6; cap.position.z = .035;

  // glass: black and additive, so only its reflections are seen
  const [glass, v] = part();
  const pane = add(v, lathe(Array.from({ length: 24 }, (_, i) => { const a = i / 23; return [a * 1.27, .345 + .07 * (1 - a * a)]; })),
    new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .04, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, envMapIntensity: .55, fog: false }));
  pane.castShadow = pane.receiveShadow = false; pane.renderOrder = 2;

  // gap opens the stack along its axis; lift takes out one part: 0 body, 1 dial, 2 base
  const pose = (gap, lift = [0, 0, 0]) => {
    body.position.set(0, lift[0] * .5, 0); dial.position.set(0, lift[1] * .5, gap); base.position.set(0, lift[2] * .5, -gap); glass.position.set(0, lift[1] * .5, gap * 1.45);
  };
  pose(0); return { group, needle, pose };
}

export function buildPiece(renderer) {
  const black = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1b, roughness: .5, clearcoat: .25, clearcoatRoughness: .4, fog: false });
  const cork = new THREE.MeshStandardMaterial({ ...corkMaps(), roughness: 1, fog: false });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf3f2ef, roughness: .46, clearcoat: .25, clearcoatRoughness: .35, fog: false });

  // the name of the footer: each letter cut in the three materials, white to the reader
  const letters = Object.values(LETTERS).map(polys => {
    const mid = middle(polys), geo = slab(polys, mid), group = new THREE.Group();
    [white, cork, black].forEach((m, i) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.position.z = (1 - i) * T; group.add(o); });
    return { group, x: (mid[0] - PIVOT[0]) * U };
  });

  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(studio(), .02).texture; pm.dispose();
  return { compass: compass({ black, cork, white }), letters, env, envIntensity: .72, materials: { black, cork, white } };
}
