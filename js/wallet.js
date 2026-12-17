// IFE CONNECT v9: buyer details, orders (seller, landlord, admin).
// 
import { sb, S, $, $$, esc, naira, fdate, ic, toast, busy, loading, empty } from './core.js?v=10';

const val = (id) => ($('#' + id)?.value || '').trim();
export const intl = (n) => { let d = String(n || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '234' + d.slice(1); return d; };
export const validPhone = (raw) => { let d = String(raw || '').replace(/\D/g, ''); if (d.startsWith('234')) d = '0' + d.slice(3); return /^0[789][01]\d{8}$/.test(d); };

// ---------- checkout phone field ----------
export const phoneField = (what) => `<label class="field" style="margin-top:14px"><span>Your phone number (the ${what} will see it)</span><input class="input" id="ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="08012345678" value="${esc(S.profile?.phone || '')}"></label>
  <p class="sm mute" style="margin-bottom:10px">Pay only after you have received the goods or seen the room.</p>`;
export function readPhone() {
  const v = val('ph');
  if (!validPhone(v)) { toast('Enter a valid phone number, for example 08012345678.', true); return null; }
  return v;
}

// ---------- Call / WhatsApp / Message ----------
export function contactBtns(phone, uid, topic) {
  return `<div class="row wrap" style="gap:6px;margin-top:8px">
    ${phone ? `<a class="btn mini" href="tel:${esc(phone)}">${ic('phone')} Call</a><a class="btn ghost mini" target="_blank" rel="noopener" href="https://wa.me/${intl(phone)}">WhatsApp</a>` : ''}
    ${uid ? `<a class="btn ghost mini" href="#/chat/${uid}/${encodeURIComponent(topic || 'Order')}">${ic('chat')} Message</a>` : ''}</div>`;
}

const SELLER_STATUS = { market: ['paid', 'ready', 'delivered'], stay: ['paid', 'confirmed', 'checked_in'] };
const stLabel = (s) => String(s || '').replace(/_/g, ' ');

// ---------- Orders tab for seller (market) and landlord (hostel reservations) ----------
export async function ordersTab(box, m) {
  box.innerHTML = loading();
  const kind = m ? 'market' : 'stay';
  const { data, error } = await sb.from('orders').select('*').eq('seller_id', S.user.id).eq('kind', kind).order('created_at', { ascending: false });
  if (error) { box.innerHTML = empty(/column/i.test(error.message) ? 'Run the new SQL (supabase/v9.sql) first.' : error.message); return; }
  const rows = data || [];
  box.innerHTML = `<div class="note blue" style="margin-bottom:12px">Buyer details are private. Only you, the buyer and admin can see them.</div>`
    + (rows.length ? rows.map((o) => `<div class="card" style="border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:12px">
      <div class="row between"><div class="b">${esc(o.title)}${o.kind === 'market' ? ' × ' + o.qty : ''}</div><span class="price">${naira(o.amount)}</span></div>
      <div class="sm mute" style="margin-top:4px">${fdate(o.created_at)}</div>
      <div style="margin-top:10px"><div class="sm mute">${m ? 'Buyer' : 'Tenant'}</div><div class="b">${esc(o.buyer_name || 'Student')}</div>
        <div class="sm">${o.buyer_phone ? esc(o.buyer_phone) : '<span class="mute">No phone</span>'}</div></div>
      ${contactBtns(o.buyer_phone, o.buyer_id, o.title)}
      <div class="row between" style="margin-top:12px"><span class="sm mute">Status</span>
        <select class="input mini" data-o="${o.id}">${SELLER_STATUS[kind].map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${stLabel(s)}</option>`).join('')}</select></div></div>`).join('')
      : empty(m ? 'No orders yet. Paid orders appear here.' : 'No reservations yet. Paid reservations appear here.'));
  $$('[data-o]', box).forEach((s) => (s.onchange = async () => { const { error: e } = await sb.from('orders').update({ status: s.value }).eq('id', s.dataset.o); toast(e ? e.message : 'Saved.', !!e); }));
}

// ---------- buyer: Activity > Orders, with the seller's contact ----------
export async function buyerOrders(tb, uid) {
  const { data } = await sb.from('orders').select('*').eq('buyer_id', uid).order('created_at', { ascending: false });
  tb.innerHTML = data?.length ? data.map((o) => `<div class="card" style="border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:12px">
    <div class="row between"><div class="b">${esc(o.title)}${o.kind === 'stay' ? '' : ' × ' + o.qty}</div><div style="text-align:right"><div class="b">${naira(o.amount)}</div><span class="badge ${o.status === 'delivered' || o.status === 'checked_in' ? 'ok' : ''}">${esc(stLabel(o.status))}</span></div></div>
    <div class="sm mute" style="margin-top:4px">${o.kind === 'stay' ? 'Hostel reservation · ' : ''}${fdate(o.created_at)}</div>
    <div style="margin-top:10px"><div class="sm mute">${o.kind === 'stay' ? 'Landlord' : 'Seller'}</div><div class="b">${esc(o.seller_name || (o.kind === 'stay' ? 'Landlord' : 'Seller'))}</div>
      <div class="sm">${o.seller_phone ? esc(o.seller_phone) : '<span class="mute">No phone given</span>'}</div></div>
    ${contactBtns(o.seller_phone, o.seller_id, o.title)}</div>`).join('') : empty('No orders.');
}

export async function adminOrders(box) {
  box.innerHTML = loading();
  const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(300);
  if (error) { box.innerHTML = empty(error.message); return; }
  box.innerHTML = (data || []).map((o) => `<div class="card" style="border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:10px">
    <div class="row between"><div class="b">${esc(o.title)}${o.kind === 'stay' ? '' : ' × ' + o.qty}</div><span class="price">${naira(o.amount)}</span></div>
    <div class="sm mute">${o.kind === 'stay' ? 'Hostel reservation' : 'Market order'} · ${fdate(o.created_at)} · ${esc(stLabel(o.status))}</div>
    <div class="sm" style="margin-top:6px"><b>Buyer:</b> ${esc(o.buyer_name || '')} ${esc(o.buyer_phone || '')}</div>
    <div class="sm"><b>${o.kind === 'stay' ? 'Landlord' : 'Seller'}:</b> ${esc(o.seller_name || '')} ${esc(o.seller_phone || '')}</div></div>`).join('') || empty('No orders yet.');
}
