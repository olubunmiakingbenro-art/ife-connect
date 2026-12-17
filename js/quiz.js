import { sb, S, $, $$, esc, fdate, ic, toast, busy, loading, empty, startPay } from './core.js?v=10';

const PRICE = 100;
const COUNTS = { objective: [10, 20, 30, 40], theory: [3, 5, 8, 10] };

// turns maths code such as $\frac{a}{2}$ into plain text
const plain = (t) => String(t ?? '').replace(/\\[dt]?frac\{((?:[^{}]|\{[^{}]*\})*)\}\{((?:[^{}]|\{[^{}]*\})*)\}/g, '($1) / ($2)')
  .replace(/\\(times|cdot)\b/g, '×').replace(/\\Delta\b/g, 'Δ').replace(/\\int\b/g, '∫').replace(/\\sum\b/g, 'Σ').replace(/\\(leq|le)\b/g, '≤').replace(/\\(geq|ge)\b/g, '≥')
  .replace(/\^\{?2\}?/g, '²').replace(/\\[()\[\]]|\$/g, '').replace(/\\(text|mathrm|left|right)\b/g, '').replace(/\\/g, '').replace(/[{}]/g, '');

async function callQuiz(body) {
  const { data, error } = await sb.functions.invoke('quiz', { body });
  if (error) { let m = 'Something went wrong.'; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}

// ---------- start page: upload PDF, choose type + number, pay ----------
export async function quizHome(el) {
  el.innerHTML = loading();
  const { data: sets } = await sb.from('quiz_sets').select('id,payment_ref,title,qtype,count,status,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(20);
  let type = 'objective';
  const countOpts = () => COUNTS[type].map((n, i) => `<option ${i === 1 ? 'selected' : ''}>${n}</option>`).join('');
  el.innerHTML = `<div class="stack" style="max-width:560px;margin:0 auto"><form class="card" id="f"><h3>Make questions from your notes</h3>
    <p class="sm mute" style="margin:6px 0 14px">Upload a PDF. We write OAU-style exam questions from it. ${'₦' + PRICE} per PDF, paid with Novac.</p>
    <label class="field"><span>PDF (max 10MB)</span><input class="input" id="fl" type="file" accept="application/pdf"></label>
    <div class="field"><span>Question type</span><div class="chips" id="ty"><button type="button" class="chip on" data-t="objective">Objective</button><button type="button" class="chip" data-t="theory">Theory</button></div></div>
    <label class="field"><span>Number of questions</span><select class="input" id="n">${countOpts()}</select></label>
    <button class="btn full" id="s" type="submit">Pay ₦${PRICE} &amp; generate</button><p class="sm mute" style="text-align:center;margin-top:10px">Powered by Novac</p></form>
    ${sets?.length ? `<h3>My question sets</h3>${sets.map((x) => `<a class="item" href="#/quiz/${esc(x.payment_ref)}"><span class="ic">${ic('spark')}</span><div class="grow"><div class="b">${esc(x.title || 'Question set')}</div><div class="sm mute">${esc(x.qtype)} · ${x.count} questions · ${fdate(x.created_at)}</div></div><span class="badge ${x.status === 'ready' ? 'ok' : 'warn'}">${x.status === 'ready' ? 'Ready' : 'Open'}</span></a>`).join('')}` : ''}</div>`;
  $$('#ty .chip').forEach((b) => (b.onclick = () => { type = b.dataset.t; $$('#ty .chip').forEach((x) => x.classList.toggle('on', x === b)); $('#n').innerHTML = countOpts(); }));
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const f = $('#fl').files[0];
    if (!f) return toast('Pick a PDF first.', true);
    if (f.type !== 'application/pdf') return toast('Only PDF files.', true);
    if (f.size > 10 * 1024 * 1024) return toast('PDF is too big. Max 10MB.', true);
    try {
      busy($('#s'), true);
      const path = `${S.user.id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`;
      let buf;
      try { buf = await f.arrayBuffer(); } catch (_) { throw new Error('Could not read that file. Pick it again, or copy it to your Downloads folder first.'); }
      let up;
      try { up = await sb.storage.from('quizpdf').upload(path, new Blob([buf], { type: 'application/pdf' }), { contentType: 'application/pdf' }); }
      catch (_) { throw new Error('No internet or the upload was blocked. Check your network and try again.'); }
      if (up.error) throw new Error(/bucket|not found/i.test(up.error.message) ? 'Run the new SQL (supabase/v3.sql) first.' : 'Upload failed: ' + up.error.message);
      await startPay({ quiz: { path, qtype: type, count: parseInt($('#n').value), name: f.name.replace(/\.pdf$/i, '').slice(0, 80) } });
    } catch (err) { toast(err.message, true); busy($('#s'), false, `Pay ₦${PRICE} & generate`); }
  };
}

// ---------- result page: generate (once, after payment) and show ----------
export async function quizRun(el, [ref]) {
  el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto;text-align:center"><div class="spin dark" style="margin:6px auto 14px"></div><div class="b">Writing your questions…</div><p class="sm mute" style="margin-top:6px">This can take up to a minute. Please keep this page open.</p></div>`;
  let set;
  try { set = (await callQuiz({ reference: ref })).set; }
  catch (e) {
    el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto;text-align:center"><div class="b">${esc(e.message)}</div><p class="sm mute" style="margin:8px 0 14px">Your payment is safe. Tap retry and you will not pay again.</p><button class="btn full" id="rt">Retry</button></div>`;
    $('#rt').onclick = () => quizRun(el, [ref]);
    return;
  }
  if (!set || set.status !== 'ready') {
    el.innerHTML = `<div class="card" style="max-width:480px;margin:0 auto;text-align:center"><div class="b">Still working on it.</div><button class="btn full" id="rt" style="margin-top:14px">Check again</button></div>`;
    $('#rt').onclick = () => quizRun(el, [ref]);
    return;
  }
  const qs = set.questions || [];
  const obj = set.qtype === 'objective';
  let score = 0, done = 0;
  el.innerHTML = `<div class="stack" style="max-width:640px;margin:0 auto"><div class="card"><div class="b">${esc(set.title || 'Question set')}</div><div class="sm mute">${esc(set.qtype)} · ${qs.length} questions</div>${obj ? '<div class="b" id="sc" style="margin-top:8px;color:var(--indigo)">Score: 0 / 0</div>' : ''}</div>
    ${qs.map((q, i) => `<div class="card" data-i="${i}"><div class="b">${i + 1}. ${esc(plain(q.q))}</div>${obj
      ? `${(q.options || []).map((o, k) => `<button class="opt" data-k="${k}">${'ABCD'[k]}. ${esc(plain(o))}</button>`).join('')}<div class="sm hide" style="margin-top:10px"></div>`
      : `${q.marks ? `<div class="sm mute">${esc(q.marks)} marks</div>` : ''}<button class="btn ghost mini" data-g style="margin-top:10px">Show marking guide</button><div class="sm hide" style="margin-top:10px;white-space:pre-wrap">${esc(plain(q.guide))}</div>`}</div>`).join('')}
    <a class="btn ghost full" href="#/quiz">Make another</a></div>`;
  if (obj) {
    $$('.card[data-i]').forEach((c) => {
      const q = qs[+c.dataset.i];
      $$('.opt', c).forEach((b) => (b.onclick = () => {
        if (c.dataset.done) return;
        c.dataset.done = 1; done++;
        const k = +b.dataset.k, ok = k === q.answer;
        if (ok) score++;
        $$('.opt', c).forEach((x) => { x.disabled = true; if (+x.dataset.k === q.answer) x.classList.add('good'); });
        if (!ok) b.classList.add('bad');
        const ex = $('.sm.hide', c); ex.classList.remove('hide'); ex.innerHTML = `<div class="b">${ok ? 'Correct' : 'Wrong'}. Answer: ${'ABCD'[q.answer]}. ${esc(plain(q.options?.[q.answer]))}</div><div style="margin-top:4px">${esc(plain(q.explanation))}</div>`;
        $('#sc').textContent = `Score: ${score} / ${done}`;
      }));
    });
  } else {
    $$('[data-g]').forEach((b) => (b.onclick = () => { const g = b.nextElementSibling; g.classList.toggle('hide'); b.textContent = g.classList.contains('hide') ? 'Show marking guide' : 'Hide marking guide'; }));
  }
}
