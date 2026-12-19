// The night carries on below the bars. Each section is pinned while one number, 0 to 1, drives it:
// the chocolate landscape slides past, the plates turn from crescent to full, the stands light up,
// and the moon opens into the real shop. Without motion the same sections stand still (style.css).
const $ = s => document.querySelector(s), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const SPAN = 85, LEAD = 13;   // the landscape is 85 units long and the first 13 are open ground under the heading

// the lit part of a moon, k from 0 (new) to 1 (full), lit from the left
function phase(k, r) {
  const x = Math.cos(Math.PI * k) * r;   // the edge of the shadow
  return `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${Math.abs(x).toFixed(2)} ${r} 0 0 ${x > 0 ? 1 : 0} 0 ${-r}Z`;
}

export function night() {
  const story = $('#story'), cafe = $('#cafe'), more = $('#more'), visit = $('#visit'), all = [story, cafe, more, visit];
  const land = $('.land'), far = $('.far'), moon = $('#moon'), lit = $('#moon path'), plates = [...document.querySelectorAll('.plate3')], on = $('.set .on'), door = $('.door'), view = $('.door img'), head = $('#story .head');
  let W = 1, H = 1, travel = 0, farTravel = 0, start = 0, boxes = [], queued = false;
  document.body.classList.add('moves');

  function size() {
    W = document.documentElement.clientWidth; H = $('#story .pin').clientHeight;
    const L = land.offsetWidth; start = W < 800 ? L * (LEAD - 6.2) / SPAN : L * 2.5 / SPAN;      // phones skip most of the open ground
    travel = L - W; farTravel = Math.min(far.offsetWidth - W, (travel - start) * .42);
    story.style.height = `${Math.round((travel - start) * .92 + H)}px`;
    boxes = all.map(s => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; }); draw();
  }
  const at = i => clamp((scrollY - boxes[i][0]) / (boxes[i][1] - H)), near = i => scrollY + H * 1.2 > boxes[i][0] && scrollY < boxes[i][0] + boxes[i][1] + H * .2;
  function draw() {
    queued = false; if (!boxes.length) return;
    const s = at(0), c = at(1), m = at(2), v = at(3);
    if (near(0)) {
      const x = start + (travel - start) * s; land.style.transform = `translate3d(${-x}px,0,0)`; far.style.transform = `translate3d(${-farTravel * s}px,0,0)`;
      head.style.opacity = 1 - ease(s, .03, .13); head.style.visibility = s > .13 ? 'hidden' : 'visible';
      lit.setAttribute('d', phase(.22 + .78 * s, 50)); moon.style.transform = `translate3d(${W * -.10 * s}px,${H * .05 * Math.sin(Math.PI * s)}px,0)`;
    }
    if (near(1)) plates.forEach((el, i) => {
      // each plate climbs the same arc: up from the lower right, full at the top, away to the left
      const n = plates.length - 1, d = c * (n + .7) - .35 - i, a = clamp(d, -1.5, 1.5), wide = W > 800;
      const X = -a * W * (wide ? .56 : .24), Y = wide ? a * a * H * .42 : -a * H * .74;   // phones are tall, so there the plates climb instead
      el.style.transform = `translate3d(${X}px,${Y}px,0) rotate(${-a * 16}deg) scale(${1 - Math.abs(a) * .24})`; el.style.opacity = wide ? 1 - ease(Math.abs(a), .95, 1.4) : 1 - ease(a, .16, .42);
      const k = ease(1 - Math.abs(a), .22, .88); el.style.setProperty('--edge', `${(a < 0 ? 1 : -1) * (16 + k * 104)}%`);
      el.querySelector('figcaption').style.opacity = ease(1 - Math.abs(a), .62, .9);
    });
    if (near(2)) { on.style.setProperty('--on', `${(clamp((m - .04) / .76) * 116).toFixed(2)}%`); more.classList.toggle('lit', scrollY > boxes[2][0] - H * .4); }
    if (near(3)) {
      const k = ease(v, .06, .72), r0 = Math.min(W, H) * .13, far2 = Math.hypot(Math.max(W * .62, W * .38), H * .66) * 1.05, r = r0 + (far2 - r0) * k ** 1.7;
      door.style.clipPath = `circle(${r.toFixed(1)}px at ${W < 800 ? 50 : 62}% 36%)`; view.style.transform = `translateX(${(W < 800 ? 16 : 35) * (1 - k)}%) scale(${1.5 - .5 * k})`; visit.style.setProperty('--glow', 1 - ease(v, .35, .7)); visit.style.setProperty('--veil', (1 - ease(v, .05, .36)).toFixed(3));
      visit.style.setProperty('--say', 1 - ease(v, .10, .26)); visit.classList.toggle('open', v > .62);
    }
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', ask, { passive: true }); new ResizeObserver(size).observe(document.documentElement); land.querySelectorAll('img').forEach(i => i.addEventListener('load', ask)); size(); document.fonts?.ready.then(size);
  // tabbing to something inside a pinned section brings its moment on screen
  visit.addEventListener('focusin', () => { if (at(3) < .7) scrollTo({ top: boxes[3][0] + boxes[3][1] - H, behavior: 'instant' }); });
  // the menu goes to the moment that answers it: the first plate in full, the address once the shop is open
  const spot = { '#cafe': [1, .13], '#visit': [3, .86] }, go = (h, behavior) => { const [i, q] = spot[h]; scrollTo({ top: boxes[i][0] + (boxes[i][1] - H) * q, behavior }); };
  document.querySelectorAll('a[href="#cafe"],a[href="#visit"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.pushState(null, '', a.hash); go(a.hash, 'instant'); }));
  if (spot[location.hash]) addEventListener('load', () => go(location.hash, 'instant'));
  // as soon as the bars are ready, the pictures below load together and decode ahead of the scroll.
  // A soft preview stands in for each scene until its pictures are in.
  let called = false; const load = () => {
    if (called) return; called = true; const pics = [...document.querySelectorAll('#story img,#cafe img,#more .set img,#visit img')].filter(i => i.offsetParent); pics.forEach(i => { i.loading = 'eager'; });
    for (const q of ['.tiles', '.far', '.set', '.door']) { const box = $(q); if (box.offsetParent) Promise.all([...box.querySelectorAll('img')].map(i => i.decode())).then(() => box.classList.add('in'), () => {}); }
    pics.forEach(i => i.decode().catch(() => {}));
  };
  new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); load(); } }, { rootMargin: '150% 0px' }).observe(story);
  return { size, load, boxes: () => boxes };
}
