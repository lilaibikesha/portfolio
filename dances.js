// My ten dances: click a dance to open it, watch the video if there is one, and tap along with the beat.
(() => {
  const $ = (id) => document.getElementById(id);
  const dances = [...document.querySelectorAll('.dances button')];
  const box = $('dance'), film = $('film'), cover = $('cover'), beats = $('beats'), say = $('say'), play = $('play'), tube = $('tube'), credit = $('credit');
  let at = 0, ctx = null, timer = 0, frame = 0, next = 0, count = 0, queue = [], past = [], played = false;

  const name = (b) => b.querySelector('strong').textContent;
  const step = () => 60 / (dances[at].dataset.bars * dances[at].dataset.beats);

  function sound(time, first) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = first ? 262 : 523;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(first ? 0.45 : 0.16, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(time);
    o.stop(time + 0.18);
  }

  function schedule() {
    while (next < ctx.currentTime + 0.15) {
      const beat = count++ % dances[at].dataset.beats;
      sound(next, beat === 0);
      queue.push({ time: next, beat });
      past = [...past.slice(-5), next];
      next += step();
    }
  }

  function draw() {
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    while (queue.length && queue[0].time <= now) {
      const { beat } = queue.shift();
      [...beats.children].forEach((dot, i) => dot.classList.toggle('on', i === beat));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        cover.firstElementChild?.animate(
          [{ transform: `scale(${beat ? 1.05 : 1.14})` }, { transform: 'scale(1)' }],
          { duration: Math.min(320, step() * 900), easing: 'ease-out' });
      }
    }
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    timer = 0;
    queue = [];
    past = [];
    ctx?.suspend();
    [...beats.children].forEach((dot) => dot.classList.remove('on'));
    play.textContent = 'Play the beat';
    box.classList.remove('dancing');
    say.textContent = '';
  }

  async function start() {
    quiet();
    ctx ||= new AudioContext();
    await ctx.resume();
    if (timer || !box.open) return;
    count = 0;
    next = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 25);
    draw();
    play.textContent = 'Stop';
    box.classList.add('dancing');
    box.style.setProperty('--bar', `${step() * 2}s`);
    say.textContent = cover.hidden ? '' : 'Now tap the dancer on the beat.';
  }

  function tap() {
    if (!timer) return start();
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    const off = [...past, next].map((t) => now - t).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    say.textContent = Math.abs(off) <= Math.min(0.09, step() * 0.25) ? 'Right on the beat!' : off < 0 ? 'A little early.' : 'A little late.';
  }

  // YouTube videos play in their own player, so we talk to it by message.
  const tell = (msg) => tube.firstElementChild?.contentWindow?.postMessage(JSON.stringify(msg), 'https://www.youtube-nocookie.com');
  const quiet = () => { film.pause(); tell({ event: 'command', func: 'pauseVideo', args: [] }); };

  function youtube(id, title, from = 0) {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&loop=1&playlist=${id}&start=${from}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    f.title = title;
    f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.addEventListener('load', () => tell({ event: 'listening' }));
    return f;
  }

  function show(i) {
    stop();
    at = (i + dances.length) % dances.length;
    const b = dances[at], d = b.dataset;
    box.style.cssText = `--bg:${getComputedStyle(b).getPropertyValue('--bg')};--ink:${getComputedStyle(b).getPropertyValue('--ink')}`;
    $('dance-name').textContent = name(b);
    $('dance-meta').textContent = `${d.meta} · ${d.range} bars a minute`;
    $('dance-about').textContent = d.about;
    cover.replaceChildren(b.querySelector('svg').cloneNode(true));
    beats.replaceChildren(...Array.from({ length: +d.beats }, (_, n) => Object.assign(document.createElement('i'), { textContent: n + 1 })));
    $('prev').querySelector('span').textContent = name(dances[(at + dances.length - 1) % dances.length]);
    $('next').querySelector('span').textContent = name(dances[(at + 1) % dances.length]);
    $('dance-couple').textContent = d.couple.split(' & ').map((n) => n.replaceAll(' ', '\u00a0')).join('\u00a0& ');
    const [id, from] = d.video.startsWith('youtube:') ? d.video.slice(8).split('@') : [''], file = id ? '' : d.video;
    box.classList.toggle('has-video', !!d.video);
    film.hidden = !file;
    tube.hidden = !id;
    cover.hidden = !!d.video;
    film.pause();
    if (file) { film.poster = file.replace('.mp4', '.jpg'); film.src = file; film.setAttribute('aria-label', `${name(b)}, ${d.couple}`); } else { film.removeAttribute('src'); film.removeAttribute('poster'); film.load(); }
    tube.replaceChildren(...(id ? [youtube(id, `${name(b)}, ${d.couple}`, from)] : []));
    credit.hidden = !id;
    if (id) { const a = credit.querySelector('a'); a.href = `https://www.youtube.com/shorts/${id}`; a.textContent = d.credit; }
    if (!box.open) box.showModal();
    if (file) film.play().catch(() => {});
    history.replaceState(null, '', `#${d.id}`);
  }

  dances.forEach((b, i) => b.addEventListener('click', () => show(i)));
  play.addEventListener('click', () => (timer ? stop() : start()));
  cover.addEventListener('pointerdown', (e) => { if (e.button === 0) tap(); });
  cover.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); } });
  film.addEventListener('play', stop);
  addEventListener('message', (e) => {
    if (e.source !== tube.firstElementChild?.contentWindow || typeof e.data !== 'string') return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    const state = m.event === 'onStateChange' ? m.info : m.info?.playerState;
    if (state !== 1) played = false;
    else if (!played) { played = true; if (timer) stop(); }
  });
  $('prev').addEventListener('click', () => show(at - 1));
  $('next').addEventListener('click', () => show(at + 1));
  $('close').addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  box.addEventListener('keydown', (e) => {
    if (e.target === film) return;
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  box.addEventListener('close', () => { stop(); film.pause(); tube.replaceChildren(); history.replaceState(null, '', location.pathname); dances[at].focus(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stop(); });

  const linked = dances.findIndex((b) => `#${b.dataset.id}` === location.hash);
  if (linked >= 0) show(linked);
})();
