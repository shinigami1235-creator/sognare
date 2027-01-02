// The guest's page: the menu, the order being put together, what was sent and the bill so far.
import { guest, explain, keep, el, $, peso, clock, count, stepOf, lineText, toast, stepper, photo } from './lib.js';

const code = decodeURIComponent(location.hash.slice(1)).toUpperCase();
let menu = null, state = null, cart = { at: 0, id: '', lines: [], note: '' }, tab = 'menu', timer = 0, offline = false, sending = false;
const item = id => menu.items.find(m => m.id === id), extras = () => menu.items.filter(m => m.is_extra && m.available);
const canOrder = () => state && !state.closed && !state.staff_only && menu.taking_orders;
const linePrice = l => item(l.id).price + l.extras.reduce((n, x) => n + (item(x)?.price || 0), 0);
const cartTotal = () => cart.lines.reduce((n, l) => n + linePrice(l) * l.qty, 0), cartCount = () => cart.lines.reduce((n, l) => n + l.qty, 0);
const saveCart = () => { keep.set('cart', state && cart.lines.length ? { visit: state.visit, ...cart } : null); drawBar(); };

// ---------- menu ----------
function drawMenu() {
  const sections = [...new Set(menu.items.filter(m => !m.is_extra).map(m => m.section))];
  const why = !menu.taking_orders ? menu.notice || 'The kitchen is not taking orders right now.' : !state ? 'Scan the QR code on your table to order.' : state.staff_only ? 'A waiter is taking the orders for this table.' : menu.notice;
  const card = m => {
    const big = !!m.photo && !m.has_extras;
    return el('li', { class: (big ? 'dish' : 'drink') + (m.available ? '' : ' out') },
      el('button', { type: 'button', disabled: !m.available || !canOrder(), onclick: () => openItem(m) },
        m.photo ? photo(m.photo) : m.has_extras && el('span', { class: 'nophoto', 'aria-hidden': 'true' }),
        el('span', { class: 'words' }, el('strong', {}, m.name), m.descr && el('span', {}, m.descr), el('span', { class: 'price' }, m.available ? peso(m.price) : 'Sold out')),
        m.available && canOrder() && el('span', { class: 'add', 'aria-hidden': 'true' }, 'Add')));
  };
  $('menu').replaceChildren(
    el('div', { class: 'hello' }, el('h1', {}, state ? state.table : 'Menu'), why && el('p', { class: 'lead' }, why)),
    sections.length > 1 && el('div', { class: 'jump' }, sections.map((s, i) => el('button', { type: 'button', onclick: () => $('sec' + i).scrollIntoView() }, s))) || '',
    ...sections.map((s, i) => el('section', { id: 'sec' + i }, el('h2', {}, s), el('ul', {}, menu.items.filter(m => m.section === s && !m.is_extra).map(card)))),
    el('p', { class: 'small' }, `Prices are before the ${Number(menu.service_rate)}% service charge. If you have an allergy, write it in the note when you send your order.`));
}

const sheet = $('sheet');
const openSheet = (...kids) => { sheet.replaceChildren(...kids); const h = sheet.querySelector('h2'); h.tabIndex = -1; h.autofocus = true; if (!sheet.open) sheet.showModal(); h.focus({ preventScroll: true }); sheet.scrollTop = 0; }; // focus on the title, so the phone's keyboard stays down
const closer = (text = 'Close') => el('button', { type: 'button', class: 'quiet', onclick: () => sheet.close() }, text);
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

function openItem(m, index = -1) {
  const old = cart.lines[index], line = old ? { ...old, extras: [...old.extras] } : { id: m.id, qty: 1, extras: [], note: '' };
  const go = el('button', { type: 'button', class: 'go' }), label = () => { go.textContent = `${old ? 'Save' : 'Add to order'}, ${peso(linePrice(line) * line.qty)}`; };
  const note = el('input', { id: 'inote', maxlength: '200', value: line.note, placeholder: 'No onions, less sweet' });
  go.onclick = () => {
    line.note = note.value.trim();
    const same = l => l !== old && l.id === line.id && l.note === line.note && l.extras.join() === line.extras.join();
    const twin = cart.lines.find(same);
    if (twin && twin.qty + line.qty <= 20) { twin.qty += line.qty; if (old) cart.lines.splice(index, 1); }
    else if (old) cart.lines[index] = line; else cart.lines.push(line);
    if (!cart.at) cart.at = Date.now();
    cart.id = ''; saveCart();
    if (old) openCart(); else { sheet.close(); toast(`${m.name} added`); }
  };
  label();
  openSheet(...[m.photo && photo(m.photo, '', m.has_extras ? 'wide' : 'plate'), el('h2', {}, m.name), m.descr && el('p', {}, m.descr),
    m.has_extras && extras().length && el('fieldset', {}, el('legend', {}, 'Extras'), extras().map(x => el('label', { class: 'tick' },
      el('input', { type: 'checkbox', checked: line.extras.includes(x.id), onchange: e => { line.extras = extras().map(y => y.id).filter(y => y === x.id ? e.target.checked : line.extras.includes(y)); label(); } }), el('span', {}, x.name), el('span', {}, '+' + peso(x.price))))),
    el('label', { class: 'field', for: 'inote' }, 'Note for this item (optional)', note),
    el('div', { class: 'acts' }, stepper(line.qty, { min: 1, max: 20, label: m.name, change: v => { line.qty = v; label(); } }), go), closer(old ? 'Back' : 'Close')].filter(Boolean));
  if (old) sheet.lastChild.onclick = e => { e.stopPropagation(); openCart(); };
}

// ---------- the order being put together ----------
function openCart() {
  if (!cart.lines.length) return sheet.close();
  const note = el('textarea', { id: 'onote', rows: '2', maxlength: '300', placeholder: 'Allergies or anything the chef should know', value: cart.note, oninput: () => { cart.note = note.value; cart.id = ''; saveCart(); } });
  const err = el('p', { class: 'err', role: 'alert' }), go = el('button', { type: 'button', class: 'go' }, `Send order, ${peso(cartTotal())}`);
  go.onclick = async () => {
    if (sending) return;
    sending = true; go.disabled = true; err.textContent = '';
    cart.id ||= crypto.randomUUID(); saveCart(); // the same id if it has to be sent again, so the chef never gets it twice
    try {
      const next = await guest('tb_order', { v: state.visit, o: { id: cart.id, seconds: Math.round((Date.now() - cart.at) / 1000), note: cart.note, items: cart.lines.map(({ id, qty, extras: x, note: n }) => ({ id, qty, extras: x, note: n })) } });
      cart = { at: 0, id: '', lines: [], note: '' };
      take(next); saveCart(); sheet.close(); show('orders'); toast('Order sent to the kitchen');
    } catch (e) {
      err.textContent = explain(e); go.disabled = false;
      if (e.message === 'sold_out') { await loadMenu(); openCart(); sheet.querySelector('.err').textContent = explain(e); }
      if (e.message === 'closed') look();
    }
    sending = false;
  };
  openSheet(el('h2', {}, 'Your order'), el('ul', { class: 'lines' }, cart.lines.map((l, i) => {
    const m = item(l.id), gone = !m?.available || l.extras.some(x => !item(x)?.available);
    return el('li', { class: gone ? 'out' : null }, el('div', {}, el('strong', {}, m.name), gone && el('span', { class: 'err' }, 'Sold out, please remove it'),
      l.extras.length ? el('span', {}, l.extras.map(x => item(x)?.name).join(', ')) : null, l.note && el('span', {}, l.note), el('button', { type: 'button', class: 'quiet', onclick: () => openItem(m, i) }, 'Change')),
      el('div', { class: 'end' }, el('b', {}, peso(linePrice(l) * l.qty)), stepper(l.qty, { min: 0, max: 20, label: m.name, change: v => { if (v) l.qty = v; else cart.lines.splice(i, 1); cart.id = ''; if (!cart.lines.length) cart.at = 0; saveCart(); if (v) { go.textContent = `Send order, ${peso(cartTotal())}`; sheet.querySelectorAll('.end b')[i].textContent = peso(linePrice(l) * v); } else openCart(); } })));
  })), el('label', { class: 'field', for: 'onote' }, 'Note for the kitchen (optional)', note), err, el('div', { class: 'acts' }, go), closer('Add more items'));
}

// ---------- what was sent, and the bill ----------
const STEPS = ['pending', 'preparing', 'ready', 'delivered'], STEP_NAME = { pending: 'Waiting for the chef', preparing: 'Preparing', ready: 'Ready to be served', delivered: 'Served', cancelled: 'Cancelled' };
function orderCard(o) {
  const s = stepOf(o), at = STEPS.indexOf(s);
  const cancel = el('button', { type: 'button', class: 'quiet', onclick: async () => {
    if (!cancel.dataset.sure) { cancel.dataset.sure = 1; cancel.textContent = 'Press again to cancel this order'; return; }
    try { take(await guest('tb_guest_cancel', { v: state.visit, order_id: o.id })); } catch (e) { toast(explain(e)); look(); }
  } }, 'Cancel order');
  return el('li', { class: 'sent ' + s }, el('div', { class: 'top' }, el('h3', {}, `Order ${o.no}`), el('time', {}, clock(o.placed_at))),
    el('p', { class: 'now' }, STEP_NAME[s], o.cancelled_at && o.reason ? `. ${o.reason}` : ''),
    at >= 0 && el('div', { class: 'track', 'aria-hidden': 'true' }, STEPS.map((_, i) => el('i', { class: i <= at ? 'on' : null }))),
    el('ul', {}, o.items.map(i => el('li', { class: i.cancelled ? 'off' : null }, el('span', {}, `${i.qty} × ${lineText(i)}`, i.note && el('small', {}, i.note), i.cancelled && el('small', {}, `Taken off. ${i.reason}`)), el('span', {}, peso(i.price * i.qty))))),
    s === 'pending' && !state.closed && cancel);
}
const row = (a, b, cls) => el('div', { class: 'r ' + (cls || '') }, el('span', {}, a), el('span', {}, b));
function billCard() {
  const d = state.due, all = state.all, coming = all.total !== d.total;
  return el('div', { class: 'bill' }, el('h2', {}, state.closed ? 'Your bill' : 'Your bill so far'),
    row(`Served, ${count(d.items, 'item')}`, peso(d.food)), d.vat_off ? row('VAT taken off', '-' + peso(d.vat_off)) : null, d.discount ? row('Senior and PWD discount', '-' + peso(d.discount)) : null,
    row(`Service charge, ${Number(d.service_rate)}%`, peso(d.service)), row('Total', peso(d.total), 'total'), !state.closed && coming ? row('Total with orders still coming', peso(all.total)) : null,
    !state.closed && el('p', { class: 'small' }, 'Your total can still change. Show senior citizen or PWD IDs to the waiter to get the discount.'));
}
function drawOrders() {
  const o = state.orders.slice().reverse(), asked = state.calls.includes('bill');
  if (state.closed) return $('orders').replaceChildren(el('div', { class: 'hello' }, el('h1', {}, state.paid ? 'Thank you' : 'Table closed'), el('p', { class: 'lead' }, state.paid ? 'Your bill is paid.' : 'The waiter closed this table.')),
    state.paid ? billCard() : '', state.paid ? el('ul', { class: 'all' }, o.filter(x => !x.cancelled_at).map(orderCard)) : '', el('button', { type: 'button', class: 'go', onclick: again }, `Order again at ${state.table}`));
  $('orders').replaceChildren(el('div', { class: 'hello' }, el('h1', {}, 'Orders and bill')),
    o.length ? el('ul', { class: 'all' }, o.map(orderCard)) : el('p', { class: 'lead' }, 'You have not sent an order yet.'),
    billCard(), el('button', { type: 'button', class: 'go', disabled: asked || !state.due.items, onclick: askBill }, asked ? 'A waiter is bringing your bill' : 'Get my bill'));
}
async function callWaiter(what, done) { try { take(await guest('tb_call', { v: state.visit, what })); sheet.close(); toast(done); } catch (e) { toast(explain(e)); look(); } }
function askBill() {
  const waiting = state.orders.filter(o => !['delivered', 'cancelled'].includes(stepOf(o))).length;
  openSheet(...[el('h2', {}, 'Get your bill'), waiting ? el('p', {}, `You are still waiting for ${count(waiting, 'order')}. The waiter closes the bill after everything is served.`) : null,
    cart.lines.length ? el('p', {}, `You have not sent ${count(cartCount(), 'item')} to the kitchen yet.`) : null, el('p', {}, 'You can pay with cash, GCash or card.'),
    el('div', { class: 'acts' }, el('button', { type: 'button', class: 'go', onclick: () => callWaiter('bill', 'A waiter is bringing your bill') }, 'Ask for the bill')), closer('Not yet')].filter(Boolean));
}
$('waiter').onclick = () => {
  const b = (kind, text, done) => el('button', { type: 'button', class: 'go', disabled: state.calls.includes(kind), onclick: () => callWaiter(kind, done) }, state.calls.includes(kind) ? 'A waiter is on the way' : text);
  openSheet(el('h2', {}, 'Call a waiter'), el('div', { class: 'stack' }, b('help', 'We need something', 'A waiter is on the way'), b('order', 'Take our order', 'A waiter will take your order'), el('button', { type: 'button', class: 'go', disabled: state.calls.includes('bill') || !state.due.items, onclick: askBill }, state.calls.includes('bill') ? 'The bill is on the way' : 'Get our bill')), closer());
};

// ---------- pages and updates ----------
function drawBar() {
  const live = state && !state.closed, n = cartCount();
  $('tabs').hidden = !live; $('waiter').hidden = !live; $('where').textContent = offline ? 'No connection' : state ? state.table : '';
  $('cart').hidden = !n || !canOrder(); $('cart').textContent = `View order, ${count(n, 'item')}`;
  for (const b of document.querySelectorAll('[data-tab]')) b.toggleAttribute('aria-current', b.dataset.tab === tab);
}
$('cart').onclick = openCart;
function show(t) { tab = t; $('menu').hidden = t !== 'menu'; $('orders').hidden = t !== 'orders'; drawBar(); scrollTo(0, 0); }
$('tabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) show(t.dataset.tab); });

function take(next) {
  if (!next) return;
  const before = state; state = next;
  keep.set('visit', { code, id: state.visit });
  if (before && before.visit === state.visit) for (const o of state.orders) {
    const was = before.orders.find(x => x.id === o.id);
    if (was && stepOf(was) !== stepOf(o) && !(stepOf(o) === 'cancelled' && o.cancelled_by === 'guest')) { toast(`Order ${o.no}: ${STEP_NAME[stepOf(o)]}`); navigator.vibrate?.(120); }
  }
  drawMenu(); drawOrders();
  if (state.closed) { if (sheet.open) sheet.close(); cart = { at: 0, id: '', lines: [], note: '' }; keep.set('cart', null); show('orders'); }
  drawBar();
}
async function loadMenu() { menu = await guest('tb_guest_menu'); cart.lines = cart.lines.filter(l => item(l.id)); for (const l of cart.lines) l.extras = l.extras.filter(x => item(x)); }
async function look() {
  clearTimeout(timer);
  if (!state || document.hidden) return;
  try {
    const next = await guest('tb_look', { v: state.visit, seen_rev: state.rev });
    if (next && next.menu_rev !== menu.rev) await loadMenu();
    offline = false; take(next);
  } catch (e) { offline = !!e.net; }
  drawBar();
  if (!state.closed) timer = setTimeout(look, state.orders.some(o => ['pending', 'preparing', 'ready'].includes(stepOf(o))) ? 5000 : 12000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
addEventListener('hashchange', () => location.reload());

async function again() { keep.set('visit', null); await start(); show('menu'); }
async function start() {
  try {
    await loadMenu();
    if (code) {
      const last = keep.get('visit'), had = keep.get('cart');
      try { state = null; const next = await guest('tb_scan', { table_code: code, seen: last?.code === code ? last.id : null });
        if (had?.visit === next.visit && !next.closed) { cart = { at: had.at, id: had.id, lines: had.lines.filter(l => item(l.id)), note: had.note }; }
        take(next);
      } catch (e) { if (e.net) throw e; drawMenu(); if (e.message !== 'not_open') $('menu').querySelector('.hello').append(el('p', { class: 'lead' }, explain(e))); }
    } else drawMenu();
    drawBar(); look();
  } catch (e) { $('menu').replaceChildren(el('p', { class: 'lead wait' }, explain(e)), el('button', { type: 'button', class: 'go', onclick: start }, 'Try again')); }
}
start();
