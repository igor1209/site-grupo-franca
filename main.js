import * as THREE from 'three';
import Lenis from 'lenis';
import { buildPiece } from './peca.js?v=7';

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
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
camera.position.set(0, 0, 12);
const viewH = 2 * 12 * Math.tan(THREE.MathUtils.degToRad(15));

const piece = buildPiece(renderer), compass = piece.compass.group;
scene.environment = piece.env;
scene.add(compass);

const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = .03; key.shadow.bias = -.0006;
const rim = new THREE.DirectionalLight(0xffffff, 1.4);
scene.add(key, key.target, rim);

// on light grounds the page itself is the wall: the compass has a blurred shadow lying on it
const wallZ = -1.5;
const stain = document.createElement('canvas'); stain.width = stain.height = 256;
{ const g = stain.getContext('2d'); g.filter = 'blur(11px)'; g.translate(128, 128); g.beginPath(); g.arc(0, 0, 78, 0, TAU); g.fill(); g.lineWidth = 5; g.beginPath(); g.arc(0, -98, 12, 0, TAU); g.stroke(); }
const disc = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(stain), transparent: true, depthWrite: false, toneMapped: false });
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(256 / 52, 256 / 52), disc); shadow.renderOrder = -1; scene.add(shadow);

/* ---------- scroll choreography ---------- */
// x,y: position in viewport fractions; s: scale; rx,ry,rz: tilt, turn and roll of the compass; nd: where the needle rests
// e: gap between the parts; f0..f2: part lifted out; aim: how much the needle obeys the pointer or the line being read; lost: needle still searching, compass unsteady
// wall: shadow on the page; la: key light
const rest = { x: .5, y: .5, s: 1, rx: 0, ry: 0, rz: 0, nd: 0, e: 0, f0: 0, f1: 0, f2: 0, aim: 0, lost: 0, wall: 0, la: 0 };
const S = {
  hero: { m: { x: .54, y: .755, s: .72 }, a: [
    [0, { x: .74, y: .57, s: 1.22, rx: -.52, ry: -.32, rz: -.3, nd: -.5, aim: 1 }],
    [1, { x: .73, y: .54, s: .95, rx: -.3, ry: 0, rz: .9, aim: 0, lost: 1 }]] },
  atencao: { m: { x: .5, y: .485, s: .56 }, a: [
    [0, { x: .74, y: .54, s: 1.05, rx: -.2, ry: .06, rz: 1.5, lost: 1, wall: 1 }],
    [.2, {}],
    [.75, { rz: 0, lost: 0, rx: -.08, s: 1.22 }], // the case turns under the needle until both agree on north
    [1, {}]] },
  frentes: { m: { x: .5, y: .45, s: .5 }, a: [
    [0, { x: .73, y: .54, s: 1.1, rx: -.25, ry: .35, rz: -.12, nd: -.3, wall: 1 }],
    [.12, { ry: .5 }],
    [.23, { ry: .92, rx: .2, rz: 0, e: 1.05, f0: 1, s: .88, y: .57 }],
    [.40, { ry: 1.02 }],
    [.50, { ry: .62, f0: 0, f1: 1, wall: 0 }],
    [.65, { ry: .5 }],
    [.74, { ry: 2.25, f1: 0, f2: 1 }],
    [.88, { ry: 2.4 }],
    [.97, { ry: TAU - .5, f2: 0, e: 0, y: .52, s: 1 }],
    [1, {}]] },
  // each step turns the case to a new bearing, a quarter at a time, while the needle holds on the step being read; it rises from the table as it goes
  metodo: { m: { x: .5, y: .375, s: .45 }, a: [
    [0, { x: .72, y: .54, s: 1.12, rx: -1.02, ry: TAU, nd: PI / 2, lost: 1, la: .3 }],
    [.2, {}],
    [.32, { rz: -PI / 2, rx: -.78, lost: 0, aim: 1 }],
    [.5, {}],
    [.6, { rz: -PI, rx: -.5 }],
    [.77, {}],
    [.88, { rz: -PI * 1.5, rx: -.18, s: 1.26 }],
    [1, {}]] },
  quem: { m: { x: .86, y: .6, s: .32 }, a: [
    [0, { x: .25, y: .65, s: .84, rx: -.12, ry: TAU + .08, rz: -TAU, nd: PI / 2, aim: 1, wall: 1 }],
    [1, {}]] },
  sobre: { m: { x: .62, y: .46, s: .72 }, a: [
    [0, { x: .93, y: .66, s: 2.35, rx: -.72, ry: TAU - .3, rz: .5 - TAU, nd: .2, wall: 0, la: .5 }],
    [1, { x: .88, y: .6, rx: -.5, ry: TAU - .12, rz: -.25 - TAU, nd: -.5, la: -.2 }]] },
  duvidas: { m: { x: .84, y: .17, s: .24 }, a: [
    [0, { x: .18, y: .75, s: .6, rx: -.12, ry: 2 * TAU + .08, rz: -TAU, nd: -PI / 2, aim: 1, wall: 1 }],
    [1, {}]] },
  contato: { m: { x: .5, y: .44, s: .34 }, a: [
    [0, { x: .74, y: .55, s: .92, rx: .2, ry: 2 * TAU + .85, rz: -TAU, e: 1, wall: 0 }],
    [1, { ry: 2 * TAU + .95 }]] },
  fim: { m: {}, a: [[0, { x: .5, y: .3, s: .5, rx: -.3, ry: 2 * TAU, rz: -TAU, e: 0, aim: 1, la: .3 }]] },
};
let anchors = [], tops = {}, fit = 1;
function measure() {
  const vh = innerHeight; anchors = []; tops = {};
  fit = phone() ? 1 : clamp(innerWidth / vh / 1.6, .5, 1);
  const max = document.documentElement.scrollHeight - vh;
  // the room the logo leaves above it, for the compass, when the page can scroll no further
  const px = viewH / vh, bar = $('.bar').offsetHeight, room = $('.slot').getBoundingClientRect().top + scrollY - max - bar;
  const end = { y: (bar + room * .56) / vh, s: clamp(Math.min(room / 4.1, innerWidth * .8 / 3.1) * px, .16, 1.1) };
  $$('[data-scene]').forEach(el => {
    const id = el.dataset.scene, d = S[id], top = el.offsetTop, run = Math.max(el.offsetHeight - vh, 0);
    tops[id] = { top, run };
    let p = { ...rest };
    d.a.forEach(([t, st]) => {
      p = { ...p, ...st };
      const at = { ...p, ...(phone() ? d.m : 0) }; at.s *= fit;
      if ((id === 'contato' || id === 'duvidas') && t && phone()) at.y -= run / vh; // it scrolls away with the text above and below it
      if (id === 'fim') anchors.push({ y: max, st: { ...at, ...end } });
      else anchors.push({ y: Math.min(top + run * t, max - 1), st: at });
    });
  });
  anchors.sort((p, q) => p.y - q.y); curve();
  tops.max = max;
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
  at.copy(compass.position).project(camera);
  const r = compass.scale.x * 1.5 / viewH * innerHeight;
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
const FACE = [0, -.42, 1.4]; // turn that brings each part to the reader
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
const needle = { a: start.nd - 7, v: 9 }; // it arrives spinning and settles like a compass
let last = performance.now(), prevY = scrollY, vel = 0, boot = 0, kick = 0, kickV = 0, wasGap = 0, read = null;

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
  // the parts closing knock the piece, once
  if (wasGap > .05 && cur.e <= .05) kickV = 1.6;
  kickV += (-kick * 260 - kickV * 13) * dt; kick += kickV * dt; wasGap = cur.e;

  const viewW = viewH * camera.aspect;
  const w = ramp(y, tops.max - vh * .8, tops.max - vh * .02); // 0..1: the page reaches the logo
  const px = (cur.x - .5) * viewW, py = (.5 - cur.y) * viewH + Math.sin(time * 1.1) * .04 + kick * .4;
  compass.position.set(px, py, 0); compass.scale.setScalar(Math.max(cur.s, .01));

  /* where to point */
  let goal = cur.nd + Math.sin(time * .9) * 1.15 * cur.lost + Math.sin(time * .37) * .7 * cur.lost;
  if (cur.aim > .01) {
    let tx, ty;
    if (read) { const b = read.getBoundingClientRect(); tx = (b.left / innerWidth - .5) * viewW + (phone() ? 0 : .4); ty = (.5 - (b.top + Math.min(b.height, vh * .5) / 2) / vh) * viewH; }
    else if (ptr.seen) { tx = ptr.x * viewW; ty = -ptr.y * viewH; }
    if (tx !== undefined && Math.hypot(tx - px, ty - py) > .35) goal += near(Math.atan2(ty - py, tx - px) - PI / 2 - goal) * clamp(cur.aim, 0, 1);
    else if (!read) goal += Math.sin(time * .7) * .28 * cur.aim;
  }
  needle.v += (near(goal - needle.a) * 38 - needle.v * 5.4) * dt; needle.a += needle.v * dt;
  piece.compass.needle.rotation.z = needle.a - cur.rz;

  const calm = 1 - w * .55;
  const inContact = ramp(y, tops.contato.top - vh * .5, tops.contato.top) * (1 - w);
  face += (FACE[need] - face) * (1 - Math.exp(-dt * 4));
  compass.rotation.set(cur.rx + ptr.y * .2 * calm + vel * .03 + Math.sin(time * 1.3) * .2 * cur.lost, cur.ry + face * inContact + spin.off + ptr.x * .35 * calm + Math.cos(time * 1.05) * .24 * cur.lost, cur.rz);
  for (let i = 0; i < 3; i++) lift[i] += ((i === need) * inContact - lift[i]) * ease;
  piece.compass.pose(Math.max(cur.e, 0) + Math.max(-kick, 0) * .1, [cur.f0 + lift[0], cur.f1 + lift[1], cur.f2 + lift[2]]);

  /* light */
  const la = cur.la + ptr.x * .8;
  key.position.set(px - 4 * Math.cos(la) + 6 * Math.sin(la), py + 6 - ptr.y * 3, 6 * Math.cos(la) + 4 * Math.sin(la));
  key.target.position.set(px, py, 0); rim.position.set(5, 1, -4);
  const sc = key.shadow.camera, half = 2.9 * Math.max(cur.s, .4);
  if (Math.abs(sc.right - half) > .05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 30 }); sc.updateProjectionMatrix(); }
  key.intensity = 2.4 * lit; rim.intensity = 1.4 * (.35 + .65 * lit); scene.environmentIntensity = piece.envIntensity * (.12 + .88 * lit);
  disc.opacity = .4 * clamp(cur.wall, 0, 1) * Math.abs(Math.cos(compass.rotation.y)); shadow.visible = cur.wall > .02;
  const drop = clamp(cur.s * 1.25, .2, 1); // a small object floats closer to the page
  shadow.position.set(px + (.3 - ptr.x * .5) * drop, py - .55 * drop, wallZ); shadow.rotation.z = cur.rz; shadow.scale.set(cur.s * 1.12 * Math.abs(Math.cos(compass.rotation.y)) + cur.s * .1, cur.s * 1.08, 1);

  // a computer that cannot keep up gets fewer pixels instead of fewer frames
  if (gapMs > 20 && gapMs < 80) slow++; else if (slow) slow--;
  if (slow > 45 && ratio > .75) { renderer.setPixelRatio(ratio = Math.max(ratio * .8, .75)); slow = 0; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
