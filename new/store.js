// Talks to the order database. With no address in config.js it runs in test mode: orders stay in this browser.
import { URL_, KEY } from './config.js';
export const TEST = !URL_;
export const PRIVACY_VERSION = '2026-12-19';

const SAY = {
  closed: 'The shop is not taking orders online right now.', bad_name: 'Type your full name.', bad_phone: 'Check the mobile number.', bad_method: 'Choose pickup, delivery or shipping.',
  bad_address: 'Type the full address.', too_long: 'That text is too long.', no_consent: 'Tick the privacy box to send the order.', bad_date: 'Choose a date from today up to six months ahead.',
  bad_items: 'Add at least one bar.', too_many_bars: 'One order holds up to 60 bars. Message us for a bigger one.', sold_out: 'One of these bars just sold out. Open the box and remove it.',
  too_many_orders: 'This number already sent 5 orders in the last hour. Try again later.', busy: 'The shop is getting too many orders right now. Try again in an hour.',
  bad_ref: 'Check the reference number.', changed: 'This order changed. Reload the page to see it.', bad_total: 'Type the total.', not_staff: 'This account cannot open the orders.', sign_in: 'Sign in again.', bad_login: 'That email or password is wrong.' };
export const explain = e => SAY[e.message] || 'Could not reach the shop. Check your connection and try again.';

export const keep = { get(k, d = null) { try { return JSON.parse(localStorage.getItem('sognare.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('sognare.' + k) : localStorage.setItem('sognare.' + k, JSON.stringify(v)); } catch {} } };

/* ---- the real database ---- */
let session = TEST ? null : keep.get('staff');
async function ask(path, body, bearer) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(URL_ + path, { method: 'POST', signal: c.signal, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: JSON.stringify(body) });
    const text = await r.text(), d = text ? JSON.parse(text) : null;
    if (!r.ok) throw Object.assign(new Error(d?.message || d?.error_code || 'http_' + r.status), { status: r.status });
    return d;
  } finally { clearTimeout(t); }
}
const save = d => { session = { a: d.access_token, r: d.refresh_token, until: Date.now() + (d.expires_in - 60) * 1000 }; keep.set('staff', session); };
async function bearer() {
  if (!session) throw new Error('sign_in');
  if (Date.now() > session.until) try { save(await ask('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.r })); }
    catch (e) { if (e.status >= 400 && e.status < 500) { session = null; keep.set('staff', null); throw new Error('sign_in'); } throw e; }
  return session.a;
}
const rpc = (f, a = {}) => ask('/rest/v1/rpc/' + f, a), mine = async (f, a = {}) => { try { return await ask('/rest/v1/rpc/' + f, a, await bearer()); } catch (e) { if (e.status === 401) { session = null; keep.set('staff', null); throw new Error('sign_in'); } throw e; } };
const live = {
  shop: () => rpc('web_shop'), place: o => rpc('web_place_order', { o }), order: t => rpc('web_my_order', { t }), pay: (t, how, ref) => rpc('web_send_payment', { t, how, ref }), cancel: t => rpc('web_cancel_order', { t }),
  signedIn: () => !!session, async signIn(email, password) { try { save(await ask('/auth/v1/token?grant_type=password', { email, password })); } catch (e) { throw e.status === 400 ? new Error('bad_login') : e; } },
  async signOut() { const s = session; session = null; keep.set('staff', null); if (s) ask('/auth/v1/logout', {}, s.a).catch(() => {}); },
  orders: finished => mine('web_staff_orders', { finished }), step: (o, what, amount = null, say = '') => mine('web_staff_step', { order_id: o.id, was: o.status, what, amount, say }),
  staffShop: () => mine('web_staff_shop'), saveShop: s => mine('web_staff_save_shop', { is_open: s.open, shop_notice: s.notice, details: s.pay_details, sold_out: s.items.filter(i => !i.available).map(i => i.id) }),
};

/* ---- test mode: the same steps, kept in this browser ---- */
const NAMES = { white: 'White Chocolate', 'dark-80': '80% Dark Chocolate', 'dark-72': '72% Dark Chocolate', 'dark-65': '65% Dark Chocolate', milk: 'Milk Chocolate', ube: 'Ube Almond', genmaicha: 'Genmaicha with Matcha', pineapple: 'Pineapple Chocolate', hojicha: 'Hōjicha Chocolate', golden: 'Golden', carandas: 'Dark Carrisa Carandas' };
const mem = {}, read = k => keep.get('test.' + k) ?? mem[k], write = (k, v) => { mem[k] = v; keep.set('test.' + k, v); };
const orders = () => read('orders') || [], shopNow = () => read('shop') || { open: true, notice: '', pay_details: 'Test mode. Her GCash and Maya numbers will show here.', items: Object.entries(NAMES).map(([id, name]) => ({ id, name, available: true })) };
const stop = c => { throw new Error(c); }, change = (find, f) => { const l = orders(), o = l.find(find); if (!o) stop('changed'); f(o); o.updated_at = new Date().toISOString(); write('orders', l); return o; };
const seen = o => ({ ...o, paid: !!o.paid_at, pay_details: ['confirmed', 'payment_sent'].includes(o.status) ? shopNow().pay_details : '' });
const test = {
  async shop() { const { pay_details, ...s } = shopNow(); return s; },
  async place(o) {
    const s = shopNow(); if (!s.open) stop('closed'); if (o.name.trim().length < 2) stop('bad_name'); const phone = o.phone.replace(/\D/g, '').replace(/^63(?=\d{10}$)/, '0'); if (phone.length < 8 || phone.length > 15) stop('bad_phone');
    if (o.method !== 'pickup' && o.address.trim().length < 10) stop('bad_address'); if (!o.consent) stop('no_consent'); if (!o.items.length) stop('bad_items');
    const items = o.items.map(i => ({ ...i, name: NAMES[i.id] })); if (items.reduce((n, i) => n + i.qty, 0) > 60) stop('too_many_bars'); if (items.some(i => !s.items.find(p => p.id === i.id)?.available)) stop('sold_out');
    const r = crypto.getRandomValues(new Uint8Array(22)), number = [...r.slice(0, 6)].map(b => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join(''), token = [...r.slice(6)].map(b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'), now = new Date().toISOString();
    write('orders', [{ id: token, token, number, status: 'new', name: o.name.trim(), phone, method: o.method, address: o.method === 'pickup' ? '' : o.address.trim(), wanted: o.wanted || null, note: o.note, gift: o.gift, items, total: null, message: '', tracking: '', pay_method: '', pay_ref: '', paid_at: null, created_at: now, updated_at: now }, ...orders()]); return { number, token };
  },
  async order(t) { const o = orders().find(x => x.token === t); return o ? seen(o) : null; },
  async pay(t, how, ref) { if (ref.trim().length < 4 || ref.trim().length > 40) stop('bad_ref'); return seen(change(o => o.token === t && ['confirmed', 'payment_sent'].includes(o.status), o => Object.assign(o, { status: 'payment_sent', pay_method: how, pay_ref: ref.trim() }))); },
  async cancel(t) { return seen(change(o => o.token === t && ['new', 'confirmed'].includes(o.status), o => { o.status = 'cancelled'; })); },
  signedIn: () => true, async signIn() {}, async signOut() {},
  async orders(finished) { return orders().filter(o => ['done', 'cancelled'].includes(o.status) === finished); },
  async step(was, what, amount, say = '') {
    if (what === 'confirm' && !(amount > 0)) stop('bad_total');
    change(o => o.id === was.id && o.status === was.status, o => { o.status = { confirm: 'confirmed', not_found: 'confirmed' }[what] || what; if (what === 'confirm') o.total = amount; if (what === 'sent') o.tracking = say; else o.message = say; if (what === 'paid' || (what === 'done' && !o.paid_at)) o.paid_at = new Date().toISOString(); });
  },
  async staffShop() { return shopNow(); }, async saveShop(s) { write('shop', s); },
};
export const store = TEST ? test : live;

/* ---- small shared helpers ---- */
export function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e; }
export const peso = n => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const day = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Manila' });
export const HOW = { pickup: 'Pickup at the shop', delivery: 'Delivery around Iloilo City', shipping: 'Shipping in the Philippines' };
