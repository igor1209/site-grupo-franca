import * as THREE from 'three';
export const TAU = Math.PI * 2;
export const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 96);

/* ---------- textures ---------- */
function canvasTexture(size, draw, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(.62, .62);
  return t;
}
// pressed granules: chips drawn into the colour map and the height map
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

/* ---------- soft boxes: a product-photo studio ---------- */
function studio() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0c0c0c);
  const box = (w, h, x, y, z, v) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(5, 9, -8, 3, 4, 9); box(1.6, 10, 8, 1, 1, 7); box(14, 9, 0, 2, 11, 1.5); box(9, 6, 0, 9, 1, 5); box(12, 3, 0, -7, 5, 1.2); box(3, 8, 5, 2, -8, 6);
  return s;
}


export function materials(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(studio(), .02).texture; pm.dispose();
  return {
    env,
    black: new THREE.MeshPhysicalMaterial({ color: 0x1b1b1b, roughness: .5, clearcoat: .25, clearcoatRoughness: .4, side: THREE.DoubleSide }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf3f2ef, roughness: .46, clearcoat: .25, clearcoatRoughness: .35, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: .24, side: THREE.DoubleSide }),
    cork: new THREE.MeshStandardMaterial({ ...corkMaps(), roughness: 1 }),
  };
}
// the logo as a decal: white print on transparent
export function logoPrint() {
  const t = new THREE.TextureLoader().load('assets/logo-franca-grande.png?v=2'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
}
