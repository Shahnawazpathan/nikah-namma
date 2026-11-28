// A satin ribbon tied in a bow around the envelope, in Three.js.
// Tapping unties it: the loops pull through the knot, the band slides off both sides, the tails fall away.
import * as THREE from 'three';

const VIEW_W = 5.2, VIEW_H = 4.4, FOV = 28; // world units; the envelope is 4 wide, the knot sits at the origin
const HW = .17;                             // half the ribbon's width

export function mountRibbon(envelope) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ribbon-gl';
  canvas.setAttribute('aria-hidden', 'true');
  envelope.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, VIEW_W / VIEW_H, .1, 50);
  camera.position.z = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  scene.add(new THREE.HemisphereLight(0xffffff, 0xeadfcb, 1.6));
  const key = new THREE.DirectionalLight(0xfff6e6, 2.4);
  key.position.set(2, 3, 5);
  const rim = new THREE.DirectionalLight(0xffd9cc, 1.2);
  rim.position.set(-3, -2, 2);
  scene.add(key, rim);

  // emerald satin with a fine gold selvedge along both edges
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d'), shade = g.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, '#B97A6E'); shade.addColorStop(.5, '#E6B4A6'); shade.addColorStop(1, '#B97A6E'); // rose-gold satin
  g.fillStyle = shade; g.fillRect(0, 0, 4, 128);
  g.fillStyle = '#FBE8E2'; g.fillRect(0, 9, 4, 5); g.fillRect(0, 114, 4, 5);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: .4, metalness: .05, sheen: 1, sheenRoughness: .3, sheenColor: new THREE.Color('#FFF0EB'), side: THREE.DoubleSide });

  const state = { k: 0, f: 0 }; // k: untie (loops pull through the knot), f: band slides off, tails fall
  const pieces = [];
  // a ribbon strip: rows of three vertices (edge, centre, edge) along a path that fn() redraws every frame
  function piece(rows, fn, notch = false) {
    const geo = new THREE.BufferGeometry(), uv = new Float32Array(rows * 6), idx = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < 3; j++) uv.set([i / (rows - 1), j / 2], (i * 3 + j) * 2);
      if (i) for (let j = 0; j < 2; j++) { const a = (i - 1) * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 9), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    pieces.push({ geo, rows, fn, notch });
  }
  const C = new THREE.Vector3(), Wv = new THREE.Vector3(), P = new THREE.Vector3();
  function build({ geo, rows, fn, notch }, time) {
    const pos = geo.attributes.position.array;
    for (let i = 0; i < rows; i++) {
      fn(i / (rows - 1), time, C, Wv);
      const m = notch && i === rows - 1 ? 3 : 0; // swallow-tail cut: pull the centre of the last row back up
      pos.set([C.x - Wv.x, C.y - Wv.y, C.z - Wv.z, C.x + (P.x - C.x) * m, C.y + (P.y - C.y) * m, C.z + (P.z - C.z) * m, C.x + Wv.x, C.y + Wv.y, C.z + Wv.z], i * 9);
      P.copy(C);
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }

  for (const s of [-1, 1]) {
    // band across the envelope, tucking behind its edge
    piece(26, (t, time, c, w) => {
      const x = t * 2.2, f = state.f;
      c.set(s * (x + f * f * 3.6), Math.sin(t * 7 + time * 9) * .05 * f, x > 1.9 ? -(x - 1.9) * 1.6 : .02);
      w.set(0, HW, 0);
    });
    // bow loops: the ribbon's face toward us, pinched at the knot, lifting slightly outward
    piece(44, (t, time, c, w) => {
      const th = t * Math.PI * 2, k = state.k, sc = (1 - k) * (1 + Math.sin(time * 1.4 + s) * .015);
      const x = (.58 - .58 * Math.cos(th)) * sc;
      c.set(s * x, x * .3 + Math.sin(th) * .02, .12 + .32 * Math.sin(th) * sc);
      const h = HW * 1.2 * (.3 + .7 * Math.sin(th / 2)) * (1 - k * .7);
      w.set(-s * Math.sin(.2) * h, Math.cos(.2) * h, 0);
    });
    // tails: hang from the knot, sway and twist gently, slip longer as the bow unties, then fall
    piece(30, (t, time, c, w) => {
      const { k, f } = state, L = 1 + k * .55;
      c.set(s * (.06 + .5 * t * L + f * .9 * t) + Math.sin(time * 1.3 + s * 2 + t * 2.5) * .05 * t,
        -.04 - 1.4 * t * L - f * f * 4.5, .16 + .08 * Math.sin(t * 3.2));
      const tw = .5 * t + .35 * Math.sin(time * .9 + t * 4) * t + f * 3 * t;
      w.set(Math.cos(tw) * .94 * HW, Math.cos(tw) * .35 * s * HW, Math.sin(tw) * HW);
    }, true);
  }
  // the knot wrapping the gathered loops
  piece(26, (t, time, c, w) => {
    const th = t * Math.PI * 2, s = 1 - state.k * .85;
    c.set(Math.sin(th) * .13 * s, 0, .14 + Math.cos(th) * .09 * s);
    w.set(0, HW * .8 * s, 0);
  });

  let cw = 0, ch = 0;
  function tick(time) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (w !== cw || h !== ch) { cw = w; ch = h; renderer.setSize(w, h, false); }
    for (const p of pieces) build(p, time);
    renderer.render(scene, camera);
  }
  function dispose() {
    renderer.dispose();
    renderer.forceContextLoss(); // free the GPU context for the petals
    canvas.remove();
  }
  return { canvas, state, tick, dispose };
}
