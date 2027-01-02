// The chef's screen: new orders, what is being prepared and what is ready for the waiter.
import { el, $, clock, stepOf } from './lib.js';
import { board, act, minutes, openDialog, askTakeOff } from './staff.js';

const orders = () => board.visits.flatMap(v => v.orders.map(o => ({ ...o, table: v.table, step: stepOf(o) }))).sort((a, b) => a.placed_at < b.placed_at ? -1 : 1);
export const kitchenCount = () => orders().filter(o => o.step === 'pending').map(o => o.id);

const since = (t, late) => el('span', { class: 'since' + (minutes(t) >= late ? ' late' : ''), 'data-since': t, 'data-late': late }, `${minutes(t)} min`);
function ticket(o) {
  const press = (what, text, cls) => el('button', { type: 'button', class: cls, onclick: e => { e.target.disabled = true; act('tb_step', { order_id: o.id, was: o.step, what }); } }, text);
  return el('article', { class: 'ticket ' + o.step },
    el('div', { class: 'top' }, el('h3', {}, o.table), el('span', {}, `Order ${o.no}, ${clock(o.placed_at)}`), since(o.step === 'ready' ? o.ready_at : o.placed_at, o.step === 'pending' ? 3 : o.step === 'ready' ? 5 : 20)),
    o.note && el('p', { class: 'note' }, o.note),
    el('ul', {}, o.items.filter(i => !i.cancelled).map(i => el('li', {}, el('b', {}, String(i.qty)), el('div', {}, i.name, i.extras.map(x => el('span', {}, '+ ' + x.name)), i.note && el('p', { class: 'note' }, i.note)),
      o.step !== 'ready' && el('button', { type: 'button', class: 'x', 'aria-label': `Take off ${i.name}`, onclick: () => askTakeOff(o.id, i.id, i.name) }, 'Take off')))),
    o.step === 'pending' ? press('receive', 'Received', 'primary big') : o.step === 'preparing' ? press('ready', 'Ready for pickup', 'ok big') : el('p', { class: 'muted' }, 'Waiting for the waiter'),
    o.step !== 'pending' && press('undo', o.step === 'ready' ? 'Back to preparing' : 'Back to new', 'plain'));
}
export function drawKitchen() {
  const all = orders(), col = (step, title, none) => { const l = all.filter(o => o.step === step); return el('section', { class: 'col' }, el('h2', {}, title, ' ', el('b', {}, String(l.length))), l.length ? l.map(ticket) : el('p', { class: 'muted' }, none)); };
  const y = [...document.querySelectorAll('#kitchen .col')].map(c => c.scrollTop);
  const out = board.menu.filter(m => !m.available).length;
  $('kitchen').replaceChildren(el('div', { class: 'bar' }, el('button', { type: 'button', onclick: soldOut }, out ? `Sold out items (${out})` : 'Mark an item sold out')),
    el('div', { class: 'cols' }, col('pending', 'New', 'No new orders'), col('preparing', 'Preparing', 'Press Received on a new order'), col('ready', 'Ready for pickup', 'Finished orders wait here')));
  document.querySelectorAll('#kitchen .col').forEach((c, i) => { c.scrollTop = y[i] || 0; });
}
function soldOut() {
  openDialog({ title: 'Sold out items', cancel: 'Done', body: [el('p', { class: 'muted' }, 'Tick an item to stop guests from ordering it.'), el('div', { class: 'ticks' }, board.menu.map(m => el('label', {}, el('input', { type: 'checkbox', checked: !m.available, onchange: async e => { const on = e.target.checked; if (!await act('tb_sold_out', { item: m.id, is_out: on })) e.target.checked = !on; } }), m.name)))] });
}
