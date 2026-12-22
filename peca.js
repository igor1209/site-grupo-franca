import * as THREE from 'three';
import { TAU, lathe, materials, logoPrint } from './materiais.js';

// The piece is a fountain pen. It really writes: every scene has a drawing on the page (SVG, under the 3D),
// and the tip of the pen is always at the end of the line. It comes apart in three, one for each front:
// nib (consultoria), ink (marketing), barrel (comercial).
const { clamp, lerp } = THREE.MathUtils, PI = Math.PI;
const smooth = t => t * t * (3 - 2 * t), ramp = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1));

/* ---------- poses ---------- */
// x,y: position in viewport fractions; s: scale; rx: lean to the reader, ry: turn on its own axis, rz: roll
// w: writing, the tip follows the line; c: the point of the pen that sits at x,y; e: parts apart
// cap: 0 on the nib, 1 beside, 2 on the back, 3 away; wall: shadow on the page; la: key light
export const rest = { x: .5, y: .5, s: 1, rx: .35, ry: 0, rz: -.72, w: 0, c: 3, e: 0, cap: 2, lost: 0, aim: 0, wall: 0, la: 0 };
export const S = {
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
  contato: { m: { x: .66, y: .43, s: .42 }, a: [
    [0, { x: .8, y: .52, s: .92, rx: .4, rz: -.62, ry: -.1, w: 1, cap: 1 }],
    [1, {}]] },
  fim: { m: { s: .4 }, a: [[0, { x: .5, y: .35, s: .56, rx: .4, rz: -.62, ry: -.15, w: 1, cap: 2 }]] },
};
export const FACE = [{ ry: 0 }, { ry: .25 }, { ry: -.25 }];
export const END = null;

/* ---------- the pen, tip at the origin, body along +y ---------- */
function nibMap() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 512, 1024);
  g.strokeStyle = '#6d6d6d'; g.lineWidth = 7; g.beginPath(); g.moveTo(70, 0); g.lineTo(70, 470); g.quadraticCurveTo(95, 700, 215, 850); g.moveTo(442, 0); g.lineTo(442, 470); g.quadraticCurveTo(417, 700, 297, 850); g.stroke();
  g.fillStyle = '#050505'; g.beginPath(); g.ellipse(256, 480, 44, 26, 0, 0, TAU); g.fill(); g.fillRect(250, 480, 12, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function nibGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 28, 72), p = g.attributes.position, R = .215;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + .5;
    const w = v < .56 ? .012 + .22 * Math.sin(v / .56 * PI / 2) ** 1.25 : lerp(.232, .2, smooth((v - .56) / .44));
    const a = u * w / R, rise = Math.sin(Math.min(v / .75, 1) * PI / 2) * .2;
    p.setXYZ(i, Math.sin(a) * R, v * 1.12, (Math.cos(a) - 1) * R + rise);
  }
  g.computeVertexNormals(); return g;
}
function pen(renderer) {
  const M = materials(renderer), { black, white, steel } = M;
  black.roughness = .34; black.clearcoat = .7; black.clearcoatRoughness = .16;
  const group = new THREE.Group(); group.rotation.order = 'XZY';
  const part = () => { const g = new THREE.Group(); group.add(g); return g; };
  const add = (to, geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

  const front = part();
  add(front, nibGeometry(), new THREE.MeshStandardMaterial({ map: nibMap(), metalness: 1, roughness: .26, side: THREE.DoubleSide }));
  const ball = add(front, new THREE.SphereGeometry(.018, 16, 12), steel); ball.position.y = .012;
  const feed = add(front, lathe([[0, .1], [.03, .12], [.12, .5], [.16, 1.0]]), black); feed.scale.z = .8; feed.position.z = -.02;
  add(front, lathe([[.17, .9], [.222, .9], [.232, .92], [.232, .985], [.22, 1.0]]), steel);
  add(front, lathe([[.22, 1.0], [.236, 1.03], [.243, 1.2], [.255, 1.5], [.282, 1.72], [.286, 1.78], [.2, 1.78]]), black);
  // the thread the barrel screws on
  add(front, lathe([[.235, 1.78], ...Array.from({ length: 13 }, (_, i) => [i % 2 ? .25 : .232, 1.8 + i * .018]), [.225, 2.03], [.12, 2.04]]), steel);

  const well = part();
  add(well, lathe([[.1, 1.95], [.205, 1.95], [.21, 1.97], [.21, 2.12], [.2, 2.14]]), steel);
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: .25, clearcoat: 1, clearcoatRoughness: .05 });
  add(well, lathe([[0, 2.13], [.165, 2.13], [.165, 3.0], [.15, 3.02], [0, 3.02]]), ink);
  add(well, lathe([[.0, 3.03], [.168, 3.03], [.168, 3.1], [.05, 3.11], [.045, 3.4]]), black);
  const glass = add(well, lathe([[.198, 2.13], [.198, 3.34]]), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .16, roughness: .04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); glass.castShadow = false; glass.renderOrder = 2;
  add(well, lathe([[.2, 3.33], [.212, 3.34], [.212, 3.62], [.18, 3.65], [.09, 3.65], [.09, 3.86], [0, 3.87]]), steel);

  const back = part();
  add(back, lathe([[.24, 1.8], [.29, 1.785], [.318, 1.795], [.322, 1.82], [.322, 1.885], [.31, 1.905]]), steel);
  add(back, lathe([[.31, 1.905], [.326, 1.96], [.343, 2.4], [.346, 3.0], [.334, 3.7], [.306, 4.2], [.27, 4.55], [.235, 4.7], [.16, 4.775], [.07, 4.8], [0, 4.803]]), black);
  const w = 1.8, arc = w / .347 / 3.542, lb = new THREE.CylinderGeometry(.3465, .3475, w, 40, 1, true, -arc / 2, arc), q = lb.attributes.uv;
  for (let i = 0; i < q.count; i++) { const u = q.getX(i); q.setX(i, q.getY(i)); q.setY(i, 1 - u); }
  const print = add(back, lb, logoPrint()); print.position.y = 2.95; print.castShadow = false;

  // cap: its mouth at the origin, closed end along +y
  const cap = part();
  add(cap, lathe([[.352, .0], [.388, .004], [.394, .02], [.394, .15], [.388, .166], [.372, .17]]), steel);
  add(cap, lathe([[.372, .17], [.38, .6], [.374, 1.2], [.35, 1.62], [.31, 1.84], [.25, 1.95]]), white);
  add(cap, lathe([[.25, 1.95], [.262, 1.96], [.262, 2.0], [.24, 2.02], [.17, 2.05], [0, 2.06]]), steel);
  const cl = new THREE.Shape(); cl.moveTo(-.045, .06); cl.quadraticCurveTo(0, -.03, .045, .06); cl.lineTo(.062, 1.38); cl.lineTo(-.062, 1.38); cl.closePath();
  add(cap, new THREE.ExtrudeGeometry(cl, { depth: .03, bevelSize: .014, bevelThickness: .014, bevelSegments: 3 }), steel).position.set(0, .44, .425);
  const root = add(cap, new THREE.BoxGeometry(.12, .09, .16), steel); root.position.set(0, 1.79, .37);

  // where the cap is: x, y, z, turn
  const CAP = [[0, 1.79, 0, PI], [.95, .95, -.45, .32], [0, 3.93, 0, 0], [0, 15, 0, 0]];
  const VIA = [[.6, -3, .5, PI * .9], [1.6, 6.6, .3, -.3], null]; // it goes around the pen, not through it
  const v = new THREE.Vector4(), a = new THREE.Vector4(), b = new THREE.Vector4(), m = new THREE.Vector4();
  return {
    group, ...M,
    pose(e, c, light) {
      const i = Math.min(Math.floor(c), 2), t = smooth(clamp(c - i, 0, 1));
      a.fromArray(CAP[i]); b.fromArray(CAP[i + 1]);
      if (VIA[i]) v.copy(a.multiplyScalar((1 - t) ** 2)).add(m.fromArray(VIA[i]).multiplyScalar(2 * t * (1 - t))).add(b.multiplyScalar(t * t));
      else v.lerpVectors(a, b, t * t);
      back.position.y = e * 3.3; well.position.y = e * .95; well.visible = e > .01;
      cap.position.set(v.x, v.y + (c > 1 ? back.position.y : 0), v.z); cap.rotation.set(0, c < 1 ? (1 - t) * PI : 0, v.w);
      ink.color.setScalar(lerp(.85, .006, light));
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
      if (ph) return [line([[.04 * w, .60 * h], [.2 * w, .585 * h], [.34 * w, .60 * h], [.36 * w, .65 * h], [.2 * w, .69 * h], [.1 * w, .74 * h], [.2 * w, .80 * h], [.36 * w, .84 * h]], 160)];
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
export function build({ renderer, viewH }) {
  const P3 = pen(renderer), { group } = P3, I = inks(), all = Object.values(I).flat();
  const ORDER = Object.keys(S), axis = new THREE.Vector3(), goal = new THREE.Vector3(), tipW = new THREE.Vector3(), centre = new THREE.Vector3();
  const now = { x: 0, y: 0, up: 0 }, off = { x: 0, y: 0 }, last = { x: 0, y: 0 }, slow = { x: 0, y: 0 };
  let active = null, spot = null, roll = 0, rests = 0, aside = 0;
  const piece = {
    group, centre, env: P3.env, envIntensity: .8, radius: 1.6, reach: 5.2, wallZ: -.6,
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
      if (next && next !== active || ask !== spot) { if (next) active = next; spot = ask; place(); off.x = last.x - now.x; off.y = last.y - now.y; }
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
      piece.wallZ = lerp(-.75, -.01, W);
      P3.pose(clamp(P.e, 0, 1), clamp(P.cap, 0, 3), clamp(P.wall, 0, 1));
    },
  };
  return piece;
}
