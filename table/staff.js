// Staff screens start here: device approval, the live board, sound and the three tabs.
import { staff, device, explain, keep, el, $, toast } from './lib.js';
import { drawKitchen, kitchenCount } from './kitchen.js';
import { drawFloor, floorCount } from './floor.js';
import { openManage } from './manage.js';

export const board = { rev: 0, tables: [], visits: [], menu: [], settings: {}, manager: false, skew: 0 };
export const now = () => Date.now() + board.skew; // the server's clock, so a tablet with the wrong time still counts right
export const minutes = t => Math.max(0, Math.floor((now() - new Date(t)) / 60000));
let tab = location.hash.slice(1) || keep.get('tab', 'kitchen'), timer = 0, busy = false;

// Runs one change, then refreshes the board. Returns true when it worked.
export async function act(name, args, done) {
  try { await staff(name, args); if (done) toast(done); await pull(); return true; }
  catch (e) { toast(explain(e)); await pull(); return false; }
}

export function openDialog({ title, body, yes, submit, danger, cancel = 'Cancel', wide }) {
  const d = $('dialog'), error = el('p', { class: 'error', role: 'alert' }), go = yes && el('button', { type: 'submit', class: danger ? 'primary danger' : 'primary' }, yes);
  const form = el('form', { novalidate: true, onsubmit: async e => {
    e.preventDefault(); if (!go || go.disabled) return;
    go.disabled = true; error.textContent = '';
    try { const problem = await submit(); if (problem) error.textContent = problem; else if (d.contains(form)) d.close(); } catch (err) { error.textContent = explain(err); }
    go.disabled = false; pull();
  } }, el('h2', {}, title), body, error, el('div', { class: 'buttons' }, el('button', { type: 'button', onclick: () => d.close() }, cancel), go));
  d.className = wide ? 'wide' : ''; d.replaceChildren(form); if (!d.open) d.showModal();
}
// what: 'the order' or an item name
export function askTakeOff(orderId, itemId, what) {
  const why = el('input', { maxlength: '120', 'aria-label': 'Reason' });
  const quick = ['Sold out', 'Guest changed their mind', 'Wrong order', 'Not a real order'].map(t => el('button', { type: 'button', onclick: () => { why.value = t; } }, t));
  openDialog({ title: `Take off ${what}?`, yes: 'Take off', danger: true, cancel: 'Keep it', body: [el('div', { class: 'quick' }, quick), el('label', {}, 'Reason', why)],
    submit: async () => { await staff('tb_take_off', { order_id: orderId, item_id: itemId, why: why.value }); } });
}

// ---------- sound: two notes for a new order, and again every 20 seconds until someone answers ----------
let audio = null, lastRing = 0;
$('sound').onclick = async () => { audio ||= new AudioContext(); await audio.resume(); ring(); $('sound').hidden = true; try { await navigator.wakeLock?.request('screen'); } catch { /* the tablet decides */ } };
function ring() {
  lastRing = Date.now();
  if (audio?.state !== 'running') return;
  [660, 880, 660].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .2; o.frequency.value = f; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .19); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2); });
}
let heard = null;
function listen() {
  const need = (tab === 'kitchen' ? kitchenCount : tab === 'floor' ? floorCount : () => [])();
  const fresh = heard && need.some(k => !heard.has(k));
  heard = new Set(need);
  if (fresh || (need.length && Date.now() - lastRing > 20000)) ring();
}

function draw() {
  const k = kitchenCount().length, f = floorCount().length;
  $('n-kitchen').textContent = k || ''; $('n-floor').textContent = f || '';
  document.title = `${(tab === 'kitchen' ? k : f) ? `(${tab === 'kitchen' ? k : f}) ` : ''}Sognare Restaurant`;
  $('tab-manage').hidden = !board.manager;
  if (tab === 'kitchen') drawKitchen(); else if (tab === 'floor') drawFloor();
  listen();
}
export async function pull() {
  clearTimeout(timer);
  if (busy) { timer = setTimeout(pull, 400); return; }
  busy = true;
  try {
    const b = await staff('tb_board', { seen_rev: board.rev });
    board.skew = new Date(b.now) - Date.now();
    $('net').textContent = '';
    if (b.tables) { Object.assign(board, b); draw(); } else listen();
  } catch (e) {
    if (['signed_out', 'not_staff'].includes(e.message)) { busy = false; return join(); }
    $('net').textContent = e.net ? 'No connection' : 'Trying again';
  }
  busy = false;
  timer = setTimeout(pull, document.hidden ? 15000 : 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('tabs').hidden) { pull(); if (audio) navigator.wakeLock?.request('screen').catch(() => {}); } });
setInterval(() => { if (!$('tabs').hidden) for (const t of document.querySelectorAll('[data-since]')) { const m = minutes(t.dataset.since); t.textContent = `${m} min`; t.classList.toggle('late', m >= Number(t.dataset.late || 15)); } }, 10000);

function show(t) {
  if (!['kitchen', 'floor', 'manage'].includes(t) || (t === 'manage' && !board.manager)) t = 'kitchen';
  tab = t; keep.set('tab', t); history.replaceState(null, '', '#' + t); heard = null;
  for (const s of ['kitchen', 'floor', 'manage']) $(s).hidden = s !== t;
  for (const b of document.querySelectorAll('[data-tab]')) b.toggleAttribute('aria-current', b.dataset.tab === t);
  if (t === 'manage') openManage();
  scrollTo(0, 0);
  draw();
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });

// ---------- a new tablet or phone ----------
async function join() {
  clearTimeout(timer);
  $('tabs').hidden = true; $('sound').hidden = true; $('join').hidden = false;
  for (const s of ['kitchen', 'floor', 'manage']) $(s).hidden = true;
  let s;
  try { s = await device.state(); } catch (e) { $('join').replaceChildren(el('div', { class: 'panel' }, el('h2', {}, 'No connection'), el('p', {}, explain(e)), el('button', { type: 'button', class: 'primary', onclick: join }, 'Try again'))); return; }
  if (s === 'approved') {
    $('join').hidden = true; $('tabs').hidden = false; $('sound').hidden = audio?.state === 'running';
    board.rev = 0; await pull(); if (board.tables.length) show(tab); return;
  }
  if (s === 'waiting') {
    $('join').replaceChildren(el('div', { class: 'panel' }, el('h2', {}, 'Waiting for approval'), el('p', { class: 'code' }, device.code || ''), el('p', {}, 'On the supervisor\'s phone, open the Log Book, press Sync, find this code and press Approve.'), el('button', { type: 'button', class: 'primary', onclick: join }, 'Check again')));
    clearTimeout(join.timer); join.timer = setTimeout(() => { if (!$('join').hidden) join(); }, 8000); return;
  }
  const name = el('input', { maxlength: '40', placeholder: 'Kitchen tablet' }), go = el('button', { type: 'submit', class: 'primary' }, 'Register this device'), err = el('p', { class: 'error', role: 'alert' });
  $('join').replaceChildren(el('form', { class: 'panel', onsubmit: async e => {
    e.preventDefault(); if (!name.value.trim()) { err.textContent = 'Type a name for this device.'; return; }
    go.disabled = true; try { await device.register(name.value.trim()); join(); } catch (x) { err.textContent = explain(x); go.disabled = false; }
  } }, el('h2', {}, 'Register this device'), el('p', {}, s === 'removed' ? 'This device was removed. Register it again to use it.' : 'The supervisor approves it in the Log Book.'), el('label', {}, 'Device name', name), err, go));
}
join();
