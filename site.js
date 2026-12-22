// One plain script, not modules: browsers block modules when index.html is opened straight from the disk.
(async () => {
const [THREE, { default: Lenis }] = await Promise.all([import('three'), import('lenis')]);

/* ========== the pen: model, light, ink and the pose of each scene ========== */
const { build, S, rest, FACE, END } = (() => {
const TAU = Math.PI * 2;
function logoPrint() {
  const t = new THREE.TextureLoader().load(LOGO); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
}


// The piece is a fountain pen. It really writes: every scene has a drawing on the page (SVG, under the 3D),
// and the tip of the pen is always at the end of the line. It comes apart in three, one for each front:
// nib (consultoria), ink (marketing), barrel (comercial).
const { clamp, lerp } = THREE.MathUtils, PI = Math.PI;
const smooth = t => t * t * (3 - 2 * t), ramp = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1));

/* ---------- poses ---------- */
// x,y: position in viewport fractions; s: scale; rx: lean to the reader, ry: turn on its own axis, rz: roll
// w: writing, the tip follows the line; c: the point of the pen that sits at x,y; e: parts apart
// cap: 0 on the nib, 1 beside, 2 on the back, 3 away; wall: shadow on the page; la: key light
const rest = { x: .5, y: .5, s: 1, rx: .35, ry: 0, rz: -.72, w: 0, c: 3, e: 0, cap: 2, lost: 0, aim: 0, wall: 0, la: 0 };
const S = {
  hero: { m: { x: .6, y: .72, s: .74 }, a: [
    [0, { x: .74, y: .45, s: .98, rz: -.75, ry: -.15, w: 1, cap: 1 }],
    [.35, { w: 1 }],
    [1, { x: .76, y: .5, s: .85, rz: -.5, ry: .6, w: 0, cap: 2 }]] },
  // two loose ends, until the last sentence joins them
  atencao: { m: { s: .42, rz: -1.12 }, a: [
    [0, { x: .74, y: .4, s: .66, rz: -.7, ry: -.2, w: 1, wall: 1 }],
    [.85, {}],
    [1, { rz: -.8 }]] },
  frentes: { m: { x: .5, y: .44, zoom: .6 }, a: [
    [0, { x: .74, y: .52, s: .95, rz: -.62, ry: -.2, w: 0, wall: 1 }],
    [.1, {}],
    [.21, { e: 1, c: .75, s: 2.3, rz: -.55, ry: .25, y: .53 }],
    [.40, { ry: -.25, rz: -.65 }],
    [.50, { c: 3.85, s: 1.75, rz: -.8, ry: .3, wall: 0 }],
    [.65, { ry: -.1, rz: -.9 }],
    [.74, { c: 6.9, s: 1.2, rz: -.8, ry: -.1 }],
    [.86, { ry: .1 }],
    [.97, { e: 0, c: 3, s: .9, rz: -.7 }],
    [1, {}]] },
  metodo: { m: { s: .36 }, a: [
    [0, { x: .76, y: .5, s: .6, rz: -.62, ry: -.15, w: 1 }],
    [.92, {}],
    // the plan is drawn: the pen steps back
    [1, { x: .89, y: .69, s: .66, rz: -.42, ry: .1, w: 0 }]] },
  quem: { m: { x: .87, y: .62, s: .4, rz: -2.35, rx: -.35 }, a: [
    [0, { x: .3, y: .66, s: .7, rx: -.3, rz: 2.45, ry: 1.5, w: 1, wall: 1 }],
    [1, {}]] },
  // the finished object, closed
  sobre: { m: { x: .58, y: .43, s: .78 }, a: [
    [0, { x: .78, y: .52, s: 1.62, rx: .3, rz: -.62, ry: -.5, w: 0, cap: 0, c: 2.4, la: .5 }],
    [1, { rz: -.9, ry: .35, la: -.3 }]] },
  duvidas: { m: { s: .24, rz: -.6, rx: .4 }, a: [
    [0, { x: .25, y: .8, s: .52, rx: .3, rz: 1.2, ry: 1.5, w: 1, cap: 2, c: 3, wall: 1 }],
    [1, {}]] },
  contato: { m: { x: .68, y: .395, s: .38 }, a: [
    [0, { x: .8, y: .52, s: .92, rx: .4, rz: -.62, ry: -.1, w: 1, cap: 1 }],
    [1, {}]] },
  fim: { m: { s: .4 }, a: [[0, { x: .5, y: .35, s: .56, rx: .4, rz: -.62, ry: -.15, w: 1, cap: 2 }]] },
};
const FACE = [{ ry: 0 }, { ry: .25 }, { ry: -.25 }];
const END = null;

/* ---------- light: long soft boxes that run along the pen, as in a product photo ---------- */
function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(.018, .018, .019);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256);
  const edge = t => smooth(clamp(Math.min(t, 1 - t) / .42, 0, 1)); // a box is bright inside and fades at its border
  for (let i = 0; i < 65536; i++) { const v = 255 * edge((i % 256 + .5) / 256) * edge(((i >> 8) + .5) / 256); d.data.set([v, v, v, 255], i * 4); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c);
  // angle around the pen (0 = the reader), width and height, distance, strength
  const box = (deg, w, h, y, v) => {
    const a = deg * PI / 180, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(v, v, v), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(Math.sin(a) * 8, y, Math.cos(a) * 8); m.lookAt(0, 0, 0); s.add(m);
  };
  box(-44, 7.5, 26, 0, 5); box(41, 1.1, 24, 0, 5.5); box(78, 4, 22, 0, .7); box(-116, 2.6, 24, 0, 3.2); box(120, 2, 24, 0, 2.6); box(0, 14, 10, -10, .7); box(0, 16, 12, 11, 1.8);
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(.1, 40, cube); cam.update(renderer, s);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(cube.texture).texture; pm.dispose(); cube.dispose(); return env;
}

/* ---------- the pen, tip at the origin, body along +y ---------- */
const SEG = 160;
const turn = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), SEG);
// a flowing profile through a few points
const flow = (pts, n = 72) => turn(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map(p => [Math.max(p.x, 0), p.y]));
// a machined profile: a corner [x, y, radius] is rounded, so its edge catches the light
function cut(corners) {
  const out = [];
  corners.forEach(([x, y, r = 0], i) => {
    const p = new THREE.Vector2(x, y), a = corners[i - 1], b = corners[i + 1]; if (!r || !a || !b) { out.push([x, y]); return; }
    const da = new THREE.Vector2(a[0] - x, a[1] - y).normalize(), db = new THREE.Vector2(b[0] - x, b[1] - y).normalize(), q = p.clone().addScaledVector(da, r), e = p.clone().addScaledVector(db, r), c = new THREE.QuadraticBezierCurve(q, p, e);
    out.push(q.clone().addScaledVector(da, .001).toArray()); for (let k = 0; k <= 8; k++) out.push(c.getPoint(k / 8).toArray()); out.push(e.clone().addScaledVector(db, .001).toArray());
  });
  return turn(out);
}
// a closed tube whose cross-section changes along the way: at(t) gives the ring
function skin(at, n, m) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) at(i / n, m).forEach(([x, y, z, u, v]) => { pos.push(x, y, z); uv.push(u || 0, v || 0); });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function nibGeometry() {
  const R = .215, half = 40;
  return skin((v, m) => {
    const w = v < .56 ? .009 + .223 * Math.sin(v / .56 * PI / 2) ** 1.3 : lerp(.232, .2, smooth((v - .56) / .44)), th = lerp(.006, .02, smooth(clamp(v / .3, 0, 1)));
    const rise = Math.sin(Math.min(v / .75, 1) * PI / 2) * .2, ring = [];
    for (let j = 0; j < m; j++) { const top = j < half, u = top ? lerp(-1, 1, j / (half - 1)) : lerp(1, -1, (j - half) / (half - 1)), a = u * w / R, r = top ? R : R - th; ring.push([Math.sin(a) * r, v * 1.12, Math.cos(a) * r - R + rise, .5 + u * w / .464, v]); }
    return ring;
  }, 90, half * 2);
}
// engraving on the nib: border, slit, breather hole and the name of the house
function nibMaps() {
  const W = 1024, H = 2048, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, col = make(), rough = make(), g = col.getContext('2d'), r = rough.getContext('2d');
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }, map = tex(col, true), roughnessMap = tex(rough);
  const X = (w, v) => W * (.5 + w / .464), Y = v => H * (1 - v), wide = v => v < .56 ? .009 + .223 * Math.sin(v / .56 * PI / 2) ** 1.3 : lerp(.232, .2, smooth((v - .56) / .44));
  const border = (c, k) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const v = lerp(1, .2, i / 60); c.lineTo(X(-wide(v) * k, v), Y(v)); } for (let i = 0; i <= 60; i++) { const v = lerp(.2, 1, i / 60); c.lineTo(X(wide(v) * k, v), Y(v)); } };
  g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, W, H); r.fillStyle = 'rgb(0,92,0)'; r.fillRect(0, 0, W, H); border(r, .76); r.fillStyle = 'rgb(0,44,0)'; r.fill();
  g.strokeStyle = '#4c4c4c'; g.lineWidth = 9; border(g, .76); g.stroke(); g.lineWidth = 4; border(g, .69); g.stroke();
  g.fillStyle = '#020202'; g.beginPath(); g.arc(W / 2, Y(.56), 62, 0, TAU); g.fill(); g.fillRect(W / 2 - 7, Y(.56), 14, H);
  g.strokeStyle = '#9a9a9a'; g.lineWidth = 8; g.beginPath(); g.arc(W / 2, Y(.56), 74, 0, TAU); g.stroke();
  const img = new Image(); img.onload = () => { const m = make(), k = m.getContext('2d'), w = 500, h = w * 250 / 1275; k.drawImage(img, 0, 110, 1275, 250, (W - w) / 2, Y(.735) - h / 2, w, h); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#2b2b2b'; k.fillRect(0, 0, W, H); g.drawImage(m, 0, 0); map.needsUpdate = true; }; img.src = LOGO;
  return { map, roughnessMap };
}
function pen(renderer) {
  const metal = o => new THREE.MeshStandardMaterial({ color: 0xe6e6e6, metalness: 1, roughness: .19, ...o });
  const lacquer = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: 1, clearcoatRoughness: .035, ...o });
  const black = lacquer(0x060606), white = lacquer(0xc9c8c6, { roughness: .55 }), steel = metal(), satin = metal({ color: 0xbdbdbd, roughness: .3 }), dull = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: .62 });
  const group = new THREE.Group(); group.rotation.order = 'XZY';
  const part = () => { const g = new THREE.Group(); group.add(g); return g; };
  const add = (to, geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; to.add(o); return o; };

  const front = part();
  add(front, nibGeometry(), metal({ ...nibMaps(), roughness: 1, color: 0xf0f0f0 }));
  const ball = add(front, new THREE.SphereGeometry(.014, 24, 16), steel); ball.position.set(0, .008, -.004);
  // the feed under the nib, with its fins
  const feed = add(front, turn([[0, .16], [.035, .19], ...Array.from({ length: 78 }, (_, i) => { const y = .22 + i * .0095; return [lerp(.05, .158, smooth(clamp((y - .2) / .5, 0, 1))) - (i % 4 > 1 && y > .42 ? .02 : 0), y]; }), [.16, 1.0]]), dull); feed.scale.z = .74; feed.position.z = -.045;
  add(front, cut([[.15, .9], [.226, .9, .008], [.236, .93, .01], [.236, .955, .006], [.228, .962, .003], [.228, .97, .003], [.238, .977, .006], [.24, 1.0, .008], [.2, 1.005]]), steel);
  add(front, flow([[.232, 1.003], [.2375, 1.02], [.24, 1.12], [.246, 1.32], [.261, 1.55], [.279, 1.7], [.286, 1.755], [.284, 1.774], [.26, 1.78]]), black);
  // the thread the barrel screws on
  const plug = add(front, new THREE.CircleGeometry(.13, 48), dull); plug.rotation.x = -PI / 2; plug.position.y = 2.012;
  add(front, turn([[.21, 1.775], [.232, 1.785], ...Array.from({ length: 121 }, (_, i) => [.241 + .009 * Math.cos(i / 120 * TAU * 7), 1.8 + i / 120 * .2]), [.236, 2.012], [.222, 2.025], [.13, 2.027], [.12, 2.0]]), satin);

  const well = part();
  add(well, cut([[.09, 1.95], [.2, 1.95, .01], [.21, 1.97, .008], [.21, 2.13, .012], [.196, 2.14]]), steel);
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: .22, clearcoat: 1, clearcoatRoughness: .04 });
  add(well, cut([[0, 2.132], [.172, 2.132, .02], [.172, 2.985, .012], [.15, 2.975, .03], [0, 2.968]]), ink);
  add(well, cut([[0, 3.02], [.176, 3.02, .012], [.176, 3.05, .008], [.166, 3.06, .004], [.166, 3.075, .004], [.176, 3.085, .008], [.176, 3.115, .012], [.05, 3.12, .01], [.045, 3.42]]), dull);
  // glass: black and additive, so only its reflections are seen
  const glass = add(well, turn(Array.from({ length: 24 }, (_, i) => [.2, 2.13 + i / 23 * 1.23])), new THREE.MeshPhysicalMaterial({ color: 0, roughness: .02, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, envMapIntensity: 1.1 })); glass.castShadow = false; glass.renderOrder = 2;
  add(well, cut([[.196, 3.34], [.21, 3.34, .008], [.214, 3.38, .01], [.214, 3.44, .01], [.2, 3.455]]), steel);
  // the knob the fingers turn: ribbed
  add(well, skin((t, m) => { const y = 3.455 + t * .2, k = t < .08 ? .93 : t > .92 ? .93 : 1; return Array.from({ length: m }, (_, j) => { const a = -j / m * TAU, r = (.2 + .006 * Math.cos(a * 40)) * k; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); }, 26, 320), satin);
  add(well, cut([[.19, 3.654], [.186, 3.665, .01], [.1, 3.668, .01], [.092, 3.69, .01], [.092, 3.85, .02], [0, 3.858]]), steel);

  const back = part();
  add(back, cut([[.262, 2.5], [.262, 1.788, .006], [.312, 1.785, .01], [.32, 1.8, .008], [.32, 1.835, .006], [.311, 1.842, .003], [.311, 1.85, .003], [.32, 1.857, .006], [.322, 1.9, .008], [.29, 1.907]]), steel);
  add(back, flow([[.306, 1.905], [.3155, 1.915], [.323, 1.98], [.336, 2.25], [.3445, 2.65], [.347, 3.05], [.343, 3.5], [.329, 3.95], [.303, 4.32], [.268, 4.56], [.236, 4.675], [.222, 4.7]], 110), black);
  add(back, cut([[.2, 4.69], [.226, 4.695, .006], [.226, 4.722, .008], [.19, 4.735, .008], [.186, 4.73]]), steel);
  add(back, flow([[.19, 4.728], [.17, 4.752], [.12, 4.776], [.06, 4.787], [0, 4.79]], 30), black);
  const w = 1.8, arc = w / .347 / 3.542, lb = new THREE.CylinderGeometry(1, 1, w, 48, 48, true, -arc / 2, arc), q = lb.attributes.uv, lp = lb.attributes.position;
  const girth = new THREE.CatmullRomCurve3([[.336, 2.25], [.3445, 2.65], [.347, 3.05], [.343, 3.5], [.329, 3.95]].map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(80);
  for (let i = 0; i < q.count; i++) { // the print follows the swell of the barrel
    const u = q.getX(i), y = clamp(lp.getY(i) + 2.98, 2.25, 3.94), k = girth.findIndex(p => p.y >= y) || 1, a = girth[k - 1], b = girth[k], r = lerp(a.x, b.x, (y - a.y) / (b.y - a.y)) + .0012;
    lp.setXYZ(i, lp.getX(i) * r, lp.getY(i), lp.getZ(i) * r); q.setX(i, q.getY(i)); q.setY(i, 1 - u);
  }
  const ink2 = logoPrint(); Object.assign(ink2, { roughness: .3 }); const print = add(back, lb, ink2); print.position.y = 2.98; print.castShadow = false;

  // cap: its mouth at the origin, closed end along +y
  const cap = part();
  add(cap, cut([[.352, 1.5], [.352, .006, .008], [.386, .002, .012], [.394, .03, .008], [.394, .115, .008], [.385, .123, .003], [.385, .133, .003], [.394, .141, .006], [.394, .165, .008], [.365, .172]]), steel);
  add(cap, flow([[.374, .17], [.3805, .182], [.3835, .3], [.3835, .7], [.379, 1.1], [.366, 1.45], [.342, 1.7], [.32, 1.83], [.31, 1.862]], 90), white);
  add(cap, cut([[.29, 1.85], [.314, 1.855, .006], [.316, 1.9, .012], [.296, 1.92, .008], [.28, 1.92]]), steel);
  add(cap, flow([[.288, 1.917], [.265, 1.955], [.205, 2.0], [.11, 2.028], [0, 2.036]], 36), white);
  // the clip: one bent piece, wide at the shoulder, thin at the waist, lifted at the end
  const way = new THREE.CatmullRomCurve3([[0, 1.878, .22], [0, 1.888, .33], [0, 1.868, .405], [0, 1.79, .434], [0, 1.5, .44], [0, 1.0, .437], [0, .66, .424], [0, .53, .407], [0, .45, .413], [0, .405, .436]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
  add(cap, skin((t, m) => {
    const p = way.getPointAt(t), d = way.getTangentAt(t), end = Math.min(smooth(clamp(t / .03, 0, 1)), Math.sqrt(clamp((1 - t) / .035, 0, 1))), W = (t < .3 ? .066 : lerp(.066, .04, smooth((t - .3) / .55))) + .016 * Math.exp(-(((t - .93) / .045) ** 2)), T = .02 + .006 * Math.exp(-(((t - .93) / .05) ** 2));
    return Array.from({ length: m }, (_, j) => { const a = j / m * TAU, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** .7 * W * end, h = Math.sign(s) * Math.abs(s) ** .8 * T * end; return [x, p.y + d.z * h, p.z - d.y * h]; });
  }, 120, 36), steel);

  // where the cap is: x, y, z, turn
  const CAP = [[0, 1.79, 0, PI], [.95, .95, -.45, .32], [0, 3.93, 0, 0], [0, 15, 0, 0]];
  const VIA = [[.6, -3, .5, PI * .9], [1.6, 6.6, .3, -.3], null]; // it goes around the pen, not through it
  const v = new THREE.Vector4(), a = new THREE.Vector4(), b = new THREE.Vector4(), m = new THREE.Vector4();
  return {
    group, env: studio(renderer),
    pose(e, c, light) {
      const i = Math.min(Math.floor(c), 2), t = smooth(clamp(c - i, 0, 1));
      a.fromArray(CAP[i]); b.fromArray(CAP[i + 1]);
      if (VIA[i]) v.copy(a.multiplyScalar((1 - t) ** 2)).add(m.fromArray(VIA[i]).multiplyScalar(2 * t * (1 - t))).add(b.multiplyScalar(t * t));
      else v.lerpVectors(a, b, t * t);
      back.position.y = e * 3.3; well.position.y = e * .95; well.visible = e > .01;
      cap.position.set(v.x, v.y + (c > 1 ? back.position.y : 0), v.z); cap.rotation.set(0, c < 1 ? (1 - t) * PI : 0, v.w);
      ink.color.setScalar(lerp(.5, .004, light));
    },
  };
}

/* ---------- ink ---------- */
const NS = 'http://www.w3.org/2000/svg', el = (n, at, to) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); to?.append(e); return e; };
const line = (pts, n = 0) => { const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))); return c.getSpacedPoints(n || pts.length * 14).map(p => [p.x, p.y]); };
const loop = (cx, cy, rx, ry, turns, from = 0, wob = .06) => Array.from({ length: Math.ceil(turns * 48) + 1 }, (_, i) => { const a = from + i / 48 * TAU, k = 1 + wob * Math.sin(a * .53 + from) ; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
const knot = (cx, cy, r, n = 13) => Array.from({ length: n * 14 }, (_, i) => { const t = i / 14; return [cx + r * (.72 * Math.sin(1.9 * t) + .34 * Math.sin(4.3 * t + .6)), cy + r * (.68 * Math.cos(1.45 * t + .4) + .36 * Math.sin(3.7 * t))]; });
// plan(width, height, phone) gives the strokes in px of the svg box
class Ink {
  constructor(svg, plan, seconds, mask) { Object.assign(this, { svg, plan, seconds, mask, p: 0, paths: [] }); }
  measure(phone) {
    const w = this.svg.clientWidth || this.svg.getBoundingClientRect().width, h = this.svg.clientHeight || this.svg.getBoundingClientRect().height;
    const strokes = this.plan(w, h, phone); this.runs = []; let at = 0, prev;
    for (const pts of strokes) {
      if (prev) { const d = Math.hypot(pts[0][0] - prev[0], pts[0][1] - prev[1]) * .7 + 1; this.runs.push({ from: at, len: d, a: prev, b: pts[0] }); at += d; }
      const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      this.runs.push({ from: at, len: acc.at(-1), pts, acc }); at += acc.at(-1); prev = pts.at(-1);
    }
    this.total = at; const drawn = this.runs.filter(r => r.pts); this.marks = drawn.map(r => (r.from + r.len) / at); this.starts = drawn.map(r => r.from / at);
    const host = this.mask || this.svg;
    while (this.paths.length < drawn.length) this.paths.push(el('path', {}, host));
    drawn.forEach((r, i) => { this.paths[i].setAttribute('d', 'M' + r.pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')); this.paths[i].style.strokeDasharray = `${r.len} ${r.len + 99}`; });
    this.shown = -1; this.draw();
  }
  draw() {
    if (this.shown === this.p) return; this.shown = this.p;
    const L = (this.seconds ? smooth(this.p) : this.p) * this.total; let i = 0;
    for (const r of this.runs) if (r.pts) { const k = clamp(L - r.from, 0, r.len), s = this.paths[i++].style; s.strokeDashoffset = r.len - k; s.visibility = k > .5 ? 'visible' : 'hidden'; }
  }
  // the end of the line, in px of the window
  tip(out) {
    const L = (this.seconds ? smooth(this.p) : this.p) * this.total, r = this.runs.findLast(r => r.from <= L) || this.runs[0], d = clamp(L - r.from, 0, r.len);
    let x, y; out.up = 0;
    if (r.pts) {
      let lo = 0, hi = r.acc.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; r.acc[m] <= d ? lo = m : hi = m; }
      const t = (d - r.acc[lo]) / (r.acc[hi] - r.acc[lo] || 1); x = lerp(r.pts[lo][0], r.pts[hi][0], t); y = lerp(r.pts[lo][1], r.pts[hi][1], t);
    } else { const t = d / r.len; x = lerp(r.a[0], r.b[0], smooth(t)); y = lerp(r.a[1], r.b[1], smooth(t)); out.up = Math.sin(t * PI); }
    const b = this.svg.getBoundingClientRect(), k = this.mask ? b.width / 1275 : 1; out.x = b.left + x * k; out.y = b.top + y * k; return out;
  }
}
// the letters of the logo as a hand would write them, in the logo's own pixels
const arc = (cx, cy, rx, ry, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const dense = pts => pts.flatMap((p, i) => i ? Array.from({ length: 12 }, (_, k) => [lerp(pts[i - 1][0], p[0], (k + 1) / 12), lerp(pts[i - 1][1], p[1], (k + 1) / 12)]) : [p]);
const NAME = [
  [[18, 136], [198, 136]], [[164, 199], [60, 199], [43, 212], [43, 304]],
  [[214, 135], [331, 135], ...arc(331, 177, 43, 43, -90, 90, 20), [272, 219], [370, 304]],
  [[424, 304], [515, 146], [606, 304]],
  [[662, 304], [662, 148], [812, 270], [812, 114]],
  arc(953, 207, 84, 77, -38, -318), [[942, 311], [918, 350]],
  [[1044, 304], [1138.5, 146], [1233, 304]],
].map(dense);

function inks() {
  const svg = (to, cls = '', first) => { const s = el('svg', { class: 'ink ' + cls, 'aria-hidden': 'true' }); first ? to.prepend(s) : to.append(s); return s; }, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const pin = $('.hero-pin'), h1 = $('.hero h1');
  const hero = svg(pin, 'on-shape'); $('.hero-shape').after(hero);
  const need = $('.need-btns'), slot = $('.slot'), sign = svg(slot, 'sign'); sign.setAttribute('viewBox', '0 0 1275 360');
  const mask = el('mask', { id: 'mao', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1275, height: 360 }, sign);
  el('rect', { width: 1275, height: 96, fill: '#fff' }, mask); // GRUPO is printed, not written: it lights up after the name
  el('image', { href: 'assets/logo-franca-grande.png?v=2', width: 1275, height: 360, mask: 'url(#mao)' }, sign);
  return {
    hero: new Ink(hero, (w, h, ph) => {
      if (ph) return [line([[.04 * w, .90 * h], [.13 * w, .88 * h], [.21 * w, .895 * h], [.18 * w, .925 * h], [.13 * w, .91 * h], [.2 * w, .885 * h], [.36 * w, .90 * h]], 160)]; // low on the page: the pen stands above its tip
      const a = pin.getBoundingClientRect(), t = h1.querySelector('.ln:last-child').getBoundingClientRect(), y = h1.getBoundingClientRect().bottom - a.top + parseFloat(getComputedStyle(h1).fontSize) * .2, x = t.left, X = t.left + h1.querySelector('.ln:last-child > span').getBoundingClientRect().width;
      return [line([[x, y + h * .012], [x + (X - x) * .3, y - h * .004], [x + (X - x) * .62, y + h * .006], [x + (X - x) * .95, y - h * .002], [lerp(X, .6 * w, .5), y + h * .06], [.575 * w, y + h * .17], [.6 * w, y + h * .235]], 160)];
    }, 1.7),
    atencao: new Ink(svg($('.chapter'), 'screen', true), (w, h, ph) => {
      const X = ph ? .06 * w : .56 * w, Y = ph ? .33 * h : .2 * h, W = ph ? .86 * w : .38 * w, H = ph ? .27 * h : .62 * h, r = Math.min(W, H) * .24, at = (x, y) => [X + x * W, Y + y * H];
      const a = knot(...at(.22, .24), r), b = knot(...at(.78, .78), r * .8, 9), endA = at(.42, .5), startB = at(.6, .56);
      return [[...a, ...line([a.at(-1), [(a.at(-1)[0] + endA[0]) / 2 + r * .4, (a.at(-1)[1] + endA[1]) / 2 - r * .1], endA], 30).slice(1)],
        [...line([startB, [(b[0][0] + startB[0]) / 2 + r * .2, (b[0][1] + startB[1]) / 2 - r * .3], b[0]], 30), ...b.slice(1)],
        line([endA, at(.47, .6), at(.55, .62), startB], 60)];
    }),
    metodo: new Ink(svg($('.method .pin'), '', true), (w, h, ph) => {
      const k = ph ? Math.min(.8 * w, .31 * h) : Math.min(.4 * w, .72 * h), X = ph ? .5 * w - k * .55 : .755 * w - k / 2, Y = ph ? .19 * h : .17 * h, at = (x, y) => [X + x * k * (ph ? 1.1 : 1), Y + y * k];
      const C = [[.36, .7], [.56, .5], [.72, .28]], q = .062 * k, out = C.map(c => at(...c));
      const from = (c, d, s) => { const L = Math.hypot(d[0] - c[0], d[1] - c[1]); return [c[0] + (d[0] - c[0]) / L * q * s, c[1] + (d[1] - c[1]) / L * q * s]; };
      const t = knot(...at(.1, .86), k * .13, 11), last = t.at(-1), end = at(.93, .1);
      const join = (a, b, bow) => line([a, [(a[0] + b[0]) / 2 + bow, (a[1] + b[1]) / 2 + bow], b], 30);
      return [t, ...out.map(c => loop(...c, q, q, 1.12, -1.9)),
        join(last, from(out[0], last, 1.05), k * .02), join(from(out[0], out[1], 1.05), from(out[1], out[0], 1.05), k * .012), join(from(out[1], out[2], 1.05), from(out[2], out[1], 1.05), k * .012),
        [...join(from(out[2], end, 1.05), [end[0] - k * .1, end[1]], -k * .01), ...loop(...end, k * .1, k * .1, 2.3, PI, .035)]];
    }),
    quem: $$('.rows li').map(li => new Ink(svg(li), (w, h, ph) => {
      const t = li.querySelector('h3').getBoundingClientRect(), b = li.getBoundingClientRect(), u = ph ? .13 * w : Math.min(.085 * w, 64), x = ph ? w - u * 1.5 : -u * .62, y = t.top - b.top + t.height * .5;
      return [line([[x, y - u * .02], [x + u * .16, y + u * .16], [x + u * .32, y + u * .42], [x + u * .55, y - u * .05], [x + u * 1.02, y - u * .62]], 50)];
    }, .55)),
    duvidas: new Ink(svg($('.faq .display'), 'below'), (w, h, ph) => {
      const u = Math.min(h, w) * .92, x = ph ? w - u * .4 : w * .62, y = h * .02, at = (a, b) => [x + a * u, y + b * u];
      return [line([at(-.2, .24), at(-.12, .07), at(.08, .02), at(.24, .12), at(.24, .3), at(.09, .44), at(.02, .56), at(.03, .7)], 120), loop(...at(.035, .9), u * .02, u * .02, 1.4)];
    }, 1.2),
    contato: [0, 1, 2].map(i => new Ink(svg(need, 'over'), () => {
      const b = need.children[i].getBoundingClientRect(), a = need.getBoundingClientRect(), cx = b.left - a.left + b.width / 2, cy = b.top - a.top + b.height / 2;
      return [loop(cx, cy, b.width * .57, b.height * .74, 1.12, -2.3, .05)];
    }, .75)),
    fim: new Ink(sign, () => NAME, 4.6, mask),
  };
}

/* ---------- the pen writes ---------- */
function build({ renderer, viewH }) {
  const P3 = pen(renderer), { group } = P3, I = inks(), all = Object.values(I).flat();
  const ORDER = Object.keys(S), axis = new THREE.Vector3(), goal = new THREE.Vector3(), tipW = new THREE.Vector3(), centre = new THREE.Vector3();
  const now = { x: 0, y: 0, up: 0 }, off = { x: 0, y: 0 }, last = { x: 0, y: 0 }, slow = { x: 0, y: 0 };
  let active = null, spot = null, roll = 0, rests = 0, aside = 0;
  const piece = {
    group, centre, env: P3.env, envIntensity: 1, radius: 1.6, reach: 3.7, wallZ: -.6,
    measure(phone) { for (const i of all) i.measure(phone); },
    update(P, c) {
      const { y, vh, tops, dt, phone } = c, id = ORDER.findLast(k => y >= tops[k].top - vh * .5) || 'hero', T = tops[id] || tops.hero, W = smooth(clamp(P.w / .94, 0, 1)) * (1 - smooth(rests));
      const q = clamp((y - T.top) / (T.run || 1), 0, 1);

      /* how far each line goes */
      const goalOf = new Map(), row = Math.max(c.rows, 0), m = I.metodo.marks, s = I.metodo.starts;
      const MET = [[0, 0], [.18, m[0]], [.29, s[1]], [.5, m[3]], [.58, s[4]], [.76, m[6]], [.82, s[7]], [.93, 1]];
      const through = (K, v) => { const i = K.findIndex(k => v <= k[0]); return i < 1 ? K[i ? K.length - 1 : 0][1] : lerp(K[i - 1][1], K[i][1], (v - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); };
      goalOf.set(I.hero, 1);
      goalOf.set(I.atencao, clamp((y - tops.atencao.top + vh * .25) / (tops.atencao.run * .8 + vh * .25), 0, 1));
      goalOf.set(I.metodo, through(MET, (y - tops.metodo.top) / tops.metodo.run));
      I.quem.forEach((k, i) => goalOf.set(k, y > tops.quem.top - vh * .35 && i <= row ? 1 : 0));
      goalOf.set(I.duvidas, y > tops.duvidas.top - vh * .25 ? 1 : 0);
      I.contato.forEach((k, i) => goalOf.set(k, i === c.need && y > tops.contato.top - vh * .45 ? 1 : 0));
      goalOf.set(I.fim, y > tops.max - vh * .12 ? 1 : 0);

      /* whose line the tip is on; in the questions it leaves the page to point at the one being read */
      const next = id === 'quem' ? I.quem[row] : id === 'contato' ? I.contato[c.need] : I[id] instanceof Ink ? I[id] : null;
      const ask = id === 'duvidas' && !phone && I.duvidas.p >= 1 ? c.asks.find(d => d.matches(':hover, :focus-within')) || c.asks.findLast(d => d.open) : null;
      const place = () => { if (ask) { const b = ask.querySelector('summary').getBoundingClientRect(); now.x = b.left - vh * .012; now.y = b.top + b.height / 2; now.up = .3; } else if (active) { active.tip(now); if (id === 'quem') { now.x += vh * .05 * aside * (phone ? 1 : -1); now.y += vh * .06 * aside; now.up += aside * .4; } } };
      if (next && next !== active || ask !== spot) { const first = phone && !active; if (next) active = next; spot = ask; place(); off.x = first ? 0 : last.x - now.x; off.y = first ? 0 : last.y - now.y; } // phone: no flight in over the words
      aside += ((id === 'quem' && active?.p >= 1 ? 1 : 0) - aside) * (1 - Math.exp(-dt * 6)); // clear of the mark it just made
      const near = Math.hypot(off.x, off.y) < vh * .03 && W > .9;
      for (const i of all) {
        const g = goalOf.get(i);
        if (i.seconds) { const mine = i === active && !spot; i.p = g > i.p ? (mine && !near ? i.p : Math.min(i.p + dt / (mine ? i.seconds : .25), g)) : Math.max(i.p - dt / .3, g); }
        else i.p += (g - i.p) * (1 - Math.exp(-dt * 7));
        i.draw();
      }
      I.fim.mask.firstChild.style.opacity = ramp(I.fim.p, .9, 1);
      place(); const back = Math.exp(-dt * 6.5); off.x *= back; off.y *= back;
      const fly = Math.min(Math.hypot(off.x, off.y) / vh, .4);
      last.x = now.x + off.x; last.y = now.y + off.y;
      slow.x += (last.x - slow.x) * (1 - Math.exp(-dt * 7)); slow.y += (last.y - slow.y) * (1 - Math.exp(-dt * 7));

      /* the hand; the need circled, it goes back to its place and leaves the words clear */
      rests += ((id === 'contato' && active.p >= 1 ? 1 : 0) - rests) * (1 - Math.exp(-dt * (rests > .5 && active.p < 1 ? 9 : 3)));
      roll += ((spot ? 1.15 : 0) - roll) * (1 - Math.exp(-dt * 5));
      group.rotation.z += (clamp((slow.x - last.x) / vh, -.3, .3) * .9 + clamp((slow.y - last.y) / vh, -.3, .3) * .25) * W + roll;
      axis.set(0, 1, 0).applyEuler(group.rotation);
      tipW.set((last.x / innerWidth - .5) * c.viewW, (.5 - last.y / vh) * viewH, .012 + now.up * .22 + fly * .8);
      goal.set((P.x - .5) * c.viewW, (.5 - P.y) * viewH + Math.sin(c.time * 1.1) * .05, .35).lerp(tipW, W);
      const sc = group.scale.x; group.position.copy(goal).addScaledVector(axis, -P.c * sc * (1 - W));
      centre.copy(group.position).addScaledVector(axis, lerp(P.c, 2.6, W) * sc);
      piece.roll = group.rotation.z; // the soft boxes turn with the pen, their reflections stay long
      piece.wallZ = lerp(-.75, -.01, W);
      P3.pose(clamp(P.e, 0, 1), clamp(P.cap, 0, 3), clamp(P.wall, 0, 1));
    },
  };
  return piece;
}

return { build, S, rest, FACE, END };
})();

/* ========== the page: scroll, camera and controls ========== */

const TAU = Math.PI * 2, PI = Math.PI;
const { clamp, lerp } = THREE.MathUtils;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const smooth = t => t * t * (3 - 2 * t), ramp = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1));
// stacked composition: phones and tall narrow windows. The same query switches the layout in style.css
const stacked = matchMedia('(max-width: 1000px) and (max-aspect-ratio: 1/1)'), phone = () => stacked.matches;

/* ---------- renderer: made first, so a browser without 3D keeps the plain page ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: true, alpha: true }); }
catch (e) { document.documentElement.classList.remove('js'); throw e; }
document.documentElement.classList.add('gl');
let ratio = clamp(devicePixelRatio, 1.5, 2), slow = 0; // drawn larger than the screen, so edges stay clean on common monitors
renderer.setPixelRatio(ratio);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;

/* ---------- text ---------- */
$$('[data-split]').forEach(h => {
  h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i)
    .map((l, i) => `<span class="ln"><span style="--d:${150 + i * 90}ms">${l}</span></span>`).join(' '); // the space keeps the lines apart for screen readers
});
const inked = $$('.statement').map(el => {
  el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  return { chapter: el.closest('section'), grid: el.parentElement, words: [...el.children], n: -1 };
});
$$('section, footer').forEach(s => $$('.rv', s).forEach((el, i) => el.style.setProperty('--d', `${i * 80}ms`)));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.2 });
$$('.rv, [data-split]').forEach(el => io.observe(el));

/* ---------- scroll ---------- */
const lenis = new Lenis({ lerp: .09, anchors: true });

/* ---------- scene ---------- */
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
camera.position.set(0, 0, 12);
const viewH = 2 * 12 * Math.tan(THREE.MathUtils.degToRad(15));

const piece = build({ renderer, viewH }), body = piece.group;
scene.environment = piece.env; scene.add(body);

const key = new THREE.DirectionalLight(0xffffff, 1.3);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 11; key.shadow.blurSamples = 20; key.shadow.normalBias = .03; key.shadow.bias = -.0006;
const rim = new THREE.DirectionalLight(0xffffff, 1.4);
scene.add(key, key.target, rim);

// on light grounds the page itself is the wall: it only receives the shadow of the piece
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ depthWrite: false })); wall.receiveShadow = true; wall.renderOrder = -1; scene.add(wall);

/* ---------- scroll choreography: the poses (S) belong to the piece ---------- */
let anchors = [], tops = {}, fit = 1;
function measure() {
  const vh = innerHeight; anchors = []; tops = {};
  fit = phone() ? clamp(vh / innerWidth / 2.1, .8, 1) : clamp(innerWidth / vh / 1.6, .5, 1); // a short phone has less room between the texts
  const max = document.documentElement.scrollHeight - vh;
  // the room the logo leaves above it, for the piece, when the page can scroll no further
  const px = viewH / vh, bar = $('.bar').offsetHeight, room = $('.slot').getBoundingClientRect().top + scrollY - max - bar;
  const end = END && { y: (bar + room * .54) / vh, s: clamp(Math.min(room / END.h, innerWidth * .8 / END.w) * px, .16, 1.2) };
  // phone: the pen writes under the button, no taller (.55 of its scale) than the room between the two
  const copy = $('.hero-copy'), under = ($('.hero-pin').offsetHeight * .88 - copy.offsetTop - copy.offsetHeight) / vh - .02;
  $$('[data-scene]').forEach(el => {
    const id = el.dataset.scene, d = S[id], top = el.offsetTop, run = Math.max(el.offsetHeight - vh, 0);
    tops[id] = { top, run };
    let p = { ...rest };
    const { zoom = 1, ...m } = d.m; // phone: its own place and a scale factor; a pose can add its own as a third item
    d.a.forEach(([t, st, small]) => {
      p = { ...p, ...st };
      const at = phone() ? { ...p, s: p.s * zoom, ...m, ...small } : { ...p }; at.s *= fit;
      if (id === 'hero' && phone()) at.s = clamp(under / .55, .3, at.s);
      if ((id === 'contato' || id === 'duvidas') && t && phone()) at.y -= run / vh; // it scrolls away with the text above and below it
      if (id === 'fim') anchors.push({ y: max, st: { ...at, ...end } });
      else anchors.push({ y: Math.min(top + run * t, max - 1), st: at });
    });
  });
  anchors.sort((p, q) => p.y - q.y); curve();
  tops.max = max;
  renderer.setSize(innerWidth, vh); // in px: ink on the page and the piece must agree
  piece.measure?.(phone());
  camera.aspect = innerWidth / vh; camera.updateProjectionMatrix();
}
// one curve through every pose (monotone cubic): the piece passes a pose without braking on it, and never overshoots a value
function curve() {
  const n = anchors.length, h = anchors.map((p, i) => i < n - 1 ? Math.max(anchors[i + 1].y - p.y, 1) : 1);
  anchors.forEach((p, i) => {
    p.m = {};
    for (const k in p.st) {
      const a = i && (p.st[k] - anchors[i - 1].st[k]) / h[i - 1], b = i < n - 1 && (anchors[i + 1].st[k] - p.st[k]) / h[i];
      const u = 2 * h[i] + (h[i - 1] || 0), v = h[i] + 2 * (h[i - 1] || 0);
      p.m[k] = a * b > 0 ? (u + v) / (u / a + v / b) : 0;
    }
  });
}
function target(y) {
  const i = anchors.findIndex(a => y <= a.y);
  if (i < 1) return anchors[i ? anchors.length - 1 : 0].st;
  const p = anchors[i - 1], q = anchors[i], h = Math.max(q.y - p.y, 1), t = (y - p.y) / h, t2 = t * t, t3 = t2 * t, o = {};
  for (const k in p.st) o[k] = (2 * t3 - 3 * t2 + 1) * p.st[k] + (t3 - 2 * t2 + t) * h * p.m[k] + (3 * t2 - 2 * t3) * q.st[k] + (t3 - t2) * h * q.m[k];
  return o;
}
addEventListener('resize', measure); addEventListener('load', measure); document.fonts.ready.then(measure);
$$('details').forEach(d => d.addEventListener('toggle', measure)); // an open answer makes the page longer
measure();

/* ---------- hand: the piece leans to the pointer, and can be grabbed and turned ---------- */
const ptr = { x: 0, y: 0, tx: 0, ty: 0, seen: false }, spin = { off: 0, v: 0, on: false, px: 0 };
const at = new THREE.Vector3();
const overPiece = e => {
  at.copy(piece.centre || body.position).project(camera);
  const r = body.scale.x * piece.radius / viewH * innerHeight;
  return Math.hypot(e.clientX - (at.x + 1) / 2 * innerWidth, e.clientY - (1 - at.y) / 2 * innerHeight) < r && !e.target.closest('a, button, summary, .bar');
};
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; ptr.seen = true; }
  if (spin.on) { const d = (e.clientX - spin.px) / innerWidth * (phone() ? 7 : 9); spin.px = e.clientX; spin.off += d; spin.v = lerp(spin.v, d * 60, .4); }
  else if (e.pointerType === 'mouse') document.documentElement.classList.toggle('grab', overPiece(e));
});
addEventListener('pointerdown', e => {
  if (!overPiece(e)) return;
  spin.on = true; spin.px = e.clientX; spin.v = 0; document.documentElement.classList.add('grabbing');
});
const drop = () => { spin.on = false; document.documentElement.classList.remove('grabbing'); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

/* ---------- method: a verb takes the page to its step ---------- */
const steps = $$('.steps li'), pages = $$('.page'), rows = $$('.rows li'), asks = $$('.qs details');
const STEP_AT = [.2, .5, .78, .98];
steps.forEach((li, i) => $('button', li).addEventListener('click', () => lenis.scrollTo(tops.metodo.top + tops.metodo.run * STEP_AT[i])));

/* ---------- contact: the need chosen brings its part forward and writes the message ---------- */
const NEEDS = [
  ['Comece pelo diagnóstico: oferta, público, processos e prioridades. A consultoria ajuda a organizar esse olhar.', 'Olá! Hoje minha empresa precisa de mais direção estratégica. Quero conversar com o Grupo França.'],
  ['Revise o posicionamento, a mensagem e os canais. Marketing e comercial precisam concordar sobre quais oportunidades fazem sentido.', 'Olá! Hoje minha empresa precisa de mais oportunidades. Quero conversar com o Grupo França.'],
  ['Olhe para as etapas do funil, o uso do CRM e a rotina de acompanhamento. É isso que leva cada contato ao próximo passo da venda.', 'Olá! Hoje minha empresa precisa de mais organização comercial. Quero conversar com o Grupo França.'],
];
let need = 0; const face = { ...FACE[0] }, answer = $('.answer'), go = $('.go');
const message = () => { go.href = `https://wa.me/5581992781701?text=${encodeURIComponent(NEEDS[need][1])}`; };
message();
$$('[data-need]').forEach(b => b.addEventListener('click', () => {
  if (need === +b.dataset.need) return;
  need = +b.dataset.need; message();
  $$('[data-need]').forEach(o => o.setAttribute('aria-pressed', o === b));
  answer.classList.add('swap'); setTimeout(() => { answer.textContent = NEEDS[need][0]; answer.classList.remove('swap'); }, 200);
}));

/* ---------- frame ---------- */
const hero = $('.hero'), wipe = $('.wipe'), slotImg = $('.slot img');
const start = target(scrollY), cur = { ...start, s: start.s * .55, ry: start.ry + 2.6, w: 0 }, look = { x: 0, y: 0 };
let last = performance.now(), prevY = scrollY, vel = 0, boot = 0, read = null;

function page(y, vh) {
  const h = clamp((y - tops.hero.top) / (tops.hero.run || 1), 0, 1);
  hero.style.setProperty('--p', h.toFixed(4)); hero.classList.toggle('gone', h > .5);
  for (const o of inked) {
    const s = tops[o.chapter.dataset.scene];
    o.grid.style.opacity = (1 - clamp((y - s.top - s.run) / (vh * .3), 0, 1)).toFixed(3);
    const n = Math.round(clamp((y - s.top + vh * .45) / (vh * .45 + s.run * .55), 0, 1) * o.words.length);
    if (n !== o.n) { o.words.forEach((w, i) => w.classList.toggle('on', i < n)); o.n = n; }
  }
  const f = clamp((y - tops.frentes.top) / tops.frentes.run, 0, 1);
  const pg = f < .15 ? 0 : f < .43 ? 1 : f < .69 ? 2 : 3, gap = (f > .13 && f < .17) || (f > .41 && f < .46) || (f > .67 && f < .7);
  pages.forEach((p, i) => { p.classList.toggle('on', i === pg && !gap); p.classList.toggle('past', i < pg); });
  wipe.style.setProperty('--w', ramp(f, .40, .5).toFixed(4)); wipe.closest('section').classList.toggle('dark', f > .5);
  const m = clamp((y - tops.metodo.top) / tops.metodo.run, 0, 1), st = m < .26 ? 0 : m < .55 ? 1 : m < .82 ? 2 : 3;
  steps.forEach((l, i) => l.classList.toggle('on', i === st));
  // the row nearest the middle of the window is the one being read
  let best = 1e9, row = 0;
  rows.forEach((r, i) => { const b = r.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - vh * .5); if (d < best) { best = d; row = i; } });
  rows.forEach((r, i) => r.classList.toggle('on', i === row));
  const inFaq = y > tops.duvidas.top - vh * .5;
  read = inFaq ? asks.find(d => d.matches(':hover, :focus-within')) || asks.findLast(d => d.open) || asks[0] : y > tops.quem.top - vh * .6 ? rows[row] : y > tops.metodo.top ? $('button', steps[st]) : null;
  slotImg.style.setProperty('--p', ramp(y, tops.max - vh * .45, tops.max - 2).toFixed(3));
}

function frame(now) {
  const gapMs = now - last, dt = Math.min(gapMs / 1000, .05), time = now / 1000; last = now;
  lenis.raf(now);
  const y = lenis.animatedScroll, vh = innerHeight, t = target(y), ease = 1 - Math.exp(-dt * 6.5);
  for (const k in t) cur[k] += (t[k] - cur[k]) * ease;
  page(y, vh);

  vel += (clamp((y - prevY) / Math.max(dt, .008) / vh, -4, 4) - vel) * (1 - Math.exp(-dt * 8)); prevY = y;
  ptr.x += (ptr.tx - ptr.x) * ease; ptr.y += (ptr.ty - ptr.y) * ease;
  boot = Math.min(boot + dt / 1.6, 1); const lit = smooth(boot);
  if (!spin.on) {
    spin.off += spin.v * dt; spin.v *= Math.exp(-dt * 2.2);
    const home = Math.round(spin.off / TAU) * TAU;
    if (Math.abs(spin.v) < 1.2) spin.off += (home - spin.off) * (1 - Math.exp(-dt * 2.4));
  }

  const viewW = viewH * camera.aspect;
  const w = ramp(y, tops.max - vh * .8, tops.max - vh * .02); // 0..1: the page reaches the logo
  const calm = 1 - w * .4, inContact = ramp(y, tops.contato.top - vh * .5, tops.contato.top) * (1 - w);
  for (const k in face) face[k] += (FACE[need][k] - face[k]) * (1 - Math.exp(-dt * 4));
  const P = { ...cur }; for (const k in face) P[k] += face[k] * inContact;
  const px = (P.x - .5) * viewW, py = (.5 - P.y) * viewH + Math.sin(time * 1.1) * .04;

  /* turn to the line being read */
  let lx = 0, ly = 0;
  if (read && cur.aim > .01) {
    const b = read.getBoundingClientRect(), side = b.left > cur.x * innerWidth ? 1 : -1;
    lx = side * .28; ly = clamp(((b.top + Math.min(b.height, vh * .5) / 2) / vh - cur.y) * .9, -.32, .3);
  }
  look.x += (lx * cur.aim - look.x) * ease; look.y += (ly * cur.aim - look.y) * ease;

  body.position.set(px, py, 0); body.scale.setScalar(Math.max(P.s, .01));
  body.rotation.set(
    P.rx + look.y + ptr.y * .2 * calm + vel * .03 + Math.sin(time * 1.3) * .13 * P.lost,
    P.ry + look.x + spin.off + ptr.x * .4 * calm,
    P.rz + Math.cos(time * 1.05) * .13 * P.lost + vel * .02);
  piece.update(P, { y, vh, tops, dt, time, lit, vel, ptr, look, need, phone: phone(), viewW, inContact, asks, rows: rows.findIndex(r => r.classList.contains('on')) });

  /* light */
  const la = cur.la + ptr.x * .8;
  const mid = piece.centre || body.position; // the light stays on the piece wherever it goes
  key.position.set(mid.x - 4 * Math.cos(la) + 6 * Math.sin(la), mid.y + 6 - ptr.y * 3, 6 * Math.cos(la) + 4 * Math.sin(la));
  key.target.position.set(mid.x, mid.y, 0); rim.position.set(5, 1, -4);
  const sc = key.shadow.camera, half = piece.reach * Math.max(P.s, .4);
  if (Math.abs(sc.right - half) > .05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 30 }); sc.updateProjectionMatrix(); }
  key.intensity = 1.3 * lit; rim.intensity = .7 * (.35 + .65 * lit); scene.environmentIntensity = piece.envIntensity * (.12 + .88 * lit);
  wall.material.opacity = .2 * clamp(cur.wall, 0, 1) * lit; wall.visible = cur.wall > .02; wall.position.z = piece.wallZ;

  if (piece.roll != null) scene.environmentRotation.z = piece.roll;

  // a computer that cannot keep up gets fewer pixels instead of fewer frames
  if (boot < 1) slow = 0; else if (gapMs > 20 && gapMs < 80) slow++; else if (slow) slow--;
  if (slow > 60 && ratio > 1) { renderer.setPixelRatio(ratio = Math.max(ratio * .85, 1)); slow = 0; } // never under one: the pen would look rough
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

})().catch(e => { document.documentElement.classList.remove('js'); throw e; }); // without the 3D, the page still reads
