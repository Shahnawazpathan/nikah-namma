// The invitation, music and guest controls work independently of WebGL.
(() => {
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const {classList: mode} = root;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = $('#music');
  const skip = $('#skip'), seal = $('#unseal'), book = $('#book');
  const show = window.nikah = {
    phase: 'cover', union: 0, turn: 0, lift: 0, burst: 0, spill: 0, hover: false, motion
  };
  let intro, prelude, resumeMusic = false;
  book.inert = true;
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  // Same approximate Maghrib target as the family's previous invitation. The ceremony is after prayer.
  function count() {
    const ms = Date.parse('2027-01-04T18:15:00+05:30') - Date.now();
    const ended = Date.now() >= Date.parse('2027-01-04T23:00:00+05:30');
    const mins = Math.max(0, Math.ceil(ms / 60000));
    const fields = [Math.floor(mins / 1440), Math.floor(mins / 60) % 24, mins % 60];
    ['days','hours','minutes'].forEach((key, i) => $('#'+key).textContent = String(fields[i]).padStart(2,'0'));
    if (ms <= 0) {
      $('.clock').hidden = true;
      $('#countnote').textContent = ended ? 'Alhamdulillah, the Nikah has taken place. Jazakallah khair for your duas.' : 'The celebration is happening now · Alhamdulillah';
    }
  }
  count();
  setInterval(count, 15000);

  // Warm the local track once the art and lettering are on screen.
  addEventListener('load', () => {
    if(!navigator.connection?.saveData && audio.paused) audio.preload = 'auto';
  }, {once:true});
  function play() {
    if (document.hidden) return;
    audio.volume = .6;
    audio.play().catch(() => { /* The invitation also works with audio blocked. */ });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resumeMusic = !audio.paused;
      audio.pause();
    } else if (resumeMusic) {
      resumeMusic = false;
      play();
    }
  });

  // A single timeline drives the gilt seam and the two leaves, plus the Blender meshes in stage.js.
  function finish() {
    if (show.phase !== 'opening') return;
    show.phase = 'open';
    mode.remove('closed','opening');
    mode.add('opened');
    show.lift = show.turn = show.burst = show.spill = 1;
    skip.hidden = true;
    book.inert = false;
    $('#invitation').focus({preventScroll:true});
    window.scrollTo(0,0);
    show.refresh?.();
  }
  function skipIntro(){
    if(show.phase !== 'opening') return;
    intro?.pause();
    finish();
    clearTransforms();
  }
  function clearTransforms() {
    document.querySelectorAll('#doors,.door,.seam,.inscription,.setting,.hint,.painting,.pages,.letter .ink>*').forEach(el => el.removeAttribute('style'));
  }
  function openBook() {
    if(show.phase !== 'cover') return;
    if(audio.paused) play();
    prelude?.complete();
    mode.add('opening');
    show.phase = 'opening';
    seal.disabled = true;
    show.hover = false;
    skip.hidden = false;
    skip.focus({preventScroll:true});
    if(motion.matches || !window.anime) { finish(); return; }
    try {
      const extra = mode.contains('sculpted') ? 1630 : 0;
      intro = anime.createTimeline({defaults:{ease:'inOutSine'}, onComplete:finish})
        .add('.hint',{opacity:0,y:10,duration:220},0)
        .add('.inscription',{opacity:0,duration:400},60)
        .add('.setting',{opacity:0,duration:280},30)
        .add(show,{lift:1,duration:740,ease:'inOutCubic'},0)
        .add(show,{union:.42,duration:extra ? 690 : 1,ease:'linear'},338)
        .add(show,{union:.63,duration:extra ? 970 : 1,ease:'linear'},extra ? 1028 : 339)
        .add(show,{union:1,duration:extra ? 570 : 1,ease:'linear'},extra ? 1998 : 340)
        .add(show,{burst:1,duration:1160+extra,ease:'outQuad'},266)
        .add('.seam',{scaleY:[0,1],opacity:[0,1],duration:450},218+extra)
        .add('.seam',{opacity:0,duration:460},663+extra)
        .add(show,{turn:1,duration:1580,ease:'inOutSine'},490+extra)
        .add('.door',{ '--light':[0,.92],duration:1240},510+extra)
        .add('.left',{rotateY:[0,-96],duration:1580,ease:'inOutSine'},490+extra)
        .add('.right',{rotateY:[0,96],duration:1580,ease:'inOutSine'},490+extra)
        .add('#doors',{opacity:0,duration:320},1760+extra)
        .add(show,{spill:1,duration:2000,ease:'linear'},660+extra)
        .add('.painting',{scale:[1.065,1],duration:1590,ease:'outCubic'},784+extra)
        .add('.letter .ink > *',{opacity:[0,1],y:[15,0],duration:615,delay:anime.stagger(60),ease:'outQuad'},1210+extra);
    } catch (err) {console.warn('Opening the still invitation',err); skipIntro();}
  }
  function draw(selector) {
    if (motion.matches || !window.anime) return;
    const paths = anime.svg.createDrawable(selector);
    return anime.animate(paths,{draw:['0 0','0 1'],duration:1050,ease:'inOutQuad'});
  }
  seal.onclick = openBook;
  seal.onpointerenter = () => show.hover = true;
  seal.onpointerleave = () => show.hover = false;
  skip.onclick = skipIntro;
  // A downward scroll or upward swipe goes straight to the letter, with no new audio.
  function readNow(){
    if (show.phase !== 'cover') return;
    prelude?.complete();
    show.phase = 'opening';
    finish();
  }
  let startY;
  const cover = $('#cover');
  cover.addEventListener('touchstart', e=>{startY=e.touches.length===1?e.touches[0].clientY:null}, {passive:true});
  cover.addEventListener('touchend', e=>{
    if (startY!==null && startY-e.changedTouches[0].clientY>44) readNow();
    startY=null;
  },{passive:true});
  cover.addEventListener('wheel', e=>{if(e.deltaY>6&&!e.ctrlKey)readNow()},{passive:true});
  addEventListener('keydown', e=>{if(e.key==='PageDown'||e.key==='ArrowDown')readNow()});
  addEventListener('keydown', e => { if(e.key === 'Escape') skipIntro(); });
  motion.addEventListener('change', () => {
    if (motion.matches) { prelude?.complete(); skipIntro(); }
    show.refresh?.();
  });

  for (const link of document.querySelectorAll('a.continue')) link.onclick = e => {
    e.preventDefault();
    const target = $(link.hash);
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:motion.matches ? 'instant' : 'smooth'});
  };
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver(changes => {
      for(const {target,isIntersecting} of changes) {
        if(!isIntersecting || show.phase !== 'open') continue;
        io.unobserve(target);
        if (!motion.matches && window.anime) {
          if (target.querySelector('.signoff')) draw('.signoff path');
          anime.animate(target.children,{y:[15,0],opacity:[0,1],delay:anime.stagger(65),duration:680,ease:'outQuad'});
        }
      }
    },{threshold:.12});
    document.querySelectorAll('.page:not(.letter) .ink').forEach(el=>io.observe(el));
  }
  prelude = draw('.flourish path');
})();
