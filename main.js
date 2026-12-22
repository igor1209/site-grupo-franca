import * as THREE from 'three';
import Lenis from 'lenis';
import { buildMug } from './caneca.js?v=2';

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
let ratio = Math.min(devicePixelRatio, 2), slow = 0;
renderer.setPixelRatio(ratio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true; // the section cut of the mug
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

const mug = buildMug('nova', renderer), body = mug.group;
scene.environment = mug.env; scene.add(body);
mug.pose(0, 1, 0, 0, 0);
// the second mug of the conversation: own materials, so the cut in the first never slices it
const guest = body.clone(); guest.visible = false; scene.add(guest);
guest.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = null; } });

const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = .03; key.shadow.bias = -.0006;
const rim = new THREE.DirectionalLight(0xffffff, 1.4);
scene.add(key, key.target, rim);

// on light grounds the page itself is the wall: the mug has a blurred shadow lying on it
const wallZ = -1.5;
const stain = document.createElement('canvas'); stain.width = stain.height = 256;
{ const g = stain.getContext('2d'); g.filter = 'blur(13px)'; g.beginPath(); g.roundRect(80, 68, 96, 120, 18); g.fill(); }
const disc = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(stain), transparent: true, depthWrite: false, toneMapped: false });
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(256 / 52, 256 / 52), disc); shadow.renderOrder = -1; scene.add(shadow);

/* steam: noise that climbs from the coffee, sways and thins out; grey, so it also reads on the white shape */
const steam = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.4), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, // seen from above, the mug's wall would slice it
  uniforms: { t: { value: 0 }, o: { value: 0 }, lean: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 v; uniform float t, o, lean;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return n(p)*.55 + n(p*2.1+7.)*.28 + n(p*4.3+3.)*.17; }
    void main(){
      float y = v.y, x = v.x - .5 + lean * y * y, T = mod(t, 600.);
      x += (fbm(vec2(3., y*2.4 - T*.62)) - .5) * .62 * y + sin(y*5. - T*1.5) * .03 * y;
      float w = mix(.17, .34, y);
      float curl = fbm(vec2(x*4. + 5., y*2.6 - T*.8));
      float a = smoothstep(w, 0., abs(x)) * smoothstep(.34, .74, fbm(vec2(x*5.5 + curl*1.3, y*3. - T*.95)));
      a *= smoothstep(0., .1, y) * smoothstep(1., .3, y);
      gl_FragColor = vec4(vec3(.74), a * o);
    }` }));
steam.renderOrder = 3; scene.add(steam);

/* ---------- scroll choreography ---------- */
// x,y: position in viewport fractions; s: scale; rx,ry,rz: tilt, turn and roll
// k: open wedge 0..1; c: coffee 0..1; e: gap between ceramic and cork; st: steam; lost: unsteady; aim: how much it turns to the line being read
// duo: the second mug; wall: shadow on the page; la: key light
const rest = { x: .5, y: .5, s: 1, rx: .2, ry: 0, rz: 0, k: 0, c: 1, e: 0, st: 0, lost: 0, aim: 0, duo: 0, wall: 0, la: 0 };
const S = {
  hero: { m: { x: .54, y: .765, s: .78 }, a: [
    [0, { x: .74, y: .56, s: 1.28, rx: .5, ry: -.25, rz: -.12, st: .8 }],
    [1, { x: .74, y: .5, s: .95, rx: .3, ry: .5, rz: .1, st: 0, lost: .6 }]] },
  // two ends apart, ceramic and cork, until the text joins them
  atencao: { m: { x: .5, y: .465, s: .58 }, a: [
    [0, { x: .74, y: .46, s: 1.05, rx: .1, ry: .15, rz: .16, e: 1.0, lost: 1, wall: 1 }],
    [.2, {}],
    [.75, { y: .54, e: 0, lost: 0, rz: 0, ry: -.3, rx: .28, s: 1.25 }],
    [1, {}]] },
  frentes: { m: { x: .5, y: .45, s: .62 }, a: [
    [0, { x: .74, y: .54, s: 1.2, rx: .3, ry: -.4, wall: 1 }],
    [.12, {}],
    [.23, { ry: -.05, rx: .12, y: .47, e: .75, s: 1.1 }],
    [.40, { ry: -.25 }],
    [.50, { e: 0, rx: 1.0, ry: -.5, y: .54, s: 1.3, st: .8, wall: 0 }],
    [.65, { ry: -.75 }],
    [.74, { rx: -.7, ry: -.35, y: .46, e: .9, st: 0, s: 1.1 }],
    [.88, { ry: -.1 }],
    [.97, { rx: .3, e: 0, y: .54, s: 1.2 }],
    [1, {}]] },
  // it opens to be understood, fills with the plan and the work, and closes full and hot
  metodo: { m: { x: .5, y: .375, s: .6 }, a: [
    [0, { x: .73, y: .54, s: 1.3, rx: .36, ry: -1.25, k: 1, c: 0, la: -.2 }],
    [.2, {}],
    [.36, { c: .34 }],
    [.5, {}],
    [.64, { c: .7, ry: -1.1 }],
    [.77, {}],
    [.9, { c: 1, k: 0, ry: -.25, rx: .46, st: 1 }],
    [1, {}]] },
  quem: { m: { x: .87, y: .62, s: .33 }, a: [
    [0, { x: .25, y: .67, s: .95, rx: .28, ry: -.2, st: .7, aim: 1, wall: 1 }],
    [1, {}]] },
  sobre: { m: { x: .62, y: .46, s: .85 }, a: [
    [0, { x: .8, y: .5, s: 2.0, rx: .12, ry: .1, rz: -.14, la: .6 }],
    [1, { rx: .3, ry: -.45, la: -.2 }]] },
  duvidas: { m: { x: .85, y: .165, s: .27 }, a: [
    [0, { x: .18, y: .74, s: .74, rx: .28, ry: TAU - .2, st: .7, aim: 1, wall: 1 }],
    [1, {}]] },
  contato: { m: { x: .68, y: .44, s: .36 }, a: [
    [0, { x: .84, y: .55, s: .9, rx: .32, ry: TAU - .2, duo: 1 }],
    [1, {}]] },
  fim: { m: {}, a: [[0, { x: .5, y: .3, s: .5, rx: .3, ry: TAU * 2 - .15, st: 1, la: .3 }]] },
};
let anchors = [], tops = {}, fit = 1;
function measure() {
  const vh = innerHeight; anchors = []; tops = {};
  fit = phone() ? 1 : clamp(innerWidth / vh / 1.6, .5, 1);
  const max = document.documentElement.scrollHeight - vh;
  // the room the logo leaves above it, for the mug, when the page can scroll no further
  const px = viewH / vh, bar = $('.bar').offsetHeight, room = $('.slot').getBoundingClientRect().top + scrollY - max - bar;
  const end = { y: (bar + room * .57) / vh, s: clamp(Math.min(room / 3.5, innerWidth * .8 / 2.9) * px, .16, 1.2) };
  $$('[data-scene]').forEach(el => {
    const id = el.dataset.scene, d = S[id], top = el.offsetTop, run = Math.max(el.offsetHeight - vh, 0);
    tops[id] = { top, run };
    let p = { ...rest };
    d.a.forEach(([t, st]) => {
      p = { ...p, ...st };
      const at = { ...p, ...(phone() ? d.m : 0) }; at.s *= id === 'contato' ? fit * fit : fit; // two mugs need more room beside the buttons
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

/* ---------- hand: the mug leans to the pointer, and can be grabbed and turned ---------- */
const ptr = { x: 0, y: 0, tx: 0, ty: 0, seen: false }, spin = { off: 0, v: 0, on: false, px: 0 };
const at = new THREE.Vector3();
const overPiece = e => {
  at.copy(body.position).project(camera);
  const r = body.scale.x * 1.3 / viewH * innerHeight;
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

/* ---------- contact: the need chosen brings its part forward and writes the message ---------- */
const NEEDS = [
  ['Comece pelo diagnóstico: oferta, público, processos e prioridades. A consultoria ajuda a organizar esse olhar.', 'Olá! Hoje minha empresa precisa de mais direção estratégica. Quero conversar com o Grupo França.'],
  ['Revise o posicionamento, a mensagem e os canais. Marketing e comercial precisam concordar sobre quais oportunidades fazem sentido.', 'Olá! Hoje minha empresa precisa de mais oportunidades. Quero conversar com o Grupo França.'],
  ['Olhe para as etapas do funil, o uso do CRM e a rotina de acompanhamento. É isso que leva cada contato ao próximo passo da venda.', 'Olá! Hoje minha empresa precisa de mais organização comercial. Quero conversar com o Grupo França.'],
];
// the part each need brings forward: ceramic, coffee, cork
const FACE = [{ rx: 0, ry: 0, e: 0, st: .5 }, { rx: .62, ry: -.3, e: 0, st: 1 }, { rx: -.95, ry: .15, e: .6, st: 0 }];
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
const start = target(scrollY), cur = { ...start, s: start.s * .55, ry: start.ry + 2.6 }, look = { x: 0, y: 0 };
const slosh = { x: 0, z: 0, vx: 0, vz: 0 };
let last = performance.now(), prevY = scrollY, vel = 0, boot = 0, kick = 0, kickV = 0, wasGap = 0, prevRy = cur.ry, read = null;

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
  const calm = 1 - w * .4, inContact = ramp(y, tops.contato.top - vh * .5, tops.contato.top) * (1 - w);
  for (const k in face) face[k] += (FACE[need][k] - face[k]) * (1 - Math.exp(-dt * 4));
  const px = (cur.x - .5) * viewW, py = (.5 - cur.y) * viewH + Math.sin(time * 1.1) * .04 + kick * .4;

  /* turn to the line being read */
  let lx = 0, ly = 0;
  if (read && cur.aim > .01) {
    const b = read.getBoundingClientRect(), side = b.left > cur.x * innerWidth ? 1 : -1;
    lx = side * .28; ly = clamp(((b.top + Math.min(b.height, vh * .5) / 2) / vh - cur.y) * .9, -.32, .3);
  }
  look.x += (lx * cur.aim - look.x) * ease; look.y += (ly * cur.aim - look.y) * ease;

  body.position.set(px, py, 0); body.scale.setScalar(Math.max(cur.s, .01));
  body.rotation.set(
    cur.rx + face.rx * inContact + look.y + ptr.y * .2 * calm + vel * .03 + Math.sin(time * 1.3) * .13 * cur.lost,
    cur.ry + face.ry * inContact + look.x + spin.off + ptr.x * .4 * calm,
    cur.rz + Math.cos(time * 1.05) * .13 * cur.lost + vel * .02);

  // coffee answers the mug's own movement
  const turn = clamp((body.rotation.y - prevRy) / Math.max(dt, .008), -9, 9); prevRy = body.rotation.y;
  slosh.vx += (-slosh.x * 90 - slosh.vx * 3.4 + vel * 2.4) * dt; slosh.vz += (-slosh.z * 90 - slosh.vz * 3.4 + turn * 1.3) * dt;
  slosh.x = clamp(slosh.x + slosh.vx * dt, -.09, .09); slosh.z = clamp(slosh.z + slosh.vz * dt, -.09, .09);
  mug.pose(clamp(cur.k, 0, 1), clamp(cur.c, 0, 1), Math.max(cur.e, 0) + face.e * inContact + Math.max(-kick, 0) * .25, slosh.x, slosh.z);

  /* a conversation takes two */
  const duo = smooth(clamp(cur.duo, 0, 1)); guest.visible = duo > .02;
  if (guest.visible) {
    guest.position.set(px - 2.45 * cur.s, py + .12 * cur.s - (1 - duo) * 2.5, -1.2); guest.scale.setScalar(cur.s * .98);
    guest.rotation.set(.3 + ptr.y * .2, .25 + (1 - duo) * 2 + ptr.x * .4, .04);
  }

  const hot = clamp(cur.st + face.st * inContact, 0, 1); steam.visible = hot > .02;
  if (steam.visible) {
    const u = steam.material.uniforms; u.t.value = time; u.o.value = hot * lit * .75; u.lean.value = clamp(ptr.x * .3 - vel * .05, -.3, .3);
    steam.position.set(0, mug.height * .36, 0).applyEuler(body.rotation).multiplyScalar(cur.s).add(body.position);
    steam.position.y += 1.5 * cur.s; steam.scale.setScalar(cur.s);
  }

  /* light */
  const la = cur.la + ptr.x * .8;
  key.position.set(px - 4 * Math.cos(la) + 6 * Math.sin(la), py + 6 - ptr.y * 3, 6 * Math.cos(la) + 4 * Math.sin(la));
  key.target.position.set(px, py, 0); rim.position.set(5, 1, -4);
  const sc = key.shadow.camera, half = 3.2 * Math.max(cur.s, .4);
  if (Math.abs(sc.right - half) > .05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: .5, far: 30 }); sc.updateProjectionMatrix(); }
  key.intensity = 2.4 * lit; rim.intensity = (2.6 - 1.2 * clamp(cur.wall, 0, 1)) * (.35 + .65 * lit); scene.environmentIntensity = mug.envIntensity * (.12 + .88 * lit);
  disc.opacity = .42 * clamp(cur.wall, 0, 1); shadow.visible = cur.wall > .02;
  const drop = clamp(cur.s, .2, 1); // a small object floats closer to the page
  shadow.position.set(px + (.35 - ptr.x * .5) * drop, py - (.45 + cur.e * .5) * drop, wallZ); shadow.rotation.z = body.rotation.z; shadow.scale.set(cur.s * 1.15, cur.s * (1.12 + cur.e * .3), 1);

  // a computer that cannot keep up gets fewer pixels instead of fewer frames
  if (gapMs > 20 && gapMs < 80) slow++; else if (slow) slow--;
  if (slow > 45 && ratio > .75) { renderer.setPixelRatio(ratio = Math.max(ratio * .8, .75)); slow = 0; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
