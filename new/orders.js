// Her screen: orders to do, finished orders and the shop settings.
import { store, TEST, explain, el, peso, day, HOW } from './store.js';
const $ = s => document.querySelector(s), view = $('#view'), LABEL = { new: 'New', confirmed: 'Waiting for payment', payment_sent: 'Check payment', paid: 'Paid, pack it', ready: 'Ready for pickup', sent: 'On its way', done: 'Finished', cancelled: 'Cancelled' };
let tab = 'open', last = '', known = null, timer = 0;
const btn = (t, f, cls = 'btn') => { const b = el('button', { type: 'button', className: cls }, t); b.onclick = () => f(b); return b; };
const when = d => new Date(d).toLocaleString('en-PH', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
const trouble = e => { if (e.message === 'sign_in') return signIn(); view.replaceChildren(el('p', { className: 'err', role: 'alert' }, explain(e)), btn('Try again', () => draw(true))); };

function card(o) {
  const err = el('p', { className: 'err', role: 'alert' }), id = 'o' + o.number, say = el('input', { id: id + 's', maxLength: 300 }), total = el('input', { id: id + 't', type: 'number', min: 1, step: '.01', inputMode: 'decimal', value: o.total || '' });
  const go = (what, f = () => []) => async b => { b.disabled = true; err.textContent = ''; try { await store.step(o, what, ...f()); last = ''; await draw(true); } catch (e) { if (e.message === 'sign_in') return signIn(); err.textContent = explain(e); b.disabled = false; } };
  const sure = (t, f) => btn(t, b => { if (b.dataset.sure) return f(b); b.dataset.sure = 1; b.textContent = 'Press again to cancel it'; }, 'quiet');
  const saybox = label => el('div', { className: 'field' }, el('label', { htmlFor: say.id }, label), say), link = new URL('order.html#' + o.token, location.href).href;
  const copy = btn('Copy message', async () => { const text = `Hi ${o.name.split(' ')[0]}, this is Sognare about order ${o.number}. ${{ new: 'We got your order and are checking stock.', confirmed: `Your total is ${peso(o.total || 0)}.`, payment_sent: 'We are checking your payment.', paid: 'We received your payment.', ready: 'Your order is ready for pickup.', sent: 'Your order is on its way.' }[o.status] || ''} ${link}`;
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { const a = el('textarea', { readOnly: true, value: text, rows: 4, ariaLabel: 'Message' }); copy.replaceWith(a); a.select(); } }, 'quiet');
  const acts = {
    new: () => [el('div', { className: 'field' }, el('label', { htmlFor: total.id }, 'Total with delivery (₱)'), total), saybox('Message to the customer (optional)'), btn('Send total', go('confirm', () => [parseFloat(total.value), say.value]))],
    confirmed: () => [btn('Mark paid', go('paid')), o.method === 'pickup' && btn('Ready, pays at the shop', go('ready'), 'quiet')],
    payment_sent: () => [el('p', { className: 'ref' }, o.pay_method + ' reference ', el('b', {}, o.pay_ref)), btn('Payment received', go('paid')), btn('Not in the account', go('not_found', () => [null, 'We could not find that reference number. Please check it and send it again.']), 'quiet')],
    paid: () => o.method === 'pickup' ? [btn('Ready for pickup', go('ready'))] : [saybox('Rider or tracking number (optional)'), btn('Mark sent', go('sent', () => [null, say.value]))],
    ready: () => [btn(o.paid_at ? 'Picked up' : 'Picked up and paid', go('done'))], sent: () => [btn('Delivered', go('done'))] }[o.status];
  const row = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : [];
  return el('article', { className: 'card s-' + o.status, id }, el('div', { className: 'top' }, el('h2', {}, o.number), el('span', { className: 'tag' }, LABEL[o.status]), el('time', { dateTime: o.created_at }, when(o.created_at))),
    el('ul', { className: 'bars' }, o.items.map(i => el('li', {}, el('img', { src: `assets/bars/${encodeURIComponent(i.id)}-s.webp`, alt: '', width: 180, height: 380 }), el('b', {}, i.qty + ' ×'), ' ' + i.name))),
    el('dl', {}, row('Name', o.name), row('Mobile', el('a', { href: 'tel:' + o.phone }, o.phone)), row('How', HOW[o.method]), row('Address', o.address), row('Wanted by', o.wanted && day(o.wanted)), row('Gift card', o.gift), row('Note', o.note), row('Total', o.total && peso(o.total) + (o.paid_at ? ', paid' : '')), row('Tracking', o.tracking)),
    acts ? el('div', { className: 'do' }, acts()) : '', err, el('div', { className: 'acts' }, copy, acts && sure('Cancel order', go('cancelled'))));
}
async function list(force) {
  const l = await store.orders(tab === 'finished'), s = tab + JSON.stringify(l);
  if (tab === 'open') { const fresh = l.filter(o => o.status === 'new'); $('#n').textContent = l.length || ''; document.title = (fresh.length ? `(${fresh.length}) ` : '') + 'Orders · Sognare Chocolate';
    if (known && fresh.some(o => !known.has(o.id))) chime(); known = new Set(l.map(o => o.id)); }
  const typing = view.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName), half = [...view.querySelectorAll('.do input')].some(i => i.value !== i.defaultValue);
  if (!force && (s === last || typing || half)) return; last = s;
  view.replaceChildren(TEST ? el('p', { className: 'testmode' }, 'Test mode: these orders are in this browser only.') : '', ...(l.length ? l.map(card) : [el('p', { className: 'lead' }, tab === 'open' ? 'No orders to do.' : 'No finished orders yet.')]));
}
function chime() { try { const a = new AudioContext(), g = a.createGain(); g.connect(a.destination); [660, 880].forEach((f, i) => { const o = a.createOscillator(); o.frequency.value = f; o.connect(g); o.start(a.currentTime + i * .18); o.stop(a.currentTime + i * .18 + .16); }); g.gain.value = .12; setTimeout(() => a.close(), 900); } catch {} }
async function shop() {
  const s = await store.staffShop(), open = el('input', { type: 'checkbox', checked: s.open, id: 's-open' }), notice = el('input', { id: 's-notice', maxLength: 200, value: s.notice }), pay = el('textarea', { id: 's-pay', rows: 5, maxLength: 600, value: s.pay_details }), msg = el('p', { role: 'status' });
  const items = s.items.map(i => { const c = el('input', { type: 'checkbox', checked: i.available }); c.onchange = () => { i.available = c.checked; }; return el('label', { className: 'tick' }, c, el('span', {}, i.name)); });
  const b = btn('Save', async () => { b.disabled = true; msg.className = ''; msg.textContent = 'Saving'; try { await store.saveShop({ open: open.checked, notice: notice.value, pay_details: pay.value, items: s.items }); msg.textContent = 'Saved'; } catch (e) { if (e.message === 'sign_in') return signIn(); msg.className = 'err'; msg.textContent = explain(e); } b.disabled = false; });
  view.replaceChildren(el('section', { className: 'card' }, el('h2', {}, 'Shop'), el('label', { className: 'tick' }, open, el('span', {}, 'Take orders online')), el('div', { className: 'field' }, el('label', { htmlFor: 's-notice' }, 'Notice when orders are off (optional)'), notice),
    el('div', { className: 'field' }, el('label', { htmlFor: 's-pay' }, 'How to pay'), el('small', {}, 'GCash and Maya names and numbers. Customers see this only after you send their total.'), pay), el('fieldset', {}, el('legend', {}, 'Bars in stock'), items), b, msg));
}
function signIn() {
  clearInterval(timer); $('#tabs').hidden = true; const email = el('input', { id: 'email', type: 'email', autocomplete: 'username' }), pass = el('input', { id: 'pass', type: 'password', autocomplete: 'current-password' }), err = el('p', { className: 'err', role: 'alert' }), b = el('button', { className: 'btn', type: 'submit' }, 'Sign in');
  const f = el('form', { className: 'order card' }, el('h1', {}, 'Orders'), el('div', { className: 'field' }, el('label', { htmlFor: 'email' }, 'Email'), email), el('div', { className: 'field' }, el('label', { htmlFor: 'pass' }, 'Password'), pass), err, b);
  f.onsubmit = async e => { e.preventDefault(); b.disabled = true; err.textContent = ''; try { await store.signIn(email.value, pass.value); start(); } catch (x) { err.textContent = explain(x); b.disabled = false; } }; view.replaceChildren(f);
}
async function draw(force) { try { document.querySelectorAll('#tabs [data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab)); tab === 'shop' ? force && await shop() : await list(force); } catch (e) { if (force || e.message === 'sign_in') trouble(e); } }
function start() { $('#tabs').hidden = false; $('#out').hidden = TEST; last = ''; known = null; draw(true); clearInterval(timer); timer = setInterval(() => draw(false), 20000); }
$('#tabs').onclick = e => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) { tab = v; draw(true); } }; $('#out').onclick = async () => { await store.signOut(); signIn(); };
addEventListener('visibilitychange', () => document.hidden || $('#tabs').hidden || draw(false)); store.signedIn() ? start() : signIn();
