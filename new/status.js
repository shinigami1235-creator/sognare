// The customer's order: where it stands, how to pay and the reference number box.
import { store, explain, el, peso, day, HOW } from './store.js';
const STEPS = { pickup: ['Order sent', 'Stock and total confirmed', 'Ready for pickup', 'Picked up'], other: ['Order sent', 'Stock and total confirmed', 'Payment received', 'On its way', 'Delivered'] };
const AT = { pickup: { new: 0, confirmed: 1, payment_sent: 1, paid: 1, ready: 2, done: 3 }, other: { new: 0, confirmed: 1, payment_sent: 1, paid: 2, sent: 3, done: 4 } };
const NOW = { new: 'We are checking stock. Your total will show on this page.', payment_sent: 'We are checking your payment.', paid: 'Payment received. We are packing your order.', ready: 'Your order is ready at the shop in Cabatuan, Iloilo.', sent: 'Your order is on its way.', done: 'This order is finished. Thank you.', cancelled: 'This order was cancelled.' };
export function drawOrder(box, token, o, again) {
  const kind = o.method === 'pickup' ? 'pickup' : 'other', at = AT[kind][o.status], err = el('p', { className: 'err', role: 'alert' });
  const act = (b, f) => async () => { b.disabled = true; err.textContent = ''; try { drawOrder(box, token, await f(), again); } catch (e) { err.textContent = explain(e); b.disabled = false; } };
  const now = o.status === 'confirmed' ? (kind === 'pickup' ? 'Pay now or pay at the shop when you pick it up.' : 'Pay the total, then type the reference number below.') : NOW[o.status];
  let pay = null;
  if (o.status === 'confirmed' || o.status === 'payment_sent') {
    const how = el('select', { id: 'payhow' }, ['GCash', 'Maya', 'Bank transfer'].map(x => el('option', {}, x))), ref = el('input', { id: 'payref', maxLength: 40, autocomplete: 'off', value: o.pay_ref || '' }), b = el('button', { className: 'btn', type: 'submit' }, o.status === 'confirmed' ? 'Send reference number' : 'Correct the number');
    pay = el('form', { className: 'pay' }, o.pay_details && el('p', { className: 'details' }, o.pay_details), el('label', { htmlFor: 'payhow' }, 'Paid with'), how, el('label', { htmlFor: 'payref' }, 'Reference number'), ref, b);
    pay.onsubmit = e => { e.preventDefault(); act(b, () => store.pay(token, how.value, ref.value))(); };
  }
  let cancel = null;
  if (o.status === 'new' || o.status === 'confirmed') { cancel = el('button', { type: 'button', className: 'quiet' }, 'Cancel this order'); cancel.onclick = () => { if (cancel.dataset.sure) return act(cancel, () => store.cancel(token))(); cancel.dataset.sure = 1; cancel.textContent = 'Press again to cancel it'; }; }
  const line = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : [];
  box.replaceChildren(el('p', { className: 'num' }, 'Order ', el('b', {}, o.number)),
    ...(o.status === 'cancelled' ? [] : [el('ol', { className: 'steps' }, STEPS[kind].map((s, i) => el('li', { className: i < at ? 'was' : i === at ? 'now' : '', ...(i === at ? { 'aria-current': 'step' } : {}) }, s)))]),
    el('p', { className: 'lead', role: 'status' }, now), ...(o.message ? [el('p', { className: 'shopsays' }, 'From the shop: ' + o.message)] : []),
    ...(o.total ? [el('p', { className: 'total' }, 'Total ', el('b', {}, peso(o.total)), o.paid ? ' paid' : '')] : []), ...(pay ? [pay] : []),
    el('dl', {}, line('Bars', o.items.map(i => `${i.qty} × ${i.name}`).join('\n')), line('How', HOW[o.method]), line('Address', o.address), line('Wanted by', o.wanted && day(o.wanted)), line('Gift card', o.gift), line('Note', o.note), line('Tracking', o.tracking)),
    err, ...(cancel ? [cancel] : []));
}
export async function showOrder(box, token) {
  let last = ''; const load = async first => {
    try { const o = await store.order(token); if (!o) { box.replaceChildren(el('p', { className: 'lead' }, 'No order matches this link. Check that you copied all of it.')); return; }
      const s = JSON.stringify(o); if (s !== last && !(box.contains(document.activeElement) && document.activeElement.id === 'payref' && !first)) { last = s; drawOrder(box, token, o); } }
    catch (e) { if (first) { const b = el('button', { className: 'btn', type: 'button' }, 'Try again'); b.onclick = () => load(true); box.replaceChildren(el('p', { className: 'lead', role: 'alert' }, explain(e)), b); } } };
  await load(true); return setInterval(() => document.hidden || load(), 30000);
}
