// Shared by the guest page and the staff screens: the connection to the Sognare database, money, time and page building.
const URL_ = 'https://ihtktxfeuxivwaupeadd.supabase.co';
const KEY = 'sb_publishable_wlRKANLLN-mJ6di3ooDAIg_rTzd92y1'; // publishable key: the database rules do the guarding

const SAY = {
  closed: 'This table is closed. Scan the QR code again to start.', no_table: 'This QR code is no longer in use. Please ask a waiter.', not_open: 'The kitchen is not taking orders right now.',
  staff_only: 'A waiter is taking the orders for this table.', too_fast: 'Too many orders in a short time. Please call a waiter.', too_late: 'The chef already has this order. Please call a waiter to change it.',
  sold_out: 'An item in this order just sold out. Remove it and send the order again.', too_long: 'That note is too long.', too_many: 'You can send up to 60 items in one order.', bad_order: 'Your order did not go through. Please call a waiter.',
  changed: 'Someone changed this on another device. Check it and try again.', need_reason: 'Type the reason.', table_taken: 'That table is in use.', undelivered: 'Some orders are not delivered yet. Deliver them or take them off first.',
  empty_bill: 'Nothing was delivered to this table yet.', bill_changed: 'The bill changed. Check the new total.', bad_guests: 'Seniors and PWDs together can\'t be more than the guests.', bad_pay: 'Choose how they paid.',
  not_staff: 'This device is not approved.', not_manager: 'Only a supervisor device can open this.', bad_name: 'Type a name and a section.', bad_price: 'Type a price in pesos.', bad_settings: 'Check the numbers in Settings.', bad_dates: 'Choose dates up to a year apart.', bad_tables: 'Add 1 to 50 tables at a time, up to 300.' };
export const explain = e => SAY[e.message] || (e.net ? 'No connection. Check the internet and try again.' : 'Something went wrong. Please try again.');

export const keep = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('sognare-table.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v === null ? localStorage.removeItem('sognare-table.' + k) : localStorage.setItem('sognare-table.' + k, JSON.stringify(v)); } catch { /* private window: it works without saving */ } }
};

async function call(path, body, token, method = 'POST') {
  let res, text;
  try {
    res = await fetch(URL_ + path, { method, signal: AbortSignal.timeout(15000), body: method === 'GET' ? undefined : JSON.stringify(body),
      headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) } });
    text = await res.text();
  } catch { throw Object.assign(new Error('net'), { net: true }); }
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON: the status below still tells */ }
  if (!res.ok) throw Object.assign(new Error(json?.message || json?.msg || 'http_' + res.status), { status: res.status });
  return json;
}
export const guest = (name, args = {}) => call('/rest/v1/rpc/' + name, args);

// A staff device has an anonymous account of its own. The supervisor approves its code in the Log Book.
let session = keep.get('device');
const signedIn = j => { session = { ...session, token: j.access_token, refresh: j.refresh_token, uid: j.user?.id || session.uid, until: Date.now() + ((j.expires_in || 3600) - 120) * 1000 }; keep.set('device', session); };
let renewing = null;
async function token() {
  if (!session) throw new Error('signed_out');
  if (Date.now() > session.until) {
    renewing ||= call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }).then(signedIn).finally(() => { renewing = null; });
    try { await renewing; } catch (e) { if (e.status === 400 || e.status === 401) { session = null; keep.set('device', null); throw new Error('signed_out'); } throw e; }
  }
  return session.token;
}
export const staff = async (name, args = {}) => call('/rest/v1/rpc/' + name, args, await token());
export const device = {
  get code() { return session?.code; },
  async register(name) {
    if (!session) signedIn(await call('/auth/v1/signup', { data: { device: name } }));
    const code = [...crypto.getRandomValues(new Uint8Array(4))].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    await call('/rest/v1/lb_devices', { name, code }, await token());
    session = { ...session, code }; keep.set('device', session);
  },
  // none, waiting, removed or approved
  async state() {
    if (!session) return 'none';
    try {
      if (await staff('lb_is_member') === true) return 'approved';
      const mine = await call(`/rest/v1/lb_devices?select=code&user_id=eq.${session.uid}`, null, await token(), 'GET');
      return mine.length ? 'waiting' : 'removed';
    } catch (e) { if (e.message === 'signed_out') return 'none'; throw e; }
  }
};

// el('button', { class: 'go', onclick: f }, 'Save'). Text always goes in as text.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(3).filter(c => c !== null && c !== undefined && c !== false));
  return n;
}
export const $ = id => document.getElementById(id);
export const peso = c => '₱' + (c / 100).toLocaleString('en-PH', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const clock = t => new Date(t).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
export const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const stepOf = o => o.cancelled_at ? 'cancelled' : o.delivered_at ? 'delivered' : o.ready_at ? 'ready' : o.received_at ? 'preparing' : 'pending';
export const lineText = i => i.name + (i.extras.length ? ' + ' + i.extras.map(x => x.name).join(' + ') : '');

export function toast(text) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 4200);
}
export const stepper = (value, { min = 0, max = 20, label, change }) => {
  const out = el('output', {}, String(value)), less = el('button', { type: 'button', 'aria-label': `Less, ${label}` }, '-'), more = el('button', { type: 'button', 'aria-label': `More, ${label}` }, '+');
  const set = v => { value = Math.max(min, Math.min(max, v)); out.textContent = value; less.disabled = value <= min; more.disabled = value >= max; };
  less.onclick = () => { set(value - 1); change(value); }; more.onclick = () => { set(value + 1); change(value); }; set(value);
  return el('div', { class: 'stepper', role: 'group', 'aria-label': label }, less, out, more);
};

// A photo is a file in img/ or one the manager uploaded, which the phone keeps after the first load.
export function photo(src, alt = '', cls = '') {
  const img = el('img', { alt, class: cls, loading: 'lazy', decoding: 'async' });
  if (/^[\w-]+\.webp$/.test(src)) img.src = 'img/' + src;
  else if (/^[0-9a-f-]{36}$/.test(src)) uploaded(src).then(d => { if (d) img.src = d; }, () => img.remove());
  return img;
}
const loading = new Map();
function uploaded(id) {
  if (!loading.has(id)) loading.set(id, (async () => {
    const box = 'caches' in self ? await caches.open('table-photos-1').catch(() => null) : null, key = './photo/' + id, had = await box?.match(key);
    if (had) return had.text();
    const d = await guest('tb_photo', { p: id });
    if (d) await box?.put(key, new Response(d)).catch(() => {});
    return d;
  })());
  return loading.get(id);
}
