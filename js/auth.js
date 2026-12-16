import { sb, $, esc, toast, busy, callOtp } from './core.js?v=6';

const SLIDES = [
  { img: 'assets/ob1.jpg', t: 'Get Around<br>Campus', d: 'Order a campus ride and find your hostel in Ile-Ife, fast and easy.' },
  { img: 'assets/ob2.jpg', t: 'Learn<br>Smarter', d: 'Unlock past questions by department and turn your notes into practice questions.' },
  { img: 'assets/ob3.jpg', t: 'Buy, Sell and<br>Stay Safe', d: 'Shop on campus, report faults and send safety alerts, all in one app.' },
];

export function onboarding(done) {
  let i = 0;
  const root = $('#root');
  root.innerHTML = `<div class="center obwrap"><div class="obx">
    <button class="obskip" id="os">Skip</button>
    <div class="obpic">${SLIDES.map((s, k) => `<img src="${s.img}" alt="" class="${k === 0 ? 'on' : ''}">`).join('')}</div>
    <div class="obbody"><h1 id="ot"></h1><p id="od"></p>
      <div class="dots">${SLIDES.map((_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn full" id="on">Next</button></div></div></div>`;
  const show = () => {
    $('#ot').innerHTML = SLIDES[i].t; $('#od').textContent = SLIDES[i].d;
    root.querySelectorAll('.obpic img').forEach((m, k) => m.classList.toggle('on', k === i));
    root.querySelectorAll('.dots i').forEach((m, k) => m.classList.toggle('on', k === i));
    $('#on').textContent = i === SLIDES.length - 1 ? 'Get Started' : 'Next →';
    $('#os').style.visibility = i === SLIDES.length - 1 ? 'hidden' : 'visible';
  };
  const fin = () => { localStorage.setItem('ife_ob', '1'); done(); };
  $('#on').onclick = () => (i < SLIDES.length - 1 ? (i++, show()) : fin());
  $('#os').onclick = fin;
  show();
}

export function authScreen(mode = 'login') {
  const root = $('#root');
  const reg = mode === 'register';
  const forgot = mode === 'forgot';
  root.innerHTML = `<div class="center photo"><form class="authbox" id="af" novalidate>
    <img class="logo" src="assets/logo.png" alt="IFE CONNECT">
    <h1 style="text-align:center;font-size:23px">${forgot ? 'Reset password' : reg ? 'Create account' : 'Welcome back'}</h1>
    <p class="mute" style="text-align:center;margin:4px 0 18px">One Campus. Multiple Solutions.</p>
    ${reg ? '<label class="field"><span>Full name</span><input class="input" id="fn" autocomplete="name" required></label>' : ''}
    <label class="field"><span>Email</span><input class="input" id="em" type="email" autocomplete="email" required></label>
    ${forgot ? '' : '<label class="field"><span>Password</span><input class="input" id="pw" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" required></label>'}
    <button class="btn full" id="sub" type="submit">${forgot ? 'Send code' : reg ? 'Sign up' : 'Log in'}</button>
    <div style="text-align:center;margin-top:16px" class="sm">
      ${forgot ? '<a href="#" id="l1">Back to log in</a>' : reg ? 'Have an account? <a href="#" id="l1">Log in</a>' : '<a href="#" id="l2">Forgot password?</a> · <a href="#" id="l1">Create account</a>'}
    </div></form></div>`;
  const go = (m) => (e) => { e.preventDefault(); authScreen(m); };
  $('#l1').onclick = go(reg || forgot ? 'login' : 'register');
  if ($('#l2')) $('#l2').onclick = go('forgot');

  $('#af').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#sub');
    const email = $('#em').value.trim();
    const pw = $('#pw')?.value || '';
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email.', true);
    try {
      busy(btn, true);
      if (forgot) {
        await callOtp({ action: 'send', purpose: 'reset', email });
        return otpScreen({ purpose: 'reset', email, needPw: true, done: () => { toast('Password changed. Log in.'); authScreen('login'); } });
      }
      if (pw.length < 6) throw new Error('Password needs 6+ characters.');
      if (reg) {
        const name = $('#fn').value.trim();
        if (name.length < 2) throw new Error('Enter your full name.');
        await callOtp({ action: 'send', purpose: 'signup', email, name });
        return otpScreen({ purpose: 'signup', email, name, password: pw, done: async () => {
          const { error } = await sb.auth.signInWithPassword({ email, password: pw });
          if (error) { toast('Account created. Log in.'); authScreen('login'); }
        } });
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
      }
    } catch (err) {
      const m = String(err.message || err);
      toast(/Email not confirmed/i.test(m) ? 'Verify your email first.' : /Invalid login/i.test(m) ? 'Wrong email or password.' : m, true);
    } finally { busy($('#sub'), false); }
  };
}

export function newPasswordScreen(done) {
  $('#root').innerHTML = `<div class="center"><form class="authbox" id="nf">
    <img class="logo" src="assets/logo.png" alt="">
    <h1 style="text-align:center;font-size:22px;margin-bottom:16px">New password</h1>
    <label class="field"><span>Password</span><input class="input" id="np" type="password" autocomplete="new-password"></label>
    <button class="btn full" id="ns" type="submit">Save</button></form></div>`;
  $('#nf').onsubmit = async (e) => {
    e.preventDefault();
    const v = $('#np').value;
    if (v.length < 6) return toast('Password needs 6+ characters.', true);
    busy($('#ns'), true);
    const { error } = await sb.auth.updateUser({ password: v });
    busy($('#ns'), false);
    if (error) return toast(error.message, true);
    toast('Password saved.'); done();
  };
}

export function otpForm(box, { purpose, email, name, password, needPw, done, back }) {
  box.innerHTML = `<h1 style="text-align:center;font-size:22px">Enter your code</h1>
    <p class="mute sm" style="text-align:center;margin:6px 0 16px">We sent a 6-digit code to <b>${esc(email)}</b>. It expires in 10 minutes.</p>
    <label class="field"><span>Code</span><input class="input" id="oc" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="letter-spacing:8px;text-align:center;font-size:22px"></label>
    ${needPw ? '<label class="field"><span>New password</span><input class="input" id="op" type="password" autocomplete="new-password"></label>' : ''}
    <button class="btn full" id="ov" type="button">Verify</button>
    <div class="sm" style="text-align:center;margin-top:14px"><a href="#" id="or">Resend code</a>${back ? ' · <a href="#" id="ob">Back</a>' : ''}</div>`;
  $('#ov').onclick = async () => {
    const code = $('#oc').value.trim(), pw = needPw ? $('#op').value : password;
    if (!/^\d{6}$/.test(code)) return toast('Enter the 6-digit code.', true);
    if (needPw && pw.length < 6) return toast('Password needs 6+ characters.', true);
    try { busy($('#ov'), true); await callOtp({ action: 'verify', purpose, email, name, code, password: pw }); await done(); }
    catch (e) { toast(e.message, true); } finally { busy($('#ov'), false, 'Verify'); }
  };
  $('#or').onclick = async (e) => { e.preventDefault(); try { await callOtp({ action: 'send', purpose, email, name }); toast('Code sent.'); } catch (x) { toast(x.message, true); } };
  if (back) $('#ob').onclick = (e) => { e.preventDefault(); back(); };
}

export function otpScreen(o) {
  $('#root').innerHTML = '<div class="center photo"><div class="authbox" id="ox"></div></div>';
  otpForm($('#ox'), { ...o, back: () => authScreen(o.purpose === 'signup' ? 'register' : 'forgot') });
}
