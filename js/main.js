import { sb, S, $, $$, ic, loading, isAdmin, toast, footer, badgesOn } from './core.js?v=6';
import { onboarding, authScreen, newPasswordScreen } from './auth.js';
import * as P from './pages.js';
import { admin } from './admin.js';
import * as M from './me.js';
import { quizHome, quizRun } from './quiz.js';

// name -> { title, page, detail page, active tab, back target }
const R = {
  home: { t: 'brand', f: P.home, tab: 'home', foot: 1 },
  services: { t: 'Services', f: P.services, tab: 'services', foot: 1 },
  move: { t: 'Ife Move', f: P.move, tab: 'services', back: '#/services' },
  stay: { t: 'Ife Stay', f: P.stay, d: P.stayDetail, tab: 'services', back: '#/services', foot: 1 },
  'stay-new': { t: 'Landlord dashboard', f: (el) => P.host(el, ['post']), tab: 'services', back: '#/stay' },
  host: { t: 'Landlord dashboard', f: P.host, tab: 'services', back: '#/stay' },
  learn: { t: 'Ife Learn', f: P.learn, d: P.learnDetail, tab: 'services', back: '#/services', foot: 1, act: ['#/quiz', 'Generate'] },
  quiz: { t: 'Generate questions', f: quizHome, d: quizRun, tab: 'services', back: '#/learn' },
  market: { t: 'Ife Market', f: P.market, d: P.marketItem, tab: 'services', back: '#/services', foot: 1 },
  sell: { t: 'Seller dashboard', f: P.sell, tab: 'services', back: '#/market' },
  care: { t: 'Ife Care', f: P.care, tab: 'services', back: '#/services' },
  safe: { t: 'Ife Safe', f: P.safe, tab: 'services', back: '#/services' },
  activity: { t: 'Activity', f: P.activity, tab: 'activity' },
  receipt: { t: 'Receipt', f: P.receipt, tab: 'activity', back: '#/activity/payments' },
  notifications: { t: 'Alerts', f: P.notifs, tab: 'profile', back: '#/home' },
  profile: { t: 'Me', f: M.me, tab: 'profile' },
  inbox: { t: 'Messages', f: P.inbox, tab: 'inbox' },
  chat: { t: 'Chat', f: P.chat, tab: 'inbox', back: '#/inbox', full: 1 },
  password: { t: 'Change password', f: M.changePassword, tab: 'profile', back: '#/profile' },
  forgot: { t: 'Forgot password', f: P.password, tab: 'profile', back: '#/profile' },
  'edit-profile': { t: 'Edit profile', f: M.editProfile, tab: 'profile', back: '#/profile' },
  appearance: { t: 'Appearance', f: M.appearance, tab: 'profile', back: '#/profile' },
  'notif-settings': { t: 'Notifications', f: M.notifSettings, tab: 'profile', back: '#/profile' },
  share: { t: 'Share my profile', f: M.share, tab: 'profile', back: '#/profile' },
  help: { t: 'Help & Support', f: M.help, tab: 'profile', back: '#/profile' },
  about: { t: 'About', f: M.about, tab: 'profile', back: '#/profile' },
  'delete-account': { t: 'Delete account', f: M.deleteAccount, tab: 'profile', back: '#/profile' },
  u: { t: 'Profile', f: M.userPage, tab: 'profile', back: '#/home' },
  terms: { t: 'Terms', f: P.terms, tab: 'profile', back: '#/profile', foot: 1 },
  privacy: { t: 'Privacy', f: P.privacy, tab: 'profile', back: '#/profile', foot: 1 },
  admin: { t: 'Admin', f: admin, tab: 'profile', back: '#/profile' },
};

const NAV = [['home', 'Home', 'home'], ['services', 'Services', 'grid'], ['inbox', 'Messages', 'chat'], ['activity', 'Activity', 'activity'], ['profile', 'Me', 'user']];
let booted = false;

function shell() {
  const side = [...NAV, ['notifications', 'Alerts', 'bell'], ...(isAdmin() ? [['admin', 'Admin', 'lock']] : [])];
  $('#root').innerHTML = `<div class="app">
    <aside class="side"><div class="brand"><img src="assets/logo.png" alt="">IFE CONNECT</div>
      ${side.map(([k, n, i]) => `<a href="#/${k}" data-nav="${k}">${ic(i)}${n}</a>`).join('')}<div class="sp"></div></aside>
    <div class="main"><header class="top"><div class="top-in">
      <a class="round hide" id="bk" href="#/home" aria-label="Back">${ic('back')}</a>
      <div class="brand" id="br"><img src="assets/logo.png" alt="">IFE CONNECT</div>
      <h1 id="ti"></h1>
      <a class="btn mini hide" id="ac" href="#/home"></a>
      <a class="round" href="#/notifications" aria-label="Alerts">${ic('bell')}<i class="dot hide" id="dot"></i></a>
    </div></header><main class="view" id="view"></main></div>
    <nav class="tabbar"><div class="tabbar-in">${NAV.map(([k, n, i]) => `<a href="#/${k}" data-tab="${k}">${ic(i)}<span>${n}</span>${k === 'inbox' ? '<i class="tdot hide" id="mdot"></i>' : ''}</a>`).join('')}</div></nav>
  </div>`;
}

async function route() {
  if (!S.user) return;
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const name = R[parts[0]] ? parts[0] : 'home';
  const args = parts.slice(1);
  const r = R[name];
  const view = $('#view');
  if (!view) return;
  if (S.ch) { sb.removeChannel(S.ch); S.ch = null; }
  const fn = args.length && r.d ? r.d : r.f;
  const isTab = !r.back || (name === 'activity');
  const brand = r.t === 'brand';
  $('#ti').textContent = brand ? '' : (args.length && r.d ? r.t : r.t);
  $('#ti').classList.toggle('hide', brand);
  $('#br').classList.toggle('hide', !brand);
  $('#br').style.flex = '1';
  const ac = $('#ac');
  ac.classList.toggle('hide', !r.act || !!args.length);
  if (r.act) { ac.href = r.act[0]; ac.innerHTML = ic('spark') + r.act[1]; }
  const bk = $('#bk');
  bk.classList.toggle('hide', !r.back);
  bk.onclick = (e) => { e.preventDefault(); if (args.length && r.d) location.hash = '#/' + name; else location.hash = r.back || '#/home'; };
  $$('[data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === r.tab));
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === name || (a.dataset.nav === 'services' && r.tab === 'services')));
  view.innerHTML = loading();
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  document.body.classList.toggle('fullchat', !!r.full);
  window.scrollTo(0, 0);
  try { await fn(view, args); } catch (e) { console.error(e); view.innerHTML = `<div class="empty">${String(e.message || 'Something went wrong.')}</div>`; }
  if (r.foot && !(args.length && r.d)) view.insertAdjacentHTML('beforeend', footer());
  refreshUnread();
}

async function refreshUnread() {
  if (!S.user) return;
  const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', S.user.id).eq('read', false);
  S.unread = count || 0;
  const on = badgesOn();
  $('#dot')?.classList.toggle('hide', !S.unread || !on);
  const m = await sb.from('messages').select('id', { count: 'exact', head: true }).eq('receiver_id', S.user.id).eq('read', false);
  $('#mdot')?.classList.toggle('hide', !m.count || !on);
}
document.addEventListener('ife-unread', () => $('#dot')?.classList.add('hide'));

async function loadProfile(user) {
  let { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!data) {
    const ins = await sb.from('profiles').insert({ id: user.id, full_name: user.user_metadata?.full_name || 'Student' }).select().maybeSingle();
    data = ins.data || { id: user.id, full_name: user.user_metadata?.full_name || 'Student', role: 'student' };
  }
  return data;
}

async function enter(user) {
  S.user = user;
  S.profile = await loadProfile(user);
  shell();
  const pend = localStorage.getItem('ife_pending');
  if (pend) {
    localStorage.removeItem('ife_pending');
    history.replaceState(null, '', location.pathname);
    location.hash = '#/receipt/' + pend;
  } else if (sessionStorage.getItem('ife_next')) {
    history.replaceState(null, '', location.pathname);
    location.hash = sessionStorage.getItem('ife_next');
    sessionStorage.removeItem('ife_next');
  } else if (!location.hash || /access_token|type=/.test(location.hash)) location.hash = '#/home';
  booted = true;
  route();
}

function loggedOut() {
  S.user = null; S.profile = null; booted = false;
  if (/^#\/u\//.test(location.hash)) sessionStorage.setItem('ife_next', location.hash);
  history.replaceState(null, '', location.pathname);
  if (!localStorage.getItem('ife_ob')) onboarding(() => authScreen('register'));
  else authScreen('login');
}

window.addEventListener('hashchange', () => { if (booted) route(); });

(async function start() {
  setTimeout(() => { const s = $('#splash'); if (s) { s.classList.add('out'); setTimeout(() => s.remove(), 600); } }, 1300);
  sb.auth.onAuthStateChange((ev, session) => {
    setTimeout(() => {
      if (ev === 'PASSWORD_RECOVERY') return newPasswordScreen(() => enter(session.user));
      if (ev === 'SIGNED_OUT') return loggedOut();
      if (ev === 'SIGNED_IN' && session?.user && S.user?.id !== session.user.id) enter(session.user);
    }, 0);
  });
  const { data: { session } } = await sb.auth.getSession();
  if (session?.user) { if (!S.user) await enter(session.user); }
  else if (!/type=recovery/.test(location.hash)) loggedOut();
})();
