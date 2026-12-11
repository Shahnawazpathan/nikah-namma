// One Three.js scene tells the whole opening as a single take, with no cuts:
//   a flat-lay (linen, envelope, satin ribbon, petals)  →  the card slides out  →  the camera dives onto it  →
//   the card's layers rise apart into a paper-cut lightbox lit from behind.
// Every moving part is a number on `p`; app.js tweens the numbers (a GSAP timeline, so it can be seeked and
// sped up), and tick() turns them into transforms. The paper layers are real extruded geometry, so they cast real
// shadows on each other and the soft shadows move with the light and the guest's tilt.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRibbon } from './ribbon.js';
import { petalGeometry } from './petals.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = x => x * x * (3 - 2 * x);
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const backOut = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; // a small overshoot: paper settling
let seed = 5;
const rnd = (a = 0, b = 1) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a);
const V = (x, y) => new THREE.Vector2(x, y);

// world units. The envelope is 3 wide and 4.6 tall; the V of its pocket ends at y = 0 (the knot sits there).
const EW = 3, EH = 4.6, EY1 = 2.67, EY0 = EY1 - EH, FRONT = .09;
// the card is designed 3 x 5.2 and scaled by SC; its six layers are 0 (photo, at the back) .. 5 (the front sheet)
const CW = 3, CH = 5.2, SC = .84, DEPTH = .01, GAP0 = .012, GAP1 = .3;
const Y_IN = EY0 + .12 + CH * SC / 2, Y_OUT = EY1 + CH * SC / 2 + .5;

/* ───────────── procedural surfaces ───────────── */
const speckle = (g, w, h, a) => {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * 255 * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
};
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const fibre = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, .3); }, false);
fibre.repeat.set(.5, .5);
const linen = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#D9C3B6'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(130,92,78,${rnd(0, .09)})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,250,244,${rnd(0, .16)})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 500; i++) { // slubs: the uneven threads of real linen
    g.fillStyle = `rgba(120,84,70,${rnd(.04, .12)})`;
    const x = rnd(0, w), y = rnd(0, h);
    i % 2 ? g.fillRect(x, y, rnd(14, 70), 1) : g.fillRect(x, y, 1, rnd(14, 70));
  }
  speckle(g, w, h, .03);
});
linen.repeat.set(18, 18);
const lining = canvasTex(512, 512, (g, w, h) => { // a tiny four-petal print, in rose gold, inside the envelope
  g.fillStyle = '#F3D9D0'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,134,118,.7)'; g.lineWidth = 1.5;
  for (let y = 0; y <= h; y += 32) for (let x = 0; x <= w; x += 32) {
    const cx = x + (y / 32 % 2 ? 16 : 0), cy = y;
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + Math.cos(a - .55) * 11, cy + Math.sin(a - .55) * 11, cx + Math.cos(a) * 13, cy + Math.sin(a) * 13);
      g.quadraticCurveTo(cx + Math.cos(a + .55) * 11, cy + Math.sin(a + .55) * 11, cx, cy);
    }
    g.stroke();
  }
  speckle(g, w, h, .04);
});
const pocketTex = canvasTex(512, 768, (g, w, h) => { // the folds of the envelope's front
  g.fillStyle = '#FFF8F2'; g.fillRect(0, 0, w, h);
  const apex = h * (1 - -EY0 / EH);
  g.lineCap = 'round';
  for (const sx of [0, w]) {
    g.strokeStyle = 'rgba(120,80,65,.17)'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx, h); g.lineTo(w / 2, apex); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, h - 3); g.lineTo(w / 2, apex - 3); g.stroke();
  }
  speckle(g, w, h, .05);
});
const glowTex = canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,238,205,1)'); r.addColorStop(.3, 'rgba(255,214,168,.5)'); r.addColorStop(1, 'rgba(255,200,160,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});

/* ───────────── shapes ───────────── */
const dedupe = pts => pts.filter((p, i) => !i || p.distanceTo(pts[i - 1]) > 1e-4);
function rrect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// A pointed arch as a closed outline, clockwise from the bottom left. `lobes` scallops it into a cusped
// (multifoil) arch, the way a Mughal mehrab is cut.
function archPts({ halfW, base, spring, rise, lobes = 0, bulge = .92 }) {
  const xc = (rise * rise - halfW * halfW) / (2 * halfW), R = halfW + xc, a1 = Math.atan2(rise, -xc);
  const half = n => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI + (a1 - Math.PI) * i / n; return V(xc + R * Math.cos(a), spring + R * Math.sin(a)); });
  const L = half(120);
  const skel = [...L, ...L.slice(0, -1).reverse().map(p => V(-p.x, p.y))]; // left spring → apex → right spring
  let pts = skel;
  if (lobes) {
    const len = [0];
    for (let i = 1; i < skel.length; i++) len.push(len[i - 1] + skel[i].distanceTo(skel[i - 1]));
    const at = s => { let i = 1; while (i < len.length - 1 && len[i] < s) i++; return skel[i - 1].clone().lerp(skel[i], (s - len[i - 1]) / (len[i] - len[i - 1])); };
    const nodes = Array.from({ length: lobes + 1 }, (_, i) => at(len[len.length - 1] * i / lobes));
    pts = [];
    for (let i = 0; i < lobes; i++) { // a bulging arc between each pair of nodes
      const a = nodes[i], b = nodes[i + 1], c = b.clone().sub(a), l = c.length(), n = V(-c.y, c.x).divideScalar(l), mid = a.clone().add(b).multiplyScalar(.5);
      for (let j = 0; j <= 14; j++) { const f = Math.PI * j / 14; pts.push(mid.clone().addScaledVector(c, -Math.cos(f) / 2).addScaledVector(n, bulge * l / 2 * Math.sin(f))); }
    }
  }
  const side = x => Array.from({ length: 13 }, (_, i) => V(x, base + (spring - base) * i / 12));
  return dedupe([...side(-halfW), ...pts, ...side(halfW).reverse()]);
}
console.assert(archPts({ halfW: .8, base: -.75, spring: .5, rise: 1.1, lobes: 9 }).every(p => isFinite(p.x + p.y)), 'arch outline');
// centres of small dots in a ring just outside an outline (the pierced border of a paper-cut). They are foil discs, not
// real holes: dozens of holes in one plate made the triangulation draw a hairline across the window.
function ringDots(outline, off, step) {
  const out = []; let acc = 0;
  for (let i = 1; i < outline.length - 1; i++) {
    acc += outline[i].distanceTo(outline[i - 1]);
    if (acc < step) continue;
    acc = 0;
    const t = outline[i + 1].clone().sub(outline[i - 1]).normalize(), c = outline[i].clone().addScaledVector(V(-t.y, t.x), off);
    if (c.y < outline[0].y + .15) continue;
    out.push(c);
  }
  return out;
}
const leafShape = (l, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w * 1.6, l * .5, 0, l); s.quadraticCurveTo(-w * 1.6, l * .5, 0, 0); return s; };
const rosette = (r, n = 8, d = .26) => {
  const s = new THREE.Shape();
  for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, q = r * (1 + d * Math.cos(n * a)) / (1 + d); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); }
  return s;
};
function lanternShape(w, h) { // ogee dome, a bulging body, three slits for the lamp to show through
  const s = new THREE.Shape();
  s.moveTo(0, h);
  s.bezierCurveTo(w * .12, h * .86, w * .5, h * .84, w * .52, h * .66);
  s.bezierCurveTo(w * .92, h * .52, w * .82, h * .2, w * .5, h * .1);
  s.lineTo(w * .3, 0); s.lineTo(-w * .3, 0); s.lineTo(-w * .5, h * .1);
  s.bezierCurveTo(-w * .82, h * .2, -w * .92, h * .52, -w * .52, h * .66);
  s.bezierCurveTo(-w * .5, h * .84, -w * .12, h * .86, 0, h);
  for (const dx of [-.3, 0, .3]) {
    const o = new THREE.Path(), x = dx * w;
    o.moveTo(x, h * .2); o.quadraticCurveTo(x + w * .13, h * .4, x, h * .6); o.quadraticCurveTo(x - w * .13, h * .4, x, h * .2);
    s.holes.push(o);
  }
  return s;
}
const extrude = (shape, depth, mat) => {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 8 }), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
function plate(w, h, r, holes, mat, depth = DEPTH) {
  const s = rrect(w, h, r);
  for (const p of holes) s.holes.push(p instanceof THREE.Path ? p : new THREE.Path(p));
  return extrude(s, depth, mat);
}
function uvXY(geo, sx, sy, ox = 0, oy = 0) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + ox) * sx, (p.getY(i) + oy) * sy);
}

/* ───────────── the stage ───────────── */
export async function createStage(canvas, face, S) {
  const mobile = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const load = u => new Promise((ok, no) => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, no));
  const [heroTex, farTex] = await Promise.all([load('img/hero.webp'), load('img/hero-far.webp')]);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6d4c9);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .32;
  const camera = new THREE.PerspectiveCamera(24, 1, .1, 120);

  scene.add(new THREE.HemisphereLight(0xfff7f0, 0xe0c8bc, .5));
  const key = new THREE.DirectionalLight(0xffeedd, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1536 : 2048, mobile ? 1536 : 2048);
  key.shadow.bias = -.0004;
  key.shadow.intensity = .5; // a printed card's shadow is a whisper, not a wall
  key.shadow.radius = 4;
  key.shadow.normalBias = .012;
  Object.assign(key.shadow.camera, { near: 1, far: 40 });
  scene.add(key, key.target);

  /* the table */
  const paper = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, bumpMap: fibre, bumpScale: .4, ...o });
  const foil = new THREE.MeshStandardMaterial({ color: 0xd7a091, metalness: 1, roughness: .27 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: linen, roughness: .96 }));
  table.position.z = -.03;
  table.receiveShadow = true;
  scene.add(table);

  /* the envelope: back with a printed lining, a front pocket with a V, a flap that hinges at the top */
  const env = new THREE.Group();
  scene.add(env);
  const back = extrude(rrect(EW, EH, .02, 0, (EY0 + EY1) / 2), .01, new THREE.MeshStandardMaterial({ map: lining, roughness: .9 }));
  uvXY(back.geometry, 1 / 1.3, 1 / 1.3);
  back.position.z = -.012;
  const pocket = extrude(new THREE.Shape([V(-EW / 2, EY0), V(EW / 2, EY0), V(EW / 2, EY1), V(0, 0), V(-EW / 2, EY1)]), .012, new THREE.MeshStandardMaterial({ map: pocketTex, roughness: .9 }));
  uvXY(pocket.geometry, 1 / EW, 1 / EH, EW / 2, -EY0);
  pocket.position.z = FRONT;
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, EY1, FRONT + .004);
  const flapShape = new THREE.Shape([V(-EW / 2, 0), V(EW / 2, 0), V(0, -EY1 - .04)]);
  const flap = extrude(flapShape, .01, new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: .9, bumpMap: fibre, bumpScale: .3 }));
  const flapIn = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), new THREE.MeshStandardMaterial({ map: lining, roughness: .9 }));
  uvXY(flapIn.geometry, 1 / 1.3, 1 / 1.3);
  flapIn.rotation.y = Math.PI; flapIn.position.z = -.0035; flapIn.receiveShadow = true;
  flapPivot.add(flap, flapIn);
  env.add(back, pocket, flapPivot);
  const blob = canvasTex(256, 256, (g, w) => { // a soft shadow the key light alone can't give a sheet lying flat on linen
    g.shadowColor = 'rgba(70,34,26,.9)'; g.shadowBlur = 34; g.shadowOffsetX = 1000; g.fillStyle = '#000';
    g.fillRect(48 - 1000, 48, w - 96, w - 96);
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(EW / .625, EH / .625), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: .55, depthWrite: false }));
  contact.position.set(.07, (EY0 + EY1) / 2 - .1, -.027);
  env.add(contact);
  const ctr = new THREE.Vector2(0, -(EY1 + .04) / 3), inset = k => flapShape.getPoints().slice(0, 3).map(p => ctr.clone().add(p.clone().sub(ctr).multiplyScalar(k)));
  const edge = new THREE.Shape(inset(.93)); edge.holes.push(new THREE.Path(inset(.915)));
  const flapEdge = extrude(edge, .004, foil);
  flapEdge.position.z = .0105;
  flapPivot.add(flapEdge);
  const ribbon = createRibbon();
  ribbon.group.scale.setScalar(.72);
  ribbon.group.position.z = FRONT + .016;
  env.add(ribbon.group);

  /* petals resting on the linen and on the envelope */
  const petals = [
    [-1.95, -2.45, .35, 0], [1.9, -2.2, .3, 1], [-2.35, .8, .32, 2], [2.3, 1.5, .34, 3], [-1.2, 3.55, .3, 0], [1.5, 3.3, .36, 2],
    [.35, -3.2, .3, 4], [-2.15, 2.9, .28, 1], [2.45, -.5, .3, 4], [-1.6, -3.5, .26, 3],
    [-.95, -1.45, .3, 0, .114], [1.0, -1.15, .26, 2, .114], // on the envelope itself
  ];
  const petalMat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .62, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#fff1ea') });
  const PC = [0xebc9c3, 0xf4dcd6, 0x9e2b3a, 0xedb79e, 0xebc9c3];
  const pg = petalGeometry();
  const mkPetals = list => {
    const im = new THREE.InstancedMesh(pg, petalMat, list.length), d = new THREE.Object3D(), col = new THREE.Color();
    list.forEach(([x, y, s, c, z = -.02], i) => {
      d.position.set(x, y, z); d.rotation.set(rnd(-.25, .25), rnd(-.25, .25), rnd(0, 6.28)); d.scale.setScalar(s * 1.5); d.updateMatrix();
      im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.setHex(PC[c]).offsetHSL(0, 0, rnd(-.03, .03)));
    });
    im.castShadow = true; im.receiveShadow = true;
    return im;
  };
  scene.add(mkPetals(petals.filter(p => p.length === 4)));
  env.add(mkPetals(petals.filter(p => p.length === 5)));

  /* the card: six layers, each a plate with an arch cut out of it, smaller toward the back */
  const card = new THREE.Group();
  card.scale.setScalar(SC);
  scene.add(card);
  const layers = Array.from({ length: 6 }, () => { const g = new THREE.Group(); card.add(g); return g; });
  const H5 = archPts({ halfW: 1.27, base: -.95, spring: .5, rise: 1.4 });
  const H3 = archPts({ halfW: 1.10, base: -.88, spring: .5, rise: 1.3 });
  const H2 = archPts({ halfW: .94, base: -.82, spring: .5, rise: 1.2, lobes: 11 });
  const H1 = archPts({ halfW: .81, base: -.76, spring: .5, rise: 1.11 });

  // 0 · the photograph (very soft focus, never a face), lit from the front like a print and a little from within
  const photoMat = t => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .3, roughness: 1 });
  const photoFar = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 3.07), photoMat(farTex));
  const photoNear = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 3.07), photoMat(heroTex));
  photoNear.position.set(0, .35, .002); photoFar.position.set(0, .35, .004); // the sharp one is the opaque base; the soft one fades off in front (a see-through plane over a see-through plane drew a stray line)
  photoFar.material.transparent = true;
  photoFar.receiveShadow = photoNear.receiveShadow = true;
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  haze.position.set(0, .35, .006);
  const lamp = new THREE.PointLight(0xffd9aa, 0, 7, 2);
  lamp.position.set(0, .4, .18);
  const backing = plate(CW, CH, .12, [], paper(0xf0d6cc));
  backing.position.z = -.03;
  layers[0].add(backing, photoFar, photoNear, haze, lamp);

  // 1 · rose-gold foil rim, 2 · blush sheet with a pierced border, 3 · a paper garland draped along the third arch
  layers[1].add(plate(2.7, 5, .14, [H1], foil));
  layers[2].add(plate(2.85, 5.1, .14, [H2], paper(0xefcfc4)));
  layers[3].add(plate(2.95, 5.15, .13, [H3], paper(0xfbf1ea)));

  // the garland: sage leaves, blush paper roses, baby's breath, set along the rim of the third arch
  const garland = new THREE.Group();
  garland.position.z = DEPTH + .004;
  const leaves = [], roses = [], dots = [];
  { let acc = 0, k = 0;
    for (let i = 1; i < H3.length - 1; i++) {
      acc += H3[i].distanceTo(H3[i - 1]);
      if (acc < .16) continue;
      acc = 0;
      const t = H3[i + 1].clone().sub(H3[i - 1]).normalize(), n = V(-t.y, t.x), a = Math.atan2(t.y, t.x), p = H3[i];
      if (p.y < -.84) continue;
      const low = clamp01((.6 - p.y) / 1.4); // fuller toward the bottom corners, lighter overhead
      for (const sgn of [-1, 1]) if (rnd() < .5 + low * .5) leaves.push([p.x + n.x * .03, p.y + n.y * .03, a - Math.PI / 2 + sgn * rnd(.55, 1.05), rnd(.8, 1.25) * (.8 + low * .5), Math.floor(rnd(0, 3))]);
      if (k++ % 3 === 0) roses.push([p.x + n.x * .015, p.y + n.y * .015, rnd(0, 6.28), (.07 + low * .06) * rnd(.85, 1.15), Math.floor(rnd(0, 3))]);
      for (let j = 0; j < 2; j++) dots.push([p.x + n.x * rnd(-.07, .12) + rnd(-.05, .05), p.y + n.y * rnd(-.07, .12) + rnd(-.05, .05), rnd(.011, .02)]);
    }
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const inst = (geo, mat, list, place, colors) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { place(dummy, it); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (colors) im.setColorAt(i, col.set(colors[it[it.length - 1] % colors.length])); });
    im.castShadow = im.receiveShadow = true;
    garland.add(im);
  };
  const leafGeo = new THREE.ExtrudeGeometry(leafShape(.2, .05), { depth: .008, bevelEnabled: false });
  inst(leafGeo, paper(0xffffff), leaves, (d, [x, y, a, s]) => { d.position.set(x, y, 0); d.rotation.set(0, 0, a); d.scale.setScalar(s); }, ['#9CAF88', '#B3C29F', '#86A07A']);
  const roseMats = [0xf1b8b0, 0xe9a39b, 0xf6cdc6];
  inst(new THREE.ExtrudeGeometry(rosette(1, 8), { depth: .012, bevelEnabled: false, curveSegments: 6 }), paper(0xffffff), roses, (d, [x, y, a, s]) => { d.position.set(x, y, .004); d.rotation.set(0, 0, a); d.scale.setScalar(s); }, roseMats.map(c => '#' + c.toString(16)));
  inst(new THREE.ExtrudeGeometry(rosette(1, 8), { depth: .012, bevelEnabled: false, curveSegments: 6 }), paper(0xffffff), roses, (d, [x, y, a, s]) => { d.position.set(x, y, .016); d.rotation.set(0, 0, a + .4); d.scale.setScalar(s * .62); }, ['#D98C86', '#CF7F7A', '#E3A19B']);
  inst(new THREE.CylinderGeometry(1, 1, .014, 20).rotateX(Math.PI / 2), foil, roses, (d, [x, y, , s]) => { d.position.set(x, y, .034); d.rotation.set(0, 0, 0); d.scale.set(s * .2, s * .2, 1); });
  inst(new THREE.CylinderGeometry(1, 1, .01, 12).rotateX(Math.PI / 2), paper(0xfffaf4), dots, (d, [x, y, s]) => { d.position.set(x, y, .006); d.scale.set(s, s, 1); });
  layers[3].add(garland);
  { const rd = ringDots(H2, .105, .135);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.026, .026, .006, 14).rotateX(Math.PI / 2), foil, rd.length);
    rd.forEach((c, i) => { dummy.position.set(c.x, c.y, DEPTH + .002); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    layers[2].add(im); }

  // 4 · two hanging paper lanterns, each with its lamp glowing through the slits
  const glows = [], hang = [];
  [[-.9, 2.3, 1.62, .34, .56], [.92, 2.3, 1.98, .3, .5]].forEach(([x, top, len, w, h], i) => {
    const g = new THREE.Group();
    g.position.set(x, top, 0);
    const string = extrude(rrect(.012, len, .004, 0, -len / 2), .004, foil), body = extrude(lanternShape(w, h), .012, foil);
    body.position.set(0, -len - h, 0);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.set(w * 3, h * 2.4, 1); glow.position.set(0, -len - h * .45, -.04);
    g.add(string, body, glow);
    glows.push(glow); hang.push([g, i]);
    layers[4].add(g);
  });

  // 5 · the front sheet, with a double foil rule inside its edge. The words are printed on it by the page (DOM).
  const ring = (w, h, r, lw) => { const s = rrect(w, h, r); s.holes.push(new THREE.Path(rrect(w - 2 * lw, h - 2 * lw, r - lw).getPoints())); return extrude(s, .005, foil); };
  const front = plate(CW, CH, .12, [H5], paper(0xfffaf5));
  const r1 = ring(2.84, 5.04, .1, .016), r2 = ring(2.72, 4.92, .09, .009);
  r1.position.z = r2.position.z = DEPTH + .003;
  layers[5].add(front, r1, r2);

  /* the frame loop */
  const P = { k: 0, f: 0, flap: 0, out: 0, dive: 0, pop: 0, glow: .15, rack: 0 };
  const pivot = new THREE.Vector3(), fwd = new THREE.Vector3();
  let W = 0, H = 0, fw = 340, lastExt = 0;
  function resize() {
    W = innerWidth; H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    fw = face.getBoundingClientRect().width || Math.min(W * .96, H * .96 * CW / CH);
  }
  function tick(time) {
    if (scrollY > innerHeight * 1.2) return; // the sheet covers the stage
    if (innerWidth !== W || innerHeight !== H) resize();

    // the envelope
    ribbon.state.k = P.k; ribbon.state.f = P.f;
    ribbon.group.visible = P.f < .999 && P.dive < .6;
    if (ribbon.group.visible) ribbon.update(time);
    flapPivot.rotation.x = -Math.PI * easeIO(P.flap);
    flapPivot.position.z = lerp(FRONT + .004, -.004, ease(clamp01((P.flap - .45) / .55))); // the open flap comes down onto the linen
    const o = easeIO(P.out);
    card.position.set(0, lerp(Y_IN, Y_OUT, o), .008);
    card.rotation.z = Math.sin(o * Math.PI) * .03; // drawn out with a slight twist
    const ex = easeIO(clamp01((P.dive - .12) / .6));
    env.position.y = -ex * 9; env.rotation.z = ex * .2; env.visible = ex < .999;

    // the layers rise apart, back to front
    for (let i = 0; i < 6; i++) layers[i].position.z = i * lerp(GAP0, GAP1, backOut(clamp01((P.pop - i * .07) / .65)));
    const flick = 1 + Math.sin(time * 7.1) * .02 + Math.sin(time * 3.3 + 1) * .03;
    lamp.intensity = .35 * P.glow * flick * ease(clamp01(P.pop * 2));
    haze.material.opacity = .32 * P.glow * flick;
    glows.forEach(g => g.material.opacity = .8 * P.glow * flick);
    hang.forEach(([g, i]) => { g.rotation.z = Math.sin(time * .9 + i * 2.1) * .03 * clamp01(P.pop * 3); });
    photoFar.visible = P.rack < .999;
    photoFar.material.opacity = 1 - ease(P.rack);

    // the camera: from above the flat-lay, to the card, filling the width of the page's frame
    const dv = easeIO(P.dive);
    card.updateMatrixWorld(true);
    front.localToWorld(fwd.set(0, 0, 0));
    pivot.set(0, .3, .1).lerp(fwd, dv);
    const aspect = W / H;
    const s0 = Math.max(EW / .72, EH / .64 * aspect), s1 = CW * SC * W / fw;
    const width = s0 * Math.pow(s1 / s0, dv), fov = lerp(24, 40, dv); // a dolly-zoom: the layers' depth grows as it closes in
    const d = width / (2 * Math.tan(fov * Math.PI / 360) * aspect);
    camera.fov = fov; camera.updateProjectionMatrix();
    const amp = lerp(.06, 1, dv);
    const az = S.tiltX * .17 * amp + Math.sin(time * .23) * .012, el = -S.tiltY * .12 * amp + Math.sin(time * .17) * .008;
    camera.position.set(pivot.x + d * Math.sin(az) * Math.cos(el), pivot.y + d * Math.sin(el), pivot.z + d * Math.cos(az) * Math.cos(el));
    camera.lookAt(pivot);

    // the window light follows the guest's tilt, so the shadows between the layers move
    key.position.set(pivot.x - 1.3 + S.tiltX * 1.5, pivot.y + 2.4 - S.tiltY * 1.1, pivot.z + 8);
    key.target.position.copy(pivot);
    const ext = lerp(5.6, 3.5, dv);
    if (Math.abs(ext - lastExt) > .01) { Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); key.shadow.camera.updateProjectionMatrix(); lastExt = ext; }
    renderer.render(scene, camera);
  }

  resize();
  tick(0);
  await renderer.compileAsync(scene, camera); // shaders are built before the guest can tap
  return { p: P, tick, resize };
}
