// The manager's screen: sales and times, the menu, tables with their QR codes, and the settings.
import { staff, explain, el, $, peso, clock, count, lineText, stepOf, photo, toast } from './lib.js';
import { pull, openDialog } from './staff.js';
import { billRows } from './floor.js';

let page = 'sales', data = null, from = '', to = '', report = null;
const day = (shift = 0) => new Date(Date.now() + shift * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const box = () => $('manage-page');
const fail = e => box().replaceChildren(el('p', { class: 'error' }, explain(e)), el('button', { type: 'button', onclick: () => go(page) }, 'Try again'));

export function openManage() {
  from ||= day(); to ||= day();
  $('manage').replaceChildren(el('div', { class: 'bar sub' }, [['sales', 'Sales and times'], ['menu', 'Menu'], ['tables', 'Tables and QR codes'], ['settings', 'Settings']].map(([k, t]) => el('button', { type: 'button', 'data-page': k, onclick: () => go(k) }, t))), el('div', { id: 'manage-page' }));
  go(page);
}
async function go(p) {
  page = p; for (const b of document.querySelectorAll('[data-page]')) b.toggleAttribute('aria-current', b.dataset.page === p);
  try { if (p === 'sales') return await sales(); data = await staff('tb_manage'); ({ menu, tables, settings })[p](); } catch (e) { fail(e); }
}
const save = async (name, args, done) => { await staff(name, args); toast(done); pull(); await go(page); };

// ---------- sales and times ----------
const dur = s => s < 60 ? `${Math.round(s)} sec` : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} sec` : `${Math.floor(s / 3600)} hr ${Math.round(s % 3600 / 60)} min`;
const TIMES = [['key', 'Guest picks the first item to sending the order'], ['receive', 'Order sent to chef pressing Received'], ['prepare', 'Received to ready'], ['serve', 'Ready to delivered'], ['whole', 'Order sent to delivered'], ['linger', 'Last order to asking for the bill'], ['pay', 'Asking for the bill to paid'], ['stay', 'Table opened to paid'], ['call', 'Calling a waiter to an answer']];
const PAY = { cash: 'Cash', gcash: 'GCash', card: 'Card' };
const fig = (v, t) => el('div', {}, el('b', {}, v), el('span', {}, t));
const table = (head, rows) => el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, head.map((h, i) => el('th', { class: i ? 'n' : null }, h)))), el('tbody', {}, rows.map(r => el('tr', {}, r.map((c, i) => el('td', { class: i ? 'n' : null }, c)))))));

async function sales() {
  const quick = [['Today', 0, 0], ['Yesterday', -1, -1], ['Last 7 days', -6, 0], ['Last 30 days', -29, 0]].map(([t, a, b]) => el('button', { type: 'button', 'aria-pressed': String(from === day(a) && to === day(b)), onclick: () => { from = day(a); to = day(b); go('sales'); } }, t));
  const pickDay = (value, set, label) => el('input', { type: 'date', value, max: day(), 'aria-label': label, onchange: e => { if (e.target.value) { set(e.target.value); if (from > to) from = to; go('sales'); } } });
  report = await staff('tb_report', { d1: from, d2: to });
  if (page !== 'sales') return;
  const r = report, t = r.totals, most = Math.max(1, ...r.hours.map(h => h.n));
  box().replaceChildren(
    el('div', { class: 'bar' }, quick, pickDay(from, v => { from = v; }, 'From'), el('span', {}, 'to'), pickDay(to, v => { to = v; }, 'To'), el('button', { type: 'button', onclick: () => go('sales') }, 'Refresh'), el('button', { type: 'button', onclick: exportCsv }, 'Export to Excel')),
    el('div', { class: 'figures' }, fig(peso(t.total), 'Total sales'), fig(String(t.tables), 'Paid tables'), fig(String(r.orders.all - r.orders.cancelled), 'Orders'), fig(peso(t.tables ? Math.round(t.total / t.tables) : 0), 'Average bill'), fig(String(t.guests), 'Guests counted'),
      fig(peso(t.cash), 'Cash'), fig(peso(t.gcash), 'GCash'), fig(peso(t.card), 'Card'), fig(peso(t.service), 'Service charge'), fig(peso(t.discount), `Discounts, ${count(t.seniors, 'senior')}, ${t.pwds} PWD`)),
    el('p', { class: 'muted' }, `${count(r.orders.cancelled, 'order')} cancelled. ${count(r.orders.by_staff, 'order')} taken by a waiter. ${count(t.voided, 'bill')} voided. ${count(t.unpaid, 'table')} left unpaid.`),
    el('h2', {}, 'Times'), table(['Step', 'Average', 'Middle', 'Longest', 'Counted'], TIMES.map(([k, name]) => { const x = r.times[k]; return [name, ...(x ? [dur(x.avg), dur(x.mid), dur(x.max), String(x.n)] : ['-', '-', '-', '0'])]; })),
    el('h2', {}, 'Orders by hour'), r.hours.length ? el('div', { class: 'hours' }, r.hours.map(h => el('div', {}, el('span', {}, `${h.h % 12 || 12} ${h.h < 12 ? 'AM' : 'PM'}`), el('i', { style: `width:${h.n / most * 100}%` }), el('b', {}, String(h.n))))) : el('p', { class: 'muted' }, 'No orders on these days.'),
    el('h2', {}, 'Products sold'), r.products.length ? table(['Product', 'Sold', 'Before discounts'], r.products.map(p => [p.name, String(p.qty), peso(p.money)])) : el('p', { class: 'muted' }, 'No paid tables on these days.'),
    el('h2', {}, 'Bills'), ...(r.bills.length ? r.bills.map(billLine) : [el('p', { class: 'muted' }, 'No closed tables on these days.')]));
}
function billLine(b) {
  const d = new Date(b.closed_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  return el('details', { class: 'paid' }, el('summary', {}, el('strong', {}, b.table), el('span', {}, `${d}, ${clock(b.closed_at)}`), el('span', {}, b.void ? 'Voided' : b.paid ? PAY[b.pay_method] : 'Not paid'), el('b', { class: b.void || !b.paid ? 'off' : null }, peso(b.bill?.total || 0))),
    el('ul', {}, b.orders.flatMap(o => o.items.map(i => el('li', { class: i.cancelled || o.cancelled_at ? 'off' : null }, el('span', {}, `Order ${o.no}: ${i.qty} × ${lineText(i)}`), el('span', {}, peso(i.price * i.qty)))))),
    b.bill && el('div', { class: 'bill' }, billRows(b.bill)), b.pay_ref && el('p', {}, `Reference ${b.pay_ref}`), b.ids.map(x => el('p', {}, `${x.kind === 'pwd' ? 'PWD' : 'Senior'}: ${x.name || 'no name'}, ID ${x.number || 'not typed'}`)),
    b.reason && el('p', {}, b.reason), b.void && el('p', { class: 'error' }, `Voided: ${b.void.reason}`), b.paid && !b.void && el('button', { type: 'button', class: 'bad', onclick: () => voidBill(b) }, 'Void this bill'));
}
function voidBill(b) {
  const why = el('input', { maxlength: '120', placeholder: 'Wrong payment type' });
  openDialog({ title: `Void ${b.table}, ${peso(b.bill.total)}?`, yes: 'Void bill', danger: true, body: [el('p', {}, 'The bill leaves the sales and stays on this list as voided.'), el('label', {}, 'Reason', why)], submit: async () => { await staff('tb_void', { v: b.id, why: why.value }); go('sales'); } });
}
function exportCsv() {
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const at = t => t ? new Date(t).toLocaleString('sv-SE', { timeZone: 'Asia/Manila' }) : '', gap = (a, b) => a && b ? Math.round((new Date(b) - new Date(a)) / 1000) : '', c = n => n / 100, t = report.totals;
  const rows = [['Sognare restaurant', from, to], ['Total sales', c(t.total)], ['Cash', c(t.cash)], ['GCash', c(t.gcash)], ['Card', c(t.card)], ['Service charge', c(t.service)], ['Discounts', c(t.discount)], [],
    ['Step', 'Average seconds', 'Middle seconds', 'Longest seconds', 'Counted'], ...TIMES.map(([k, n]) => { const x = report.times[k]; return x ? [n, x.avg, x.mid, x.max, x.n] : [n]; }), [], ['Product', 'Sold', 'Before discounts'], ...report.products.map(p => [p.name, p.qty, c(p.money)]), [],
    ['Table', 'Opened', 'Asked for bill', 'Closed', 'Status', 'Payment', 'Reference', 'Guests', 'Seniors', 'PWDs', 'Food', 'Discount', 'Service charge', 'Total', 'ID numbers'],
    ...report.bills.map(b => [b.table, at(b.opened_at), at(b.bill_at), at(b.closed_at), b.void ? 'Voided' : b.paid ? 'Paid' : 'Not paid', PAY[b.pay_method] || '', b.pay_ref, b.guests, b.seniors, b.pwds, c(b.bill.food), c(b.bill.discount + b.bill.vat_off), c(b.bill.service), c(b.bill.total), b.ids.map(x => `${x.name} ${x.number}`.trim()).join(' / ')]), [],
    ['Table', 'Order', 'Sent', 'Status', 'Item', 'Quantity', 'Amount', 'Seconds to pick', 'Seconds to Received', 'Seconds to prepare', 'Seconds to deliver'],
    ...report.bills.flatMap(b => b.orders.flatMap(o => o.items.map(i => [b.table, o.no, at(o.placed_at), i.cancelled ? 'cancelled' : stepOf(o), lineText(i), i.qty, c(i.price * i.qty), '', gap(o.placed_at, o.received_at), gap(o.received_at, o.ready_at), gap(o.ready_at, o.delivered_at)])))];
  const a = el('a', { href: URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })), download: `Sognare restaurant ${from} to ${to}.csv` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- menu ----------
function menu() {
  const on = data.menu.filter(m => m.active), off = data.menu.filter(m => !m.active);
  const line = m => el('li', {}, m.photo ? photo(m.photo) : el('span', { class: 'nophoto' }), el('div', {}, el('strong', {}, m.name), el('span', {}, [m.section, m.descr, m.available ? '' : 'Sold out'].filter(Boolean).join('. '))), el('b', {}, peso(m.price)), el('button', { type: 'button', onclick: () => editItem(m) }, 'Edit'),
    el('button', { type: 'button', onclick: async e => { e.target.disabled = true; try { await save('tb_save_item', { m: { ...m, active: !m.active } }, m.active ? `${m.name} is off the menu` : `${m.name} is back on the menu`); } catch (x) { toast(explain(x)); e.target.disabled = false; } } }, m.active ? 'Take off the menu' : 'Put back'));
  box().replaceChildren(el('div', { class: 'bar' }, el('button', { type: 'button', class: 'primary', onclick: () => editItem(null) }, 'Add an item')), el('ul', { class: 'items' }, on.map(line)), ...(off.length ? [el('h2', {}, 'Off the menu'), el('ul', { class: 'items' }, off.map(line))] : []));
}
function editItem(m) {
  const f = { section: el('input', { value: m?.section || 'Food', maxlength: '40', list: 'sections' }), name: el('input', { value: m?.name || '', maxlength: '80' }), descr: el('input', { value: m?.descr || '', maxlength: '300' }), price: el('input', { value: m ? String(m.price / 100) : '', inputmode: 'decimal', maxlength: '9' }), sort: el('input', { value: String(m?.sort ?? Math.max(0, ...data.menu.map(x => x.sort)) + 10), inputmode: 'numeric', maxlength: '5' }) };
  const tick = (on, text) => { const c = el('input', { type: 'checkbox', checked: on }); return [c, el('label', { class: 'tick' }, c, text)]; };
  const [out, outL] = tick(m ? !m.available : false, 'Sold out'), [ex, exL] = tick(m?.has_extras, 'Guests can add extras to it'), [isx, isxL] = tick(m?.is_extra, 'It is an extra for other items'), [act, actL] = tick(m ? m.active : true, 'On the menu');
  let pic = m?.photo || '', fresh = null; const show = el('div', { class: 'pic' }), file = el('input', { type: 'file', accept: 'image/*', onchange: async () => { try { fresh = await shrink(file.files[0]); show.replaceChildren(el('img', { src: fresh, alt: '' }), drop); } catch { toast('This photo could not be opened.'); } } });
  const drop = el('button', { type: 'button', onclick: () => { pic = ''; fresh = null; file.value = ''; show.replaceChildren(); } }, 'Remove photo');
  if (pic) show.append(photo(pic), drop);
  openDialog({ title: m ? m.name : 'New item', yes: 'Save', body: [el('datalist', { id: 'sections' }, [...new Set(data.menu.map(x => x.section))].map(s => el('option', { value: s }))), el('label', {}, 'Name', f.name), el('label', {}, 'Description', f.descr), el('div', { class: 'two' }, el('label', {}, 'Price in pesos', f.price), el('label', {}, 'Section', f.section)),
    el('label', {}, 'Photo', file), show, el('label', {}, 'Place on the menu (low numbers come first)', f.sort), outL, exL, isxL, actL],
    submit: async () => {
      const price = f.price.value.replace(/[₱,\s]/g, '');
      if (!/^\d{1,6}(\.\d{1,2})?$/.test(price) || !Number(price)) return 'Type a price in pesos.';
      if (!/^\d{1,5}$/.test(f.sort.value)) return 'Type a whole number for the place on the menu.';
      if (fresh) { pic = await staff('tb_save_photo', { d: fresh }); fresh = null; }
      await save('tb_save_item', { m: { id: m?.id || '', name: f.name.value, descr: f.descr.value, section: f.section.value, price: Math.round(Number(price) * 100), sort: Number(f.sort.value), photo: pic, available: !out.checked, has_extras: ex.checked, is_extra: isx.checked, active: act.checked } }, 'Menu saved');
    } });
}
// A phone photo becomes at most 720 pixels wide, which loads fast on mobile data.
async function shrink(f) {
  const img = await createImageBitmap(f), k = Math.min(1, 720 / Math.max(img.width, img.height)), c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let d = c.toDataURL('image/webp', .8); if (!d.startsWith('data:image/webp')) { const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#0b0d1c'; x.fillRect(0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', .8); }
  return d;
}

// ---------- tables and QR codes ----------
const link = t => new URL('./#' + t.code, location.href.split('#')[0]).href;
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  svg.setAttribute('viewBox', `0 0 ${n + 8} ${n + 8}`); svg.setAttribute('shape-rendering', 'crispEdges'); path.setAttribute('d', d); svg.append(path); return svg;
}
function printCodes(list) {
  $('print-area').replaceChildren(...list.map(t => el('div', { class: 'card' }, el('img', { src: 'img/logo.webp', alt: 'Sognare' }), el('h1', {}, t.name), qr(link(t)), el('p', {}, 'Scan to see the menu and order'))));
  Promise.all([...$('print-area').querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => window.print());
}
function tables() {
  const on = data.tables.filter(t => t.active), how = el('input', { value: '1', inputmode: 'numeric', maxlength: '2', 'aria-label': 'How many tables to add' });
  box().replaceChildren(el('div', { class: 'bar' }, el('button', { type: 'button', class: 'primary', disabled: !on.length, onclick: () => printCodes(on) }, `Print all ${on.length} QR codes`), how, el('button', { type: 'button', onclick: () => save('tb_add_tables', { how_many: parseInt(how.value, 10) || 0 }, 'Tables added').catch(e => toast(explain(e))) }, 'Add tables')),
    el('p', { class: 'muted' }, 'Each table has its own code. Renaming a table keeps its code.'),
    el('ul', { class: 'items' }, data.tables.map(t => el('li', { class: t.active ? null : 'faded' }, el('div', {}, el('strong', {}, t.name), el('span', {}, t.active ? 'In use' : 'Turned off')), el('button', { type: 'button', onclick: () => printCodes([t]) }, 'Print'), el('button', { type: 'button', onclick: () => editTable(t) }, 'Edit')))));
}
function editTable(t) {
  const name = el('input', { value: t.name, maxlength: '30' }), on = el('input', { type: 'checkbox', checked: t.active }), code = el('input', { type: 'checkbox' });
  openDialog({ title: t.name, yes: 'Save', body: [el('label', {}, 'Name', name), el('div', { class: 'qr' }, qr(link(t))), el('p', {}, el('a', { href: link(t), target: '_blank', rel: 'noopener' }, 'Open this table\'s page')), el('label', { class: 'tick' }, on, 'Table in use'), el('label', { class: 'tick' }, code, 'Make a new QR code. The printed one stops working')],
    submit: () => save('tb_save_table', { tid: t.id, new_name: name.value, is_active: on.checked, fresh_code: code.checked }, 'Table saved') });
}

// ---------- settings ----------
function settings() {
  const s = data.settings, num = v => el('input', { value: String(Number(v)), inputmode: 'decimal', maxlength: '5' }), tick = v => el('input', { type: 'checkbox', checked: v });
  const f = { on: tick(s.taking_orders), notice: el('input', { value: s.notice, maxlength: '200' }), service: num(s.service_rate), disc: num(s.discount_rate), vat: tick(s.vat_on), vatRate: num(s.vat_rate),
    how: el('select', {}, [['after', 'On the total after discounts'], ['before', 'On the total before discounts'], ['without', 'On everything except the shares of seniors and PWDs']].map(([k, t]) => el('option', { value: k, selected: k === s.service_on }, t))) };
  box().replaceChildren(el('form', { class: 'panel', onsubmit: e => { e.preventDefault(); save('tb_save_settings', { s: { taking_orders: f.on.checked, notice: f.notice.value, service_rate: f.service.value || '0', service_on: f.how.value, discount_rate: f.disc.value || '0', vat_on: f.vat.checked, vat_rate: f.vatRate.value || '0' } }, 'Settings saved').catch(x => toast(explain(x))); } },
    el('label', { class: 'tick' }, f.on, 'Guests can order from their phones'), el('label', {}, 'Message on the menu (optional)', f.notice), el('label', {}, 'Service charge, %', f.service), el('label', {}, 'How the service charge is counted', f.how), el('label', {}, 'Senior and PWD discount, %', f.disc),
    el('label', { class: 'tick' }, f.vat, 'The shop is VAT-registered'), el('label', {}, 'VAT, %', f.vatRate), el('p', { class: 'muted' }, 'With VAT on, menu prices include VAT and it is taken off the shares of seniors and PWDs before the discount.'), el('button', { type: 'submit', class: 'primary' }, 'Save settings')));
}
