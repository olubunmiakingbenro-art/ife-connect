import { sb, S, $, $$, esc, naira, fdate, ic, toast, busy, loading, empty, callPay, callOtp, startPay, uploadImage, stepper, stepLabel, payBadge, isAdmin, avatar } from './core.js?v=10';
import { EMERGENCY } from './config.js';
import { otpForm } from './auth.js';
import { sellerRow } from './me.js';
import { FACULTIES, LEVELS, GENERAL, deptOptions, levelOptions } from './data.js';
import { phoneField, readPhone, ordersTab, buyerOrders } from './wallet.js?v=10';

export const SVCS = [
  { k: 'move', n: 'Ife Move', d: 'Order a ride', i: 'bus' },
  { k: 'stay', n: 'Ife Stay', d: 'Find a hostel', i: 'bed' },
  { k: 'learn', n: 'Ife Learn', d: 'Past questions & notes', i: 'book' },
  { k: 'care', n: 'Ife Care', d: 'Report hostel faults', i: 'tool' },
  { k: 'safe', n: 'Ife Safe', d: 'Help & reports', i: 'shield' },
  { k: 'market', n: 'Ife Market', d: 'Buy & sell', i: 'bag' },
];
const svcCard = (s) => `<a class="svc" href="#/${s.k}"><img src="assets/${s.k}.jpg" alt="" loading="lazy"><div class="in"><b>${s.n}</b><span>${s.d}</span></div></a>`;
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const val = (id) => ($('#' + id)?.value || '').trim();

// ======================= HOME =======================
export async function home(el) {
  const name = (S.profile?.full_name || 'Student').split(' ')[0];
  const hr = new Date().getHours(), gr = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  el.innerHTML = `<div class="hero"><h1>${gr}, ${esc(name)}</h1>
    <div class="ann"><b>Welcome to IFE CONNECT</b><p>Order a ride, find a hostel, buy past questions, shop on campus, report faults and stay safe. One app for campus life.</p></div>
    <div class="search">${ic('search')}<input class="input" id="q" placeholder="Search hostels, notes, items" autocomplete="off"></div></div>
    <div id="sr"></div>
    <h2>Services</h2><div class="svcs">${SVCS.map(svcCard).join('')}</div>
    <h2>My activity</h2><div class="stats" id="st"></div>
    <h2>Announcements</h2><div id="an">${loading()}</div>`;

  let t;
  $('#q').oninput = () => { clearTimeout(t); t = setTimeout(runSearch, 300); };
  async function runSearch() {
    const q = val('q').replace(/[%,()]/g, ' ').trim();
    const box = $('#sr');
    if (q.length < 2) { box.innerHTML = ''; return; }
    const [a, b] = await Promise.all([
      sb.from('items').select('id,kind,title,price').eq('active', true).ilike('title', `%${q}%`).limit(6),
      sb.from('listings').select('id,title,price').eq('active', true).ilike('title', `%${q}%`).limit(6),
    ]);
    const rows = [
      ...(a.data || []).map((x) => ({ href: `#/${x.kind}/${x.id}`, t: x.title, s: x.kind === 'stay' ? 'Stay' : 'Learn', p: x.price })),
      ...(b.data || []).map((x) => ({ href: `#/market/${x.id}`, t: x.title, s: 'Market', p: x.price })),
    ];
    const mods = SVCS.filter((s) => (s.n + ' ' + s.d).toLowerCase().includes(q.toLowerCase())).map((s) => ({ href: `#/${s.k}`, t: s.n, s: s.d, p: null }));
    const all = [...mods, ...rows];
    box.innerHTML = `<h2>Results</h2>` + (all.length ? all.map((r) => `<a class="item" href="${r.href}"><div class="grow"><div class="b">${esc(r.t)}</div><div class="sm mute">${esc(r.s)}</div></div>${r.p ? `<span class="price">${naira(r.p)}</span>` : ''}</a>`).join('') : empty('Nothing found.'));
  }

  const uid = S.user.id;
  const cnt = (q) => q.then((r) => r.count || 0);
  Promise.all([
    cnt(sb.from('rides').select('id', { count: 'exact', head: true }).eq('user_id', uid)),
    cnt(sb.from('orders').select('id', { count: 'exact', head: true }).eq('buyer_id', uid)),
    cnt(sb.from('payments').select('id', { count: 'exact', head: true }).eq('user_id', uid)),
    cnt(sb.from('care_requests').select('id', { count: 'exact', head: true }).eq('user_id', uid)),
  ]).then(([r, o, p, c]) => {
    if (!$('#st')) return;
    $('#st').innerHTML = [['bookings', 'Bookings', r], ['orders', 'Orders', o], ['payments', 'Payments', p], ['complaints', 'Complaints', c]]
      .map(([k, n, v]) => `<a class="stat" href="#/activity/${k}"><b>${v}</b><span>${n}</span></a>`).join('');
  });
  sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(4).then(({ data }) => {
    if (!$('#an')) return;
    $('#an').innerHTML = data?.length ? data.map((a) => `<div class="card"><div class="b">${esc(a.title)}</div><div class="sm mute" style="margin-top:4px">${esc(a.body || '')}</div><div class="sm mute" style="margin-top:6px">${fdate(a.created_at)}</div></div>`).join('') : empty('No news yet.');
  });
}

export function services(el) {
  el.innerHTML = `<div class="svcs">${SVCS.map(svcCard).join('')}</div>
    <h2>More</h2>
    <a class="item" href="#/sell"><span class="ic">${ic('plus')}</span><div class="grow"><div class="b">Seller dashboard</div><div class="sm mute">Post items for ₦100 each. Track views and earnings.</div></div></a>
    <a class="item" href="#/host"><span class="ic">${ic('bed')}</span><div class="grow"><div class="b">Landlord dashboard</div><div class="sm mute">List a hostel for ₦500. Track views and enquiries.</div></div></a>
    <a class="item" href="#/inbox"><span class="ic">${ic('chat')}</span><div class="grow"><div class="b">Messages</div><div class="sm mute">Chat with sellers and landlords.</div></div></a>
    ${isAdmin() ? `<a class="item" href="#/admin"><span class="ic">${ic('lock')}</span><div class="grow"><div class="b">Admin</div></div></a>` : ''}`;
}

// ======================= MOVE =======================
const fare = (a, b) => 300 + 150 * Math.abs(a - b);
function rideCard(r) {
  return `<div class="ride">
    <div class="row between"><span class="badge" style="background:rgba(255,255,255,.18);color:#fff">${esc(r.ride_ref)}</span><span class="sm" style="opacity:.8">${fdate(r.created_at)}</span></div>
    <div class="big" style="margin-top:12px">${r.rider_name ? esc(r.rider_name) + ' is on the way' : 'Finding a rider'}</div>
    ${r.eta_min ? `<div style="opacity:.85;margin-top:2px">About ${r.eta_min} min away</div>` : ''}
    <div class="dashed"></div>
    <div class="row between wrap"><div><div class="sm" style="opacity:.7">From</div><div class="b">${esc(r.from_name)}</div></div><div><div class="sm" style="opacity:.7">To</div><div class="b">${esc(r.to_name)}</div></div><div><div class="sm" style="opacity:.7">Fare</div><div class="b">${naira(r.fare)}</div></div></div>
    ${r.rider_plate ? `<div class="dashed"></div><div class="row between"><div><div class="sm" style="opacity:.7">Bike / Car</div><div class="b">${esc(r.rider_plate)}</div></div>${r.rider_phone ? `<a class="btn mini" style="background:#fff;color:var(--navy2)" href="tel:${esc(r.rider_phone)}">${ic('phone')} Call</a>` : ''}</div>` : ''}
  </div>`;
}

export async function move(el) {
  el.innerHTML = loading();
  const [stops, riders, rides] = await Promise.all([
    sb.from('stops').select('*').eq('active', true).order('zone').order('name'),
    sb.from('riders').select('*').eq('available', true),
    sb.from('rides').select('*').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(10),
  ]);
  const st = must(stops), rd = must(riders) || [], rs = must(rides) || [];
  const opt = (sel) => st.map((s, i) => `<option value="${s.id}" ${i === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  el.innerHTML = `<div class="grid2" style="align-items:start">
    <div class="card">
      <h3>Order a ride</h3>
      <p class="sm mute" style="margin:4px 0 14px">Nearest rider comes to you.</p>
      <label class="field"><span>Pickup</span><select class="input" id="fr">${opt(0)}</select></label>
      <label class="field"><span>Drop-off</span><select class="input" id="to">${opt(Math.min(3, st.length - 1))}</select></label>
      <div class="row between" style="margin:6px 0 14px"><div><div class="sm mute">Fare</div><div class="price" id="fa"></div></div><div style="text-align:right"><div class="sm mute">Nearest rider</div><div class="b" id="nr"></div></div></div>
      <button class="btn full" id="go">Pay with Novac</button>
    </div>
    <div>${rs[0] ? rideCard(rs[0]) : ''}</div></div>
    ${rs.length > 1 ? `<h2>Past rides</h2>${rs.slice(1).map((r) => `<div class="item"><span class="ic">${ic('bus')}</span><div class="grow"><div class="b">${esc(r.from_name)} → ${esc(r.to_name)}</div><div class="sm mute">${fdate(r.created_at)} · ${esc(r.ride_ref)}</div></div><span class="b">${naira(r.fare)}</span></div>`).join('')}` : ''}`;

  const calc = () => {
    const f = st.find((s) => s.id === $('#fr').value), t = st.find((s) => s.id === $('#to').value);
    if (!f || !t) return;
    const same = f.id === t.id;
    $('#fa').textContent = same ? '-' : naira(fare(f.zone, t.zone));
    const near = [...rd].sort((a, b) => Math.abs(a.zone - f.zone) - Math.abs(b.zone - f.zone))[0];
    $('#nr').textContent = near ? `${near.name} · ${3 + 2 * Math.abs(near.zone - f.zone)} min` : 'None';
    $('#go').disabled = same;
  };
  $('#fr').onchange = calc; $('#to').onchange = calc; calc();
  $('#go').onclick = async () => {
    try { busy($('#go'), true); await startPay({ from_stop: $('#fr').value, to_stop: $('#to').value }); }
    catch (e) { busy($('#go'), false, 'Pay with Novac'); toast(e.message, true); }
  };
}

// ======================= STAY =======================
export async function stay(el) {
  el.innerHTML = loading();
  const { data } = await sb.from('items').select('*').eq('kind', 'stay').eq('active', true).order('created_at', { ascending: false });
  const mine = ((await sb.from('items').select('*').eq('kind', 'stay').eq('owner_id', S.user.id)).data || []).filter((x) => x.paid || x.active);
  let sort = 'new', q = '';
  el.innerHTML = `<div class="row wrap" style="margin-bottom:12px"><div class="search grow" style="min-width:200px">${ic('search')}<input class="input" id="q" placeholder="Search hostels"></div>
    <select class="input" id="so" style="width:auto"><option value="new">Newest</option><option value="lo">Cheapest</option><option value="hi">Priciest</option></select>
    <a class="btn ghost" href="#/host/post">${ic('plus')} List</a></div>
    <div class="grid" id="ls"></div>
    ${mine.length ? `<h2>My listings</h2>${mine.map((x) => `<div class="item"><img loading="lazy" decoding="async" class="thumb" src="${esc(x.image || 'assets/stay.jpg')}" alt=""><div class="grow"><div class="b">${esc(x.title)}</div><div class="sm mute">${naira(x.price)}</div></div><span class="badge ${x.active ? 'ok' : 'warn'}">${x.active ? 'Live' : 'Draft'}</span></div>`).join('')}` : ''}`;
  const draw = () => {
    let l = (data || []).filter((x) => (x.title + ' ' + (x.location || '')).toLowerCase().includes(q.toLowerCase()));
    if (sort === 'lo') l.sort((a, b) => a.price - b.price); if (sort === 'hi') l.sort((a, b) => b.price - a.price);
    $('#ls').innerHTML = l.length ? l.map((x) => `<a class="pcard" href="#/stay/${x.id}"><img src="${esc(x.image || 'assets/stay.jpg')}" alt="" loading="lazy"><div class="pb"><div class="b">${esc(x.title)}</div><div class="sm mute row" style="gap:4px">${ic('pin')} ${esc(x.location || '')}${x.distance ? ' · ' + esc(x.distance) : ''}</div><div class="row between" style="margin-top:6px"><span class="price">${naira(x.price)}</span>${x.verified ? '<span class="badge ok">Verified</span>' : ''}</div></div></a>`).join('') : empty('No hostels yet.');
  };
  $('#q').oninput = (e) => { q = e.target.value; draw(); };
  $('#so').onchange = (e) => { sort = e.target.value; draw(); };
  draw();
}

export async function stayDetail(el, [id]) {
  el.innerHTML = loading();
  const { data: x } = await sb.from('items').select('*').eq('id', id).single();
  if (!x) return (el.innerHTML = empty('Not found.'));
  sb.rpc('bump_view', { t: 'items', rid: id }).then(() => {}, () => {});
  const who = x.owner_id || x.landlord_name ? await sellerRow(x.owner_id, x.landlord_name || 'Landlord', 'Landlord / agent', x.landlord_phone) : '';
  el.innerHTML = `<div class="detail"><img loading="lazy" decoding="async" class="pic" src="${esc(x.image || 'assets/stay.jpg')}" alt="">
    <div class="card"><div class="row between"><h3 style="font-size:20px">${esc(x.title)}</h3>${x.verified ? '<span class="badge ok">Verified</span>' : ''}</div>
      <div class="price" style="font-size:24px;margin:8px 0">${naira(x.price)}</div>
      <p class="sm mute row" style="gap:4px">${ic('pin')} ${esc(x.location || '')}${x.distance ? ' · ' + esc(x.distance) : ''}</p>
      ${x.facilities ? `<div class="row wrap" style="gap:6px;margin-top:12px">${x.facilities.split(',').map((f) => `<span class="badge">${esc(f.trim())}</span>`).join('')}</div>` : ''}
      <p style="margin:14px 0">${esc(x.description || '')}</p>
      ${who}
      ${x.owner_id && x.owner_id !== S.user.id ? `<a class="btn ghost full" style="margin-top:14px" href="#/chat/${x.owner_id}/${encodeURIComponent(x.title)}">${ic('chat')} Message landlord</a>` : ''}
      ${x.owner_id === S.user.id ? '' : phoneField('landlord')}
      <button class="btn full" id="go" style="margin-top:14px" ${x.available === false ? 'disabled' : ''}>${x.available === false ? 'Not available' : 'Reserve · ' + naira(x.price)}</button></div></div>`;
  $('#go').onclick = async () => { const phone = readPhone(); if (!phone) return; try { busy($('#go'), true); await startPay({ item_id: x.id, phone }); } catch (e) { busy($('#go'), false, 'Reserve · ' + naira(x.price)); toast(e.message, true); } };
}

// ======================= LEARN =======================
export async function learn(el) {
  el.innerHTML = loading();
  const [it, pays] = await Promise.all([
    sb.from('items').select('*').eq('kind', 'learn').eq('active', true).order('created_at', { ascending: false }),
    sb.from('payments').select('item_id').eq('user_id', S.user.id).eq('status', 'successful').eq('kind', 'learn'),
  ]);
  const list = must(it) || [];
  const owned = new Set((pays.data || []).map((p) => p.item_id));
  const f = { q: '', dept: '', level: '' };
  el.innerHTML = `<div class="search" style="margin-bottom:10px">${ic('search')}<input class="input" id="q" placeholder="Search title or course code"></div>
    <div class="row wrap" style="margin-bottom:8px"><select class="input grow" id="dp"><option value="">All departments</option>${deptOptions()}</select>
    <select class="input grow" id="lv"><option value="">All levels</option>${LEVELS.map((l) => `<option>${l}</option>`).join('')}</select></div>
    <div class="grid" id="ls"></div>`;
  const draw = () => {
    const l = list.filter((x) => (x.title + ' ' + (x.course || '')).toLowerCase().includes(f.q.toLowerCase()) && (!f.dept || x.dept === f.dept || x.dept === GENERAL) && (!f.level || x.level === f.level));
    $('#ls').innerHTML = l.length ? l.map((x) => `<a class="item" href="#/learn/${x.id}" style="margin:0"><span class="ic">${ic('file')}</span><div class="grow"><div class="b">${esc(x.title)}</div><div class="sm mute">${[x.course, x.level, x.dept].filter(Boolean).map(esc).join(' · ')}</div></div>${owned.has(x.id) ? '<span class="badge ok">Unlocked</span>' : x.price ? `<span class="price">${naira(x.price)}</span>` : '<span class="badge ok">Free</span>'}</a>`).join('') : empty(f.dept ? 'No materials for this department yet.' : 'Nothing here yet.');
  };
  $('#q').oninput = (e) => { f.q = e.target.value; draw(); };
  $('#dp').onchange = (e) => { f.dept = e.target.value; draw(); };
  $('#lv').onchange = (e) => { f.level = e.target.value; draw(); };
  draw();
}

export async function learnDetail(el, [id]) {
  el.innerHTML = loading();
  const { data: x } = await sb.from('items').select('*').eq('id', id).single();
  if (!x) return (el.innerHTML = empty('Not found.'));
  const { data: ps } = await sb.from('payments').select('id').eq('user_id', S.user.id).eq('item_id', id).eq('status', 'successful').limit(1);
  const open = x.price === 0 || (ps && ps.length) || isAdmin();
  el.innerHTML = `<div class="card" style="max-width:600px;margin:0 auto">
    <div class="row"><span class="ic" style="width:56px;height:56px;border-radius:16px;background:#ece9ff;color:var(--indigo);display:grid;place-items:center">${ic('book')}</span><div class="grow"><h3 style="font-size:19px">${esc(x.title)}</h3><div class="sm mute">${[x.course, x.level, x.dept].filter(Boolean).map(esc).join(' · ')}</div></div></div>
    <p style="margin:14px 0">${esc(x.description || '')}</p>
    ${open ? `<button class="btn full" id="go">${ic('file')} Open file</button>` : `<button class="btn full" id="go">Unlock · ${naira(x.price)}</button><p class="sm mute" style="text-align:center;margin-top:10px">Powered by Novac</p>`}</div>`;
  $('#go').onclick = async () => {
    try {
      busy($('#go'), true);
      if (open) { const d = await callPay({ action: 'file', item_id: x.id }); window.open(d.url, '_blank'); busy($('#go'), false); }
      else await startPay({ item_id: x.id });
    } catch (e) { busy($('#go'), false); toast(e.message, true); }
  };
}

// ======================= MARKET =======================
export const CATS = ['Fashion', 'Gadgets', 'Food', 'Books', 'Services', 'Other'];
export async function market(el) {
  el.innerHTML = loading();
  const list = must(await sb.from('listings').select('*').eq('active', true).order('created_at', { ascending: false })) || [];
  const f = { q: '', c: '' };
  el.innerHTML = `<div class="row wrap" style="margin-bottom:10px"><div class="search grow" style="min-width:200px">${ic('search')}<input class="input" id="q" placeholder="Search items"></div><a class="btn ghost" href="#/sell">${ic('plus')} Sell</a></div>
    <div class="chips" id="ch">${['All', ...CATS].map((c, i) => `<button class="chip ${i ? '' : 'on'}" data-c="${i ? c : ''}">${c}</button>`).join('')}</div>
    <div class="grid" id="ls"></div>`;
  const draw = () => {
    const l = list.filter((x) => (x.title + ' ' + (x.description || '')).toLowerCase().includes(f.q.toLowerCase()) && (!f.c || x.category === f.c));
    $('#ls').innerHTML = l.length ? l.map((x) => `<a class="pcard" href="#/market/${x.id}"><img src="${esc(x.image || 'assets/market.jpg')}" alt="" loading="lazy"><div class="pb"><div class="b">${esc(x.title)}</div><div class="row between"><span class="price">${naira(x.price)}</span>${x.verified ? '<span class="badge ok">Verified</span>' : ''}</div><div class="sm mute">${esc(x.seller_name || '')}</div></div></a>`).join('') : empty('No items yet.');
  };
  $('#q').oninput = (e) => { f.q = e.target.value; draw(); };
  $$('#ch .chip').forEach((b) => (b.onclick = () => { f.c = b.dataset.c; $$('#ch .chip').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  draw();
}

export async function marketItem(el, [id]) {
  el.innerHTML = loading();
  const { data: x } = await sb.from('listings').select('*').eq('id', id).single();
  if (!x) return (el.innerHTML = empty('Not found.'));
  const own = x.seller_id === S.user.id;
  if (!own) sb.rpc('bump_view', { t: 'listings', rid: id }).then(() => {}, () => {});
  const who = await sellerRow(x.seller_id, x.seller_name, 'Seller', x.contact);
  el.innerHTML = `<div class="detail"><img loading="lazy" decoding="async" class="pic" src="${esc(x.image || 'assets/market.jpg')}" alt="">
    <div class="card"><div class="row between"><h3 style="font-size:20px">${esc(x.title)}</h3>${x.verified ? '<span class="badge ok">Verified</span>' : ''}</div>
    <div class="price" style="font-size:24px;margin:8px 0" id="pr">${naira(x.price)}</div>
    ${x.category ? `<span class="badge">${esc(x.category)}</span>` : ''}
    <p style="margin:12px 0">${esc(x.description || '')}</p>
    ${who}
    ${own ? '<div class="note blue" style="margin-top:14px">Your listing.</div>' : `
    <a class="btn ghost full" style="margin-top:14px" href="#/chat/${x.seller_id}/${encodeURIComponent(x.title)}">${ic('chat')} Message seller</a>
    <div class="row between" style="margin:14px 0"><span class="b">Qty</span><div class="row"><button class="round" id="mi" type="button">−</button><b id="qt">1</b><button class="round" id="pl" type="button">+</button></div></div>
    ${phoneField('seller')}
    <button class="btn full" id="go">Pay · ${naira(x.price)}</button><p class="sm mute" style="text-align:center;margin-top:10px">Powered by Novac</p>`}</div></div>`;
  if (own) return;
  let q = 1;
  const upd = () => { $('#qt').textContent = q; $('#go').textContent = 'Pay · ' + naira(x.price * q); };
  $('#mi').onclick = () => { q = Math.max(1, q - 1); upd(); };
  $('#pl').onclick = () => { q = Math.min(10, q + 1); upd(); };
  $('#go').onclick = async () => { const phone = readPhone(); if (!phone) return; try { busy($('#go'), true); await startPay({ listing_id: x.id, qty: q, phone }); } catch (e) { busy($('#go'), false); upd(); toast(e.message, true); } };
}

// ======================= DASHBOARDS (seller + landlord) =======================
async function dash(el, tab, m) {
  const T = m ? 'listings' : 'items', O = m ? 'seller_id' : 'owner_id', fee = m ? 100 : 500, base = m ? 'sell' : 'host';
  el.innerHTML = loading();
  let pq = sb.from(T).select('*').eq(O, S.user.id).order('created_at', { ascending: false });
  if (!m) pq = pq.eq('kind', 'stay');
  const [ps, os, ms] = await Promise.all([
    pq,
    m ? sb.from('orders').select('*').eq('seller_id', S.user.id).order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    sb.from('messages').select('id', { count: 'exact', head: true }).eq('receiver_id', S.user.id),
  ]);
  const all = ps.data || [], ord = os.data || [];
  // A post only counts once it is paid. Unpaid ones are drafts that nobody can see.
  const posts = all.filter((x) => x.paid || x.active), drafts = all.filter((x) => !(x.paid || x.active));
  const earn = ord.reduce((a, o) => a + (o.amount || 0), 0), views = posts.reduce((a, x) => a + (x.views || 0), 0), live = posts.filter((x) => x.active).length;
  const orders = (id) => ord.filter((o) => o.listing_id === id).length;
  const tabs = [['over', 'Dashboard'], ['orders', m ? 'Orders' : 'Reservations'], ['post', 'Post'], ['mine', drafts.length ? `My posts (${drafts.length})` : 'My posts']];
  el.innerHTML = `<div class="tabs">${tabs.map(([k, n]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="db"></div>`;
  $$('.tabs button').forEach((b) => (b.onclick = () => (location.hash = `#/${base}/${b.dataset.k}`)));
  const box = $('#db');
  const pay = (id) => startPay(m ? { post_listing_id: id } : { post_item_id: id });

  if (tab === 'orders') {
    await ordersTab(box, m);
  } else if (tab === 'post') {
    box.innerHTML = `<form class="card" id="f" style="max-width:560px;margin:0 auto"><h3>${m ? 'New listing' : 'List a hostel'}</h3>
      <p class="sm mute" style="margin:4px 0 14px">${naira(fee)} per post. It goes live as soon as you pay. Until then it stays a draft.</p>
      <label class="field"><span>${m ? 'Title' : 'Name'}</span><input class="input" id="t" required></label>
      <label class="field"><span>Price (₦)</span><input class="input" id="p" type="number" min="100" inputmode="numeric"></label>
      ${m ? `<label class="field"><span>Category</span><select class="input" id="c">${CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Contact phone</span><input class="input" id="ct" type="tel" value="${esc(S.profile?.phone || '')}"></label>`
      : `<label class="field"><span>Location</span><input class="input" id="l"></label>
        <label class="field"><span>Distance from campus</span><input class="input" id="di" placeholder="e.g. 10 min walk"></label>
        <label class="field"><span>Facilities (comma separated)</span><input class="input" id="fa" placeholder="Water, Light, Security"></label>
        <label class="field"><span>Contact name</span><input class="input" id="ln" value="${esc(S.profile?.full_name || '')}"></label>
        <label class="field"><span>Contact phone</span><input class="input" id="lp" type="tel" value="${esc(S.profile?.phone || '')}"></label>`}
      <label class="field"><span>Details</span><textarea class="input" id="d"></textarea></label>
      <label class="field"><span>Photo</span><input class="input" id="im" type="file" accept="image/*"></label>
      <button class="btn full" id="s" type="submit">Pay ${naira(fee)} &amp; post</button></form>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const price = parseInt(val('p'));
      if (val('t').length < 2 || !(price >= 100)) return toast('Add a title and price.', true);
      let saved = false;
      try {
        busy($('#s'), true);
        const fl = $('#im').files[0];
        const image = fl ? await uploadImage(fl) : null;
        const row = m
          ? { seller_id: S.user.id, title: val('t'), description: val('d'), price, category: val('c'), image, seller_name: S.profile?.full_name || 'Student', contact: val('ct'), active: false }
          : { kind: 'stay', title: val('t'), location: val('l'), distance: val('di'), price, facilities: val('fa'), landlord_name: val('ln'), landlord_phone: val('lp'), description: val('d'), image, owner_id: S.user.id };
        const id = must(await sb.from(T).insert(row).select('id').single()).id;
        saved = true;
        await pay(id);
      } catch (err) { toast(saved ? err.message + ' Saved as a draft in My posts.' : err.message, true); busy($('#s'), false, `Pay ${naira(fee)} & post`); }
    };
  } else if (tab === 'mine') {
    const item = (x, draft) => `<div class="item" style="align-items:flex-start"><img loading="lazy" decoding="async" class="thumb" src="${esc(x.image || (m ? 'assets/market.jpg' : 'assets/stay.jpg'))}" alt=""><div class="grow"><div class="b">${esc(x.title)}</div>
      <div class="sm mute">${naira(x.price)}${draft ? '' : ` · ${x.views || 0} views${m ? ` · ${orders(x.id)} orders` : ''}`}</div>
      <div class="row wrap" style="gap:6px;margin-top:8px">${draft
        ? `<span class="badge warn">Draft</span><button class="btn mini" data-p="${x.id}">Pay ${naira(fee)}</button>`
        : `<span class="badge ${x.active ? 'ok' : 'warn'}">${x.active ? 'Live' : 'Hidden'}</span>${m ? `<button class="btn ghost mini" data-t="${x.id}">${x.active ? 'Hide' : 'Show'}</button>` : ''}`}
        ${draft || m ? `<button class="btn ghost mini" data-d="${x.id}" aria-label="Delete">${ic('trash')}</button>` : ''}</div></div></div>`;
    box.innerHTML = `${drafts.length ? `<h2 style="margin-top:4px">Drafts</h2><div class="note" style="margin-bottom:10px">Drafts are not live and not counted. Pay ${naira(fee)} to publish.</div>${drafts.map((x) => item(x, true)).join('')}` : ''}
      <h2 ${drafts.length ? '' : 'style="margin-top:4px"'}>Posted</h2>${posts.map((x) => item(x, false)).join('') || empty('Nothing posted yet.')}`
      + (m ? `<h2>Orders to fulfil</h2>${ord.length ? ord.map((o) => `<div class="item"><div class="grow"><div class="b">${esc(o.title)} × ${o.qty}</div><div class="sm mute">${naira(o.amount)} · ${fdate(o.created_at)}</div></div><select class="input mini" data-o="${o.id}">${['paid', 'ready', 'delivered'].map((s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') : empty('No orders yet.')}` : '');
    $$('[data-p]').forEach((b) => (b.onclick = async () => { try { busy(b, true); await pay(b.dataset.p); } catch (e) { busy(b, false); toast(e.message, true); } }));
    $$('[data-t]').forEach((b) => (b.onclick = async () => { const x = all.find((l) => l.id === b.dataset.t); await sb.from('listings').update({ active: !x.active }).eq('id', x.id); dash(el, 'mine', m); }));
    $$('[data-d]').forEach((b) => (b.onclick = async () => { if (!confirm('Delete this post?')) return; const { error } = await sb.from(T).delete().eq('id', b.dataset.d); if (error) return toast(error.message, true); dash(el, 'mine', m); }));
    $$('[data-o]').forEach((s) => (s.onchange = async () => { const { error } = await sb.from('orders').update({ status: s.value }).eq('id', s.dataset.o); toast(error ? error.message : 'Saved.', !!error); }));
  } else {
    const st = [['Views', views], ['Posts', posts.length], ['Live', live], [m ? 'Orders' : 'Enquiries', m ? ord.length : ms.count || 0]];
    const top = [...posts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6), mx = Math.max(1, ...top.map((x) => x.views || 0));
    box.innerHTML = `<div class="ride"><div class="sm" style="opacity:.75">${m ? 'Total earned' : 'Hostels live'}</div><div class="big">${m ? naira(earn) : live}</div><div class="dashed"></div><div class="sm" style="opacity:.85">Each post costs ${naira(fee)}, paid with Novac.</div></div>
      <div class="stats" style="margin-top:14px">${st.map(([n, v]) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`).join('')}</div>
      
      ${drafts.length ? `<a class="note" style="display:block;margin-top:14px" href="#/${base}/mine">You have ${drafts.length} unpaid draft${drafts.length > 1 ? 's' : ''}. Tap to pay and publish.</a>` : ''}
      <h2>Analytics</h2>
      ${top.length ? `<div class="card">${top.map((x) => `<div style="margin-bottom:12px"><div class="row between sm"><span class="b" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.title)}</span><span class="mute">${x.views || 0} views${m ? ` · ${orders(x.id)} orders` : ''}</span></div><div class="bar"><i style="width:${Math.round(((x.views || 0) / mx) * 100)}%"></i></div></div>`).join('')}</div>` : empty('Analytics show up after your first paid post.')}
      <div class="row" style="margin-top:14px"><a class="btn grow" href="#/${base}/post">${ic('plus')} New post · ${naira(fee)}</a><a class="btn ghost grow" href="#/inbox">${ic('chat')} Messages</a></div>`;
  }
}
export const sell = (el, [t = 'over'] = []) => dash(el, t, true);
export const host = (el, [t = 'over'] = []) => dash(el, t, false);

// ======================= MESSAGES =======================
const hm = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dmy = (d) => new Date(d).toLocaleDateString('en-GB');
const when = (d) => (new Date(d).toDateString() === new Date().toDateString() ? hm(d) : dmy(d));
const peer = (id) => sb.rpc('public_profile', { uid: id }).then((r) => r.data, () => null);

export async function inbox(el) {
  el.innerHTML = loading();
  const me = S.user.id;
  const { data } = await sb.from('messages').select('*').or(`sender_id.eq.${me},receiver_id.eq.${me}`).order('created_at', { ascending: false }).limit(300);
  const th = new Map();
  (data || []).forEach((x) => { const o = x.sender_id === me ? x.receiver_id : x.sender_id; const t = th.get(o) || { o, last: x, un: 0 }; if (x.receiver_id === me && !x.read) t.un++; th.set(o, t); });
  const list = [...th.values()].slice(0, 30);
  const ps = await Promise.all(list.map((t) => peer(t.o)));
  el.innerHTML = list.length ? `<div class="ilist">${list.map((t, i) => { const p = ps[i], nm = p?.full_name || 'Student'; return `<a class="irow" href="#/chat/${t.o}/${encodeURIComponent(t.last.topic || 'Chat')}">${avatar(p?.avatar, nm, 'sm2')}<div class="grow" style="min-width:0"><div class="b ell">${esc(nm)}</div><div class="sm mute ell">${t.last.sender_id === me ? 'You: ' : ''}${esc(t.last.body)}</div></div><div class="imeta"><span class="sm mute">${when(t.last.created_at)}</span>${t.un ? `<span class="ubadge">${t.un}</span>` : ''}</div></a>`; }).join('')}</div>` : empty('No messages yet. Open a hostel or an item and tap Message.');
}

export async function chat(el, [other, topic = 'Chat']) {
  if (!/^[0-9a-f-]{36}$/.test(other || '')) return (el.innerHTML = empty('Chat not found.'));
  const tp = decodeURIComponent(topic), me = S.user.id;
  const pr = (await peer(other)) || {}, nm = pr.full_name || 'Student';
  const about = tp && tp !== 'Chat' && !/^Chat with /.test(tp) ? tp : '';
  const q = () => sb.from('messages').select('*').or(`and(sender_id.eq.${me},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${me})`).order('created_at');
  const draw = (rows) => {
    let last = '';
    $('#cm').innerHTML = rows.length ? rows.map((x) => {
      const d = dmy(x.created_at), sep = d !== last ? `<div class="dsep">${d}</div>` : '', mine = x.sender_id === me;
      last = d;
      return `${sep}<div class="bub ${mine ? 'out' : 'in'}"><div>${esc(x.body)}</div><small>${hm(x.created_at)}${mine ? `<i class="${x.read ? 'rd' : ''}">${x.read ? '✓✓' : '✓'}</i>` : ''}</small></div>`;
    }).join('') : `<div class="dsep">Say hello to ${esc(nm)}</div>`;
    const c = $('#cm'); c.scrollTop = c.scrollHeight;
  };
  el.innerHTML = `<div class="chatfull"><div class="chead"><a class="cback" href="#/inbox" aria-label="Back">${ic('back')}</a>
    <a class="cwho" href="#/u/${other}">${avatar(pr.avatar, nm, 'sm2')}<div style="min-width:0"><div class="b ell">${esc(nm)}</div><div class="sm ell" style="opacity:.85">${about ? 'About: ' + esc(about) : 'Tap to view profile'}</div></div></a></div>
    <div id="cm" class="cmsgs"></div>
    <form class="cbar" id="cf"><input class="input" id="ci" placeholder="Type a message…" autocomplete="off"><button class="send" type="submit" aria-label="Send">${ic('send')}</button></form></div>`;
  let rows = must(await q()) || [];
  draw(rows);
  await sb.from('messages').update({ read: true }).eq('receiver_id', me).eq('sender_id', other).eq('read', false);
  S.ch = sb.channel('chat-' + other).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${me}` }, (e) => { if (e.new.sender_id === other) { rows = [...rows, e.new]; draw(rows); } }).subscribe();
  $('#cf').onsubmit = async (e) => {
    e.preventDefault();
    const body = val('ci');
    if (!body) return;
    $('#ci').value = '';
    const { data, error } = await sb.from('messages').insert({ sender_id: me, receiver_id: other, topic: tp, body }).select().single();
    if (error) return toast(error.message, true);
    rows = [...rows, data]; draw(rows);
  };
}

// ======================= CARE =======================
export async function care(el) {
  el.innerHTML = loading();
  const list = must(await sb.from('care_requests').select('*').eq('user_id', S.user.id).order('created_at', { ascending: false })) || [];
  el.innerHTML = `<div class="grid2" style="align-items:start"><form class="card" id="f">
    <h3>Report a fault</h3><p class="sm mute" style="margin:4px 0 14px">Free.</p>
    <label class="field"><span>Type</span><select class="input" id="c"><option>Plumbing</option><option>Electrical</option><option>Water</option><option>Sanitation</option><option>Other</option></select></label>
    <label class="field"><span>Hostel</span><input class="input" id="h" required></label>
    <label class="field"><span>Room / spot</span><input class="input" id="l"></label>
    <label class="field"><span>What's wrong</span><textarea class="input" id="d" required></textarea></label>
    <label class="field"><span>Photo</span><input class="input" id="im" type="file" accept="image/*"></label>
    <button class="btn full" id="s" type="submit">Submit</button></form>
    <div><h3 style="margin-bottom:10px">My reports</h3>${list.length ? list.map((r) => `<div class="card"><div class="row between"><span class="b">${esc(r.category)}</span><span class="badge">${esc(r.ref)}</span></div><div class="sm mute" style="margin:4px 0">${esc(r.hostel || '')} ${esc(r.location || '')}</div><div class="sm">${esc(r.description || '')}</div>${stepper(r.status)}</div>`).join('') : empty('No reports.')}</div></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (val('h').length < 2 || val('d').length < 5) return toast('Fill hostel and details.', true);
    try {
      busy($('#s'), true);
      const fl = $('#im').files[0];
      const photo = fl ? await uploadImage(fl) : null;
      const { data, error } = await sb.from('care_requests').insert({ user_id: S.user.id, category: val('c'), hostel: val('h'), location: val('l'), description: val('d'), photo }).select().single();
      if (error) throw error;
      toast('Sent · ' + data.ref); care(el);
    } catch (err) { toast(err.message, true); busy($('#s'), false, 'Submit'); }
  };
}

// ======================= SAFE =======================
export async function safe(el) {
  el.innerHTML = loading();
  const list = must(await sb.from('safe_reports').select('*').eq('user_id', S.user.id).order('created_at', { ascending: false })) || [];
  el.innerHTML = `<div class="note blue" style="margin-bottom:14px">Free. Reports go to IFE CONNECT admins, not campus security. In danger, call 112.</div>
    <div class="grid2" style="align-items:start"><div class="stack">
      <div class="card"><h3 style="margin-bottom:10px">Emergency</h3>${EMERGENCY.map((e) => `<div class="item"><span class="ic">${ic('phone')}</span><div class="grow b">${esc(e.name)}</div><a class="btn mini" href="tel:${esc(e.phone)}">${esc(e.phone)}</a></div>`).join('')}</div>
      <div class="card"><h3 style="margin-bottom:10px">Campus map</h3><a class="btn ghost full" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=Obafemi+Awolowo+University+Ile-Ife">${ic('pin')} Open campus map</a></div></div>
    <div class="stack"><form class="card" id="f"><h3 style="margin-bottom:12px">Report</h3>
      <label class="field"><span>Type</span><select class="input" id="c"><option>Suspicious activity</option><option>Theft</option><option>Harassment</option><option>Unsafe location</option><option>Poor lighting</option></select></label>
      <label class="field"><span>Where</span><input class="input" id="l" required></label>
      <label class="field"><span>What happened</span><textarea class="input" id="d" required></textarea></label>
      <label class="row sm" style="margin-bottom:14px"><input type="checkbox" id="an"> Hide my name from admins</label>
      <button class="btn full" id="s" type="submit">Send</button></form>
      <h3>My reports</h3>${list.length ? list.map((r) => `<div class="card"><div class="row between"><span class="b">${esc(r.category)}</span><span class="badge">${esc(r.ref)}</span></div><div class="sm mute" style="margin:4px 0">${esc(r.location || '')}</div>${stepper(r.status)}</div>`).join('') : empty('No reports.')}</div></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (val('l').length < 2 || val('d').length < 5) return toast('Fill location and details.', true);
    try {
      busy($('#s'), true);
      const { data, error } = await sb.from('safe_reports').insert({ user_id: S.user.id, category: val('c'), location: val('l'), description: val('d'), anonymous: $('#an').checked }).select().single();
      if (error) throw error;
      toast('Sent · ' + data.ref); safe(el);
    } catch (err) { toast(err.message, true); busy($('#s'), false, 'Send'); }
  };
}

// ======================= ACTIVITY =======================
export async function activity(el, [tab = 'bookings']) {
  const tabs = [['bookings', 'Bookings'], ['orders', 'Orders'], ['payments', 'Payments'], ['complaints', 'Complaints']];
  el.innerHTML = `<div class="tabs">${tabs.map(([k, n]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="tb">${loading()}</div>`;
  $$('.tabs button').forEach((b) => (b.onclick = () => (location.hash = '#/activity/' + b.dataset.k)));
  const uid = S.user.id, tb = $('#tb');
  if (tab === 'bookings') {
    const [r, p] = await Promise.all([
      sb.from('rides').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      sb.from('payments').select('*').eq('user_id', uid).eq('kind', 'stay').eq('status', 'successful').order('created_at', { ascending: false }),
    ]);
    const rows = [...(r.data || []).map((x) => ({ t: `${x.from_name} → ${x.to_name}`, s: `Ride · ${x.ride_ref}`, d: x.created_at, a: x.fare, i: 'bus', h: '#/move' })), ...(p.data || []).map((x) => ({ t: x.title, s: 'Hostel · ' + x.reference.slice(-8), d: x.created_at, a: x.amount, i: 'bed', h: '#/receipt/' + x.reference }))].sort((a, b) => new Date(b.d) - new Date(a.d));
    tb.innerHTML = rows.length ? rows.map((x) => `<a class="item" href="${x.h}"><span class="ic">${ic(x.i)}</span><div class="grow"><div class="b">${esc(x.t)}</div><div class="sm mute">${esc(x.s)} · ${fdate(x.d)}</div></div><span class="b">${naira(x.a)}</span></a>`).join('') : empty('No bookings.');
  } else if (tab === 'orders') {
    await buyerOrders(tb, uid);
  } else if (tab === 'payments') {
    const { data } = await sb.from('payments').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    tb.innerHTML = data?.length ? data.map((p) => `<a class="item" href="#/receipt/${esc(p.reference)}"><div class="grow"><div class="b">${esc(p.title)}</div><div class="sm mute">${fdate(p.created_at)}</div></div><div style="text-align:right"><div class="b">${naira(p.amount)}</div>${payBadge(p.status)}</div></a>`).join('') : empty('No payments.');
  } else {
    const [c, s] = await Promise.all([
      sb.from('care_requests').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      sb.from('safe_reports').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
    ]);
    const rows = [...(c.data || []).map((x) => ({ ...x, h: '#/care', i: 'tool' })), ...(s.data || []).map((x) => ({ ...x, h: '#/safe', i: 'shield' }))].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    tb.innerHTML = rows.length ? rows.map((x) => `<a class="item" href="${x.h}"><span class="ic">${ic(x.i)}</span><div class="grow"><div class="b">${esc(x.category)}</div><div class="sm mute">${esc(x.ref)} · ${fdate(x.created_at)}</div></div><span class="badge ${x.status === 'resolved' ? 'ok' : ''}">${esc(stepLabel(x.status))}</span></a>`).join('') : empty('Nothing yet.');
  }
}

// ======================= RECEIPT =======================
export async function receipt(el, [ref]) {
  el.innerHTML = loading();
  const show = async () => {
    let r;
    try { r = await callPay({ action: 'verify', reference: ref }); } catch (e) { return (el.innerHTML = `<div class="card empty">${esc(e.message)}</div>`); }
    const p = r.payment, ok = r.status === 'successful', bad = r.status === 'failed';
    if (ok && p.kind === 'quiz') { location.replace('#/quiz/' + p.reference); return; }
    let extra = '';
    if (ok && p.kind === 'move') {
      const { data } = await sb.from('rides').select('*').eq('payment_ref', p.reference).maybeSingle();
      if (data) extra = rideCard(data);
    }
    el.innerHTML = `<div style="max-width:520px;margin:0 auto" class="stack"><div class="card" style="text-align:center">
      <div class="check ${ok ? 'ok' : bad ? 'bad' : 'warn'}">${ic(ok ? 'check' : bad ? 'x' : 'activity')}</div>
      <h2 style="margin:0">${ok ? 'Payment successful' : bad ? 'Payment failed' : 'Payment pending'}</h2>
      <div class="price" style="font-size:30px;margin:8px 0">${naira(p.amount)}</div>
      <div class="sm mute">${esc(p.title)}${p.qty > 1 ? ' × ' + p.qty : ''}</div>
      <div class="dashed" style="border-color:var(--line)"></div>
      <div class="row between sm"><span class="mute">Ref</span><span class="b">${esc(p.reference)}</span></div>
      <div class="row between sm" style="margin-top:6px"><span class="mute">Date</span><span class="b">${fdate(p.created_at)}</span></div>
      <div style="margin-top:16px" class="stack">
        ${!ok && !bad ? '<button class="btn full" id="rc">Check again</button>' : ''}
        ${ok && p.kind === 'learn' ? `<a class="btn full" href="#/learn/${p.item_id}">Open</a>` : ''}
        ${ok && p.kind === 'market' ? '<a class="btn full" href="#/activity/orders">My orders</a>' : ''}
        ${ok && p.kind === 'stay' ? '<a class="btn full" href="#/activity/orders">My reservation and landlord contact</a>' : ''}
        ${ok && p.kind === 'post_market' ? '<a class="btn full" href="#/sell/mine">My posts</a>' : ''}${ok && p.kind === 'post_stay' ? '<a class="btn full" href="#/host/mine">My posts</a>' : ''}
        ${bad ? '<a class="btn full" href="#/services">Try again</a>' : ''}
        <a class="btn ghost full" href="#/home">Home</a></div></div>${extra}</div>`;
    if ($('#rc')) $('#rc').onclick = async () => { busy($('#rc'), true); await show(); };
  };
  await show();
}

// ======================= NOTIFICATIONS =======================
export async function notifs(el) {
  el.innerHTML = loading();
  const { data } = await sb.from('notifications').select('*').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(50);
  el.innerHTML = data?.length ? data.map((n) => `<div class="item"><span class="ic">${ic('bell')}</span><div class="grow"><div class="b">${esc(n.title)}${n.read ? '' : ' <span class="badge">new</span>'}</div><div class="sm mute">${esc(n.body || '')} · ${fdate(n.created_at)}</div></div></div>`).join('') : empty('No alerts.');
  if (data?.some((n) => !n.read)) { await sb.from('notifications').update({ read: true }).eq('user_id', S.user.id).eq('read', false); S.unread = 0; document.dispatchEvent(new Event('ife-unread')); }
}

// ======================= PASSWORD RESET (code by email) =======================
export function password(el) {
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto" id="pw"><h3>Forgot password</h3><p class="sm mute" style="margin:6px 0 14px">We will email a 6-digit code to <b>${esc(S.user.email)}</b>.</p><button class="btn full" id="sc">Send code</button></div>`;
  $('#sc').onclick = async () => {
    try {
      busy($('#sc'), true);
      await callOtp({ action: 'send', purpose: 'change' });
      otpForm($('#pw'), { purpose: 'change', email: S.user.email, needPw: true, done: () => { toast('Password changed.'); location.hash = '#/profile'; } });
    } catch (e) { busy($('#sc'), false, 'Send code'); toast(e.message, true); }
  };
}

const TERMS = [
  ['Using IFE CONNECT', 'IFE CONNECT is a campus services app for students in Ile-Ife. By creating an account you agree to these terms.'],
  ['Your account', 'Give true details and keep your password private. You are responsible for what happens on your account.'],
  ['Payments', 'Payments are processed by Novac. Ride fares, hostel reservations, study materials and post fees are charged when you pay. A post fee (₦100 per Market post, ₦500 per hostel listing) pays for putting your post live and is not refunded once the post is live.'],
  ['Posts and listings', 'Post only what you own or may sell or rent, with honest prices and real photos. False, unsafe or illegal posts can be removed without notice.'],
  ['Pay after you receive', 'Pay for an item or a hostel reservation only after you have received the goods or seen the room. Sellers and landlords should hand over the goods or show the room first, then the buyer pays in the app. IFE CONNECT does not hold anyone\'s money. Once a payment is confirmed, the amount is added to the seller\'s or landlord\'s balance. Settle any problem with the seller or landlord before you pay.'],
  ['Marketplace and hostels', 'Buyers, sellers, landlords and agents deal with each other directly. IFE CONNECT does not own the goods or rooms listed. Meet in public places and check before you pay.'],
  ['Messages and conduct', 'Do not harass, threaten or spam other users. Abuse can lead to a suspended account.'],
  ['Safety reports', 'Reports go to IFE CONNECT admins, not campus security. If you are in danger, call 112.'],
  ['Changes', 'We may update these terms. If you keep using the app after an update, you accept it.'],
];
const PRIVACY = [
  ['What we collect', 'Your name and email, the posts, photos and messages you send, your orders and payment references. Card details are handled by Novac and never stored by us.'],
  ['How we use it', 'To run your account, show your posts, connect buyers with sellers and landlords, process payments, send you codes and alerts, and keep the app safe.'],
  ['Who can see what', 'Posts are public to students. Messages are visible only to the two people in the chat. Reports can be seen by admins. If you tick "Hide my name" on a safety report, admins will not see your name.'],
  ['Account privacy and security', 'Your password is stored securely and codes sent to your email expire after 10 minutes. Never share a code with anyone.'],
  ['Your choices', 'You can change your password and theme in Settings. To delete your account or data, contact an IFE CONNECT admin through the app.'],
  ['Changes', 'We will update this policy when the app changes.'],
];
const legal = (title, rows) => (el) => {
  el.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto"><h2 style="margin-top:0">${title}</h2><p class="sm mute">Last updated 16 December 2026</p>${rows.map(([h, t]) => `<h3 style="margin:16px 0 4px">${h}</h3><p class="sm">${t}</p>`).join('')}</div>`;
};
export const terms = legal('Terms and conditions', TERMS);
export const privacy = legal('Privacy policy', PRIVACY);
