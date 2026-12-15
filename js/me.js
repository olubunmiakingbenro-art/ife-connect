import { sb, S, $, $$, esc, naira, fdate, ic, toast, busy, loading, empty, uploadImage, isAdmin, avatar, stars, applyTheme } from './core.js?v=6';
import { SUPPORT } from './config.js';
import { deptOptions } from './data.js';

const val = (id) => ($('#' + id)?.value || '').trim();
const intl = (n) => String(n || '').replace(/\D/g, '').replace(/^0/, '234');
const link = (id) => `${location.origin}${location.pathname}#/u/${id}`;

// ---------- seller / landlord row with rating (used on listing pages) ----------
export async function sellerRow(id, name, role, phone) {
  let p = null;
  if (id) { try { p = (await sb.rpc('public_profile', { uid: id })).data; } catch (_) {} }
  const nm = p?.full_name || name || role;
  const body = `${avatar(p?.avatar, nm, 'sm2')}<div class="grow"><div class="b">${esc(nm)}</div><div class="sm mute">${p ? stars(p.rating, p.reviews) + ' · ' : ''}${esc(role)}</div></div>${id ? ic('chev', 'chev') : ''}`;
  return `<div class="row" style="margin-top:12px">${id ? `<a class="item grow" style="margin:0" href="#/u/${id}">${body}</a>` : `<div class="item grow" style="margin:0">${body}</div>`}${phone ? `<a class="btn mini" href="tel:${esc(phone)}" aria-label="Call">${ic('phone')}</a>` : ''}</div>`;
}

// ======================= ME =======================
const mrow = (h, i, t, s, cls = '') => `<a class="mrow ${cls}" href="${h}"><span class="ic">${ic(i)}</span><div class="grow"><div class="b">${t}</div><div class="sm mute">${s}</div></div>${ic('chev', 'chev')}</a>`;

export async function me(el) {
  const uid = S.user.id, p = S.profile || {};
  const cnt = (t, col, f) => { let q = sb.from(t).select('id', { count: 'exact', head: true }).eq(col, uid); if (f) q = f(q); return q.then((r) => r.count || 0); };
  const [lc, sc, oc, pub] = await Promise.all([
    cnt('listings', 'seller_id', (q) => q.eq('paid', true)),
    cnt('items', 'owner_id', (q) => q.eq('kind', 'stay').eq('paid', true)),
    cnt('orders', 'buyer_id'),
    sb.rpc('public_profile', { uid }),
  ]);
  const pr = pub.data || {};
  el.innerHTML = `<div style="max-width:560px;margin:0 auto" class="stack">
    <div class="card row" style="gap:14px">${avatar(p.avatar, p.full_name)}<div class="grow"><h3 style="font-size:19px">${esc(p.full_name || 'Student')}</h3><div class="sm mute" style="word-break:break-all">${esc(S.user.email)}</div><div style="margin-top:6px"><a class="btn mini" href="#/edit-profile">${ic('edit')} Edit profile</a></div></div></div>
    <div class="card mstats"><div><b>${lc + sc}</b><span>Posts</span></div><div><b>${pr.rating ? Number(pr.rating).toFixed(1) + ' ★' : '-'}</b><span>${pr.reviews || 0} reviews</span></div><div><b>${oc}</b><span>Orders</span></div></div>
    <div class="card"><div class="b">About me</div><p class="sm ${p.bio ? '' : 'mute'}" style="margin-top:6px">${esc(p.bio || 'Add a short bio so people know what you do.')}</p><p class="sm mute row" style="gap:6px;margin-top:8px">${ic('pin')} ${esc([p.dept, p.campus || 'Obafemi Awolowo University, Ile-Ife'].filter(Boolean).join(' · '))}</p></div>
    <div class="mlist">
      ${mrow('#/edit-profile', 'user', 'Edit Profile', 'Name, photo, bio and department')}
      ${mrow('#/activity/payments', 'card', 'Transactions', 'Payments and receipts')}
      ${mrow('#/sell', 'bag', 'Seller Dashboard', 'Post items and see your views')}
      ${mrow('#/host', 'bed', 'Landlord Dashboard', 'List hostels and see your views')}
      ${mrow('#/notifications', 'bell', 'Alerts', 'Updates on your orders and reports')}
      ${isAdmin() ? mrow('#/admin', 'lock', 'Admin Dashboard', 'Manage users, posts and materials') : ''}
    </div>
    <div class="mlist">
      ${mrow('#/appearance', 'sun', 'Appearance', 'Light, dark or system')}
      ${mrow('#/notif-settings', 'bell', 'Notification Settings', 'Alert badges')}
      ${mrow('#/password', 'lock', 'Change Password', 'Use your current password')}
      ${mrow('#/forgot', 'lock', 'Forgot Password', 'Reset it with a code sent to your email')}
    </div>
    <div class="mlist">
      ${mrow('#/share', 'share', 'Share My Profile', 'Let friends find you on IFE CONNECT')}
      ${mrow('#/help', 'help', 'Help &amp; Support', 'Talk to customer care')}
      ${mrow('#/terms', 'file', 'Terms and Conditions', 'How the app works')}
      ${mrow('#/privacy', 'shield', 'Privacy Policy', 'How we handle your data')}
      ${mrow('#/about', 'info', 'About IFE CONNECT', 'Version and tagline')}
    </div>
    <div class="mlist">
      <a class="mrow red" href="#" id="lo"><span class="ic">${ic('out')}</span><div class="grow b">Log Out</div></a>
      ${mrow('#/delete-account', 'trash', 'Delete Account', 'Remove your account and data', 'red')}
    </div></div>`;
  $('#lo').onclick = async (e) => { e.preventDefault(); await sb.auth.signOut(); };
}

// ======================= EDIT PROFILE =======================
export function editProfile(el) {
  const p = S.profile || {};
  el.innerHTML = `<form class="card" id="f" style="max-width:520px;margin:0 auto">
    <div class="row" style="gap:14px;margin-bottom:14px"><span id="pv">${avatar(p.avatar, p.full_name)}</span><label class="btn ghost mini" style="cursor:pointer">Change photo<input id="im" type="file" accept="image/*" hidden></label></div>
    <label class="field"><span>Full name</span><input class="input" id="n" value="${esc(p.full_name || '')}" required></label>
    <label class="field"><span>Phone</span><input class="input" id="ph" type="tel" value="${esc(p.phone || '')}"></label>
    <label class="field"><span>Department</span><select class="input" id="dp"><option value="">Select department</option>${deptOptions(p.dept || '')}</select></label>
    <label class="field"><span>Campus</span><input class="input" id="cp" value="${esc(p.campus || 'Obafemi Awolowo University, Ile-Ife')}"></label>
    <label class="field"><span>Bio</span><textarea class="input" id="bio" maxlength="240" placeholder="What do you do or sell?">${esc(p.bio || '')}</textarea></label>
    <button class="btn full" id="s" type="submit">Save</button></form>`;
  let file = null;
  $('#im').onchange = (e) => { file = e.target.files[0]; if (file) $('#pv').innerHTML = `<img class="av" src="${URL.createObjectURL(file)}" alt="">`; };
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (val('n').length < 2) return toast('Enter your name.', true);
    try {
      busy($('#s'), true);
      const patch = { full_name: val('n'), phone: val('ph'), dept: val('dp') || null, campus: val('cp'), bio: val('bio') };
      if (file) patch.avatar = await uploadImage(file);
      const { error } = await sb.from('profiles').update(patch).eq('id', S.user.id);
      if (error) throw new Error(/column/i.test(error.message) ? 'Run the new SQL (supabase/v3.sql) first.' : error.message);
      S.profile = { ...S.profile, ...patch };
      toast('Saved.'); location.hash = '#/profile';
    } catch (err) { toast(err.message, true); busy($('#s'), false, 'Save'); }
  };
}

// ======================= PASSWORD (with current password) =======================
export function changePassword(el) {
  el.innerHTML = `<form class="card" id="f" style="max-width:480px;margin:0 auto"><h3>Change password</h3>
    <p class="sm mute" style="margin:6px 0 14px">Enter your current password, then a new one.</p>
    <label class="field"><span>Current password</span><input class="input" id="c" type="password" autocomplete="current-password"></label>
    <label class="field"><span>New password</span><input class="input" id="n" type="password" autocomplete="new-password"></label>
    <label class="field"><span>Confirm new password</span><input class="input" id="n2" type="password" autocomplete="new-password"></label>
    <button class="btn full" id="s" type="submit">Save password</button>
    <p class="sm" style="text-align:center;margin-top:14px"><a href="#/forgot">Forgot your current password?</a></p></form>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const c = $('#c').value, n = $('#n').value;
    if (!c) return toast('Enter your current password.', true);
    if (n.length < 6) return toast('New password needs 6+ characters.', true);
    if (n !== $('#n2').value) return toast('The new passwords do not match.', true);
    try {
      busy($('#s'), true);
      const { error: e1 } = await sb.auth.signInWithPassword({ email: S.user.email, password: c });
      if (e1) throw new Error('Current password is wrong.');
      const { error } = await sb.auth.updateUser({ password: n });
      if (error) throw error;
      toast('Password changed.'); location.hash = '#/profile';
    } catch (err) { toast(err.message, true); busy($('#s'), false, 'Save password'); }
  };
}

// ======================= APPEARANCE + NOTIFICATIONS =======================
export function appearance(el) {
  const th = localStorage.getItem('ife_theme') || 'system';
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto"><h3>Appearance</h3><p class="sm mute" style="margin:6px 0 12px">Pick how IFE CONNECT looks.</p>
    <div class="chips" id="th">${['light', 'dark', 'system'].map((t) => `<button class="chip ${t === th ? 'on' : ''}" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>`;
  $$('#th .chip').forEach((b) => (b.onclick = () => { localStorage.setItem('ife_theme', b.dataset.t); applyTheme(); $$('#th .chip').forEach((x) => x.classList.toggle('on', x === b)); }));
}

export function notifSettings(el) {
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto"><div class="row between"><div><div class="b">Alert badges</div><div class="sm mute">Red dots on the bell and Messages</div></div><input type="checkbox" class="tg" id="bd" ${localStorage.getItem('ife_badges') !== '0' ? 'checked' : ''}></div>
    <button class="btn ghost full" id="rd" style="margin-top:16px">Mark all alerts as read</button></div>`;
  $('#bd').onchange = (e) => { localStorage.setItem('ife_badges', e.target.checked ? '1' : '0'); $('#dot')?.classList.toggle('hide', !e.target.checked || !S.unread); if (!e.target.checked) $('#mdot')?.classList.add('hide'); toast('Saved.'); };
  $('#rd').onclick = async () => { await sb.from('notifications').update({ read: true }).eq('user_id', S.user.id).eq('read', false); S.unread = 0; $('#dot')?.classList.add('hide'); toast('Done.'); };
}

// ======================= SHARE PROFILE =======================
export async function share(el) {
  const url = link(S.user.id), p = S.profile || {};
  const { data: pr } = await sb.rpc('public_profile', { uid: S.user.id });
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto;text-align:center">${avatar(p.avatar, p.full_name, 'big')}<h3 style="margin-top:10px">${esc(p.full_name || 'Student')}</h3><div style="margin:4px 0">${stars(pr?.rating, pr?.reviews)}</div>
    <p class="sm mute">Anyone with this link can open your profile, see your posts and reviews, and message you.</p>
    <div class="input sm" style="margin:14px 0;word-break:break-all;text-align:left">${esc(url)}</div>
    <div class="stack"><button class="btn full" id="sh">${ic('share')} Share</button><button class="btn ghost full" id="cp">${ic('copy')} Copy link</button>
    <a class="btn ghost full" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Find me on IFE CONNECT: ' + url)}">WhatsApp</a></div></div>`;
  $('#sh').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'IFE CONNECT', text: `${p.full_name || 'My'} profile on IFE CONNECT`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied.'); } } catch (_) {} };
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch (_) { toast('Copy failed. Hold the link to copy.', true); } };
}

// ======================= HELP / ABOUT / DELETE =======================
export function help(el) {
  const wa = intl(SUPPORT.phone);
  el.innerHTML = `<div class="stack" style="max-width:520px;margin:0 auto"><div class="card"><h3>Customer care</h3><p class="sm mute" style="margin:6px 0 14px">We reply every day, 8am to 8pm.</p>
    <a class="btn full" href="tel:${esc(SUPPORT.phone)}">${ic('phone')} Call ${esc(SUPPORT.phone)}</a>
    <a class="btn ghost full" style="margin-top:10px" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent('Hello IFE CONNECT support')}">${ic('chat')} WhatsApp us</a>
    ${SUPPORT.email ? `<a class="btn ghost full" style="margin-top:10px" href="mailto:${esc(SUPPORT.email)}">Email us</a>` : ''}</div>
    <div class="card"><h3 style="margin-bottom:8px">Quick answers</h3>
      <p class="sm"><b>I paid but nothing happened.</b><br><span class="mute">Open Me, then Transactions, tap the payment and use Check again.</span></p>
      <p class="sm" style="margin-top:10px"><b>My post is not showing.</b><br><span class="mute">Posts go live only after you pay. Unpaid ones wait as drafts in My posts.</span></p>
      <p class="sm" style="margin-top:10px"><b>I forgot my password.</b><br><span class="mute">Open Me, then Forgot Password.</span></p></div></div>`;
}

export function about(el) {
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto;text-align:center"><img src="assets/logo.png" alt="" width="72" height="72" style="margin:0 auto 10px;border-radius:20px"><h3>IFE CONNECT</h3><p class="mute sm">One Campus. Multiple Solutions.</p>
    <p class="sm" style="margin-top:14px">Rides, hostels, study materials, campus market, hostel faults and safety reports for students in Ile-Ife. Payments by Novac.</p><p class="sm mute" style="margin-top:14px">Version 1.0 · © 2026</p></div>`;
}

export function deleteAccount(el) {
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto"><h3 style="color:var(--rose)">Delete account</h3>
    <p class="sm mute" style="margin:6px 0 14px">This removes your account, posts and messages for good. It cannot be undone. Type <b>DELETE</b> to confirm.</p>
    <input class="input" id="cf" placeholder="DELETE" autocomplete="off" style="margin-bottom:12px"><button class="btn danger full" id="go">Delete my account</button></div>`;
  $('#go').onclick = async () => {
    if (val('cf') !== 'DELETE') return toast('Type DELETE to confirm.', true);
    try { busy($('#go'), true); const { error } = await sb.rpc('delete_my_account'); if (error) throw error; await sb.auth.signOut(); }
    catch (e) { busy($('#go'), false, 'Delete my account'); toast(e.message, true); }
  };
}

// ======================= PUBLIC PROFILE + REVIEWS =======================
export async function userPage(el, [id]) {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) return (el.innerHTML = empty('Profile not found.'));
  const [pub, ls, hs, rv] = await Promise.all([
    sb.rpc('public_profile', { uid: id }),
    sb.from('listings').select('id,title,price,image').eq('seller_id', id).eq('active', true).order('created_at', { ascending: false }).limit(12),
    sb.from('items').select('id,title,price,image').eq('owner_id', id).eq('kind', 'stay').eq('active', true).order('created_at', { ascending: false }).limit(12),
    sb.from('reviews').select('*').eq('seller_id', id).order('created_at', { ascending: false }).limit(50),
  ]);
  const p = pub.data;
  if (!p) return (el.innerHTML = empty('Profile not found.'));
  const mine = id === S.user.id, reviews = rv.data || [], my = reviews.find((r) => r.reviewer_id === S.user.id);
  const card = (x, href, def) => `<a class="pcard" href="${href}${x.id}"><img src="${esc(x.image || def)}" alt="" loading="lazy"><div class="pb"><div class="b">${esc(x.title)}</div><span class="price">${naira(x.price)}</span></div></a>`;
  const posts = [...(ls.data || []).map((x) => card(x, '#/market/', 'assets/market.jpg')), ...(hs.data || []).map((x) => card(x, '#/stay/', 'assets/stay.jpg'))];
  let pick = my?.rating || 0;
  el.innerHTML = `<div class="stack" style="max-width:720px;margin:0 auto">
    <div class="card" style="text-align:center">${avatar(p.avatar, p.full_name, 'big')}<h3 style="font-size:20px;margin-top:10px">${esc(p.full_name || 'Student')}</h3>
      <div style="margin:4px 0">${stars(p.rating, p.reviews)}</div>
      <div class="sm mute">${esc([p.dept, p.campus].filter(Boolean).join(' · ') || 'IFE CONNECT member')}</div>
      ${p.bio ? `<p class="sm" style="margin-top:10px">${esc(p.bio)}</p>` : ''}
      <div class="sm mute" style="margin-top:8px">${p.posts || 0} live posts · Joined ${new Date(p.created_at).toLocaleDateString('en-NG', { month: 'short', year: 'numeric' })}</div>
      ${mine ? '<a class="btn ghost full" style="margin-top:14px" href="#/edit-profile">Edit profile</a>' : `<a class="btn full" style="margin-top:14px" href="#/chat/${id}/${encodeURIComponent('Chat with ' + (p.full_name || 'seller'))}">${ic('chat')} Message</a>`}</div>
    <h3>Posts</h3>${posts.length ? `<div class="grid">${posts.join('')}</div>` : empty('No live posts.')}
    <h3>Reviews</h3>
    ${mine ? '' : `<form class="card" id="rf"><div class="b">${my ? 'Update your review' : 'Rate this seller'}</div>
      <div class="row" id="st" style="gap:4px;margin:8px 0">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="starb ${n <= pick ? 'on' : ''}" data-n="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
      <textarea class="input" id="cm2" maxlength="300" placeholder="How was it? (optional)">${esc(my?.comment || '')}</textarea>
      <button class="btn full" id="rs" type="submit" style="margin-top:10px">${my ? 'Update review' : 'Submit review'}</button></form>`}
    <div id="rl">${reviews.length ? reviews.map((r) => `<div class="card"><div class="row between"><b>${esc(r.reviewer_name || 'Student')}</b><span class="stars">${'★'.repeat(r.rating)}<span style="opacity:.25">${'★'.repeat(5 - r.rating)}</span></span></div>${r.comment ? `<p class="sm" style="margin-top:6px">${esc(r.comment)}</p>` : ''}<div class="sm mute" style="margin-top:6px">${fdate(r.created_at)}</div></div>`).join('') : empty('No reviews yet.')}</div></div>`;
  if (mine) return;
  $$('#st .starb').forEach((b) => (b.onclick = () => { pick = +b.dataset.n; $$('#st .starb').forEach((x) => x.classList.toggle('on', +x.dataset.n <= pick)); }));
  $('#rf').onsubmit = async (e) => {
    e.preventDefault();
    if (!pick) return toast('Tap a star rating first.', true);
    try {
      busy($('#rs'), true);
      const { error } = await sb.from('reviews').upsert({ seller_id: id, reviewer_id: S.user.id, reviewer_name: S.profile?.full_name || 'Student', rating: pick, comment: val('cm2') }, { onConflict: 'seller_id,reviewer_id' });
      if (error) throw new Error(/relation|reviews/i.test(error.message) ? 'Run the new SQL (supabase/v3.sql) first.' : error.message);
      toast('Thanks for your review.'); userPage(el, [id]);
    } catch (err) { toast(err.message, true); busy($('#rs'), false, my ? 'Update review' : 'Submit review'); }
  };
}
