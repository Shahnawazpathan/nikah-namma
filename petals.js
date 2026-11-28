// Three.js layer: instanced rose / jasmine / marigold petals, golden dust, and the closing floral arch.
import * as THREE from 'three';

const JASMINE = 0xfffbf2, MARIGOLD = 0xedb79e;
const PALETTE = [[0xe8c4c0, .36], [0xf2d9d2, .12], [0x9e2b3a, .17], [JASMINE, .21], [MARIGOLD, .14]];
const rand = (a, b) => a + Math.random() * (b - a);

export function initScene(S) {
  const canvas = document.getElementById('gl');
  const mobile = innerWidth < 760;
  const low = (navigator.hardwareConcurrency || 4) <= 4;
  // throws when WebGL is unavailable; app.js then falls back to CSS petals
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 60);
  camera.position.z = 8;
  const tanHalf = Math.tan(Math.PI / 8);
  const halfH = z => (8 - z) * tanHalf;
  // warm ground bounce so petal undersides stay soft and creamy, never grey
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xf3e3cf, 2.3));
  const candle = new THREE.DirectionalLight(0xffe0b0, 1.1);
  candle.position.set(2, 4, 6);
  scene.add(candle);

  // one curved, cupped petal; every petal and every rose is an instance of it
  const geo = new THREE.PlaneGeometry(1, 1, 4, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = pos.getY(i) + .5; // 0 = base, 1 = tip
    const half = Math.pow(Math.sin(Math.PI * Math.pow(v, .62)), .5) * .46; // narrow base, round rose-petal top
    const x = pos.getX(i) * 2 * half;
    pos.setXYZ(i, x, v - .5, 1.1 * x * x - .22 * v * v);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7 });

  const color = new THREE.Color(), dummy = new THREE.Object3D(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  let W = 0, H = 0, aspect = 1;

  /* ---------- falling petals ---------- */
  const N = mobile ? (low ? 48 : 72) : 90;
  const petals = new THREE.InstancedMesh(geo, mat, N);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  scene.add(petals);
  const ps = Array.from({ length: N }, (_, i) => {
    let r = Math.random(), hex = PALETTE[0][0];
    for (const [c, w] of PALETTE) if ((r -= w) < 0) { hex = c; break; }
    petals.setColorAt(i, color.setHex(hex).offsetHSL(0, 0, rand(-.04, .04)));
    petals.setMatrixAt(i, ZERO);
    return { alive: false, kx: hex === JASMINE ? .5 : hex === MARIGOLD ? .7 : 1 };
  });
  function spawn(p, y) {
    p.z = rand(-7, 2.5); // nothing so close to the lens that it hides the words
    const h = halfH(p.z);
    p.x = rand(-h * aspect, h * aspect);
    p.y = y ?? h + rand(.2, 2.5);
    p.vy = rand(.28, .6);
    p.sc = rand(.18, .32) * (p.kx < 1 ? .8 : 1);
    p.rx = rand(0, 6.3); p.ry = rand(0, 6.3); p.rz = rand(0, 6.3);
    p.wx = rand(-1.4, 1.4); p.wy = rand(-1.2, 1.2); p.wz = rand(-.8, .8);
    p.ph = rand(0, 6.3); p.life = 0; p.alive = true;
  }
  let boost = 0;
  function burst() { // the opening and the final shower
    boost = 1;
    for (const p of ps) { spawn(p); p.y += rand(0, 6); }
  }

  /* ---------- golden dust (all motion on the GPU) ---------- */
  const DN = mobile ? 90 : 200;
  const dpos = new Float32Array(DN * 3), dseed = new Float32Array(DN);
  for (let i = 0; i < DN; i++) { dpos.set([rand(-10, 10), rand(-6, 6), rand(-6, 4)], i * 3); dseed[i] = Math.random(); }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute('aSeed', new THREE.BufferAttribute(dseed, 1));
  const du = { uTime: { value: 0 }, uScroll: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: renderer.getPixelRatio() } };
  const dust = new THREE.Points(dgeo, new THREE.ShaderMaterial({
    uniforms: du, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float uTime, uScroll, uPx; attribute float aSeed; varying float vTw;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + 6. + uTime * (.05 + aSeed * .07) + uScroll * (.6 + aSeed * .4), 12.) - 6.;
        p.x += sin(uTime * .3 + aSeed * 12.) * .25;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (1.6 + aSeed * 3.4) * uPx * (8. / -mv.z);
        vTw = .25 + .75 * pow(.5 + .5 * sin(uTime * (.8 + aSeed * 1.7) + aSeed * 40.), 3.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpacity; varying float vTw;
      void main(){
        float a = smoothstep(.5, 0., length(gl_PointCoord - .5));
        gl_FragColor = vec4(mix(vec3(.8,.56,.5), vec3(1.,.9,.86), a), a * a * vTw * uOpacity);
      }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  /* ---------- closing floral arch: roses, baby's breath and leaves close from both sides to the apex ---------- */
  const parts = [];
  const R = mobile ? 9 : 11;
  const ROSES = [0xe6a1ad, 0xf7dad6, 0xfcf2ec, 0xd48593]; // dusty pink, blush, ivory, deeper rose: no crimson
  // rings of overlapping, increasingly upright petals: open outside, a tight bud in the middle
  const addRose = (f, side, ci, big = 1) => [[6, .45, .3, 1.3], [5, .9, .23, 1.25], [4, 1.25, .16, 1.15], [3, 1.5, .1, 1]].forEach(([n, tilt, s, kx], ring) => {
    for (let j = 0; j < n; j++) parts.push({ f, side, a: j / n * 6.283 + ring * .55 + rand(0, .3), tilt, s: s * big, kx, z: ring * .03, hex: ROSES[ci], dl: -ring * .05 });
  });
  for (const side of [-1, 1]) {
    for (let k = 0; k < R; k++) {
      const f = (k + .5) / R;
      addRose(f, side, (k + (side > 0 ? 1 : 0)) % 4);
      parts.push({ f, side, leaf: 1, s: .3, kx: .45, z: -.05, hex: 0x7c9a68, dl: 0 }, { f, side, leaf: -1, s: .26, kx: .45, z: -.05, hex: 0x8aa877, dl: 0 });
    }
  }
  addRose(1, 0, 0, 1.3);
  // velvety rose petals, and baby's breath (tiny white florets) between the roses
  const roseMat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .6, sheen: .9, sheenRoughness: .45, sheenColor: new THREE.Color('#ffffff'), transparent: true });
  const arch = new THREE.InstancedMesh(geo.clone().translate(0, .5, 0), roseMat, parts.length); // pivot at petal base
  const buds = [];
  for (const side of [-1, 1]) for (let k = 0; k < R - 1; k++) for (let j = 0; j < 9; j++) buds.push({ f: (k + 1) / R + rand(-.02, .02), side, ox: rand(-.14, .14), oy: rand(-.14, .14), s: rand(.022, .038) });
  const budMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, transparent: true });
  const bb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), budMat, buds.length);
  bb.frustumCulled = false;
  buds.forEach((q, i) => bb.setMatrixAt(i, ZERO));
  arch.frustumCulled = false;
  parts.forEach((q, i) => { arch.setColorAt(i, color.setHex(q.hex).offsetHSL(0, 0, q.dl + rand(-.03, .03))); arch.setMatrixAt(i, ZERO); });
  const group = new THREE.Group();
  group.add(arch, bb);
  scene.add(group);

  let pts = [], U = 1, lastG = -1;
  function archDims() { // left half of the same pointed Mughal arch used across the site (box 100x160)
    const vh = 2 * halfH(0), vw = vh * aspect;
    const GH = vh * .86, GW = Math.min(vw * .8, GH * .72);
    U = Math.min(1.25, GW / 2.75);
    const box = [];
    for (let i = 0; i <= 30; i++) box.push([0, 160 - 93 * i / 30]);
    for (let i = 1; i <= 90; i++) {
      const t = i / 90, s = 1 - t;
      box.push([3 * s * t * t * 38 + t ** 3 * 50, s ** 3 * 67 + 3 * s * s * t * 26 + 3 * s * t * t * 22]);
    }
    pts = box.map(([x, y]) => ({ x: (x - 50) / 100 * GW, y: (80 - y) / 160 * GH, d: 0 }));
    for (let i = 1; i < pts.length; i++) pts[i].d = pts[i - 1].d + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lastG = -1;
  }
  function at(f) {
    const d = f * pts[pts.length - 1].d;
    let i = 1;
    while (i < pts.length - 1 && pts[i].d < d) i++;
    const a = pts[i - 1], b = pts[i], t = (d - a.d) / (b.d - a.d || 1), len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: (b.x - a.x) / len, ty: (b.y - a.y) / len };
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function placeArch() {
    parts.forEach((q, i) => {
      const vis = Math.min(1, Math.max(0, (S.garland * 1.12 - q.f * .95) / .17));
      if (vis <= 0) return arch.setMatrixAt(i, ZERO);
      const e = 1 - Math.pow(1 - vis, 3);
      const p = at(q.f), m = q.side || 1;
      const ox = -p.ty * (q.out || 0) * U, oy = p.tx * (q.out || 0) * U; // outward normal of the left side
      v3.set((p.x + ox) * m, p.y + oy, q.z);
      if (q.leaf) {
        let ang = Math.atan2(p.ty, p.tx) + (q.leaf > 0 ? .6 : Math.PI - .6);
        if (m > 0) ang = Math.PI - ang;
        qa.setFromAxisAngle(Z, ang - Math.PI / 2 + (1 - e) * .8).multiply(qb.setFromAxisAngle(X, .25));
      } else {
        qa.setFromAxisAngle(Z, q.a + (1 - e) * 1.4).multiply(qb.setFromAxisAngle(X, q.tilt));
      }
      const s = q.s * e * U;
      arch.setMatrixAt(i, m4.compose(v3, qa, s3.set(s * q.kx, s, s)));
    });
    arch.instanceMatrix.needsUpdate = true;
    buds.forEach((q, i) => {
      const vis = Math.min(1, Math.max(0, (S.garland * 1.12 - q.f * .95) / .17));
      if (vis <= 0) return bb.setMatrixAt(i, ZERO);
      const p = at(q.f), m = q.side, e = 1 - Math.pow(1 - vis, 3);
      bb.setMatrixAt(i, m4.compose(v3.set((p.x - p.ty * .16 * U + q.ox * U) * m, p.y + p.tx * .16 * U + q.oy * U, .04), qa.identity(), s3.setScalar(q.s * e * U)));
    });
    bb.instanceMatrix.needsUpdate = true;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h; aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    archDims();
  }

  /* ---------- frame loop (driven by gsap.ticker) ---------- */
  let last = 0;
  function tick(time) {
    if (!S.started) { last = time; return; }
    const dt = Math.min(.05, time - last || .016);
    last = time;
    resize();
    const v = S.velocity, wpp = 2 * halfH(0) / H;
    boost = Math.max(0, boost - dt / 6);
    const target = boost > 0 ? N : Math.round(N * S.intensity);
    const spinK = 1 + Math.min(3, Math.abs(v) * .05);

    for (let i = 0; i < N; i++) {
      const p = ps[i];
      if (!p.alive) { if (i < target) spawn(p); else continue; }
      const h = halfH(p.z), w = h * aspect + .6;
      p.y += -p.vy * (1 + boost * .8) * dt + v * wpp * .9; // fall + move with the scroll (depth parallax)
      p.x += (Math.sin(time * .6 + p.ph) * .3 + S.tiltX * .8) * dt; // sway + wind from phone tilt
      p.rx += p.wx * dt * spinK; p.ry += p.wy * dt * spinK; p.rz += p.wz * dt * spinK;
      p.life = Math.min(1, p.life + dt * .8);
      if (p.y < -h - .6) {
        if (i < target) spawn(p);
        else { p.alive = false; petals.setMatrixAt(i, ZERO); continue; }
      } else if (p.y > h + 3) p.y = -h - .5;
      if (p.x > w) p.x = -w; else if (p.x < -w) p.x = w;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx + Math.sin(time * 1.8 + p.ph) * .5, p.ry, p.rz);
      const s = p.sc * (1 - Math.pow(1 - p.life, 3));
      dummy.scale.set(s * p.kx, s, s);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;

    du.uTime.value = time;
    du.uScroll.value += v * wpp * .5;
    du.uOpacity.value += (S.dust - du.uOpacity.value) * .03;

    // keep the floral arch glued to the closing section, wherever it is on screen
    const r = S.closing.getBoundingClientRect();
    const fade = Math.min(1, Math.max(0, 1 + r.top / (H * .45))); // the arch fades away as the closing scrolls off, never cut mid-screen
    roseMat.opacity = budMat.opacity = fade;
    group.visible = fade > 0 && r.bottom > 0 && r.top < H;
    if (group.visible) {
      group.position.y = -(r.top + r.height / 2 - H / 2) * wpp;
      group.scale.setScalar(.92 + .08 * fade);
      group.rotation.y = Math.sin(time * .35) * .06 + S.tiltX * .12;
      group.rotation.x = -S.tiltY * .06;
      if (Math.abs(S.garland - lastG) > .0005) { placeArch(); lastG = S.garland; }
    }

    camera.position.x = S.tiltX * .5;
    camera.position.y = -S.tiltY * .35;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  return { tick, burst };
}
