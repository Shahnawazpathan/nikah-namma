// Nikah invitation: opening, scroll story, countdown, music.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGsap = !!(window.gsap && window.ScrollTrigger);
const rand = (a, b) => a + Math.random() * (b - a);

// shared with the WebGL petals (petals.js)
const S = { started: false, velocity: 0, tiltX: 0, tiltY: 0, intensity: 1, dust: .55, garland: 0, closing: $('#closing') };
let three = null;

history.scrollRestoration = 'manual';
scrollTo(0, 0);

/* ---------------- countdown ---------------- */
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

/* ---------------- music: "Tere Haathon Ki Mehendi", a romantic wedding duet, always on once the envelope is opened ---------------- */
// Track: PoorArtistt on Pixabay (Pixabay Content License, free to use). Levelled and faded in/out with ffmpeg.
const music = $('#music');
function startMusic() { // must run inside the tap on the seal (autoplay rules)
  music.volume = .85;
  music.play().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (S.started) document.hidden ? music.pause() : music.play().catch(() => {}); });
// if a browser held the sound back, the next touch anywhere brings it in
addEventListener('pointerdown', () => { if (S.started && music.paused && !document.hidden) music.play().catch(() => {}); }, { passive: true });

/* ---------------- decoration: baby's breath + blush roses, hanging blossoms, candle bokeh, rosette ---------------- */
let seed = 11;
const rnd = (a, b) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a); // repeatable: the same garland on every visit
const f1 = n => n.toFixed(1);
const BLUSH = ['#F7D9DC', '#F2C7CE', '#ECB6C0', '#FBE7E9', '#FFFFFF'];
function breath(x, y, ang, len, depth) { // baby's breath: fine branching stems ending in clusters of tiny white florets
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  let s = `<path d="M${f1(x)} ${f1(y)}Q${f1((x + x2) / 2 + rnd(-3, 3))} ${f1((y + y2) / 2 + rnd(-3, 3))} ${f1(x2)} ${f1(y2)}" stroke="#AFBBA2" stroke-width="${(.35 + depth * .2).toFixed(2)}" fill="none"/>`;
  if (depth) for (let i = 0; i < 3; i++) s += breath(x2, y2, ang + rnd(-.75, .75), len * rnd(.5, .78), depth - 1);
  else for (let i = 0; i < 5; i++) s += `<circle cx="${f1(x2 + rnd(-4.5, 4.5))}" cy="${f1(y2 + rnd(-4.5, 4.5))}" r="${f1(rnd(1.2, 2.3))}" fill="#fff" stroke="#E9D9D6" stroke-width=".4"/>`;
  return s;
}
function rose(x, y, r, fill, line) { // a small open rose: a disc with a few spiralling petal edges
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rnd(0, 360))})"><circle r="${f1(r)}" fill="${fill}"/>`
    + `<path d="M${f1(-r * .55)} ${f1(r * .1)}a${f1(r * .55)} ${f1(r * .55)} 0 1 1 ${f1(r * 1.1)} 0M${f1(-r * .28)} 0a${f1(r * .3)} ${f1(r * .3)} 0 1 0 ${f1(r * .56)} 0M${f1(-r * .8)} ${f1(r * .3)}a${f1(r * .8)} ${f1(r * .7)} 0 0 0 ${f1(r * 1.6)} 0" fill="none" stroke="${line}" stroke-width="${f1(r * .11)}" stroke-linecap="round"/></g>`;
}
const leaf = (x, y, a) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7" ry="2.6" fill="#B9C8AC" opacity=".85" transform="rotate(${f1(a)} ${f1(x)} ${f1(y)})"/>`;
function raceme(len, style) { // a hanging blush blossom spray, full at the top and tapering to a point
  const w = 36, n = Math.round(len / 4.2), h = Math.round(len);
  let s = `<svg class="strand" style="${style}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="M${w / 2} 0V${f1(len * .95)}" stroke="#D9C2B9" stroke-width=".5"/>`;
  for (let i = 0; i < n; i++) {
    const t = i / n, r = (1 - t) * 3 + 1.2, spread = (1 - t) * 11 + 1.5;
    s += `<ellipse cx="${f1(w / 2 + rnd(-spread, spread))}" cy="${f1(t * len * .94 + 3)}" rx="${f1(r)}" ry="${f1(r * .8)}" fill="${BLUSH[Math.floor(rnd(0, BLUSH.length))]}" opacity="${rnd(.7, 1).toFixed(2)}"/>`;
  }
  return s + '</svg>';
}
function garland(W) { // along the top edge: baby's breath with small white and blush roses, light and airy
  let s = `<svg class="garland" width="${W}" height="76">`;
  for (let x = 8; x < W; x += rnd(38, 56)) {
    s += breath(x, 2, Math.PI / 2 + rnd(-.5, .5), rnd(14, 22), 2);
    if (rnd(0, 1) < .55) s += leaf(x + rnd(-8, 8), rnd(8, 16), rnd(-40, 40));
    if (rnd(0, 1) < .5) s += rose(x + rnd(-10, 10), rnd(8, 20), rnd(6.5, 10), rnd(0, 1) < .5 ? '#FFFFFF' : '#F6D7DA', '#E2B4B9');
  }
  return s + '</svg>';
}
function spray(size) { // a corner spray of baby's breath with two roses, for the faint floral background
  let s = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
  for (let i = 0; i < 3; i++) s += breath(rnd(4, 30), size - rnd(2, 18), -Math.PI / 4 + rnd(-.55, .5), size * rnd(.24, .32), 3);
  s += leaf(size * .2, size * .8, -50) + leaf(size * .34, size * .9, -20);
  return s + rose(size * .1, size * .9, 14, '#F6D7DA', '#E2B4B9') + rose(size * .24, size * .97, 11, '#FFFFFF', '#E7C9C6') + '</svg>';
}
{
  const W = innerWidth, H = innerHeight, spots = W < 700 ? [5, 15, 25, 75, 85, 95] : [4, 11, 18, 26, 33, 67, 74, 82, 89, 96];
  $('.flora').innerHTML = garland(W) + spots.map((x, i) =>
    raceme(Math.min(320, H * [.3, .2, .36, .16, .26][i % 5]), `left:calc(${x}% - 18px);animation-duration:${5 + i % 3}s;animation-delay:${-i * 1.1}s`)).join('');
  $('.bg-flora').innerHTML = spray(260).replace('<svg', '<svg class="l"') + spray(260).replace('<svg', '<svg class="r"');
}
$('.bokeh').innerHTML = Array.from({ length: 13 }, () => {
  const s = rand(28, 130);
  return `<i style="left:${rand(-5, 95)}%;top:${rand(0, 92)}%;width:${s}px;height:${s}px;animation-duration:${rand(2.5, 5)}s,${rand(9, 16)}s;animation-delay:${-rand(0, 5)}s,${-rand(0, 12)}s"></i>`;
}).join('');
// sixteen-petal rosette behind the hadith (petals and rings only)
$('.mandala').innerHTML = [
  ...Array.from({ length: 16 }, (_, i) => `<ellipse rx="9" ry="40" transform="rotate(${i * 22.5}) translate(0 -46)"/>`),
  ...Array.from({ length: 32 }, (_, i) => `<circle r="3" cy="-90" transform="rotate(${i * 11.25})"/>`),
  '<circle r="98"/><circle r="84"/><circle r="36"/><circle r="28"/><circle r="6"/>',
].join('');

/* ---------------- tilt: gyroscope on phones, pointer on desktop ---------------- */
let tx = 0, ty = 0;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
}, { passive: true });
function onOrient(e) {
  if (e.gamma == null) return;
  tx = Math.max(-1, Math.min(1, e.gamma / 30));
  ty = Math.max(-1, Math.min(1, (e.beta - 50) / 30));
}
function requestTilt() { // skipped on iPhone: its permission pop-up would interrupt the opening
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission !== 'function') addEventListener('deviceorientation', onOrient);
}

/* ---------------- opening ---------------- */
const opening = $('#opening');
let lenis = null;
function toTop() { // the invitation always opens on its front page, even after a reload mid-page
  scrollTo(0, 0);
  lenis?.scrollTo(0, { immediate: true, force: true });
}
function unlock() {
  root.classList.remove('is-locked');
  root.classList.add('is-open');
  toTop();
  lenis?.start();
  if (hasGsap) ScrollTrigger.refresh();
}
function open() {
  if (S.started) return;
  S.started = true;
  toTop();
  startMusic();
  requestTilt();
  if (!hasGsap || reduced) {
    opening.style.transition = 'opacity .9s ease';
    opening.style.opacity = 0;
    setTimeout(() => opening.remove(), 900);
    unlock();
    return;
  }
  const D = ribbon ? 1.05 : 0; // the bow unties first, then the flap lifts
  let seen = false;
  try { seen = !!localStorage.getItem('tf-opened'); localStorage.setItem('tf-opened', '1'); } catch {}
  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: () => { opening.remove(); if (ribbon) { gsap.ticker.remove(ribbon.tick); ribbon.dispose(); } } })
    .set('.op-hint, .op-text', { animation: 'none', opacity: 1 }) // CSS keyframes would otherwise pin their opacity
    .to('.op-hint, .op-text', { opacity: 0, duration: .7 });
  if (ribbon) tl
    .to(ribbon.state, { k: 1, duration: 1.35, ease: 'power1.inOut' }, 0)
    .to(ribbon.state, { f: 1, duration: 1.3, ease: 'power1.in' }, .95)
    .to(ribbon.canvas, { opacity: 0, duration: .5 }, 1.75);
  else tl
    .to('.seal-half.l', { x: -16, y: 6, rotation: -26, opacity: 0, duration: 1, ease: 'power2.out' }, 0)
    .to('.seal-half.r', { x: 16, y: 6, rotation: 26, opacity: 0, duration: 1, ease: 'power2.out' }, 0);
  tl.to('.env-flap', { rotationX: 180, duration: 1.4 }, .35 + D)
    .set('.env-flap', { zIndex: 1 }, 1.05 + D)
    .to('.letter', { yPercent: -70, duration: 1.5, ease: 'power3.out' }, 1.2 + D)
    .to('.op-stage', { scale: 1.14, opacity: 0, duration: 1.5, ease: 'power2.in' }, 2.3 + D)
    .to(opening, { opacity: 0, duration: 1.3 }, 2.8 + D)
    .add(() => { unlock(); three?.burst(); introHero(); }, 2.8 + D);
  if (seen) tl.timeScale(1.8); // returning guests (checking the venue or time) get a quicker opening
}
// the satin bow replaces the wax seal as soon as Three.js is ready (the seal stays as the fallback)
let ribbon = null;
const env = $('#envelope');
function showSeal() { // fallback on very slow lines, or when the 3D ribbon can't run
  if (ribbon || S.started) return;
  env.classList.add('show-seal');
  $('.op-hint').textContent = 'Tap the seal to open';
}
if (hasGsap && !reduced) {
  setTimeout(showSeal, 4500);
  import('./ribbon.js').then(m => {
    if (S.started || env.classList.contains('show-seal')) return; // never swap the seal for the ribbon mid-view
    ribbon = m.mountRibbon(env);
    gsap.ticker.add(ribbon.tick);
    env.classList.add('has-ribbon');
    $('.op-hint').textContent = 'Tap the ribbon to open';
  }).catch(err => { console.warn('ribbon disabled:', err); showSeal(); });
} else showSeal();
$('#envelope').addEventListener('click', open);
if (window.__open) open(); // tapped before this script arrived

/* ---------------- scroll story ---------------- */
function introHero() {
  if (!hasGsap || reduced) return;
  gsap.timeline({ defaults: { ease: 'power2.out', duration: 1.8 } })
    .from('#hero .eyebrow', { opacity: 0, y: 14 })
    .from('#hero .window', { opacity: 0, scale: 1.06, duration: 2.6 }, .1)
    .fromTo('#hero .arch-svg path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.8, ease: 'power1.inOut', stagger: .25 }, .2)
    .from('#hero .hosts, #hero .lead', { opacity: 0, y: 18, stagger: .3 }, 1)
    .from('.scroll-cue', { opacity: 0 }, 2);
}

const scenes = {
  hero(sec) {
    gsap.to('#hero .window', { scale: .94, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: 1 } }); // no upward drift into the label
    gsap.to('#hero .bg img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: 1 } });
  },
  names(sec) {
    const bride = $$('#n-bride tspan'), groom = $$('#n-groom tspan');
    gsap.set([...bride, ...groom], { strokeDasharray: 900, strokeDashoffset: 900 });
    gsap.set('#n-bride, #n-groom', { fillOpacity: 0 });
    ScrollTrigger.create({ trigger: sec, start: 'top top', end: '+=120%', pin: true, anticipatePin: 1 });
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top 70%', end: '+=190%', scrub: 1.2 } })
      .to(bride, { strokeDashoffset: 0, duration: 1.4, stagger: .14 })
      .to('#n-bride', { fillOpacity: 1, duration: .9 }, '-=.7')
      .from('.bride-info > *', { opacity: 0, y: 16, stagger: .2, duration: .6 }, '-=.4')
      .from('.amp', { opacity: 0, scale: .5, rotation: -8, duration: .8 })
      .to(groom, { strokeDashoffset: 0, duration: 1.2, stagger: .14 })
      .to('#n-groom', { fillOpacity: 1, duration: .9 }, '-=.7')
      .from('.groom-info > *', { opacity: 0, y: 16, stagger: .2, duration: .6 }, '-=.4')
      .to({}, { duration: .8 });
  },
  story(sec) {
    $$('.frame', sec).forEach(f => {
      const [a, b] = f.dataset.y.split(',').map(Number);
      gsap.set(f, { z: +f.dataset.z });
      gsap.fromTo(f, { y: a }, { y: b, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1.2 } });
      gsap.fromTo($$('.arch-svg path', f), { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: f, start: 'top 90%', end: 'top 35%', scrub: 1.5 } });
    });
    // each soft-focus photo rises into its arch like a curtain lifting
    $$('.frame-img', sec).forEach(fi => gsap.timeline({ scrollTrigger: { trigger: fi.closest('.frame'), start: 'top 88%', end: 'top 30%', scrub: 1.5 } })
      .fromTo(fi, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none' })
      .fromTo($('img', fi), { scale: 1.18 }, { scale: 1, ease: 'none' }, 0));
  },
  verse(sec) {
    const ar = $$('.ayah .w', sec), en = $$('.translation', sec);
    // split translation into words so it can be revealed one by one
    en[0].innerHTML = en[0].textContent.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');
    const words = $$('.translation .w', sec);
    gsap.set([...ar, ...words], { opacity: .12 });
    gsap.set(ar, { filter: 'blur(3px)' });
    ScrollTrigger.create({ trigger: sec, start: 'top top', end: '+=130%', pin: true, anticipatePin: 1 });
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top 70%', end: '+=200%', scrub: 1.4 } })
      .from($('.eyebrow', sec), { opacity: 0, duration: .4 })
      .to(ar, { opacity: 1, filter: 'blur(0px)', stagger: .32, duration: .7 })
      .to(words, { opacity: 1, stagger: .08, duration: .45 }, '-=.2')
      .from($('.ref', sec), { opacity: 0, y: 10, duration: .5 })
      .to({}, { duration: .7 });
  },
  details(sec) {
    const card = $('.card', sec);
    gsap.timeline({ scrollTrigger: { trigger: $('.card-wrap', sec), start: 'top 95%', end: 'bottom 5%', scrub: 1.3 } })
      .fromTo(card, { rotationX: 38, y: 90, opacity: 0 }, { rotationX: 0, y: 0, opacity: 1, ease: 'power2.out', duration: 1 })
      .to(card, { rotationX: -10, y: -30, ease: 'power1.in', duration: 1 });
  },
  sunnah(sec) {
    // the hadith is inked in from right to left, as Arabic is written
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top 70%', end: 'center 45%', scrub: 1.3 } })
      .fromTo($('.hadith-ar', sec), { '--p': '0%' }, { '--p': '114%', duration: 1.4 })
      .from($('.hadith-en', sec), { opacity: 0, y: 14, duration: .6 }, '-=.3')
      .from($('.ref', sec), { opacity: 0, duration: .4 });
  },
  venue(sec) {
    gsap.from($$('.rd', sec), { strokeDashoffset: 1, duration: 2.6, ease: 'power2.inOut', stagger: .12, scrollTrigger: { trigger: $('.map-card', sec), start: 'top 80%' } });
    gsap.from($('.pin', sec), { y: -50, opacity: 0, duration: 1.8, delay: 1.2, ease: 'power3.out', scrollTrigger: { trigger: $('.map-card', sec), start: 'top 80%' } });
  },
  closing(sec) {
    let showered = false;
    // words arrive as the scene scrolls in; the floral arch then closes around them while pinned
    gsap.from($$('.closing-inner > *', sec), { opacity: 0, y: 22, stagger: .3, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: sec, start: 'top 65%' } });
    ScrollTrigger.create({ trigger: sec, start: 'top top', end: '+=120%', pin: true, anticipatePin: 1 });
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top 60%', end: '+=180%', scrub: 1.4,
        onUpdate: s => {
          if (s.progress > .8 && !showered) { showered = true; three?.burst(); }
          if (s.progress < .5) showered = false;
        },
      },
    })
      .to(S, { garland: 1, duration: 3 }, 0)
      .fromTo('.garland-fallback path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 3 }, 0)
      .to({}, { duration: .5 });
  },
};

if (hasGsap) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.clearScrollMemory('manual'); // ScrollTrigger otherwise turns scroll restoration back on
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (!reduced && window.Lenis) {
    lenis = new Lenis({ duration: 1.5, easing: t => 1 - Math.pow(1 - t, 4) });
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // build in page order so each trigger accounts for the pins above it
  $$('main > .scene, main > footer').forEach(sec => {
    if (!reduced) scenes[sec.id]?.(sec);
    $$('.reveal', sec).forEach(el => gsap.from(el, {
      opacity: 0, y: reduced ? 0 : 30, duration: reduced ? .8 : 1.8, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' },
    }));
  });

  // the gold thread tracks progress through the evening
  gsap.to('.thread i', { scaleY: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .6 } });

  // petal density + dust follow whichever scene is at the centre of the screen
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { S.intensity = +e.target.dataset.petals; S.dust = +e.target.dataset.dust; }
  }), { rootMargin: '-49% 0px -49% 0px' });
  $$('[data-petals]').forEach(s => io.observe(s));

  // per-frame: scroll velocity + smoothed tilt, applied to the 3D card and photo frames
  const cardWrap = $('.card-wrap'), card = $('.card'), stage = $('.stage3d');
  let lastY = scrollY;
  gsap.ticker.add(() => {
    const y = scrollY;
    S.velocity += (y - lastY - S.velocity) * .25;
    lastY = y;
    S.tiltX += (tx - S.tiltX) * .05;
    S.tiltY += (ty - S.tiltY) * .05;
    if (reduced) return;
    cardWrap.style.transform = `rotateY(${S.tiltX * 10}deg) rotateX(${-S.tiltY * 8}deg)`;
    card.style.setProperty('--sx', `${50 + S.tiltX * 40}%`);
    stage.style.transform = `rotateY(${S.tiltX * 9}deg) rotateX(${-S.tiltY * 6}deg)`;
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

/* ---------------- 3D petals, dust and garland (lazy, with graceful fallbacks) ---------------- */
function cssPetals() {
  const colors = ['#E8C4C0', '#F2D9D2', '#9E2B3A', '#FFFBF2', '#EDB79E'];
  const box = document.createElement('div');
  box.className = 'css-petals';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({ length: 14 }, (_, i) =>
    `<i style="left:${rand(-5, 95)}%;background:${colors[i % 5]};--s:${rand(.6, 1.3).toFixed(2)};animation-duration:${rand(9, 17)}s;animation-delay:${-rand(0, 16)}s"></i>`).join('');
  document.body.append(box);
}
if (reduced || !hasGsap) root.classList.add('no-webgl');
else import('./petals.js')
  .then(m => { three = m.initScene(S); gsap.ticker.add(three.tick); if (S.started) three.burst(); })
  .catch(err => { console.warn('3D disabled:', err); root.classList.add('no-webgl'); cssPetals(); });
