// Below the bars, each section answers the guest's hand instead of the scroll wheel: the farm is dragged and its
// steps play when tapped, a plate comes forward when picked, a product lights up when pointed at, and the moon
// opens into the real shop when pressed. With motion turned off everything still works, without the movement.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const X0 = -13, SPAN = 79, TALL = 12;   // the farm in scene units, the same numbers as the Blender file

// the lit part of a moon, k from 0 (new) to 1 (full), lit from the left
function phase(k, r) {
  const x = Math.cos(Math.PI * k) * r;
  return `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${Math.abs(x).toFixed(2)} ${r} 0 0 ${x > 0 ? 1 : 0} 0 ${-r}Z`;
}

export function night(calm) {
  document.body.classList.add('moves'); const loads = [farm(calm), cafe(), shop(), visit(calm)];
  // once the bars are ready the pictures below load together; a soft preview stands in for each scene until then
  let called = false; const load = () => {
    if (called) return; called = true; const pics = $$('#story img,#cafe img,#more .set img,#visit img').filter(i => i.offsetParent); pics.forEach(i => { i.loading = 'eager'; });
    for (const q of ['.tiles', '.far', '.set', '.door']) { const box = $(q); if (box.offsetParent) Promise.all($$('img', box).map(i => i.decode())).then(() => box.classList.add('in'), () => {}); }
    pics.forEach(i => i.decode().catch(() => {}));
  };
  new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); load(); } }, { rootMargin: '150% 0px' }).observe($('#story'));
  return { load, loads };
}

function farm(calm) {
  const story = $('#story'), pin = $('#story .pin'), land = $('.land'), far = $('.far'), moon = $('#moon'), lit = $('#moon path'), head = $('#story .head'), steps = $$('#steps button'), spots = $$('.spot');
  let W = 1, H = 1, max = 1, x = 0, v = 0, to = null, raf = 0, last = 0, first = 0, now = -1, seen = false, hold = null;
  const px = u => (u - X0) / SPAN * land.offsetWidth, stop = i => clamp(px(+spots[i].dataset.at) - W / 2, 0, max);
  function size() { const k = max > 1 ? x / max : 0; W = pin.clientWidth; H = pin.clientHeight; max = land.offsetWidth - W; x = now < 0 ? stop(0) - W * (W < 800 ? 0 : .22) : W < 800 ? stop(now) : k * max; first = x; to = null; draw(); }
  function draw() {
    x = clamp(x, 0, max); const s = x / max; land.style.transform = `translate3d(${-x}px,0,0)`; far.style.transform = `translate3d(${-(far.offsetWidth - W) * s * .8}px,0,0)`;
    head.style.opacity = clamp(1 - (Math.abs(x - first) - W * .06) / (W * .2)); lit.setAttribute('d', phase(.22 + .78 * s, 50)); moon.style.transform = `translate3d(${-W * .1 * s}px,0,0)`;
    let n = 0, best = 1e9; spots.forEach((_, i) => { const d = Math.abs(stop(i) - x); if (d < best) { best = d; n = i; } });
    if (n !== now) { now = n; steps.forEach((b, i) => b.setAttribute('aria-current', i === n ? 'step' : 'false')); steps[n].parentNode.scrollTo?.({ left: steps[n].offsetLeft - steps[n].parentNode.clientWidth / 2 + steps[n].offsetWidth / 2, behavior: calm ? 'instant' : 'smooth' }); if (seen) films.forEach((f, i) => Math.abs(i - n) < 2 ? f.load() : f.drop()); }
  }
  // one loop moves the farm: it glides after a flick, or eases to the step that was asked for
  function run(t) {
    const dt = Math.min(40, t - last || 16); last = t;
    if (to !== null) { const d = to - x; x += d * (1 - Math.exp(-dt / 190)); if (Math.abs(d) < .6) { x = to; to = null; } } else { x += v * dt; v *= Math.exp(-dt / 420); if (x <= 0 || x >= max) v = 0; }
    draw(); raf = to !== null || Math.abs(v) > .02 ? requestAnimationFrame(run) : 0;
  }
  const go = () => { if (calm) { if (to !== null) x = to; to = null; v = 0; draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
  const glide = i => { v = 0; to = stop(i); go(); };

  // a step's film: pictures rendered in Blender, drawn in the hole the farm picture leaves for it
  const films = spots.map(el => {
    const c = $('canvas', el), g = c.getContext('2d'), n = +el.dataset.n, name = el.dataset.film, fps = +el.dataset.fps; let pics = null, wait = null, f = 0, aim = 0, tick = 0, prev = 0;
    const show = () => { if (!pics) return; const a = Math.floor(f), k = f - a; g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.drawImage(pics[a], 0, 0, c.width, c.height); if (k > .02 && pics[a + 1]) { g.globalAlpha = k; g.globalCompositeOperation = 'source-atop'; g.drawImage(pics[a + 1], 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; } el.classList.toggle('on', f > 0); };
    const step = t => { const d = Math.max(0, t - prev) / 1000 * fps * (aim ? 1 : 1.8); prev = t; f = aim > f ? Math.min(aim, f + d) : Math.max(aim, f - d); show(); tick = f === aim ? 0 : requestAnimationFrame(step); };
    const me = {
      load: () => wait ||= Promise.all(Array.from({ length: n }, (_, i) => { const p = new Image(); p.src = `assets/night/film/${name}${String(i).padStart(2, '0')}.webp`; return p.decode().then(() => p); })).then(p => { if (wait) { pics = p; c.width = p[0].width; c.height = p[0].height; show(); } }).catch(() => { wait = null; }),
      drop: () => { if (f === 0 && !tick) { pics = wait = null; c.width = c.height = 1; } },
      play: async on => { aim = on ? n - 1 : 0; el.setAttribute('aria-pressed', !!on); await me.load(); if (!pics) return; if (calm) { f = aim; show(); } else if (!tick) { prev = performance.now(); tick = requestAnimationFrame(step); } },
      get on() { return aim > 0; },
    };
    return me;
  });

  // a drag moves the farm, and a press that did not move plays the step under it
  let moved = false;
  pin.addEventListener('pointerdown', e => { if (e.button || e.target.closest('#steps')) return; hold = { id: e.pointerId, x: e.clientX, from: x, t: e.timeStamp, lx: e.clientX }; moved = false; v = 0; to = null; });
  addEventListener('pointermove', e => {
    if (!hold || e.pointerId !== hold.id) return; const d = e.clientX - hold.x; if (!moved && Math.abs(d) < 7) return;
    if (!moved) { moved = true; pin.classList.add('held'); hold.x = e.clientX; hold.from = x; return; }
    const dt = Math.max(1, e.timeStamp - hold.t); v = .7 * v + .3 * -(e.clientX - hold.lx) / dt; hold.t = e.timeStamp; hold.lx = e.clientX; x = hold.from - d; draw();
  });
  const let_go = e => { if (!hold || e.pointerId !== hold.id) return; if (e.timeStamp - hold.t > 90) v = 0; hold = null; pin.classList.remove('held'); if (moved && !calm) go(); };
  addEventListener('pointerup', let_go); addEventListener('pointercancel', let_go);
  pin.addEventListener('dragstart', e => e.preventDefault());
  pin.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); to = null; v = 0; x += e.deltaX; draw(); } }, { passive: false });
  spots.forEach((el, i) => el.addEventListener('click', () => { if (moved) return; films[i].play(!films[i].on); if (Math.abs(stop(i) - x) > W * .2) glide(i); }));
  steps.forEach((b, i) => b.addEventListener('click', () => { glide(i); films[i].play(!(films[i].on && now === i)); }));
  $('#steps').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = clamp(steps.indexOf(document.activeElement) + d, 0, steps.length - 1); steps[i].focus(); glide(i); });
  // the first time the farm is on screen, a pod drops from the tree to show that the steps move
  new IntersectionObserver((e, o) => { if (!e.some(k => k.isIntersecting)) return; o.disconnect(); seen = true; films[0].load(); films[1].load(); if (!calm) setTimeout(() => films[0].on || films[0].play(true), 900); }, { threshold: .6 }).observe(pin);
  new ResizeObserver(size).observe(pin); size(); document.fonts?.ready.then(size);
  return { films, stop, at: () => x };
}

function cafe() {
  const box = $('.plates'), all = $$('.plate3'), n = all.length; let cur = 0, sx = null;
  const pick = i => { cur = (i + n) % n; all.forEach((el, k) => { const d = (k - cur + n) % n; el.dataset.place = d === 0 ? 'front' : d === 1 ? 'right' : 'left'; el.setAttribute('aria-pressed', d === 0); }); };
  all.forEach((el, i) => el.addEventListener('click', () => pick(i === cur ? i + 1 : i)));
  box.addEventListener('pointerdown', e => { sx = e.clientX; }); addEventListener('pointerup', e => { if (sx === null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 45) { pick(cur + (d < 0 ? 1 : -1)); addEventListener('click', stopClick, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stopClick, true), 60); } });
  const stopClick = e => { e.stopPropagation(); e.preventDefault(); };
  box.addEventListener('pointercancel', () => { sx = null; }); box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(cur + d); all[cur].focus(); } });
  pick(0); return { pick };
}

function shop() {
  const more = $('#more'), set = $('.set'), items = $$('#more li'), view = $('#look'); let cur = 0;
  const light = i => { if (i === null) { more.classList.remove('one'); items.forEach(l => l.classList.remove('lit')); return; } more.classList.add('one'); set.style.setProperty('--at', `${(6.55 + 86.9 * (i + .5) / items.length).toFixed(2)}%`); items.forEach((l, k) => l.classList.toggle('lit', k === i)); };
  const which = e => { const r = set.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width - .0655) / .869 * items.length); return clamp(k, 0, items.length - 1); };
  set.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') light(which(e)); }); $('#more .pin').addEventListener('pointerleave', () => light(null));
  // a closer look: the product fills the screen, with the next ones a press or a swipe away
  const open = i => { cur = (i + items.length) % items.length; const li = items[cur], im = $('img', li); const big = $('img', view); big.src = im.src; big.alt = im.alt; $('h3', view).textContent = $('b', li).textContent; $('p', view).textContent = $('span', li)?.textContent || ''; big.getAnimations().forEach(a => a.cancel()); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) big.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' }); if (!view.open) view.showModal(); light(cur); };
  set.addEventListener('click', e => open(which(e)));
  items.forEach((li, i) => { const b = $('button', li); b.addEventListener('click', () => open(i)); li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') light(i); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) light(i); }); b.addEventListener('blur', () => { if (!view.open) light(null); }); });
  $('.next', view).addEventListener('click', () => open(cur + 1)); $('.back', view).addEventListener('click', () => open(cur - 1)); $('.shut', view).addEventListener('click', () => view.close());
  view.addEventListener('click', e => { if (e.target === view) view.close(); }); view.addEventListener('close', () => light(null));
  view.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); open(cur + d); } });
  let sx = null; view.addEventListener('pointerdown', e => { sx = e.clientX; }); view.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) open(cur + (e.clientX < sx ? 1 : -1)); sx = null; });
  // the stands light up one after another when they come into view
  new IntersectionObserver((e, o) => { if (e.some(k => k.isIntersecting)) { o.disconnect(); more.classList.add('shown'); } }, { threshold: .35 }).observe($('#more .pin'));
  return { open, light };
}

function visit(calm) {
  const pin = $('#visit .pin'), door = $('.door'), view = $('.reel'), film = $('.reel video'), hit = $('#peek'); let k = 0, aim = 0, raf = 0, last = 0, drag = null;
  const geo = () => { const W = pin.clientWidth, H = pin.clientHeight, s = W < 800, cx = W * (s ? .5 : .71), cy = H * (s ? .27 : .46), r0 = s ? Math.min(W * .30, H * .19) : Math.min(W * .17, H * .29); return { cx, cy, r0, all: Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 4 }; };
  function draw() {
    // the shelf shrinks to fit the moon and grows back to full size as the moon opens
    const { cx, cy, r0, all } = geo(), r = r0 + (all - r0) * k, w = view.offsetWidth, h = view.offsetHeight, fit = q => Math.min(1, 2.06 * q / Math.min(w, h)), s0 = fit(r0), s = fit(r), m = s0 < 1 ? 1 - (s - s0) / (1 - s0) : 0; view.style.transform = `translate(${(cx - view.offsetLeft - w / 2) * m}px,${(cy - view.offsetTop - h / 2) * m}px) scale(${s})`;
    door.style.clipPath = k >= 1 ? 'none' : `circle(${r.toFixed(1)}px at ${cx}px ${cy}px)`; pin.style.setProperty('--cx', `${cx}px`); pin.style.setProperty('--cy', `${cy}px`); pin.style.setProperty('--r', `${r0}px`); pin.style.setProperty('--k', k.toFixed(3)); pin.classList.toggle('open', aim === 1); }
  function run(t) { const dt = Math.min(40, t - last || 16); last = t; k += (aim - k) * (1 - Math.exp(-dt / 260)); if (Math.abs(aim - k) < .004) k = aim; draw(); raf = k === aim ? 0 : requestAnimationFrame(run); }
  const set = a => { aim = a; hit.setAttribute('aria-pressed', !!a); hit.firstElementChild.textContent = a ? 'Close the shop' : 'Look inside the shop'; if (calm) { k = aim; draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
  // press the moon, or pull its edge outward
  hit.addEventListener('pointerdown', e => { if (aim) return; const g = geo(), b = pin.getBoundingClientRect(); drag = { d0: Math.hypot(e.clientX - b.left - g.cx, e.clientY - b.top - g.cy), moved: false }; hit.setPointerCapture(e.pointerId); });
  hit.addEventListener('pointermove', e => { if (!drag) return; const g = geo(), b = pin.getBoundingClientRect(), d = Math.hypot(e.clientX - b.left - g.cx, e.clientY - b.top - g.cy) - drag.d0; if (d > 8) drag.moved = true; if (drag.moved) { k = clamp(d / (g.all - g.r0), 0, .9); draw(); } });
  const end = () => { if (!drag) return; const m = drag.moved; drag = null; if (m) { skip = true; setTimeout(() => { skip = false; }, 60); set(k > .12 ? 1 : 0); } }; let skip = false;
  hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
  hit.addEventListener('click', () => { if (!skip) set(aim ? 0 : 1); }); addEventListener('keydown', e => { if (e.key === 'Escape' && aim && !$('#look').open) set(0); });
  // the shelf film loads and plays only while this section is on screen; the still picture stays under it
  if (!calm && !navigator.connection?.saveData) { film.addEventListener('playing', () => film.classList.add('in')); const tall = matchMedia('(max-aspect-ratio:1/1)'); let near = false;
    const play = () => { if (!near || document.hidden) return film.pause(); const src = `assets/shop-video/${tall.matches ? 'tall' : 'wide'}.mp4`; if (film.getAttribute('src') !== src) { film.classList.remove('in'); film.src = src; } film.play().catch(() => {}); };
    new IntersectionObserver(e => { near = e.at(-1).isIntersecting; play(); }, { threshold: .15 }).observe(pin); document.addEventListener('visibilitychange', play); tall.addEventListener('change', play); }
  new ResizeObserver(draw).observe(pin); draw(); return { set };
}
