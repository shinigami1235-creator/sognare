import { store, keep } from './store.js';
import { night } from './night.js';
import { orderForm, orderPage, stopOrder } from './checkout.js';
let ready = false;
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BARS = [
  ['white', 'White Chocolate', 'The church on the wrapper, with its windows lit.'],
  ['dark-80', '80% Dark Chocolate', 'A riverside walk after dark, with the city lit on the far bank.'],
  ['dark-72', '72% Dark Chocolate', 'A brick walk lined with trees and street lamps.'],
  ['dark-65', '65% Dark Chocolate', 'Two farmers sitting under the cacao trees.'],
  ['milk', 'Milk Chocolate', 'A canal bridge in Venice, with a boat coming through.'],
  ['ube', 'Ube Almond', 'An old house with capiz windows and bougainvillea.'],
  ['genmaicha', 'Genmaicha with Matcha', 'The church and the sailboat from the label.'],
  ['pineapple', 'Pineapple Chocolate', 'The pineapple and white flowers from the label.'],
  ['hojicha', 'Hōjicha Chocolate', 'Cherry blossom, a torii gate and the mountain from the corners of the label.'],
  ['golden', 'Golden', 'A cacao branch with ripe pods.'],
  ['carandas', 'Dark Carrisa Carandas', 'Carandas in fruit. The label calls it Philippine cranberry.']];

/* ---- the shelf: picking a bar slides its wrapper in, tears it open and raises its place ---- */
const op = $('#opening'), say0 = $('#say0'), shelf = $('#shelf'), hdr = $('header'); let scene, p = 0, at = -1, onShelf = 0, play = null;
$('#row').append(...BARS.map(([id, name], i) => { const b = document.createElement('button'), im = new Image(180, 380); b.type = 'button'; b.setAttribute('aria-label', name); im.src = `assets/bars/${id}-s.webp`; im.alt = ''; b.append(im); b.onclick = () => choose(i); b.onpointerenter = () => scene && scene.wrapper(id).catch(() => {}); return b; }));
function choose(i) {
  if (i === at) return; at = onShelf = i; const [id, name, text] = BARS[i];
  [...$('#row').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const b = $('#row').children[i]; $('#row').scrollTo({ left: b.offsetLeft - ($('#row').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'instant' : 'smooth' });
  $('#barname').textContent = name; $('#bartext').textContent = text;
  $('.still').src = `assets/open/${id}.webp`; $('.stage source').srcset = `assets/open/${id}-tall.webp`; $('.still').alt = `${name} bar, opened. ${text}`; $('#scene').setAttribute('aria-label', `${name} bar opening in 3D. ${text}`);
  if (ready) addLabel();
  if (scene) { play = { i, id, step: 'out', t: 0, from: shown }; shelf.setAttribute("aria-busy", true); }
}
// the timed opening after a pick: out, in, wait for the model, open. Scrolling still sets how far it opens.
let shown = { p: 0, cam: 0, x: 0 };
const smooth = t => t * t * (3 - 2 * t);
const done = () => { play = null; shelf.removeAttribute('aria-busy'); };
function frame(dt) {
  if (!play) { shown.p += (p - shown.p) * (1 - Math.exp(-dt * 9)); if (Math.abs(p - shown.p) < 1e-4) shown.p = p; shown = { p: shown.p, cam: shown.p, x: 0 }; return; }
  const q = play; q.t += dt;
  if (q.step === 'out') { const k = Math.min(1, q.t / .5); shown = { p: q.from.p, cam: q.from.cam * (1 - smooth(k) * .55), x: q.from.x + (36 - q.from.x) * k * k };
    if (k === 1 && !q.asked) { q.asked = true; const c = shown.cam; scene.wrap(q.id).then(go => { if (play !== q) return; go(); q.cam = c; q.step = 'in'; q.t = 0; shown = { p: 0, cam: c, x: -36 };
      scene.fill(q.id).then(f => { if (play === q) { f(); q.full = true; } }).catch(fail); }).catch(fail); } }
  else if (q.step === 'in') { const k = Math.min(1, q.t / .6), e = 1 - (1 - k) ** 3; shown = { p: 0, cam: q.cam * (1 - smooth(k)), x: -36 * (1 - e) }; if (k === 1 && q.full) { q.step = 'open'; q.t = -.25; } }
  else { const k = Math.max(0, q.t) / 3.2; shown = { p: Math.min(p, k), cam: Math.min(p, k), x: 0 }; if (k >= p) done(); }
  function fail(e) { console.error('bar failed to load', e); if (play === q) { $('#bartext').textContent = 'This bar could not be loaded. Pick it again to retry.'; at = -1; done(); } }
}
$('#row').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (at + d + BARS.length) % BARS.length; choose(n); $('#row').children[n].focus(); });
choose(0);

/* ---- gift box ---- */
const ids = BARS.map(b => b[0]), MOST = 60; let box = keep.get('box', []).filter(id => ids.includes(id)).slice(0, MOST), shop = null;
const out = id => shop?.items.some(i => i.id === id && !i.available), showBox = v => { $('#picked').hidden = !v; $('#flow').hidden = v; $('#boxtitle').textContent = v ? 'Your gift box' : 'Your order'; if (v) stopOrder(); };
function addLabel() { const id = ids[onShelf], off = shop && !shop.open; $('#add').textContent = off ? 'See your box' : out(id) ? 'Sold out' : box.length < MOST ? 'Add to gift box' : 'See your full box'; $('#add').disabled = !off && out(id); }
function tray(fresh) {
  keep.set('box', box); $('#count').textContent = box.length; $('#boxbtn').setAttribute('aria-label', `Gift box, ${box.length} bar${box.length === 1 ? '' : 's'}`); addLabel();
  $('#tray').replaceChildren(...Array.from({ length: Math.max(6, Math.ceil(box.length / 6) * 6) }, (_, i) => { const s = document.createElement('div'); s.className = 'slot'; if (box[i] === undefined) return s;
    const id = box[i], name = BARS[ids.indexOf(id)][1], im = new Image(), b = document.createElement('button'); im.src = `assets/bars/${id}-s.webp`; im.alt = name; b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', `Remove ${name}`); b.onclick = () => { box.splice(i, 1); tray(); $('#shut').focus(); };
    s.className = 'slot full' + (i === fresh ? ' new' : '') + (out(id) ? ' off' : ''); s.append(im, b); return s; }));
  const gone = [...new Set(box.filter(out))].map(id => BARS[ids.indexOf(id)][1]), off = shop && !shop.open;
  $('#boxnote').textContent = off ? shop.notice || 'The shop is not taking orders online right now.' : gone.length ? `Sold out: ${gone.join(', ')}. Remove to continue.` : box.length ? `${box.length} bar${box.length === 1 ? '' : 's'} in the box.` : 'Pick a bar and press Add to gift box.';
  $('#order').hidden = !box.length || off || gone.length > 0; $('#lastorder').hidden = !keep.get('last');
}
const openBox = fresh => { showBox(true); tray(fresh); if (!$('#box').open) $('#box').showModal(); };
$('#add').onclick = () => { if (box.length < MOST && !(shop && !shop.open)) { box.push(ids[onShelf]); openBox(box.length - 1); } else openBox(); };
$('#boxbtn').onclick = () => openBox(); $('#shut').onclick = () => $('#box').close(); $('#box').onclose = stopOrder;
$('#order').onclick = () => { showBox(false); orderForm($('#flow'), ids.filter(id => box.includes(id)).map(id => ({ id, name: BARS[ids.indexOf(id)][1], qty: box.filter(x => x === id).length })), { back: () => openBox(), sent: r => { box = []; tray(); $('#box').scrollTop = 0; orderPage($('#flow'), r); } }); };
$('#lastorder').onclick = () => { showBox(false); orderPage($('#flow'), keep.get('last')); };
$('#box').onclick = e => { if (e.target === $('#box') && $('#flow').hidden) $('#box').close(); }; ready = true; tray();
store.shop().then(s => { shop = s; tray(); }).catch(() => {});

/* ---- scroll ---- */
const fade = (el, v) => { el.style.opacity = v; el.style.visibility = v < .02 ? 'hidden' : 'visible'; };
function scrolled() {
  const r = op.getBoundingClientRect(); p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
  hdr.classList.toggle('dark', r.bottom < innerHeight - 8);
  if (!document.body.classList.contains('plain')) { fade(say0, Math.max(0, 1 - p / .10)); fade(shelf, Math.min(1, Math.max(0, (p - .84) / .08))); }
}
addEventListener('scroll', scrolled, { passive: true });

/* ---- 3D, with a still picture when it can't run or motion is off ---- */
function plain() { document.body.classList.add('plain'); $('.still').hidden = false; $('#scene').hidden = true; say0.removeAttribute('style'); shelf.removeAttribute('style'); scrolled(); }
async function start() {
  if (calm) return plain();
  let aq; try {
  aq = AdaptiveQuality.create({ key: 'sognare', fps: 60, onScale: s => scene && scene.ratio(Math.min(devicePixelRatio, 2) * s) });
  aq.loading(); const { makeScene } = await import('./scene.js'), sc = await makeScene($('#scene'), { low: aq.level === 'low' }); const id = BARS[at][0], [w, f] = await Promise.all([sc.wrap(id), sc.fill(id)]); w(); f(); scene = sc; }
  catch (e) { console.error('3D opening failed', e); aq?.loaded(); return plain(); }
  const st = $('.stage'), size = () => scene.size(st.clientWidth, st.clientHeight);
  aq.apply(); size(); new ResizeObserver(size).observe(st); aq.watch($('#scene'));
  $('#scene').addEventListener('webglcontextlost', e => { e.preventDefault(); scene.dead = true; plain(); });
  addEventListener('pointermove', e => e.pointerType === 'mouse' && scene.look(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });
  let was = false, last = 0; shown = { p, cam: p, x: 0 }; scene.set(p); scene.tick(); aq.loaded(); document.body.classList.add('ready');
  (function loop(t) { if (scene.dead) return; requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (op.getBoundingClientRect().bottom < 0) { was = false; return; }
    frame(dt); scene.set(shown.p, shown.cam, shown.x); const drew = scene.tick();
    if (drew && was) aq.frame(t); was = drew; })(0);
}
const below = calm ? null : night();
scrolled(); start().then(() => below?.load());
