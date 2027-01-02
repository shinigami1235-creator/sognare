// Database rules, through the same web calls the pages make. Start server.mjs on an empty test database first, then: node rules.mjs <port>
const base = `http://127.0.0.1:${process.argv[2] || 8123}`; let ok = 0, bad = 0;
const t = (n, c, x = '') => { c ? ok++ : bad++; if (!c) console.log('FAIL', n, JSON.stringify(x)); };
const post = async (p, b, tok) => { const r = await fetch(base + p, { method: 'POST', body: JSON.stringify(b), headers: tok ? { authorization: 'Bearer ' + tok } : {} }); const j = await r.json(); if (!r.ok) throw new Error(j.message); return j; };
const g = (f, a = {}) => post('/rest/v1/rpc/' + f, a), as = tok => (f, a = {}) => post('/rest/v1/rpc/' + f, a, tok), no = async (n, want, f) => { try { await f(); t(n, false, 'no error'); } catch (e) { t(n, e.message.includes(want), e.message); } };
import { createRequire } from 'node:module'; import { randomUUID as id } from 'node:crypto';
const pg = createRequire(process.cwd() + '/')('pg'), db = new pg.Pool(), sql = async (s, a) => (await db.query(s, a)).rows;
const dev = async role => { const u = (await post('/auth/v1/signup', {})).access_token; await sql('insert into lb_devices (user_id, name, code, approved, role) values ($1, $2, $3, $4, $5)', [u, 'x', 'T' + Math.floor(Math.random() * 999), role !== 'none', role === 'none' ? 'employee' : role]); return as(u); };
const waiter = await dev('employee'), boss = await dev('supervisor'), stranger = await dev('none');
const code = async n => (await sql('select code from tb_tables where name = $1', ['Table ' + n]))[0].code;
const order = (items, x = {}) => ({ id: id(), seconds: 42, note: '', items, ...x }), one = (i, qty = 1, extras = [], note = '') => ({ id: i, qty, extras, note });
const step = (o, was, what) => waiter('tb_step', { order_id: o, was, what }), serve = async o => { await step(o, 'pending', 'receive'); await step(o, 'preparing', 'ready'); await step(o, 'ready', 'deliver'); };

// Supabase's web API refuses UPDATE and DELETE without WHERE, which a plain Postgres allows
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../supabase/table.sql', import.meta.url), 'utf8').replace(/--[^\n]*/g, '');
for (const m of src.match(/\b(update public\.\w+|delete from)[^;]*;/g)) t('has WHERE', /\bwhere\b/.test(m), m);

// who may do what
for (const f of ['tb_board', 'tb_manage', 'tb_pay', 'tb_report', 'tb_need', 'tb_new_code', 'tb_sums', 'tb_orders_json']) await no('guest ' + f, '', () => g(f, {}));
for (const tb of ['tb_tables', 'tb_visits', 'tb_orders', 'tb_settings']) for (const r of ['anon', 'authenticated']) t(`${r} closed ${tb}`, (await sql(`select has_table_privilege($1, 'public.' || $2, 'select') or has_table_privilege($1, 'public.' || $2, 'insert') or has_table_privilege($1, 'public.' || $2, 'update') p`, [r, tb]))[0].p === false);
const open = (await sql(`select proname from pg_proc where pronamespace = 'public'::regnamespace and left(proname, 3) = 'tb_' and has_function_privilege('anon', oid, 'execute') order by 1`)).map(r => r.proname).join();
t('guest functions', open === 'tb_call,tb_guest_cancel,tb_guest_menu,tb_look,tb_order,tb_photo,tb_scan', open);
await no('unapproved', 'not_staff', () => stranger('tb_board')); await no('waiter not manager', 'not_manager', () => waiter('tb_manage')); await no('waiter report', 'not_manager', () => waiter('tb_report', { d1: '2027-01-01', d2: '2027-01-02' })); await no('waiter void', 'not_manager', () => waiter('tb_void', { v: id(), why: 'abc' }));

// a shared table with one senior: the worked example, 2,000 for 4 guests
await no('bad code', 'no_table', () => g('tb_scan', { table_code: 'NOPE' }));
let c = await code(1), v = await g('tb_scan', { table_code: c }), two = await g('tb_scan', { table_code: c.toLowerCase() }); t('second phone joins', two.visit === v.visit);
await boss('tb_save_item', { m: { id: 'test500', name: 'Test', section: 'Food', price: 50000, sort: 999 } });
const o1 = order([one('test500', 4)]); let s = await g('tb_order', { v: v.visit, o: o1 }); await g('tb_order', { v: v.visit, o: o1 }); s = await g('tb_look', { v: v.visit });
t('sent twice is one order', s.orders.length === 1); t('nothing due yet', s.due.total === 0 && s.all.total === 220000, s.due); t('no change gives null', await g('tb_look', { v: v.visit, seen_rev: s.rev }) === null);
await no('deliver early', 'changed', () => step(o1.id, 'pending', 'deliver')); await step(o1.id, 'pending', 'receive'); await no('double tap', 'changed', () => step(o1.id, 'pending', 'receive')); await no('cancel too late', 'too_late', () => g('tb_guest_cancel', { v: v.visit, order_id: o1.id }));
await no('pay undelivered', 'undelivered', () => waiter('tb_pay', { v: v.visit, how: 'cash', ref: '', expected: 0 }));
await step(o1.id, 'preparing', 'ready'); await step(o1.id, 'ready', 'deliver');
await no('more seniors than guests', 'bad_guests', () => waiter('tb_set_guests', { v: v.visit, guest_count: 1, senior_count: 2, pwd_count: 0, id_list: [] }));
await waiter('tb_set_guests', { v: v.visit, guest_count: 4, senior_count: 1, pwd_count: 0, id_list: [{ kind: 'senior', name: 'A', number: 'QC-777-X' }] });
s = await g('tb_look', { v: v.visit }); t('senior: 100 off, food 1,900', s.due.discount === 10000, s.due); t('service after discount', s.due.service === 19000 && s.due.total === 209000, s.due); t('guest never sees IDs', !JSON.stringify(s).includes('QC-777-X'));
const set = x => boss('tb_save_settings', { s: { taking_orders: true, notice: '', service_rate: 10, service_on: 'after', discount_rate: 20, vat_on: false, vat_rate: 12, ...x } });
await set({ vat_on: true }); s = await g('tb_look', { v: v.visit }); t('VAT example 1,857.14', s.due.food - s.due.vat_off - s.due.discount === 185714, s.due);
await set({ service_on: 'before' }); t('service before', (await g('tb_look', { v: v.visit })).due.service === 20000); await set({ service_on: 'without' }); t('service without share', (await g('tb_look', { v: v.visit })).due.service === 15000); await no('bad settings', 'bad_settings', () => set({ service_rate: 99 })); await set({});
await g('tb_call', { v: v.visit, what: 'bill' }); await g('tb_call', { v: v.visit, what: 'bill' }); s = await g('tb_look', { v: v.visit }); t('one bill call', s.calls.length === 1 && s.bill_at);
await no('old total', 'bill_changed', () => waiter('tb_pay', { v: v.visit, how: 'gcash', ref: 'R1', expected: 1 })); await waiter('tb_pay', { v: v.visit, how: 'gcash', ref: 'R1', expected: 209000 });
await no('pay twice', 'closed', () => waiter('tb_pay', { v: v.visit, how: 'gcash', ref: 'R1', expected: 209000 })); await no('order after paying', 'closed', () => g('tb_order', { v: v.visit, o: order([one('bun')]) }));
t('reload shows paid', (await g('tb_scan', { table_code: c, seen: v.visit })).paid === true); const n = await g('tb_scan', { table_code: c }); t('new scan opens again', n.visit !== v.visit && !n.closed);
const sale = (await sql('select * from sl_sales where id = $1', ['tb-' + v.visit]))[0]; t('sale reaches the sales program', sale.total === 209000 && sale.gross === 219000 && sale.discount.amount === 10000 && sale.lines.reduce((a, l) => a + l.price * l.qty, 0) === sale.gross, sale);

// extras, sold out, limits, cancelling
const ex = order([one('drink65', 2, ['cream', 'ice'], 'hot')]); s = await g('tb_order', { v: n.visit, o: ex }); t('extras priced', s.all.food === 60000, s.all);
await no('extra on food', 'sold_out', () => g('tb_order', { v: n.visit, o: order([one('bun', 1, ['cream'])]) })); await no('unknown', 'sold_out', () => g('tb_order', { v: n.visit, o: order([one('zzz')]) })); await no('qty 0', 'bad_order', () => g('tb_order', { v: n.visit, o: order([one('bun', 0)]) })); await no('qty -1', 'bad_order', () => g('tb_order', { v: n.visit, o: order([one('bun', -1)]) })); await no('no items', 'bad_order', () => g('tb_order', { v: n.visit, o: order([]) })); await no('61', 'too_many', () => g('tb_order', { v: n.visit, o: order([one('bun', 20), one('bun', 20), one('bun', 20), one('bun', 1)]) }));
await waiter('tb_sold_out', { item: 'bun', is_out: true }); await no('sold out', 'sold_out', () => g('tb_order', { v: n.visit, o: order([one('bun')]) })); await waiter('tb_sold_out', { item: 'bun', is_out: false });
s = await g('tb_guest_cancel', { v: n.visit, order_id: ex.id }); t('guest cancelled', s.all.total === 0 && s.orders[0].cancelled_by === 'guest');
await no('other table\'s order', 'too_late', () => g('tb_guest_cancel', { v: n.visit, order_id: o1.id }));
await waiter('tb_staff_only', { v: n.visit, is_on: true }); await no('taken over', 'staff_only', () => g('tb_order', { v: n.visit, o: order([one('bun')]) })); const w = order([one('bun'), one('burger')]); await waiter('tb_staff_order', { v: n.visit, o: w }); s = await g('tb_look', { v: n.visit }); t('waiter order', s.orders[1].by === 'staff');
await no('reason needed', 'need_reason', () => waiter('tb_take_off', { order_id: w.id, item_id: s.orders[1].items[0].id, why: '' })); await waiter('tb_take_off', { order_id: w.id, item_id: s.orders[1].items[0].id, why: 'Sold out' }); s = await g('tb_look', { v: n.visit }); t('one item off', s.all.food === 45000 && !s.orders[1].cancelled_at); await waiter('tb_take_off', { order_id: w.id, item_id: s.orders[1].items[1].id, why: 'Sold out' }); s = await g('tb_look', { v: n.visit }); t('last item off cancels the order', !!s.orders[1].cancelled_at);
const v3 = await waiter('tb_staff_open', { tid: 3 }); await no('move to a used table', 'table_taken', () => waiter('tb_move', { v: n.visit, tid: 3 })); await waiter('tb_move', { v: n.visit, tid: 4 }); t('moved', (await g('tb_look', { v: n.visit })).table === 'Table 4');
await waiter('tb_clear', { v: n.visit, why: '' }); t('cleared', (await g('tb_look', { v: n.visit })).closed); await waiter('tb_clear', { v: v3, why: '' });
await set({ taking_orders: false }); await no('kitchen closed', 'not_open', () => g('tb_scan', { table_code: c })); await set({});
// two scans and two orders at the same moment
const c9 = await code(9), many = await Promise.all(Array.from({ length: 8 }, () => g('tb_scan', { table_code: c9 }))); t('8 scans at once, 1 visit', new Set(many.map(x => x.visit)).size === 1);
await Promise.all(Array.from({ length: 8 }, () => g('tb_order', { v: many[0].visit, o: order([one('milk')]) }))); s = await g('tb_look', { v: many[0].visit }); t('8 orders, 8 numbers', new Set(s.orders.map(o => o.no)).size === 8); for (let i = 0; i < 2; i++) await g('tb_order', { v: many[0].visit, o: order([one('milk')]) }); await no('too fast', 'too_fast', () => g('tb_order', { v: many[0].visit, o: order([one('milk')]) }));
for (const o of (await g('tb_look', { v: many[0].visit })).orders) await serve(o.id); s = await g('tb_look', { v: many[0].visit }); await waiter('tb_pay', { v: many[0].visit, how: 'cash', ref: '', expected: s.due.total });
// report, void, tables, codes, price link
const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }); let r = await boss('tb_report', { d1: day, d2: day }); t('report totals', r.totals.total === 209000 + s.due.total && r.totals.gcash === 209000 && r.totals.seniors === 1 && r.times.key.avg === 42 && r.times.linger && r.times.stay.n === 2, [r.totals, r.times]);
await boss('tb_void', { v: v.visit, why: 'Test' }); r = await boss('tb_report', { d1: day, d2: day }); t('void leaves the sales', r.totals.total === s.due.total && r.totals.voided === 1); t('void in the sales program', (await sql('select void from sl_sales where id = $1', ['tb-' + v.visit]))[0].void.reason === 'Test');
await boss('tb_add_tables', { how_many: 2 }); let m = await boss('tb_manage'); t('32 tables, all codes differ', m.tables.length === 32 && new Set(m.tables.map(x => x.code)).size === 32 && m.tables[31].name === 'Table 32' && m.tables.every(x => /^[2-9A-HJ-NP-Z]{10}$/.test(x.code)));
await boss('tb_save_table', { tid: 32, new_name: 'Terrace', is_active: false, fresh_code: true }); await no('old code stops', 'no_table', () => g('tb_scan', { table_code: m.tables[31].code }));
await sql(`insert into sl_products (id, code, name, price, client_updated_at) values ('p-drink65', 'X', 'Drink', 22000, now() - interval '1 day') on conflict do nothing`); await sql(`update sl_products set price = 23000, client_updated_at = now() where id = 'p-drink65'`); t('price follows the sales program', (await g('tb_guest_menu')).items.find(i => i.id === 'drink65').price === 23000);
await no('photo must be a picture', 'tb_photos', () => boss('tb_save_photo', { d: 'data:text/html;base64,AAAA' }));
t('Log Book and sales functions keep their rights', (await sql(`select has_function_privilege('authenticated', 'public.lb_is_member()', 'execute') a, has_function_privilege('anon', 'public.lb_is_member()', 'execute') b, has_table_privilege('authenticated', 'public.sl_sales', 'insert') c`)).every(x => x.a && !x.b && x.c));
console.log(`rules: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
