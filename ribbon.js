// A rose-gold satin ribbon tied in a bow around the envelope, in Three.js.
// Satin look: silk sheen and stretched highlights along the weave, soft studio reflections, and a real soft
// shadow cast onto the envelope. Tapping unties it the way a ribbon really comes undone: a small tug, one loop
// slips through the knot and then the other, the knot lets go, the band loosens off both sides and the tails fall.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const VIEW_W = 5.2, VIEW_H = 4.4, FOV = 28; // world units; the envelope is 4 wide, the knot sits at the origin
const HW = .17, COLS = 5;                   // half the ribbon width; vertices across it (lets the satin curve)
const clamp01 = x => Math.min(1, Math.max(0, x));
const ease = x => x * x * (3 - 2 * x);

export function mountRibbon(envelope) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ribbon-gl';
  canvas.setAttribute('aria-hidden', 'true');
  envelope.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the rose gold true while taming highlights
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .85;
  const camera = new THREE.PerspectiveCamera(FOV, VIEW_W / VIEW_H, .1, 50);
  camera.position.z = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const key = new THREE.DirectionalLight(0xfff4ee, 1.7);
  key.position.set(-1.5, 2.6, 6);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 20 });
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -.0004;
  key.shadow.normalBias = .02;
  scene.add(key);
  // invisible surface on the envelope that only shows the ribbon's shadow
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(VIEW_W * 1.3, VIEW_H * 1.3), new THREE.ShadowMaterial({ color: 0x6b3a33, opacity: .26 }));
  catcher.receiveShadow = true;
  scene.add(catcher);

  // rose-gold satin across the width: darker toward the folds, a pale woven selvedge on each edge
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d'), shade = g.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, '#B57A73'); shade.addColorStop(.5, '#E6B3AB'); shade.addColorStop(1, '#B57A73');
  g.fillStyle = shade; g.fillRect(0, 0, 4, 128);
  g.fillStyle = '#B0705F'; g.fillRect(0, 5, 4, 2); g.fillRect(0, 121, 4, 2);
  g.fillStyle = '#F8E2DA'; g.fillRect(0, 8, 4, 4); g.fillRect(0, 116, 4, 4);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshPhysicalMaterial({
    map, roughness: .34, metalness: 0, side: THREE.DoubleSide,
    sheen: .6, sheenRoughness: .35, sheenColor: new THREE.Color('#FFE9E2'),
    anisotropy: .8, // satin: highlights stretch along the weave
  });

  const state = { k: 0, f: 0 }; // k: untie (tug, loops slip through, knot lets go), f: band slides off, tails fall
  const pieces = [];
  // a ribbon strip: rows of COLS vertices along a path that fn() redraws every frame
  function piece(rows, fn, { cup = .02, notch = 0 } = {}) {
    const geo = new THREE.BufferGeometry(), uv = new Float32Array(rows * COLS * 2), idx = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < COLS; j++) uv.set([i / (rows - 1), j / (COLS - 1)], (i * COLS + j) * 2);
      if (i) for (let j = 0; j < COLS - 1; j++) { const a = (i - 1) * COLS + j; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * COLS * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    pieces.push({ geo, rows, fn, cup, notch, C: Array.from({ length: rows }, () => new THREE.Vector3()), W: Array.from({ length: rows }, () => new THREE.Vector3()) });
  }
  const T = new THREE.Vector3(), N = new THREE.Vector3(), Wn = new THREE.Vector3();
  function build(p, time) {
    const { geo, rows, fn, cup, notch, C, W } = p, pos = geo.attributes.position.array;
    for (let i = 0; i < rows; i++) fn(i / (rows - 1), time, C[i], W[i]);
    for (let i = 0; i < rows; i++) {
      T.subVectors(C[Math.min(rows - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
      Wn.copy(W[i]).normalize();
      N.crossVectors(T, Wn).normalize(); // the ribbon's face normal: lets the cross-section cup like real satin
      for (let j = 0; j < COLS; j++) {
        const a = -1 + 2 * j / (COLS - 1), back = i === rows - 1 ? notch * (1 - Math.abs(a)) : 0; // swallow-tail cut
        const o = (i * COLS + j) * 3;
        pos[o] = C[i].x + W[i].x * a + N.x * cup * (1 - a * a) - T.x * back;
        pos[o + 1] = C[i].y + W[i].y * a + N.y * cup * (1 - a * a) - T.y * back;
        pos[o + 2] = C[i].z + W[i].z * a + N.z * cup * (1 - a * a) - T.z * back;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeTangents();
  }

  let tugX = 0, tugY = 0;
  const side = s => s > 0 ? clamp01(state.k * 1.7) : clamp01(state.k * 1.7 - .7); // right loop goes first, then left
  for (const s of [-1, 1]) {
    // band across the envelope, tucking behind its edge; when untied it lifts, loosens and slides away
    piece(30, (t, time, c, w) => {
      const x = t * 2.2, f = state.f, lift = Math.sin(Math.PI * Math.min(1, f * 1.6)) * .18;
      c.set(s * (x + f * f * 3.8), -f * f * x * .35 + Math.sin(t * 6 + time * 8) * .05 * f, (x > 1.9 ? -(x - 1.9) * 1.6 : .015) + lift * (1 - t * .3));
      w.set(0, HW, 0);
    }, { cup: .004 });
    // bow loops: rounded and puffy, pinched at the knot; as one is pulled through it shrinks and droops
    piece(64, (t, time, c, w) => {
      const th = t * Math.PI * 2, ks = side(s), sc = (1 - ease(ks)) * (1 + Math.sin(time * 1.4 + s) * .012);
      const x = (.62 - .62 * Math.cos(th)) * sc;
      c.set(s * x + tugX, x * .32 + .03 * Math.sin(th) - ks * .25 * x + tugY, .14 + .3 * Math.sin(th) * sc);
      const h = HW * 1.25 * (.28 + .72 * Math.pow(Math.sin(th / 2), .8)) * (1 - ks * .6);
      w.set(-s * Math.sin(.22) * h, Math.cos(.22) * h, 0);
    }, { cup: .035 });
    // tails: hang with a gentle S, sway, slip longer as their loop is pulled through, then fall away
    piece(44, (t, time, c, w) => {
      const ks = side(s), f = state.f, L = 1 + ease(ks) * .6;
      c.set(s * (.07 + .48 * t * L + f * 1.1 * t) + Math.sin(time * 1.3 + s * 2 + t * 2.5) * .05 * t + tugX * (1 - t),
        -.05 - 1.4 * t * L - f * f * 5 + tugY, .17 + .1 * Math.sin(t * 3.4) - f * .3 * t);
      const tw = .45 * t + .3 * Math.sin(time * .9 + t * 4) * t + f * 3.4 * t;
      w.set(Math.cos(tw) * .94 * HW, Math.cos(tw) * .35 * s * HW, Math.sin(tw) * HW);
    }, { cup: .02, notch: .16 });
  }
  // the knot wrapping the gathered loops; it lets go once both loops are through
  piece(36, (t, time, c, w) => {
    const th = t * Math.PI * 2, kn = 1 - ease(clamp01(state.k * 1.3 - .3)) * .9;
    c.set(Math.sin(th) * .14 * kn + tugX, Math.sin(th * 2) * .01 + tugY, .15 + Math.cos(th) * .1 * kn);
    w.set(0, HW * .85 * kn, 0);
  }, { cup: .015 });

  let cw = 0, ch = 0;
  function tick(time) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (w !== cw || h !== ch) { cw = w; ch = h; renderer.setSize(w, h, false); }
    const tug = Math.sin(Math.PI * clamp01(state.k / .22)) * .07; // the first little pull on the right tail
    tugX = tug; tugY = -tug * .4;
    for (const p of pieces) build(p, time);
    renderer.render(scene, camera);
  }
  function dispose() {
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss(); // free the GPU context for the petals
    canvas.remove();
  }
  return { canvas, state, tick, dispose };
}
