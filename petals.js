// Three.js layer: rose / jasmine / marigold petals and golden dust, falling BEHIND the cards.
// The canvas sits at z-index 1, the cards at z-index 2+, so a petal can never land on the words.
// Petals share one wind field, so a gust visibly travels across the table instead of every
// petal swaying on its own private clock.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const JASMINE = 0xfffbf2, MARIGOLD = 0xedb79e;
const PALETTE = [[0xebc9c3, .36], [0xf4dcd6, .12], [0x9e2b3a, .17], [JASMINE, .21], [MARIGOLD, .14]];
const rand = (a, b) => a + Math.random() * (b - a);

/* one shared wind field: three summed octaves, evaluated at a point in space and time */
function wind(x, y, z, t, out) {
  const g = .55 + .45 * Math.sin(t * .13 + Math.sin(t * .05) * 2); // the whole room breathes in and out
  out.x = (Math.sin(t * .21 + x * .35 + y * .2) * .6 + Math.sin(t * .47 + y * .5 + 1.7) * .3 + Math.sin(t * .9 + z * .8) * .12) * g;
  out.y = (Math.sin(t * .17 + x * .3 + 2.1) * .25 + Math.sin(t * .53 + x * .6) * .1) * g;
  return out;
}

/* the petal, shared with the resting petals in stage.js */
export function petalGeometry() {
  /* ---------- the petal ----------
     A real 2D profile, not a deformed plane: a wide rounded fan with a shallow notch at the tip,
     narrowing to a claw at the base. Then it is bent, and given a little thickness so an edge-on
     petal shows a warm rim instead of vanishing to a hairline. */
  const prof = new THREE.Shape();
  prof.moveTo(0, -.5);                                              // the claw
  prof.bezierCurveTo(.16, -.44, .46, -.16, .48, .16);               // right flank, widening
  prof.bezierCurveTo(.5, .38, .36, .5, .18, .5);                    // right shoulder
  prof.bezierCurveTo(.1, .5, .05, .46, 0, .42);                     // into the notch
  prof.bezierCurveTo(-.05, .46, -.1, .5, -.18, .5);                 // out of the notch
  prof.bezierCurveTo(-.36, .5, -.5, .38, -.48, .16);                // left shoulder
  prof.bezierCurveTo(-.46, -.16, -.16, -.44, 0, -.5);               // left flank, back to the claw
  const geo = new THREE.ExtrudeGeometry(prof, { depth: .012, bevelEnabled: false, curveSegments: 22 });
  geo.translate(0, 0, -.006);
  { // curl and cup as functions of the profile's own coordinates
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, p.getZ(i) + 1.1 * x * x - .2 * y * y);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

export function initScene(S) {
  const canvas = document.getElementById('gl');
  const mobile = innerWidth < 760;
  const low = (navigator.hardwareConcurrency || 4) <= 4;
  // throws when WebGL is unavailable; app.js then falls back to CSS petals
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping; // same pipeline as the ribbon
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; // something to reflect, so petals are not plastic
  scene.environmentIntensity = .55;
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 60);
  camera.position.z = 8;
  const tanHalf = Math.tan(Math.PI / 8);
  const halfH = z => (8 - z) * tanHalf;
  // warm ground bounce so petal undersides stay creamy, never grey
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xf3e3cf, 1.5));
  const candle = new THREE.DirectionalLight(0xffe6c4, 1.5);
  candle.position.set(2, 4, 6);
  scene.add(candle);

  const geo = petalGeometry();
  const mat = new THREE.MeshPhysicalMaterial({
    side: THREE.DoubleSide, roughness: .62,
    sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#fff1ea'),
  });

  const color = new THREE.Color(), dummy = new THREE.Object3D(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const w = { x: 0, y: 0 };
  let W = 0, H = 0, aspect = 1;

  /* ---------- falling petals ---------- */
  const N = mobile ? (low ? 40 : 60) : 78;
  const petals = new THREE.InstancedMesh(geo, mat, N);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  scene.add(petals);
  const ps = Array.from({ length: N }, (_, i) => {
    let r = Math.random(), hex = PALETTE[0][0];
    for (const [c, wt] of PALETTE) if ((r -= wt) < 0) { hex = c; break; }
    petals.setColorAt(i, color.setHex(hex).offsetHSL(0, 0, rand(-.04, .04)));
    petals.setMatrixAt(i, ZERO);
    return { alive: false, kx: hex === JASMINE ? .55 : hex === MARIGOLD ? .72 : 1, vx: 0, vy: 0 };
  });
  function spawn(p, y) {
    p.z = rand(-7, 1.5); // nothing close enough to the lens to read as a blocker
    const h = halfH(p.z);
    p.x = rand(-h * aspect, h * aspect);
    p.y = y ?? h + rand(.2, 2.5);
    p.fall = rand(.3, .62);
    p.mass = rand(.7, 1.4);          // light petals snap to the wind, heavy ones lag
    p.sc = rand(.2, .34) * (p.kx < 1 ? .82 : 1);
    p.curl = rand(.7, 1.3);
    p.phase = rand(0, 6.3); p.spin = rand(0, 1.6);
    p.axis = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    p.wob = rand(0, 6.3);
    p.vx = 0; p.vy = 0;
    p.life = 0; p.alive = true;
  }
  let boost = 0;
  function burst() { // the opening and the final shower
    boost = 1;
    for (const p of ps) { spawn(p); p.y += rand(0, 6); }
  }

  /* ---------- golden dust (all motion on the GPU) ---------- */
  const DN = mobile ? 90 : 190;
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

  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw === W && ch === H) return;
    W = cw; H = ch; aspect = cw / ch;
    renderer.setSize(cw, ch, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  /* ---------- frame loop (driven by gsap.ticker) ---------- */
  const UP = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  let last = 0;
  function tick(time) {
    if (!S.started) { last = time; return; }
    const dt = Math.min(.05, time - last || .016);
    last = time;
    resize();
    const v = S.velocity, wpp = 2 * halfH(0) / H;
    boost = Math.max(0, boost - dt / 6);
    const target = boost > 0 ? N : Math.round(N * S.intensity);

    for (let i = 0; i < N; i++) {
      const p = ps[i];
      if (!p.alive) { if (i < target) spawn(p); else continue; }
      const h = halfH(p.z), half = h * aspect + .6;
      // every petal reads the same field, so neighbours agree and the gust travels
      wind(p.x, p.y, p.z, time, w);
      const k = 1 - Math.exp(-dt * 3.2 / p.mass); // inertia: approach the field, lighter petals faster
      p.vx += (w.x * .9 - p.vx) * k;
      p.vy += (w.y * .3 - p.vy) * k;
      p.y += (-p.fall * (1 + boost * .8) + p.vy) * dt + v * wpp * .9; // fall + move with the scroll (depth parallax)
      p.x += p.vx * dt;
      p.life = Math.min(1, p.life + dt * .8);
      if (p.y < -h - .6) {
        if (i < target) spawn(p);
        else { p.alive = false; petals.setMatrixAt(i, ZERO); continue; }
      } else if (p.y > h + 3) p.y = -h - .5;
      if (p.x > half) p.x = -half; else if (p.x < -half) p.x = half;
      // flutter, not spin: an oscillation around a slowly precessing axis, driven by local airspeed
      const air = 1 + .6 * Math.abs(p.vy) + Math.abs(p.vx) * .5;
      p.phase += dt * (2.1 + p.spin) * air;
      p.axis.applyAxisAngle(UP, dt * .35);
      qa.setFromAxisAngle(p.axis, Math.sin(p.phase) * 1.15 * p.curl);
      qb.setFromAxisAngle(UP, Math.sin(p.phase * .37 + p.wob) * .38); // a second, slower wobble kills the mechanical read
      dummy.position.set(p.x, p.y, p.z);
      dummy.quaternion.copy(qa).multiply(qb);
      const s = p.sc * (1 - Math.pow(1 - p.life, 3));
      dummy.scale.set(s * p.kx, s, s);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;

    du.uTime.value = time;
    du.uScroll.value += v * wpp * .5;
    du.uOpacity.value += (S.dust - du.uOpacity.value) * .03;

    // the light drifts on a slow path, so petals and paper re-shade even when nothing is touched
    candle.position.set(2 + Math.sin(time * .09) * .9, 4 + Math.cos(time * .07) * .5, 6);
    camera.position.x = S.tiltX * .5;
    camera.position.y = -S.tiltY * .35;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  return { tick, burst };
}
