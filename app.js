// Nikah invitation — one continuous take, then one sheet.
// stage.js draws the scene from a handful of numbers (stage.p); the GSAP timeline below tweens them, and also
// reveals the words printed on the card. Everything after the take is a normal scrolling page.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x));

// shared with the stage (tilt) and the WebGL petals (velocity, intensity)
const S = { started: false, velocity: 0, tiltX: 0, tiltY: 0, intensity: 1, dust: .6 };
let stage = null, three = null, tl = null;

history.scrollRestoration = 'manual';
scrollTo(0, 0);

/* ───────────── countdown ───────────── */
const NIKAH = Date.parse('2027-01-04T18:15:00+05:30'); // Maghrib in Mumbra on 4 Jan is ~6:13 PM
const END = Date.parse('2027-01-04T23:00:00+05:30');
const cd = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), note: $('#cd-note') };
function countdown() {
  const now = Date.now(), ms = Math.max(0, NIKAH - now), pad = n => String(n).padStart(2, '0');
  cd.d.textContent = pad(Math.floor(ms / 864e5));
  cd.h.textContent = pad(Math.floor(ms / 36e5) % 24);
  cd.m.textContent = pad(Math.floor(ms / 6e4) % 60);
  if (now >= NIKAH) cd.note.textContent = now < END
    ? 'The celebration is happening now · Alhamdulillah'
    : 'Alhamdulillah, the Nikah has taken place. Jazakallah khair for your duas.';
}
countdown();
setInterval(countdown, 1000);

/* ───────────── music: starts on the tap, fades in, always on (the guest's phone has the volume) ───────────── */
const music = $('#music');
function startMusic() { // must run inside the tap (autoplay rules)
  music.volume = 0;
  music.play().catch(() => {});
  if (window.gsap) gsap.to(music, { volume: .85, duration: 4, ease: 'power1.in' }); else music.volume = .85;
}
document.addEventListener('visibilitychange', () => { // never keep playing from a tab nobody is looking at
  if (!S.started) return;
  if (document.hidden) music.pause(); else music.play().catch(() => {});
});
// if a browser held the sound back, the next touch anywhere brings it in
addEventListener('pointerdown', () => { if (S.started && music.paused && !document.hidden) music.play().catch(() => {}); }, { passive: true });

/* ───────────── tilt: gyroscope on phones, the pointer on desktop, a finger drag where there is no gyroscope (iPhone) ───────────── */
let tx = 0, ty = 0, gyro = false;
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' || (e.pointerType === 'touch' && !gyro)) { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; }
}, { passive: true });
addEventListener('pointerup', e => { if (e.pointerType === 'touch' && !gyro) tx = ty = 0; }, { passive: true });
addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  gyro = true;
  tx = clamp(e.gamma / 30); ty = clamp((e.beta - 50) / 30);
});

let lastY = 0, lastSp = -1;
function frame(time, dt) {
  const d = Math.min(.05, dt / 1000 || .016), k = 1 - Math.exp(-d * 7.5); // settles in ~450 ms at any refresh rate
  S.tiltX += (tx - S.tiltX) * k; S.tiltY += (ty - S.tiltY) * k;
  root.style.setProperty('--gx', (.5 + S.tiltX * .45 + Math.sin(time * .5) * .15).toFixed(3)); // the foil catches the light
  const y = scrollY;
  S.velocity += (y - lastY - S.velocity) * .25; lastY = y;
  const sp = Math.min(1, y / (innerHeight * .8));
  if (sp !== lastSp) { lastSp = sp; root.style.setProperty('--sp', sp.toFixed(3)); }
}

/* ───────────── the sheet arrives as it is scrolled into view ───────────── */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -5% 0px' });
$$('.rv').forEach(el => { el.style.setProperty('--d', Math.min(5, [...el.parentNode.children].indexOf(el)) * .07 + 's'); io.observe(el); });

/* ───────────── the take ───────────── */
const gate = $('#gate');
function unlock() { root.classList.remove('is-locked'); root.classList.add('is-open'); }
function showFinal() { // no WebGL, no GSAP, or reduced motion: the finished card at once
  root.classList.add('static');
  if (window.gsap && stage) { tl.progress(1, false); }
  unlock();
}
function buildTake() {
  const P = stage.p, names = $$('.write', $('#face'));
  tl = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onComplete: () => { S.intensity = .55; } });
  // stage.js applies its own easing to flap, out, dive, pop and rack, so these tween linearly
  tl.to(P, { k: 1, duration: 1.35, ease: 'power1.inOut' }, 0)            // the ribbon unties
    .to(P, { f: 1, duration: 1.3, ease: 'power1.in' }, .95)              // and slides away
    .to(P, { flap: 1, duration: 1.5 }, 1.5)                              // the flap opens onto the linen
    .to(P, { out: 1, duration: 2.3 }, 2.7)                               // the card is drawn out
    .to(P, { dive: 1, duration: 3.8 }, 3.3)                              // the camera follows it, and closes in
    .to(P, { pop: 1, duration: 2.8 }, 5.2)                               // the layers rise apart
    .to(P, { glow: 1, duration: 2.4, ease: 'sine.inOut' }, 5.4)          // the lamps come up
    .add(() => three?.burst(), 5.6)
    .to(P, { rack: 1, duration: 3.6 }, 6.2)                              // the photograph comes into (soft) focus
    .fromTo('.f-bis', { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: 1.6, ease: 'power2.out' }, 7)
    .fromTo('.f-eye', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 7.8)
    .fromTo(names[0], { '--p': '0%' }, { '--p': '118%', duration: 1.5, ease: 'power1.inOut' }, 8.2)
    .fromTo('#amp', { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1, ease: 'back.out(2)' }, 9.2)
    .fromTo(names[1], { '--p': '0%' }, { '--p': '118%', duration: 1.3, ease: 'power1.inOut' }, 9.6)
    .fromTo('.f-line', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1.4, ease: 'power2.out' }, 10.6)
    .fromTo('.f-date', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 11.4)
    .add(unlock, 11.6)
    .to(root, { '--cue': 1, duration: 1 }, 12.2);
  window.__tl = tl; // handy for stepping through the take
}
function open() {
  if (S.started) return;
  S.started = true;
  gate.classList.add('off');
  window.gsap?.to(gate, { opacity: 0, duration: .8 });
  startMusic();
  if (!tl || reduced) { showFinal(); return; }
  let seen = false;
  try { seen = !!localStorage.getItem('tf-opened'); localStorage.setItem('tf-opened', '1'); } catch {}
  tl.timeScale(seen ? 1.6 : 1).play(0); // a returning guest (checking the venue or the time) gets it quicker
}
gate.addEventListener('click', open);
// a tap while the take is playing fast-forwards it
addEventListener('pointerdown', () => { if (tl?.isActive() && tl.time() > 2.5 && tl.timeScale() < 3) gsap.to(tl, { timeScale: 4, duration: .4 }); });

async function start() {
  if (!window.gsap) { root.classList.add('no-gl', 'static'); }
  else {
    gsap.ticker.add(frame);
    gsap.ticker.lagSmoothing(0);
    try {
      const { createStage } = await import('./stage.js');
      stage = await Promise.race([createStage($('#stage'), $('#face'), S), new Promise((_, no) => setTimeout(() => no(new Error('the scene took too long')), 15000))]);
      gsap.ticker.add(stage.tick);
      buildTake();
    } catch (err) { console.warn('3D off:', err); root.classList.add('no-gl'); }
    if (!reduced) import('./petals.js')
      .then(m => { three = m.initScene(S); gsap.ticker.add(three.tick); if (S.started && tl?.time() > 5.6) three.burst(); })
      .catch(err => console.warn('petals off:', err));
  }
  const boot = $('#boot');
  boot.classList.add('gone');
  setTimeout(() => boot.remove(), 1000);
  gate.focus({ preventScroll: true });
  if (window.__open) open();
}
start();
