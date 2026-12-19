// Gift box to order: the form, the send and the page the customer keeps.
import { store, explain, el, keep, HOW, PRIVACY_VERSION, TEST } from './store.js';
import { showOrder } from './status.js';
let poll = 0; export const stopOrder = () => clearInterval(poll);
export const orderLink = t => new URL('order.html#' + t, location.href).href;
const field = (id, label, input, hint) => el('div', { className: 'field' }, el('label', { htmlFor: id }, label), hint && el('small', { id: id + '-h' }, hint), Object.assign(input, { id }), el('p', { className: 'err', id: id + '-e' }));
export function orderForm(box, lines, { back, sent }) {
  const old = keep.get('draft', {}), today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const name = el('input', { autocomplete: 'name', maxLength: 80, value: old.name || '' }), phone = el('input', { type: 'tel', autocomplete: 'tel', inputMode: 'tel', maxLength: 20, value: old.phone || '' });
  const addr = el('textarea', { rows: 3, autocomplete: 'street-address', maxLength: 300, value: old.address || '' }), wanted = el('input', { type: 'date', min: today, value: old.wanted >= today ? old.wanted : '' }), gift = el('textarea', { rows: 2, maxLength: 300, value: old.gift || '' }), note = el('textarea', { rows: 2, maxLength: 500, value: old.note || '' });
  const ways = Object.entries(HOW).map(([v, t]) => el('label', { className: 'way' }, el('input', { type: 'radio', name: 'method', value: v, checked: (old.method || 'pickup') === v }), el('span', {}, t)));
  const ok = el('input', { type: 'checkbox', id: 'f-ok' }), send = el('button', { className: 'btn', type: 'submit' }, 'Send order'), err = el('p', { className: 'err', role: 'alert' }), bk = el('button', { type: 'button', className: 'quiet' }, 'Back to the box');
  const addrBox = field('f-addr', 'Address', addr, 'House number, street, barangay, city and province');
  const form = el('form', { className: 'order', noValidate: true }, TEST && el('p', { className: 'testmode' }, 'Test mode: the shop does not receive this order.'), el('p', { className: 'lead' }, lines.map(l => `${l.qty} × ${l.name}`).join(', ')), field('f-name', 'Name', name), field('f-phone', 'Mobile number', phone, 'We text or call this number about your order'),
    el('fieldset', {}, el('legend', {}, 'How do you want it?'), ways), addrBox, field('f-date', 'Date you need it (optional)', wanted), field('f-gift', 'Gift card message (optional)', gift), field('f-note', 'Note for the shop (optional)', note),
    el('div', { className: 'field' }, el('label', { className: 'tick' }, ok, el('span', {}, 'The shop may use these details for this order, as the ', el('a', { href: 'privacy.html', target: '_blank' }, 'privacy policy'), ' says.')), el('p', { className: 'err', id: 'f-ok-e' })),
    err, el('p', { className: 'after' }, 'No payment now. We check stock first, then send your total.'), el('div', { className: 'acts' }, send, bk));
  const how = () => form.elements.method.value, draft = () => ({ name: name.value, phone: phone.value, method: how(), address: addr.value, wanted: wanted.value, gift: gift.value, note: note.value });
  const seen = () => { addrBox.hidden = how() === 'pickup'; }; form.oninput = e => { seen(); keep.set('draft', draft()); const m = e.target.id && form.querySelector('#' + e.target.id + '-e'); if (m?.textContent) bad(e.target, ''); }; seen(); bk.onclick = back;
  const bad = (input, text) => { const e = form.querySelector('#' + input.id + '-e'); e.textContent = text; input.setAttribute('aria-invalid', !!text); input.setAttribute('aria-describedby', e.id + ' ' + input.id + '-h'); return text ? input : null; };
  form.onsubmit = async ev => {
    ev.preventDefault(); if (send.disabled) return; err.textContent = ''; const d = draft(), digits = d.phone.replace(/\D/g, '').length;
    const wrong = [bad(name, d.name.trim().length < 2 ? 'Type your full name.' : ''), bad(phone, digits < 8 || digits > 15 ? 'Type a mobile number, like 0917 123 4567.' : ''), bad(addr, d.method !== 'pickup' && d.address.trim().length < 10 ? 'Type the full address.' : ''), bad(wanted, d.wanted && d.wanted < today ? 'Choose a date from today on.' : ''), bad(ok, ok.checked ? '' : 'Tick this box to send the order.')].find(Boolean);
    if (wrong) return wrong.focus();
    send.disabled = true; send.textContent = 'Sending';
    try { const r = await store.place({ ...d, items: lines.map(({ id, qty }) => ({ id, qty })), consent: PRIVACY_VERSION }); const { name: n, phone: ph, method, address } = d; keep.set('draft', { name: n, phone: ph, method, address }); keep.set('last', r); sent(r); }
    catch (e) { err.textContent = explain(e); send.disabled = false; send.textContent = 'Send order'; }
  };
  box.replaceChildren(form); name.focus();
}
export async function orderPage(box, r) {
  stopOrder(); const live = el('div', { className: 'status' }), link = orderLink(r.token), copy = el('button', { type: 'button', className: 'quiet' }, 'Copy link');
  copy.onclick = async () => { try { await navigator.clipboard.writeText(link); copy.textContent = 'Copied'; } catch { field1.hidden = false; field1.select(); } };
  const field1 = el('input', { readOnly: true, value: link, hidden: true, ariaLabel: 'Order link' });
  box.replaceChildren(live, el('p', { className: 'after' }, 'Keep this link to come back to your order. Anyone who has it can see the order.'), el('div', { className: 'acts' }, el('a', { className: 'btn', href: 'order.html#' + r.token }, 'Open order page'), copy), field1,
    ...(TEST ? [el('p', { className: 'testmode' }, 'Test mode: this order is saved in this browser only. ', el('a', { href: 'orders.html' }, 'Open the shop screen'))] : []));
  poll = await showOrder(live, r.token);
}
