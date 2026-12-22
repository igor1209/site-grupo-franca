import * as THREE from 'three';
import Lenis from 'lenis';
import { buildPiece, smallArrow, ARROW, LOGO, PIVOT } from './peca.js?v=3';

const TAU = Math.PI * 2, PI = Math.PI;
const { clamp, lerp } = THREE.MathUtils;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const smooth = t => t * t * (3 - 2 * t), ramp = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1));
const near = a => ((a + PI) % TAU + TAU) % TAU - PI; // the short way round
// stacked composition: phones and tall narrow windows. The same query switches the layout in style.css
const stacked = matchMedia('(max-width: 1000px) and (max-aspect-ratio: 1/1)'), phone = () => stacked.matches;

/* ---------- renderer: made first, so a browser without 3D keeps the plain page ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: true, alpha: true }); }
catch (e) { document.documentElement.classList.remove('js'); throw e; }
document.documentElement.classList.add('gl');
let ratio = Math.min(devicePixelRatio, 2), slow = 0;
renderer.setPixelRatio(ratio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
scene.fog = new THREE.Fog(0x0b0b0b, 16, 46); // only the road uses it
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
camera.position.set(0, 0, 12);
const viewH = 2 * 12 * Math.tan(THREE.MathUtils.degToRad(15));

const piece = buildPiece(renderer), arrow = piece.arrow.group;
for (const m of Object.values(piece.materials)) m.fog = false;
scene.environment = piece.env;
scene.add(arrow);
const word = new THREE.Group(); piece.letters.forEach(l => word.add(l.group)); word.visible = false; scene.add(word);

const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = .03; key.shadow.bias = -.0006;
const rim = new THREE.DirectionalLight(0xffffff, 1.4);
scene.add(key, key.target, rim);

// on light grounds the page itself is the wall: each arrow has its own blurred shadow lying on it
const shade = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.filter = 'blur(13px)'; g.beginPath(); ARROW.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](128 + (x - PIVOT[0]) * .75, 128 + (y - PIVOT[1]) * .75)); g.fill();
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, fog: false });
})();
const shadeGeo = new THREE.PlaneGeometry(256 / 75, 256 / 75), wallZ = -1.5; // same scale as the piece
const shadow = new THREE.Mesh(shadeGeo, shade); shadow.renderOrder = -1; scene.add(shadow);

/* small arrows: a field of needles in the second chapter, the marks of a road in the method */
const rnd = (a, b) => a + Math.random() * (b - a);
const smallGeo = smallArrow();
const swarm = (n, face) => {
  const m = new THREE.InstancedMesh(smallGeo, [face, piece.materials.cork.clone()], n);
  m.frustumCulled = false; scene.add(m); return m;
};
const COLS = phone() ? 6 : 11, ROWS = phone() ? 7 : 9, NF = COLS * ROWS;
const fieldFace = piece.materials.black.clone();
const field = swarm(NF, fieldFace);
const needles = Array.from({ length: NF }, (_, i) => ({ u: (i % COLS + .5 + rnd(-.32, .32)) / COLS, v: ((i / COLS | 0) + .5 + rnd(-.32, .32)) / ROWS,
  z: rnd(-1.1, .9), s: rnd(.13, .24), a: rnd(-PI, PI), w: rnd(-.5, .5), rx: rnd(-.9, .9), ry: rnd(-1, 1), late: rnd(0, .5), go: 0, now: rnd(-PI, PI) }));
const shades = new THREE.InstancedMesh(shadeGeo, shade, NF); shades.frustumCulled = false; shades.renderOrder = -1; scene.add(shades);
const LANES = 3, DEEP = 24, STEP = 2.3, NR = LANES * DEEP;
const roadFace = piece.materials.white.clone(); roadFace.fog = true;
const road = swarm(NR, roadFace); road.material[1].fog = true;
const marks = Array.from({ length: NR }, () => ({ a: rnd(-PI, PI), x: rnd(-.7, 1.9), y: rnd(0, 1.25), z: rnd(-1, 1), rx: rnd(-1.2, 1.2), ry: rnd(-1.2, 1.2), w: rnd(-.5, .5), late: rnd(0, .35) }));
const lane = new THREE.Group(); scene.add(lane); lane.add(road);
const dummy = new THREE.Object3D(); dummy.rotation.order = 'XZY';

/* ---------- scroll choreography ---------- */
// x,y: position in viewport fractions; s: scale; rx: tilt; rz: where it points; ry: roll around its own axis (0 black face, PI white face)
// e: gap between the layers; f0..f2: layer lifted out; aim: how much it obeys the pointer or the line being read; lost: a needle still searching
// field/al: small arrows and how aligned they are; road/ord/run/up: the road, its order, speed and climb; wall: shadow on the page; la: key light
const rest = { x: .5, y: .5, s: 1, rx: 0, ry: 0, rz: 0, e: 0, f0: 0, f1: 0, f2: 0, aim: 0, lost: 0, field: 0, al: 0, road: 0, ord: 0, run: 0, up: 0, wall: 0, la: 0 };
const NE = -.5; // the common direction: up and to the right
const S = {
  hero: { m: { x: .56, y: .74, s: .95 }, a: [
    [0, { x: .745, y: .53, s: 1.42, rx: -.62, ry: .1, rz: NE, aim: 1 }],
    [1, { x: .70, y: .5, s: .8, rx: -.1, ry: .25, aim: 0, field: .5 }]] },
  atencao: { m: { x: .52, y: .47, s: .5 }, a: [
    [0, { x: .74, y: .5, s: .8, rx: 0, ry: .12, rz: NE, field: 1, al: 0, wall: 1 }],
    [.25, {}],
    [.85, { al: 1 }],
    [1, {}]] },
  frentes: { m: { x: .5, y: .42, s: .85 }, a: [
    [0, { x: .72, y: .52, s: 1.4, rx: .08, ry: .5, rz: -.2, field: 0, al: 1, wall: 1 }],
    [.12, { ry: .6, rz: 0 }],
    [.23, { ry: .66, e: .62, f0: 1, s: 1.2, rx: .16, y: .56 }],
    [.40, { ry: .8 }],
    [.50, { ry: 1.0, f0: 0, f1: 1, wall: 0 }],
    [.65, { ry: 1.16 }],
    [.74, { ry: 2.36, f1: 0, f2: 1 }],
    [.88, { ry: 2.5 }],
    [.97, { ry: PI - .3, f2: 0, e: 0, y: .5 }],
    [1, {}]] },
  metodo: { m: { x: .55, y: .33, s: .5 }, a: [
    [0, { x: .72, y: .46, s: .8, rx: -.95, ry: PI, rz: 0, lost: 1, road: 1, ord: 0, la: .2 }],
    [.2, {}],
    [.4, { lost: 0, ord: 1, run: .25 }],
    [.52, {}],
    [.68, { run: 1, y: .44 }],
    [.78, {}],
    [.95, { up: 1, y: .36, rx: -.5, run: 1.2 }],
    [1, {}]] },
  quem: { m: { x: .87, y: .55, s: .42 }, a: [
    [0, { x: .27, y: .66, s: 1.0, rx: 0, ry: TAU + .15, rz: -PI / 2, road: 0, up: 1, aim: 1, wall: 1, la: 0 }],
    [1, {}]] },
  sobre: { m: { x: .6, y: .45, s: 1.0 }, a: [
    [0, { x: .78, y: .78, s: 3.0, rx: .5, ry: TAU + .95, rz: .12, aim: 0, wall: 0, la: .5 }],
    [1, { x: .74, y: .66, rx: .62, ry: TAU + .55, rz: -.06, la: -.1 }]] },
  duvidas: { m: { x: .84, y: .16, s: .3 }, a: [
    [0, { x: .19, y: .68, s: .8, rx: 0, ry: 2 * TAU + .12, rz: -PI / 2, aim: 1, wall: 1, la: 0 }],
    [1, {}]] },
  contato: { m: { x: .5, y: .425, s: .55 }, a: [
    [0, { x: .74, y: .5, s: 1.4, rx: .16, ry: 2 * TAU + PI - .8, rz: 0, aim: 0, e: .5, wall: 0, y: .54 }],
    [1, { ry: 2 * TAU + PI - .6 }]] },
  fim: { m: {}, a: [[0, { x: .8, y: .5, s: 1, rx: 0, ry: 2 * TAU + PI, rz: 0, e: 0, la: .3 }]] },
};
let anchors = [], tops = {}, fit = 1, slot = { x: 0, y: 0, k: 1 };
function measure() {
  const vh = innerHeight; anchors = []; tops = {};
  fit = phone() ? 1 : clamp(innerWidth / vh / 1.6, .5, 1);
  const max = document.documentElement.scrollHeight - vh;
  $$('[data-scene]').forEach(el => {
    const id = el.dataset.scene, d = S[id], top = el.offsetTop, run = Math.max(el.offsetHeight - vh, 0);
    tops[id] = { top, run };
    let p = { ...rest };
    d.a.forEach(([t, st]) => {
      p = { ...p, ...st };
      const at = { ...p, ...(phone() ? d.m : 0) }; at.s *= fit;
      if (id === 'contato' && t && phone()) at.y -= run / vh; // it scrolls away with the text above and below it
      if (id === 'fim') anchors.push({ y: max, st: at });
      else anchors.push({ y: Math.min(top + run * t, max - 1), st: at });
    });
  });
  anchors.sort((p, q) => p.y - q.y); curve();
  tops.max = max;
  // where the wordmark stands when the page can scroll no further
  const r = $('.slot').getBoundingClientRect(), px = viewH / vh;
  const sy = r.top + scrollY - max;
  slot = { k: r.width / LOGO.w * 100 * px, x: (r.left + r.width * PIVOT[0] / LOGO.w - innerWidth / 2) * px, y: (vh / 2 - sy - r.height * PIVOT[1] / LOGO.h) * px };
  renderer.setSize(innerWidth, vh, false);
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

/* ---------- hand: the needle follows the pointer, and the piece can be grabbed and rolled ---------- */
const ptr = { x: 0, y: 0, tx: 0, ty: 0, seen: false }, spin = { off: 0, v: 0, on: false, px: 0 };
const at = new THREE.Vector3();
const overPiece = e => {
  at.copy(arrow.position).project(camera);
  const r = arrow.scale.x * 1.1 / viewH * innerHeight;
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
const STEP_AT = [.1, .42, .68, .95];
steps.forEach((li, i) => $('button', li).addEventListener('click', () => lenis.scrollTo(tops.metodo.top + tops.metodo.run * STEP_AT[i])));

/* ---------- contact: the need chosen lifts its layer and writes the message ---------- */
const NEEDS = [
  ['Comece pelo diagnóstico: oferta, público, processos e prioridades. A consultoria ajuda a organizar esse olhar.', 'Olá! Hoje minha empresa precisa de mais direção estratégica. Quero conversar com o Grupo França.'],
  ['Revise o posicionamento, a mensagem e os canais. Marketing e comercial precisam concordar sobre quais oportunidades fazem sentido.', 'Olá! Hoje minha empresa precisa de mais oportunidades. Quero conversar com o Grupo França.'],
  ['Olhe para as etapas do funil, o uso do CRM e a rotina de acompanhamento. É isso que leva cada contato ao próximo passo da venda.', 'Olá! Hoje minha empresa precisa de mais organização comercial. Quero conversar com o Grupo França.'],
];
const FACE = [-1.62, -1.3, 0]; // roll that brings each layer to the reader
let need = 0, face = FACE[0]; const lift = [0, 0, 0], answer = $('.answer'), go = $('.go');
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
const start = target(scrollY), cur = { ...start, s: start.s * .6 };
const needle = { a: start.rz - 5.2, v: 9 }; // it arrives spinning and settles like a compass
let last = performance.now(), prevY = scrollY, vel = 0, boot = 0, kick = 0, kickV = 0, wasGap = 0, travel = 0, read = null;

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
  read = inFaq ? asks.find(d => d.matches(':hover, :focus-within')) || asks.findLast(d => d.open) || asks[0] : y > tops.quem.top - vh * .6 ? rows[row] : null;
  slotImg.style.setProperty('--p', ramp(y, tops.max - vh * .07, tops.max - 2).toFixed(3));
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
  // the layers closing knock the piece, once
  if (wasGap > .05 && cur.e <= .05) kickV = 1.6;
  kickV += (-kick * 260 - kickV * 13) * dt; kick += kickV * dt; wasGap = cur.e;

  const viewW = viewH * camera.aspect;
  const w = ramp(y, tops.max - vh * .8, tops.max - vh * .02); // 0..1: the arrow goes to its place in the name
  const px = lerp((cur.x - .5) * viewW, slot.x, w), py = lerp((.5 - cur.y) * viewH + Math.sin(time * 1.1) * .045 * (1 - w) + kick * .4, slot.y, w);
  arrow.position.set(px, py, Math.sin(w * PI) * 1.6);
  arrow.scale.setScalar(lerp(cur.s, slot.k, w));

  /* where to point */
  let goal = cur.rz + Math.sin(time * .9) * 1.15 * cur.lost + Math.sin(time * .37) * .7 * cur.lost;
  if (cur.aim > .01) {
    let tx, ty;
    if (read) { const b = read.getBoundingClientRect(); tx = (b.left / innerWidth - .5) * viewW + (phone() ? 0 : .4); ty = (.5 - (b.top + Math.min(b.height, vh * .5) / 2) / vh) * viewH; }
    else if (ptr.seen) { tx = ptr.x * viewW; ty = -ptr.y * viewH; }
    if (tx !== undefined && Math.hypot(tx - px, ty - py) > .35) goal += near(Math.atan2(ty - py, tx - px) - PI / 2 - goal) * clamp(cur.aim, 0, 1);
    else if (!read) goal += Math.sin(time * .7) * .28 * cur.aim;
  }
  goal *= 1 - w;
  needle.v += (near(goal - needle.a) * 38 - needle.v * 5.4) * dt; needle.a += needle.v * dt;

  const calm = 1 - w * .55;
  const inContact = ramp(y, tops.contato.top - vh * .5, tops.contato.top) * (1 - w);
  face += (FACE[need] - face) * (1 - Math.exp(-dt * 4));
  arrow.rotation.set(cur.rx * (1 - w) + ptr.y * .2 * calm + vel * .03 * (1 - w), cur.ry + face * inContact + spin.off + ptr.x * .35 * calm, needle.a);
  for (let i = 0; i < 3; i++) lift[i] += ((i === need) * inContact - lift[i]) * ease;
  piece.arrow.pose(Math.max(cur.e, 0) + Math.max(-kick, 0) * .1, [cur.f0 + lift[0], cur.f1 + lift[1], cur.f2 + lift[2]]);

  /* the name */
  const wy = clamp((y - (tops.max - vh * .85)) / (vh * .83), 0, 1);
  word.visible = wy > .01;
  if (word.visible) piece.letters.forEach((l, i) => {
    const k = ramp(wy, .08 + i * .1, .5 + i * .1), u = 1 - k;
    l.group.position.set(slot.x + l.x * slot.k, slot.y - u * viewH * .9, u * -2.5);
    l.group.rotation.set(-u * 1.7 + ptr.y * .2 * calm, PI + u * 1.3 + ptr.x * .35 * calm, u * .3);
    l.group.scale.setScalar(slot.k);
  });

  /* the field: every needle on its own, then a wave of agreement spreads from the piece */
  const fi = clamp(cur.field, 0, 1), al = clamp(cur.al, 0, 1);
  field.visible = fi > .01; shades.visible = field.visible && cur.wall > .02;
  if (field.visible) {
    const ph = phone(), x0 = ph ? -.05 : .47, x1 = 1.08, y0 = ph ? .28 : .06, y1 = ph ? .68 : 1.08;
    for (let i = 0; i < NF; i++) {
      const b = needles[i], far = 1 - b.z / 12;
      const u = ((b.u + b.go * .7) % 1 + 1) % 1, v = ((b.v - b.go) % 1 + 1) % 1;
      const X = (x0 + u * (x1 - x0) - .5) * viewW * far, Y = (.5 - y0 - v * (y1 - y0)) * viewH * far;
      const dx = X - px, dy = Y - py, d = Math.hypot(dx, dy) || 1;
      const k = smooth(clamp(al * 1.7 - d / (ph ? 6 : 9) - b.late * .25, 0, 1));
      b.go += dt * .035 * k;
      let a = b.a + Math.sin(time * b.w + b.a) * .9 * (1 - k); a += near(needle.a - a) * k;
      // a needle close to the pointer looks at it
      if (ptr.seen) { const qx = ptr.x * viewW * far - X, qy = -ptr.y * viewH * far - Y, q = Math.exp(-(qx * qx + qy * qy) * .55); a += near(Math.atan2(qy, qx) - PI / 2 - a) * q; }
      b.now += near(a - b.now) * (1 - Math.exp(-dt * 7));
      // they leave room for the piece, and fade at the border of the field
      const push = Math.max(0, cur.s * 1.75 - d), edge = Math.min(ramp(u, 0, .08), 1 - ramp(u, .94, 1), ramp(v, 0, .07), 1 - ramp(v, .93, 1));
      dummy.position.set(X + dx / d * push * .8, Y + dy / d * push * .8, b.z);
      dummy.rotation.set(b.rx * (1 - k), b.ry * (1 - k), b.now);
      dummy.scale.setScalar(b.s * (ph ? .72 : 1) * edge * smooth(clamp((fi - b.late * .6) / .6, 0, 1)) + 1e-4);
      dummy.updateMatrix(); field.setMatrixAt(i, dummy.matrix);
      const lift = b.z - wallZ; dummy.position.x += lift * .16; dummy.position.y -= lift * .3; dummy.position.z = wallZ;
      dummy.rotation.set(0, 0, b.now); dummy.updateMatrix(); shades.setMatrixAt(i, dummy.matrix);
    }
    field.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = true;
  }

  /* the road */
  const ro = clamp(cur.road, 0, 1);
  lane.visible = ro > .01;
  if (lane.visible) {
    travel += dt * cur.run * 3.2 + Math.max(vel, 0) * dt * 1.5 * cur.ord;
    const side = (cur.x - .5) * viewW; // the road runs away right under the piece
    lane.position.set(side, phone() ? -.1 : -1.75, 0); lane.rotation.set(.06 + cur.up * (phone() ? .1 : .2), -Math.atan(side / 12), 0);
    const L = DEEP * STEP, W = phone() ? 1.15 : 1.9;
    for (let i = 0; i < NR; i++) {
      const b = marks[i], z = 8 - (((i / LANES | 0) * STEP - travel) % L + L) % L, deep = (8 - z) / L;
      const o = smooth(clamp(cur.ord * 1.5 - deep * .35 - b.late, 0, 1)), u = 1 - o;
      // on a phone the verbs sit below the road: marks go out before they reach them
      const keep = phone() ? ramp((lane.position.y - z * Math.sin(lane.rotation.x)) / ((12 - z) * .268), -.16, -.03) : 1;
      dummy.position.set((i % LANES - 1) * W + b.x * u, b.y * u + Math.sin(time + b.a) * .08 * u, z + b.z * u);
      dummy.rotation.set(-PI / 2 + b.rx * u, b.ry * u, near(b.a + time * b.w) * u);
      dummy.scale.setScalar((phone() ? .3 : .38) * ro * ramp(deep, .02, .09) * keep + 1e-4);
      dummy.updateMatrix(); road.setMatrixAt(i, dummy.matrix);
    }
    road.instanceMatrix.needsUpdate = true;
  }

  /* light */
  const la = cur.la + ptr.x * .8;
  key.position.set(px - 4 * Math.cos(la) + 6 * Math.sin(la), py + 6 - ptr.y * 3, 6 * Math.cos(la) + 4 * Math.sin(la));
  key.target.position.set(px, py, 0); rim.position.set(5, 1, -4);
  const sc = key.shadow.camera, half = word.visible ? viewW * .7 : 2.6 * Math.max(cur.s, .8);
  if (Math.abs(sc.right - half) > .05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 30 }); sc.updateProjectionMatrix(); }
  key.intensity = 2.4 * lit; rim.intensity = 1.4 * (.35 + .65 * lit); scene.environmentIntensity = piece.envIntensity * (.12 + .88 * lit);
  shade.opacity = .34 * clamp(cur.wall, 0, 1); shadow.visible = cur.wall > .02;
  shadow.position.set(px + .3 - ptr.x * .5, py - .62, wallZ); shadow.rotation.z = needle.a; shadow.scale.set(cur.s * 1.1 * Math.abs(Math.cos(arrow.rotation.y)) + cur.s * .12, cur.s * 1.1, 1);

  // a computer that cannot keep up gets fewer pixels instead of fewer frames
  if (gapMs > 20 && gapMs < 80) slow++; else if (slow) slow--;
  if (slow > 45 && ratio > .75) { renderer.setPixelRatio(ratio = Math.max(ratio * .8, .75)); slow = 0; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
