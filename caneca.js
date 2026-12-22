import * as THREE from 'three';

// Two versions of the mug with the same parts, so the choreography drives either one.
// buildMug('atual') is the approved low-fidelity mug; buildMug('nova') is measured from the product photo.

const TAU = Math.PI * 2;
const V2 = (x, y) => new THREE.Vector2(x, y);
const lathe = pts => new THREE.LatheGeometry(pts, 128);

/* corners [x, y, radius] turned into a profile; guard points keep each face flat-shaded up to its bevel */
function bevelled(corners) {
  const out = [];
  corners.forEach(([x, y, r = 0], i) => {
    const p = V2(x, y), a = corners[i - 1], b = corners[i + 1];
    if (!r || !a || !b) { out.push(p); return; }
    const da = V2(a[0] - x, a[1] - y), db = V2(b[0] - x, b[1] - y);
    const ra = Math.min(r, da.length() * .49), rb = Math.min(r, db.length() * .49);
    da.normalize(); db.normalize();
    const s = p.clone().addScaledVector(da, ra), e = p.clone().addScaledVector(db, rb);
    out.push(s.clone().addScaledVector(da, .004), s);
    const n = r > .1 ? 14 : 6;
    for (let k = 1; k < n; k++) out.push(new THREE.QuadraticBezierCurve(s, p, e).getPoint(k / n));
    out.push(e, e.clone().addScaledVector(db, .004));
  });
  return out;
}

/* ---------- textures ---------- */
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function corkSimple() {
  return { map: canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#b98352'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const r = Math.random();
      g.fillStyle = r < .45 ? '#8a5a32' : r < .75 ? '#d6a571' : '#6b4224';
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
  }) };
}

// pressed granules: the same chips are drawn into the colour map and the height map
function corkGranules() {
  const size = 1024, chips = [];
  const tones = ['#c48a52', '#bd824a', '#cb935c', '#b27641', '#c78e57', '#bb7f48'];
  for (let i = 0; i < 14000; i++) {
    const r = 4 + Math.random() ** 2 * 13, n = 5 + (Math.random() * 3 | 0), t = Math.random() * TAU;
    chips.push({ x: Math.random() * size, y: Math.random() * size, tone: tones[Math.random() * tones.length | 0], h: 110 + Math.random() * 120 | 0,
      pts: Array.from({ length: n }, (_, k) => { const a = t + k / n * TAU, q = r * (.55 + Math.random() * .5); return [Math.cos(a) * q, Math.sin(a) * q * .75]; }) });
  }
  const holes = Array.from({ length: 1500 }, () => [Math.random() * size, Math.random() * size, .6 + Math.random() ** 3 * 3.6, Math.random() * TAU]);
  const paint = height => (g, w, h) => {
    g.fillStyle = height ? '#777' : '#b87c46'; g.fillRect(0, 0, w, h);
    for (const c of chips) {
      // chips that cross an edge are drawn again on the other side, so the texture tiles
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
  return { map: canvasTexture(size, size, paint(false)), bumpMap: canvasTexture(size, size, paint(true), false), bumpScale: 1.5 };
}

function logoMaterial(planes, roughness, glow) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 576;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 2048, 576);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#f5f5f5'; g.fillRect(0, 0, 2048, 576);
    t.needsUpdate = true;
  };
  img.src = 'assets/logo-franca.png';
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow, transparent: true, roughness, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, clippingPlanes: planes, clipIntersection: true });
}

/* ---------- handle: a flat curve swept with a rounded section that flares into the body ---------- */
function sweptHandle(points, a, b) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const N = 96, M = 28, pos = [], idx = [], Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = curve.getPointAt(u), n = curve.getTangentAt(u).cross(Z);
    const flare = 1 + .42 * Math.exp(-Math.min(u, 1 - u) * 22);
    for (let j = 0; j < M; j++) {
      const t = j / M * TAU, cs = Math.cos(t), sn = Math.sin(t), e = 2 / 2.5;
      const q = Math.sign(cs) * Math.abs(cs) ** e * a * flare, z = Math.sign(sn) * Math.abs(sn) ** e * b * flare;
      pos.push(p.x + n.x * q, p.y + n.y * q, z);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const k = i * M + j, l = i * M + (j + 1) % M;
    idx.push(k, l, k + M, l, l + M, k + M);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ---------- soft boxes: a product-photo studio instead of a room ---------- */
function studio() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0c0c0c);
  const box = (w, h, x, y, z, v) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(5, 9, -8, 3, 4, 9); box(1.6, 10, 8, 1, 1, 7); box(14, 9, 0, 2, 11, 1.5); box(9, 6, 0, 9, 1, 5); box(12, 3, 0, -7, 5, 1.2); box(3, 8, 5, 2, -8, 6);
  return s;
}

export function buildMug(kind, renderer) {
  const nova = kind === 'nova';
  const planes = [new THREE.Plane(), new THREE.Plane()];
  const clip = { clippingPlanes: planes, clipIntersection: true, clipShadows: true, side: THREE.DoubleSide };
  const M = nova
    ? { h: 2.52, seam: .6, floor: .67, inner: .925, level: 2.2, logoY: 1.44, half: .8, r: 1.002, dir: -1, bevel: .036 }
    : { h: 2.3, seam: .55, floor: .64, inner: .9, level: 1.92, logoY: 1.4, half: .774, r: 1.006, dir: 1 };

  const group = new THREE.Group(), body = new THREE.Group(), base = new THREE.Group();
  body.position.y = -M.h / 2; group.add(body); body.add(base);

  /* materials */
  const glaze = nova
    ? new THREE.MeshPhysicalMaterial({ color: 0x1b1b1b, roughness: .52, clearcoat: .2, clearcoatRoughness: .42, ...clip })
    : new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: .7, ...clip });
  const corkMaps = nova ? corkGranules() : corkSimple();
  const cork = new THREE.MeshStandardMaterial({ ...corkMaps, roughness: 1, ...clip });

  /* profiles, from the axis outwards and back */
  const shellP = nova
    ? bevelled([[0, M.floor], [M.inner, M.floor, .1], [M.inner, M.h, M.bevel], [1, M.h, M.bevel], [1, M.seam + .012, .02], [.88, M.seam + .012, .01], [.88, .42, .03], [0, .42]])
    : [[0, .64], [.9, .64], [.9, 2.25], [.92, 2.3], [.99, 2.3], [1, 2.26], [1, .55], [0, .55]].map(p => V2(...p));
  const corkP = nova
    ? bevelled([[0, .42], [.88, .42, .01], [.88, M.seam, .01], [.992, M.seam, .018], [.99, .42, .12], [.9, 0, .34], [.2, 0]]).concat(V2(0, 0))
    : [[0, .55], [1, .55], [1, .14], [.97, .05], [.9, 0], [0, 0]].map(p => V2(...p));

  const shell = new THREE.Mesh(lathe(shellP), glaze);
  const corkGeo = lathe(corkP);
  if (nova) {
    // unroll the skin outwards from the centre of the underside, so side and bottom share one grain with no seam
    const n = corkP.length, len = new Array(n).fill(0), uv = corkGeo.attributes.uv;
    for (let j = n - 2; j >= 0; j--) len[j] = len[j + 1] + corkP[j].distanceTo(corkP[j + 1]);
    for (let i = 0; i < uv.count; i++) { const a = uv.getX(i) * TAU, l = len[i % n] * .5; uv.setXY(i, Math.sin(a) * l, Math.cos(a) * l); }
  } else corkMaps.map.repeat.set(6, 1);
  const puck = new THREE.Mesh(corkGeo, cork); base.add(puck);

  const handleGeo = nova
    ? sweptHandle([[-.94, 2.19], [-1.16, 2.2], [-1.394, 2.12], [-1.562, 1.9], [-1.602, 1.6], [-1.55, 1.31], [-1.42, 1.1], [-1.22, .97], [-.94, .945]], .115, .2)
    : new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.9, 2.05], [1.25, 2.08], [1.58, 1.88], [1.72, 1.45], [1.64, 1.02], [1.32, .8], [.9, .78]].map(p => new THREE.Vector3(...p, 0))), 80, .12, 20);
  const handle = new THREE.Mesh(handleGeo, glaze);
  if (!nova) handle.scale.z = 1.25;

  const logoH = M.half * 2 * 274 / 974;
  const logo = new THREE.Mesh(new THREE.CylinderGeometry(M.r, M.r, logoH, 64, 1, true, -M.half, M.half * 2), logoMaterial(planes, nova ? .42 : .5, nova ? .3 : 0));
  logo.position.y = M.logoY;
  body.add(shell, handle, logo);

  /* the coffee fills from the floor up: `fill` is scaled, its top stays a separate disc that can slosh */
  const depth = M.level - M.floor, R = M.inner - .004;
  const coffeeMat = new THREE.MeshPhysicalMaterial({ color: 0x24100a, roughness: .28, envMapIntensity: nova ? .4 : .2, specularIntensity: .5, ...clip });
  const fill = new THREE.Group(); fill.position.y = M.floor; body.add(fill);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(R, R, depth, 96, 1, true), coffeeMat); column.position.y = depth / 2; fill.add(column);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshPhysicalMaterial({
    roughness: .28, envMapIntensity: nova ? .4 : .2, specularIntensity: .5, ...clip,
    map: canvasTexture(512, 512, g => {
      // darker centre, lighter ring where the coffee meets the wall
      const r = g.createRadialGradient(256, 256, 60, 256, 256, 256);
      r.addColorStop(0, '#22100a'); r.addColorStop(.86, '#2e160b'); r.addColorStop(.96, '#6b3b1c'); r.addColorStop(1, '#8a5530');
      g.fillStyle = r; g.fillRect(0, 0, 512, 512);
    }) }));
  surface.rotation.x = -Math.PI / 2; surface.renderOrder = 1; body.add(surface);

  /* section faces: each part's own half profile, set on the two sides of the open wedge */
  const flat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .9, side: THREE.DoubleSide, ...extra });
  const sectionMaps = {}; for (const k of ['map', 'bumpMap']) if (corkMaps[k]) { sectionMaps[k] = corkMaps[k].clone(); sectionMaps[k].repeat.set(nova ? .5 : 1, nova ? .5 : 1); }
  const clayMat = flat(0x8f8a83), corkCut = flat(0xffffff, { ...sectionMaps, bumpScale: 2 }), cofCut = flat(0x3a1c0f, { roughness: .35, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const face = (pts, mat) => new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), mat);
  const caps = [0, 1].map(() => {
    const g = new THREE.Group(); g.visible = false;
    const co = face([V2(0, 0), V2(R, 0), V2(R, depth), V2(0, depth)], cofCut); co.position.y = M.floor;
    const cork = face(corkP, corkCut);
    g.add(face(shellP, clayMat), co, cork); body.add(g);
    return { g, co, cork };
  });

  group.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  caps.forEach(c => c.g.traverse(o => { o.castShadow = o.receiveShadow = false; }));

  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(studio(), .02).texture;

  const nrm = new THREE.Vector3(), org = new THREE.Vector3(), nm = new THREE.Matrix3(), centre = -M.dir * .9;
  return {
    group, body, env, dir: M.dir, height: M.h, envIntensity: nova ? .72 : .55,
    /* open: wedge 0..1, level: coffee 0..1, gap: how far the cork hangs below, tilt: slosh angles */
    pose(open, level, gap, tiltX, tiltZ) {
      base.position.y = -gap;
      const l = Math.max(level, .0001), w = open * 1.32;
      fill.scale.y = l; fill.visible = surface.visible = level > .04; // below this the disc would cut into the rounded floor
      surface.position.y = M.floor + depth * l;
      const still = open > .01 ? 0 : 1;
      surface.rotation.set(-Math.PI / 2 + tiltX * still, tiltZ * still, 0);
      group.updateMatrixWorld(true);
      nm.getNormalMatrix(body.matrixWorld); org.setFromMatrixPosition(body.matrixWorld);
      caps.forEach((c, i) => {
        const s = i ? -1 : 1, a = centre + s * w;
        nrm.set(Math.cos(a) * s, 0, -Math.sin(a) * s).applyMatrix3(nm).normalize();
        planes[i].setFromNormalAndCoplanarPoint(nrm, org);
        if (open <= .01) planes[i].constant = 1e3; // closed: both planes meet edge to edge and would leave a dotted seam
        c.g.visible = open > .01; c.g.rotation.y = a - Math.PI / 2;
        c.co.scale.y = l; c.co.visible = level > .04; c.cork.position.y = -gap;
      });
    },
  };
}

/* a roasted bean: domed back, flat face, one groove */
export function beanGeometry() {
  const g = new THREE.SphereGeometry(1, 26, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 0) y = y * .28 - .2 * Math.exp(-((x + Math.sin(z * 2.4) * .07) ** 2) / .009) * (1 - z * z * .8);
    p.setXYZ(i, x * .68, y * .62, z);
  }
  g.computeVertexNormals();
  return g;
}
