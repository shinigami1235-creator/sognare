// The waiter's screen: what needs a waiter now, every table, and one table's orders, guests and payment.
import { staff, el, $, peso, clock, count, stepOf, lineText, stepper, keep, toast } from './lib.js';
import { board, act, pull, minutes, openDialog, askTakeOff } from './staff.js';

let openId = null;
const visitOf = id => board.visits.find(v => v.id === id);
const seen = new Set(keep.get('seen', []));
const isSeen = v => seen.has(v.id) || v.opened_by === 'staff' || v.orders.length;
const CALL = { help: 'needs a waiter', order: 'wants to order with a waiter', bill: 'wants the bill' };

function needs() {
  const list = [];
  for (const v of board.visits) {
    for (const o of v.orders) if (stepOf(o) === 'ready') list.push({ key: 'r' + o.id, at: o.ready_at, v, o });
    for (const c of v.calls) list.push({ key: 'c' + c.id, at: c.at, v, c });
    if (!isSeen(v)) list.push({ key: 'n' + v.id, at: v.opened_at, v });
  }
  return list.sort((a, b) => a.at < b.at ? -1 : 1);
}
export const floorCount = () => needs().map(x => x.key);
const since = t => el('span', { class: 'since' + (minutes(t) >= 5 ? ' late' : ''), 'data-since': t, 'data-late': 5 }, `${minutes(t)} min`);
const step = (o, what, text, cls) => el('button', { type: 'button', class: cls, onclick: e => { e.target.disabled = true; act('tb_step', { order_id: o.id, was: stepOf(o), what }); } }, text);
const items = o => o.items.filter(i => !i.cancelled).map(i => `${i.qty} × ${lineText(i)}`).join(', ');

function needRow({ v, o, c, at }) {
  const see = el('button', { type: 'button', onclick: () => pick(v.id) }, 'Open table');
  if (o) return el('li', { class: 'ready' }, el('div', {}, el('strong', {}, `${v.table}: order ${o.no} is ready`), el('span', {}, items(o))), since(at), step(o, 'deliver', 'Delivered', 'ok'));
  if (c) return el('li', { class: c.kind }, el('div', {}, el('strong', {}, `${v.table} ${CALL[c.kind]}`)), since(at),
    c.kind === 'help' ? el('button', { type: 'button', class: 'primary', onclick: () => act('tb_answer', { call_id: c.id }) }, 'Done')
      : c.kind === 'order' ? el('button', { type: 'button', class: 'primary', onclick: async () => { pick(v.id); await act('tb_answer', { call_id: c.id }); takeOrder(v.id); } }, 'Take order')
        : el('button', { type: 'button', class: 'primary', onclick: () => pick(v.id) }, 'Open bill'));
  return el('li', { class: 'new' }, el('div', {}, el('strong', {}, `${v.table} scanned the QR code`), el('span', {}, 'Check that guests are sitting there.')), since(at), see,
    el('button', { type: 'button', class: 'primary', onclick: () => { seen.add(v.id); keep.set('seen', [...seen].slice(-200)); drawFloor(); pull(); } }, 'Guests are here'));
}
function tableState(v) {
  if (!v) return ['free', 'Free'];
  const s = v.orders.map(stepOf);
  if (v.calls.some(c => c.kind === 'bill')) return ['bill', 'Wants the bill'];
  if (s.includes('ready')) return ['ready', 'Order ready'];
  if (v.calls.length) return ['call', 'Needs a waiter'];
  if (s.includes('pending') || s.includes('preparing')) return ['busy', 'In the kitchen'];
  return s.includes('delivered') ? ['eat', 'Served'] : ['open', 'Choosing'];
}
function pick(id) { openId = id; drawFloor(); if (id) $('table-view')?.scrollIntoView({ block: 'nearest' }); }

export function drawFloor() {
  const list = needs(), v = visitOf(openId); if (!v) openId = null;
  const y = $('table-view')?.scrollTop || 0;
  $('floor').className = v ? 'picked' : '';
  $('floor').replaceChildren(el('div', { class: 'left' },
    el('h2', {}, 'Needs you now'), list.length ? el('ul', { class: 'needs' }, list.map(needRow)) : el('p', { class: 'muted' }, 'No calls and nothing to deliver.'),
    el('h2', {}, 'Tables'), el('div', { class: 'grid' }, board.tables.map(t => {
      const x = board.visits.find(y => y.table_id === t.id), [cls, text] = tableState(x);
      return el('button', { type: 'button', class: 't ' + cls, 'aria-pressed': x && x.id === openId ? 'true' : null, onclick: () => x ? pick(x.id) : openTable(t) }, el('strong', {}, t.name), el('span', {}, text), x && el('span', {}, peso(x.due.total)));
    }))), v ? tableView(v) : '');
  if (v) $('table-view').scrollTop = y;
}
function openTable(t) {
  openDialog({ title: `Open ${t.name}?`, yes: 'Open table', body: el('p', {}, 'For guests who order with a waiter. Guests who scan the QR code open it themselves.'),
    submit: async () => { const id = await staff('tb_staff_open', { tid: t.id }); await pull(); pick(id); } });
}

const row = (a, b, cls) => el('div', { class: 'r ' + (cls || '') }, el('span', {}, a), el('span', {}, b));
export const billRows = (d, all) => [row(`Delivered, ${count(d.items, 'item')}`, peso(d.food)), d.vat_off ? row('VAT taken off', '-' + peso(d.vat_off)) : null,
  d.discount ? row(`${Number(d.discount_rate)}% off for ${d.heads} of ${d.guests} guests`, '-' + peso(d.discount)) : null, row(`Service charge, ${Number(d.service_rate)}%`, peso(d.service)), row('Total', peso(d.total), 'total'),
  all && all.total !== d.total ? row('With orders still coming', peso(all.total)) : null];
const NAME = { pending: 'New', preparing: 'Preparing', ready: 'Ready', delivered: 'Delivered', cancelled: 'Cancelled' };

function tableView(v) {
  const open = v.orders.some(o => !['delivered', 'cancelled'].includes(stepOf(o)));
  return el('aside', { id: 'table-view', 'aria-label': v.table },
    el('div', { class: 'top' }, el('h2', {}, v.table), el('span', { class: 'muted' }, `Open since ${clock(v.opened_at)}`), el('button', { type: 'button', onclick: () => pick(null) }, 'Close')),
    v.calls.map(c => el('div', { class: 'called' }, el('strong', {}, `${v.table} ${CALL[c.kind]}`), el('button', { type: 'button', onclick: () => act('tb_answer', { call_id: c.id }) }, 'Done'))),
    el('div', { class: 'buttons' }, el('button', { type: 'button', class: 'primary', onclick: () => takeOrder(v.id) }, 'Take an order'),
      el('button', { type: 'button', onclick: () => guests(v) }, v.guests ? `${count(v.guests, 'guest')}${v.seniors ? `, ${count(v.seniors, 'senior')}` : ''}${v.pwds ? `, ${v.pwds} PWD` : ''}` : 'Guests, seniors and PWDs')),
    v.orders.length ? v.orders.map(o => { const s = stepOf(o); return el('article', { class: 'order ' + s },
      el('div', { class: 'top' }, el('h3', {}, `Order ${o.no}`), el('span', { class: 'tag' }, NAME[s]), el('span', { class: 'muted' }, clock(o.placed_at) + (o.by === 'staff' ? ', by a waiter' : ''))),
      o.note && el('p', { class: 'note' }, o.note), o.reason && el('p', { class: 'muted' }, o.reason),
      el('ul', {}, o.items.map(i => el('li', { class: i.cancelled || o.cancelled_at ? 'off' : null }, el('span', {}, `${i.qty} × ${lineText(i)}`, i.note && el('small', {}, i.note)), el('span', {}, peso(i.price * i.qty)),
        !i.cancelled && !o.cancelled_at && el('button', { type: 'button', class: 'x', 'aria-label': `Take off ${i.name}`, onclick: () => askTakeOff(o.id, i.id, i.name) }, 'Take off')))),
      el('div', { class: 'buttons' }, s === 'ready' && step(o, 'deliver', 'Delivered', 'ok'), s === 'delivered' && step(o, 'undo', 'Not delivered yet', 'plain'), !['cancelled', 'delivered'].includes(s) && el('button', { type: 'button', class: 'plain', onclick: () => askTakeOff(o.id, null, `order ${o.no}`) }, 'Cancel order'))); })
      : el('p', { class: 'muted' }, 'No orders yet.'),
    el('div', { class: 'bill' }, billRows(v.due, v.all)),
    el('button', { type: 'button', class: 'primary big', disabled: open || !v.due.items, onclick: () => pay(v) }, open ? 'Deliver every order first' : 'Take payment'),
    el('div', { class: 'buttons' }, el('button', { type: 'button', onclick: () => move(v) }, 'Move to another table'),
      el('button', { type: 'button', onclick: () => act('tb_staff_only', { v: v.id, is_on: !v.staff_only }, v.staff_only ? 'Guests can order on their phones' : 'Only staff can order for this table') }, v.staff_only ? 'Let guests order on their phones' : 'Take over ordering'),
      el('button', { type: 'button', class: 'bad', onclick: () => clear(v) }, 'Close without payment')));
}

// One screen with the whole menu, for guests who order with the waiter.
function takeOrder(id) {
  const v = visitOf(id); if (!v) return;
  const started = Date.now(), oid = crypto.randomUUID(), lines = [], note = el('input', { maxlength: '300', placeholder: 'Allergies or requests' }), list = el('ul', { class: 'picked-items' }), total = el('p', { class: 'sum' });
  const menu = board.menu.filter(m => !m.is_extra), extras = board.menu.filter(m => m.is_extra && m.available), price = l => l.m.price + l.extras.reduce((n, x) => n + x.price, 0);
  const drawList = () => {
    total.textContent = lines.length ? `Food total ${peso(lines.reduce((n, l) => n + price(l) * l.qty, 0))}` : 'Tap an item to add it.';
    list.replaceChildren(...lines.map(l => el('li', {}, el('div', { class: 'top' }, el('strong', {}, l.m.name), stepper(l.qty, { min: 0, max: 20, label: l.m.name, change: q => { l.qty = q; if (!q) lines.splice(lines.indexOf(l), 1); drawList(); } })),
      l.m.has_extras && extras.length ? el('div', { class: 'quick' }, extras.map(x => el('button', { type: 'button', 'aria-pressed': String(l.extras.includes(x)), onclick: () => { l.extras = l.extras.includes(x) ? l.extras.filter(y => y !== x) : [...l.extras, x]; drawList(); } }, x.name))) : null,
      el('input', { value: l.note, maxlength: '200', placeholder: 'Note for this item', 'aria-label': `Note for ${l.m.name}`, oninput: e => { l.note = e.target.value; } }))));
  };
  drawList();
  openDialog({ title: `Order for ${v.table}`, yes: 'Send to the kitchen', wide: true, body: [
    [...new Set(menu.map(m => m.section))].map(s => [el('h3', {}, s), el('div', { class: 'choices' }, menu.filter(m => m.section === s).map(m => el('button', { type: 'button', disabled: !m.available, onclick: () => { const same = !m.has_extras && lines.find(l => l.m === m && !l.note && l.qty < 20); if (same) same.qty++; else lines.push({ m, qty: 1, extras: [], note: '' }); drawList(); } }, el('strong', {}, m.name), el('span', {}, m.available ? peso(m.price) : 'Sold out'))))]),
    total, list, el('label', {}, 'Note for the kitchen (optional)', note)],
    submit: async () => {
      if (!lines.length) return 'Tap at least one item.';
      await staff('tb_staff_order', { v: id, o: { id: oid, seconds: Math.round((Date.now() - started) / 1000), note: note.value, items: lines.map(l => ({ id: l.m.id, qty: l.qty, extras: l.extras.map(x => x.id), note: l.note })) } });
      toast('Order sent to the kitchen');
    } });
}

function guests(v) {
  let g = v.guests, s = v.seniors, p = v.pwds;
  const ids = el('div', { class: 'ids' }), rows = { senior: v.ids.filter(x => x.kind === 'senior'), pwd: v.ids.filter(x => x.kind === 'pwd') };
  const drawIds = () => ids.replaceChildren(...[['senior', s, 'Senior'], ['pwd', p, 'PWD']].flatMap(([kind, n, word]) => Array.from({ length: n }, (_, i) => {
    const r = rows[kind][i] ||= { kind, name: '', number: '' };
    return el('div', { class: 'two' }, el('label', {}, `${word} ${i + 1} name`, el('input', { value: r.name, maxlength: '80', oninput: e => { r.name = e.target.value; } })), el('label', {}, `${word} ${i + 1} ID number`, el('input', { value: r.number, maxlength: '40', oninput: e => { r.number = e.target.value; } })));
  })));
  const line = (text, value, set) => el('div', { class: 'r' }, el('span', {}, text), stepper(value, { max: 200, label: text, change: n => { set(n); drawIds(); } }));
  drawIds();
  openDialog({ title: `Guests at ${v.table}`, yes: 'Save', body: [line('Guests at the table', g, n => { g = n; }), line('Senior citizens with ID', s, n => { s = n; }), line('PWDs with ID', p, n => { p = n; }), ids,
    el('p', { class: 'muted' }, `The food total is split equally between all guests. Each senior or PWD gets ${Number(board.settings.discount_rate)}% off one share. Count a senior who is also a PWD once.`)],
    submit: async () => { await staff('tb_set_guests', { v: v.id, guest_count: g, senior_count: s, pwd_count: p, id_list: [...rows.senior.slice(0, s), ...rows.pwd.slice(0, p)] }); } });
}

function pay(v) {
  let how = '';
  const ref = el('input', { maxlength: '60' }), cash = el('input', { inputmode: 'decimal', maxlength: '10' }), change = el('p', { class: 'sum' }), more = el('div');
  cash.oninput = () => { const c = Math.round(parseFloat(cash.value.replace(/,/g, '')) * 100); change.textContent = !(c > 0) ? '' : c >= v.due.total ? `Change ${peso(c - v.due.total)}` : `${peso(v.due.total - c)} short`; };
  const ways = [['cash', 'Cash'], ['gcash', 'GCash'], ['card', 'Card']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': 'false', onclick: e => {
    how = k; for (const b of ways) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    more.replaceChildren(...(k === 'cash' ? [el('label', {}, 'Cash received (optional)', cash), change] : [el('label', {}, 'Reference number (optional)', ref)]));
  } }, t));
  openDialog({ title: `Payment for ${v.table}`, yes: 'Mark as paid', body: [el('div', { class: 'bill' }, billRows(v.due)), el('div', { class: 'ways' }, ways), more, el('p', { class: 'muted' }, 'This closes the table and adds the sale to the day\'s sales. Issue the official receipt as usual.')],
    submit: async () => {
      if (!how) return 'Choose cash, GCash or card.';
      await staff('tb_pay', { v: v.id, how, ref: how === 'cash' ? '' : ref.value, expected: v.due.total });
      openId = null; toast(`${v.table} is paid`);
    } });
}
function move(v) {
  const free = board.tables.filter(t => !board.visits.some(x => x.table_id === t.id)), to = el('select', {}, free.map(t => el('option', { value: t.id }, t.name)));
  openDialog({ title: `Move ${v.table}`, yes: 'Move', body: [el('label', {}, 'To table', to), el('p', { class: 'muted' }, 'Orders and the bill move too. Phones already ordering keep working.')], submit: async () => { if (!to.value) return 'Every table is in use.'; await staff('tb_move', { v: v.id, tid: Number(to.value) }); } });
}
function clear(v) {
  const real = v.orders.some(o => !o.cancelled_at), why = el('input', { maxlength: '120', placeholder: real ? 'Not a real order' : '' });
  openDialog({ title: `Close ${v.table} without payment?`, yes: 'Close table', danger: true, cancel: 'Keep it open', body: [v.due.items ? el('p', { class: 'error' }, `${peso(v.due.total)} was delivered and will stay unpaid.`) : null, el('label', {}, real ? 'Reason' : 'Reason (optional)', why)],
    submit: async () => { await staff('tb_clear', { v: v.id, why: why.value }); openId = null; } });
}
