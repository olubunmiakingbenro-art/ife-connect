import { sb, S, $, $$, esc, naira, fdate, ic, toast, busy, loading, empty, STEPS, stepLabel, payBadge } from './core.js?v=10';
import { deptOptions, levelOptions, GENERAL } from './data.js';
import { adminOrders } from './wallet.js?v=10';

const val = (id) => ($('#' + id)?.value || '').trim();
const tbl = (head, rows) => `<div class="tscroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="empty">Nothing yet.</td></tr>`}</tbody></table></div>`;
const TABS = [['over', 'Overview'], ['users', 'Users'], ['learn', 'Learn'], ['stay', 'Stay'], ['market', 'Market'], ['care', 'Care'], ['safe', 'Safe'], ['rides', 'Rides'], ['pay', 'Payments'], ['orders', 'Orders'], ['news', 'News'], ['move', 'Stops & riders']];
const roleOpts = (cur) => ['student', 'seller', 'landlord', 'admin'].map((r) => `<option ${cur === r ? 'selected' : ''}>${r}</option>`).join('');

export async function admin(el, [tab = 'over']) {
  if (S.profile?.role !== 'admin') return (el.innerHTML = empty('Admins only.'));
  el.innerHTML = `<div class="tabs">${TABS.map(([k, n]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ab">${loading()}</div>`;
  $$('.tabs button').forEach((b) => (b.onclick = () => (location.hash = '#/admin/' + b.dataset.k)));
  const box = $('#ab');
  try { await (VIEWS[tab] || VIEWS.over)(box); } catch (e) { box.innerHTML = empty(e.message); }
}

const count = (t, f) => { let q = sb.from(t).select('id', { count: 'exact', head: true }); if (f) q = f(q); return q.then((r) => r.count || 0); };

const VIEWS = {
  async over(box) {
    const wk = new Date(Date.now() - 7 * 864e5).toISOString();
    const [u, uw, r, o, cOpen, sOpen, pays, mk, mkD, stay, stayD, lrn, qz, rv] = await Promise.all([
      count('profiles'), count('profiles', (q) => q.gte('created_at', wk)), count('rides'), count('orders'),
      count('care_requests', (q) => q.neq('status', 'resolved')), count('safe_reports', (q) => q.neq('status', 'resolved')),
      sb.from('payments').select('amount,status,kind,created_at').order('created_at', { ascending: false }).limit(2000),
      count('listings', (q) => q.eq('active', true)), count('listings', (q) => q.eq('paid', false)),
      count('items', (q) => q.eq('kind', 'stay').eq('active', true)), count('items', (q) => q.eq('kind', 'stay').eq('paid', false).eq('active', false)),
      count('items', (q) => q.eq('kind', 'learn')), count('quiz_sets'), count('reviews'),
    ]);
    const ok = (pays.data || []).filter((p) => p.status === 'successful');
    const sum = ok.reduce((a, p) => a + p.amount, 0);
    const by = {}; ok.forEach((p) => { by[p.kind] = (by[p.kind] || 0) + p.amount; });
    const KN = { move: 'Rides', market: 'Market sales', post_market: 'Market post fees', post_stay: 'Hostel post fees', learn: 'Study materials', stay: 'Hostel reservations', quiz: 'Question generator' };
    const st = [['Total users', u], ['New this week', uw], ['Market posts live', mk], ['Market drafts', mkD], ['Hostels live', stay], ['Hostel drafts', stayD], ['Study materials', lrn], ['Question sets', qz], ['Reviews', rv], ['Rides', r], ['Orders', o], ['Paid payments', ok.length], ['Revenue', naira(sum)], ['Open care', cOpen], ['Open safe', sOpen]];
    box.innerHTML = `<div class="stats">${st.map(([n, v]) => `<div class="stat"><b>${v}</b><span>${n}</span></div>`).join('')}</div>
      <h2>Revenue by service</h2>${Object.keys(by).length ? Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="item"><div class="grow b">${KN[k] || esc(k)}</div><span class="price">${naira(v)}</span></div>`).join('') : empty('No payments yet.')}`;
  },

  async users(box) {
    const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) throw error;
    box.innerHTML = tbl(['Name', 'Phone', 'Joined', 'Role'], (data || []).map((u) => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.phone || '')}</td><td>${fdate(u.created_at)}</td><td><select class="input mini" data-u="${u.id}" ${u.id === S.user.id ? 'disabled' : ''}>${roleOpts(u.role)}</select></td></tr>`));
    $$('[data-u]').forEach((s) => (s.onchange = async () => { const { error } = await sb.from('profiles').update({ role: s.value }).eq('id', s.dataset.u); toast(error ? error.message : 'Saved.', !!error); }));
  },

  async learn(box) {
    const { data } = await sb.from('items').select('*').eq('kind', 'learn').order('created_at', { ascending: false });
    box.innerHTML = `<div class="grid2" style="align-items:start"><form class="card" id="f"><h3 style="margin-bottom:12px">Add resource</h3>
      <label class="field"><span>Title</span><input class="input" id="t" required></label>
      <label class="field"><span>Course code</span><input class="input" id="c" placeholder="ECN206"></label>
      <label class="field"><span>Department</span><select class="input" id="d">${deptOptions('', true)}</select></label>
      <label class="field"><span>Level</span><select class="input" id="l">${levelOptions('200')}</select></label>
      <label class="field"><span>Price (₦, 0 = free)</span><input class="input" id="p" type="number" min="0" value="500"></label>
      <label class="field"><span>Details</span><textarea class="input" id="x"></textarea></label>
      <label class="field"><span>PDF</span><input class="input" id="fl" type="file" accept="application/pdf"></label>
      <button class="btn full" id="s" type="submit">Upload</button></form>
      <div>${(data || []).map((x) => `<div class="item"><span class="ic">${ic('file')}</span><div class="grow"><div class="b">${esc(x.title)}</div><div class="sm mute">${[x.course, x.dept, x.level, naira(x.price)].filter(Boolean).map(esc).join(' · ')} · ${x.file_path ? 'PDF ✓' : 'No PDF'}</div></div><button class="btn ghost mini" data-t="${x.id}">${x.active ? 'Hide' : 'Show'}</button><button class="btn ghost mini" data-d="${x.id}">${ic('x')}</button></div>`).join('') || empty('Nothing yet.')}</div></div>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const price = parseInt(val('p'));
      if (val('t').length < 3 || !(price === 0 || price >= 100)) return toast('Title needed. Price 0 or 100+.', true);
      try {
        busy($('#s'), true);
        let file_path = null;
        const f = $('#fl').files[0];
        if (f) {
          if (f.size > 25 * 1024 * 1024) throw new Error('PDF max 25MB.');
          file_path = `${S.user.id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`;
          const { error } = await sb.storage.from('materials').upload(file_path, f, { contentType: 'application/pdf' });
          if (error) throw new Error('Upload failed.');
        }
        const { error } = await sb.from('items').insert({ kind: 'learn', title: val('t'), course: val('c'), level: val('l'), dept: val('d'), price, description: val('x'), file_path, active: true });
        if (error) throw error;
        toast('Added.'); VIEWS.learn(box);
      } catch (err) { toast(err.message, true); busy($('#s'), false, 'Upload'); }
    };
    $$('[data-t]').forEach((b) => (b.onclick = async () => { const x = data.find((i) => i.id === b.dataset.t); await sb.from('items').update({ active: !x.active }).eq('id', x.id); VIEWS.learn(box); }));
    $$('[data-d]').forEach((b) => (b.onclick = async () => { if (!confirm('Delete?')) return; await sb.from('items').delete().eq('id', b.dataset.d); VIEWS.learn(box); }));
  },

  async stay(box) {
    const { data } = await sb.from('items').select('*').eq('kind', 'stay').order('created_at', { ascending: false });
    box.innerHTML = `<div class="row" style="margin-bottom:12px"><a class="btn ghost" href="#/stay-new">${ic('plus')} Add hostel</a></div>` + tbl(['Hostel', 'Price', 'Status', ''], (data || []).map((x) => `<tr><td><div class="b">${esc(x.title)}</div><div class="sm mute">${esc(x.landlord_name || '')} ${esc(x.landlord_phone || '')}</div></td><td>${naira(x.price)}</td><td>${x.active ? '<span class="badge ok">Live</span>' : '<span class="badge warn">Pending</span>'} ${x.verified ? '<span class="badge ok">Verified</span>' : ''}</td><td class="row" style="gap:6px"><button class="btn mini" data-a="${x.id}">${x.active ? 'Reject' : 'Approve'}</button><button class="btn ghost mini" data-v="${x.id}">${x.verified ? 'Unverify' : 'Verify'}</button><button class="btn ghost mini" data-av="${x.id}">${x.available === false ? 'Open' : 'Full'}</button></td></tr>`));
    const up = (id, patch) => async () => { const { error } = await sb.from('items').update(patch(data.find((i) => i.id === id))).eq('id', id); if (error) toast(error.message, true); VIEWS.stay(box); };
    $$('[data-a]').forEach((b) => (b.onclick = up(b.dataset.a, (x) => ({ active: !x.active }))));
    $$('[data-v]').forEach((b) => (b.onclick = up(b.dataset.v, (x) => ({ verified: !x.verified }))));
    $$('[data-av]').forEach((b) => (b.onclick = up(b.dataset.av, (x) => ({ available: x.available === false }))));
  },

  async market(box) {
    const { data } = await sb.from('listings').select('*').order('created_at', { ascending: false }).limit(300);
    box.innerHTML = tbl(['Item', 'Seller', 'Price', ''], (data || []).map((x) => `<tr><td><div class="b">${esc(x.title)}</div><div class="sm mute">${x.active ? 'Live' : 'Hidden'}</div></td><td>${esc(x.seller_name || '')}</td><td>${naira(x.price)}</td><td class="row" style="gap:6px"><button class="btn mini ${x.verified ? '' : 'ghost'}" data-v="${x.id}">${x.verified ? 'Verified' : 'Verify'}</button><button class="btn ghost mini" data-h="${x.id}">${x.active ? 'Hide' : 'Show'}</button></td></tr>`));
    const up = (id, patch) => async () => { const { error } = await sb.from('listings').update(patch(data.find((i) => i.id === id))).eq('id', id); if (error) toast(error.message, true); VIEWS.market(box); };
    $$('[data-v]').forEach((b) => (b.onclick = up(b.dataset.v, (x) => ({ verified: !x.verified }))));
    $$('[data-h]').forEach((b) => (b.onclick = up(b.dataset.h, (x) => ({ active: !x.active }))));
  },

  async care(box) { await reports(box, 'care_requests', ['Ref', 'Type', 'Where', 'Details', 'By', 'Status'], (x, who) => [x.ref, x.category, `${x.hostel || ''} ${x.location || ''}`, `${esc(x.description || '')}${x.photo ? ` <a href="${esc(x.photo)}" target="_blank" rel="noopener">Photo</a>` : ''}`, who, null]); },
  async safe(box) { await reports(box, 'safe_reports', ['Ref', 'Type', 'Where', 'Details', 'By', 'Status'], (x, who) => [x.ref, x.category, x.location, esc(x.description || ''), x.anonymous ? 'Hidden' : who, null]); },

  async rides(box) {
    const { data } = await sb.from('rides').select('*').order('created_at', { ascending: false }).limit(300);
    box.innerHTML = tbl(['Ref', 'Trip', 'Rider', 'Fare', 'Status'], (data || []).map((r) => `<tr><td>${esc(r.ride_ref)}</td><td>${esc(r.from_name)} → ${esc(r.to_name)}</td><td>${esc(r.rider_name || '-')}</td><td>${naira(r.fare)}</td><td><select class="input mini" data-r="${r.id}">${['rider_on_the_way', 'in_trip', 'completed', 'cancelled'].map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s.replace(/_/g, ' ')}</option>`).join('')}</select></td></tr>`));
    $$('[data-r]').forEach((s) => (s.onchange = async () => { const { error } = await sb.from('rides').update({ status: s.value }).eq('id', s.dataset.r); toast(error ? error.message : 'Saved.', !!error); }));
  },

  async pay(box) {
    const { data } = await sb.from('payments').select('*').order('created_at', { ascending: false }).limit(300);
    const names = await nameMap((data || []).map((p) => p.user_id));
    box.innerHTML = tbl(['Date', 'Who', 'For', 'Amount', 'Status', 'Ref'], (data || []).map((p) => `<tr><td>${fdate(p.created_at)}</td><td>${esc(names[p.user_id] || '')}</td><td>${esc(p.title)}</td><td>${naira(p.amount)}</td><td>${payBadge(p.status)}</td><td class="sm">${esc(p.reference)}</td></tr>`));
  },

  async orders(box) { await adminOrders(box); },

  async news(box) {
    const { data } = await sb.from('announcements').select('*').order('created_at', { ascending: false });
    box.innerHTML = `<div class="grid2" style="align-items:start"><form class="card" id="f"><h3 style="margin-bottom:12px">Post news</h3>
      <label class="field"><span>Title</span><input class="input" id="t" required></label>
      <label class="field"><span>Message</span><textarea class="input" id="b"></textarea></label>
      <button class="btn full" id="s" type="submit">Publish</button></form>
      <div>${(data || []).map((a) => `<div class="item"><div class="grow"><div class="b">${esc(a.title)}</div><div class="sm mute">${esc(a.body || '')}</div></div><button class="btn ghost mini" data-d="${a.id}">${ic('x')}</button></div>`).join('') || empty('Nothing yet.')}</div></div>`;
    $('#f').onsubmit = async (e) => { e.preventDefault(); if (val('t').length < 2) return; busy($('#s'), true); const { error } = await sb.from('announcements').insert({ title: val('t'), body: val('b') }); if (error) { busy($('#s'), false, 'Publish'); return toast(error.message, true); } toast('Published.'); VIEWS.news(box); };
    $$('[data-d]').forEach((b) => (b.onclick = async () => { await sb.from('announcements').delete().eq('id', b.dataset.d); VIEWS.news(box); }));
  },

  async move(box) {
    const [s, r] = await Promise.all([sb.from('stops').select('*').order('zone').order('name'), sb.from('riders').select('*').order('name')]);
    box.innerHTML = `<div class="grid2" style="align-items:start"><div><h3 style="margin-bottom:10px">Stops</h3>
      <form class="row wrap" id="fs" style="margin-bottom:10px"><input class="input grow" id="sn" placeholder="Name"><input class="input" id="sz" type="number" min="1" max="20" value="1" style="width:80px" title="Zone"><button class="btn mini" type="submit">Add</button></form>
      ${(s.data || []).map((x) => `<div class="item"><div class="grow"><div class="b">${esc(x.name)}</div><div class="sm mute">Zone ${x.zone}</div></div><button class="btn ghost mini" data-s="${x.id}">${x.active ? 'Hide' : 'Show'}</button></div>`).join('')}</div>
      <div><h3 style="margin-bottom:10px">Demo riders</h3>
      <form class="row wrap" id="fr" style="margin-bottom:10px"><input class="input grow" id="rn" placeholder="Name"><input class="input" id="rp" placeholder="Phone" style="width:130px"><input class="input" id="rl" placeholder="Plate" style="width:100px"><input class="input" id="rz" type="number" min="1" max="20" value="1" style="width:80px" title="Zone"><button class="btn mini" type="submit">Add</button></form>
      ${(r.data || []).map((x) => `<div class="item"><div class="grow"><div class="b">${esc(x.name)}</div><div class="sm mute">${esc(x.plate || '')} · Zone ${x.zone}</div></div><button class="btn ghost mini" data-r="${x.id}">${x.available ? 'On' : 'Off'}</button></div>`).join('')}</div></div>`;
    $('#fs').onsubmit = async (e) => { e.preventDefault(); if (!val('sn')) return; const { error } = await sb.from('stops').insert({ name: val('sn'), zone: parseInt(val('sz')) || 1 }); if (error) return toast(error.message, true); VIEWS.move(box); };
    $('#fr').onsubmit = async (e) => { e.preventDefault(); if (!val('rn')) return; const { error } = await sb.from('riders').insert({ name: val('rn'), phone: val('rp'), plate: val('rl'), zone: parseInt(val('rz')) || 1 }); if (error) return toast(error.message, true); VIEWS.move(box); };
    $$('[data-s]').forEach((b) => (b.onclick = async () => { const x = s.data.find((i) => i.id === b.dataset.s); await sb.from('stops').update({ active: !x.active }).eq('id', x.id); VIEWS.move(box); }));
    $$('[data-r]').forEach((b) => (b.onclick = async () => { const x = r.data.find((i) => i.id === b.dataset.r); await sb.from('riders').update({ available: !x.available }).eq('id', x.id); VIEWS.move(box); }));
  },
};

async function nameMap(ids) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) return {};
  const { data } = await sb.from('profiles').select('id,full_name').in('id', u);
  return Object.fromEntries((data || []).map((p) => [p.id, p.full_name]));
}

async function reports(box, table, head, cols) {
  const { data, error } = await sb.from(table).select('*').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  const names = await nameMap((data || []).map((x) => x.user_id));
  box.innerHTML = tbl(head, (data || []).map((x) => {
    const c = cols(x, names[x.user_id] || '');
    return `<tr><td>${esc(c[0])}</td><td>${esc(c[1])}</td><td>${esc(c[2])}</td><td>${c[3]}</td><td>${esc(c[4])}</td><td><select class="input mini" data-s="${x.id}">${STEPS.map((s) => `<option value="${s}" ${x.status === s ? 'selected' : ''}>${stepLabel(s)}</option>`).join('')}</select></td></tr>`;
  }));
  $$('[data-s]').forEach((s) => (s.onchange = async () => { const { error } = await sb.from(table).update({ status: s.value }).eq('id', s.dataset.s); toast(error ? error.message : 'Saved. User notified.', !!error); }));
}
