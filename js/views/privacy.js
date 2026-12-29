/* 개인정보: ① 개인정보 요청함(회원이 앱의 계정과 동기화 › 개인정보 요청에서 보낸 것과 운영자가 이메일로 받아 적은 것) ② 약관 동의(판마다 동의한 계정 수, 새 판 올리기, 계정 하나의 동의 기록 찾기).
   서버는 pray-for supabase/061_privacy_care.sql. 요청 글·이메일은 운영자가 읽으라고 받은 것이라 가리지 않지만 화면 메모리에서만 쓰고
   복사·저장 기능을 두지 않으며 저장소·콘솔·주소에 남기지 않는다. 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const KINDS = ['열람', '정정', '삭제', '처리 정지', '동의 철회', '기타'];
  const STATUS = ['새로', '처리 중', '끝남'];
  const APP = { koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오', email: '이메일로 받음' };
  const PROV = { kakao: '카카오', google: '구글', apple: 'Apple' };

  const md = v => { const d = new Date(v); return isNaN(d) ? '-' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
  const mdt = v => { const d = new Date(v); return isNaN(d) ? '-' : md(v) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ymdKo = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? m[1] + '년 ' + Number(m[2]) + '월 ' + Number(m[3]) + '일' : '-'; };
  const dayNum = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; };
  function todayStr() { const d = new Date(Date.now() + 9 * 36e5); return d.toISOString().slice(0, 10); }   // 한국 날짜
  // 기한까지 남은 날. 서버가 준 오늘(한국 날짜)을 기준으로 센다
  function dueTag(it, today) {
    if (it.status === '끝남') return null;
    const left = dayNum(it.due_on) - dayNum(today || todayStr());
    if (left == null || isNaN(left)) return null;
    const text = left < 0 ? -left + '일 지남' : left === 0 ? '오늘까지' : left + '일 남음';
    return el('span', { class: 'ch-todo' + (left > 2 ? ' warn' : '') }, text);
  }

  // ───── ① 요청함 ─────
  function requests(st, redraw) {
    const d = st.list || { items: [] }, all = d.items || [];
    const open = all.filter(i => i.status !== '끝남'), done = all.filter(i => i.status === '끝남');
    const late = open.filter(i => dayNum(i.due_on) < dayNum(d.today || todayStr())).length;
    const kids = [
      UI.withInfo(el('h2', null, '개인정보 요청'), ['회원이 앱의 계정과 동기화 › 개인정보 요청에서 보낸 것과, 이메일로 받아 여기 적은 요청이에요.',
        '받은 날부터 10일 안에 처리하거나 처리하지 못하는 이유를 알려야 해요(개인정보 보호법). 기한이 2일 남으면 눈에 띄게 보여요.',
        '앱으로 온 요청은 끝낼 때 적은 답이 그 회원의 앱에 보여요. 카카오로 로그인한 회원은 이메일이 없을 수 있어요. 계정을 지워 달라는 요청은 [계정]에서 이메일로 찾아 회원 삭제를 해요.',
        '요청 글에는 이름이 적혀 있을 수 있어서 복사나 저장 기능을 두지 않았어요. 끝난 요청은 3년 뒤 저절로 지워져요.']),
      el('p', { class: 'aa-sum' }, '끝나지 않은 요청 ' + open.length + '건' + (late ? ', 기한 지남 ' + late + '건' : '')),
      el('div', { class: 'aa-acts fb-bar' },
        el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(!!st.addOpen), onclick: () => { st.addOpen = !st.addOpen; redraw(); } }, '요청 적기'),
        done.length ? el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(!!st.showDone), onclick: () => { st.showDone = !st.showDone; redraw(); } }, '끝난 요청 ' + done.length + '건 보기') : null)];
    if (st.addOpen) kids.push(addForm(st, redraw));
    if (!open.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '처리할 요청이 없어요.')));
    else kids.push(el('div', { class: 'aa-grid' }, ...open.map(it => reqCard(it, st, redraw, d.today))));
    if (st.showDone && done.length) kids.push(el('div', { class: 'aa-grid pv-done' }, ...done.map(it => reqCard(it, st, redraw, d.today))));
    return el('section', { class: 'pv-part' }, ...kids);
  }

  function whoLine(it) {
    if (it.app === 'email') return '연락처 ' + String(it.contact || '-');
    if (it.gone) return '탈퇴한 계정';
    const prov = PROV[it.provider] || it.provider || '';
    return (it.email ? String(it.email) : '이메일 없는 계정') + (prov ? ', ' + prov + ' 로그인' : '') + (it.uid ? ', 번호 ' + String(it.uid).slice(0, 6) : '');
  }

  function reqCard(it, st, redraw, today) {
    const editing = st.edit === it.id;
    const head = el('div', { class: 'aa-head' }, el('span', { class: 'own-tag' }, it.kind || '요청'), el('span', { class: 'hint' }, APP[it.app] || it.app || ''),
      dueTag(it, today), it.status === '처리 중' ? el('span', { class: 'ch-todo warn' }, '처리 중') : null,
      el('span', { class: 'hint fb-when' }, md(it.at) + ' 받음'));
    const kids = [head,
      it.text ? el('p', { class: 'fb-text' }, String(it.text)) : el('p', { class: 'hint' }, '적은 내용이 없어요.'),
      el('p', { class: 'hint' }, whoLine(it)),
      el('p', { class: 'hint' }, it.status === '끝남' ? mdt(it.done_at) + '에 끝냄' : '기한 ' + ymdKo(it.due_on))];
    if (!editing) {
      if (it.answer) kids.push(el('div', { class: 'pv-ans' }, el('p', { class: 'hint' }, '요청한 분께 보인 답'), el('p', { class: 'fb-text' }, String(it.answer))));
      if (it.memo) kids.push(el('p', { class: 'hint' }, '메모: ' + String(it.memo)));
      kids.push(el('div', { class: 'aa-acts' }, el('button', { class: 'btn small' + (it.status === '끝남' ? ' ghost' : ''), type: 'button', onclick: () => { st.edit = it.id; redraw(); } }, '수정')));
      return el('div', { class: 'card aa-card' + (it.status === '끝남' ? ' stopped' : '') }, ...kids);
    }
    kids.push(editForm(it, st, redraw));
    return el('div', { class: 'card aa-card' }, ...kids);
  }

  // 상태·답·메모 고치기. 입력하는 동안 다시 그리지 않는다
  function editForm(it, st, redraw) {
    let status = it.status;
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const seg = el('div', { class: 'aa-acts', role: 'group', 'aria-label': '상태' });
    const paintSeg = () => seg.replaceChildren(...STATUS.map(s => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(status === s), onclick: () => { status = s; paintSeg(); } }, s)));
    paintSeg();
    const ans = el('textarea', { class: 'field pv-text', maxlength: '1000', rows: '4', 'aria-label': '요청한 분께 보일 답', placeholder: it.app === 'email' ? '이메일로 답한 내용을 적어 두세요' : '이 글이 요청한 분의 앱에 보여요' });
    ans.value = it.answer || '';
    const memo = el('input', { class: 'field', type: 'text', maxlength: '500', autocomplete: 'off', 'aria-label': '운영자 메모', placeholder: '운영자끼리만 보는 메모' });
    memo.value = it.memo || '';
    const save = el('button', { class: 'btn small', type: 'button' }, '완료');
    save.addEventListener('click', async () => {
      const a = ans.value.trim();
      if (status === '끝남' && !a && it.app !== 'email') { err.textContent = '끝내기 전에 요청한 분께 보일 답을 적어 주세요.'; err.hidden = false; return; }
      save.disabled = true;
      try { st.list = await api.privacyUpdate(it.id, status, a, memo.value.trim()); st.edit = null; toast('바꿨어요.'); if (st.changed) st.changed(); redraw(); }
      catch (e) { save.disabled = false; err.textContent = e.message || '바꾸지 못했어요.'; err.hidden = false; }
    });
    return el('div', { class: 'aa-form' },
      el('label', { class: 'f' }, '상태'), seg,
      el('label', { class: 'f' }, it.app === 'email' ? '보낸 답' : '요청한 분께 보일 답'), ans,
      el('label', { class: 'f' }, '메모'), memo, err,
      el('div', { class: 'actions' }, save, el('button', { class: 'link quiet', type: 'button', onclick: () => { st.edit = null; redraw(); } }, '닫기')));
  }

  // 이메일·전화로 받은 요청 적기
  function addForm(st, redraw) {
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const kind = el('select', { class: 'field', 'aria-label': '요청 종류' }, ...KINDS.map(k => el('option', { value: k }, k)));
    const contact = el('input', { class: 'field', type: 'email', maxlength: '120', autocomplete: 'off', placeholder: '보낸 분의 이메일' });
    const day = el('input', { class: 'field', type: 'date', value: todayStr(), max: todayStr() });
    const text = el('textarea', { class: 'field pv-text', maxlength: '1000', rows: '4', placeholder: '받은 요청 내용' });
    const go = el('button', { class: 'btn small', type: 'button' }, '적기');
    go.addEventListener('click', async () => {
      if (!contact.value.trim()) { err.textContent = '보낸 분의 연락처를 적어 주세요.'; err.hidden = false; return; }
      go.disabled = true;
      try { st.list = await api.privacyAdd(kind.value, contact.value.trim(), text.value.trim(), day.value || null); st.addOpen = false; toast('요청을 적었어요. 기한은 받은 날부터 10일이에요.'); if (st.changed) st.changed(); redraw(); }
      catch (e) { go.disabled = false; err.textContent = e.message || '적지 못했어요.'; err.hidden = false; }
    });
    return el('div', { class: 'card aa-card aa-form' },
      UI.withInfo(el('b', null, '받은 요청 적기'), '이메일이나 전화로 받은 요청도 여기 적어 두면 기한을 함께 챙길 수 있어요. 받은 날을 고르면 기한은 그날부터 10일이에요.'),
      el('label', { class: 'f' }, '종류'), kind, el('label', { class: 'f' }, '연락처'), contact, el('label', { class: 'f' }, '받은 날'), day, el('label', { class: 'f' }, '내용'), text, err,
      el('div', { class: 'actions' }, go, el('button', { class: 'link quiet', type: 'button', onclick: () => { st.addOpen = false; redraw(); } }, '닫기')));
  }

  // ───── ② 약관 동의 ─────
  function terms(st, redraw) {
    const t = st.terms;
    const kids = [UI.withInfo(el('h2', null, '약관 동의'), ['약관·처리방침 판(시행일)마다 동의한 계정 수예요. 합계만 보여요.',
      '약관이나 처리방침을 고치면 koinobia.com의 시행일과 같은 날로 새 판을 올려요. 시행일이 되면 로그인한 회원이 앱을 열 때 다시 동의를 받아요. 바뀐 점에 적은 글이 동의 창에 그대로 보여요.',
      '분쟁이 생기면 아래에서 이메일로 계정을 찾아 언제 어느 판에 동의했는지 봐요.'])];
    if (!t) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.termsErr || '불러오지 못했어요.'))); return el('section', { class: 'pv-part' }, ...kids); }
    const items = t.items || [];
    const cur = items.find(i => i.ver === t.current);
    kids.push(el('p', { class: 'aa-sum' }, (t.current ? '지금 판 ' + ymdKo(t.current) + '. 동의한 계정 ' + (cur ? Number(cur.agreed) || 0 : 0) + '개, 전체 계정 ' + (Number(t.accounts) || 0) + '개' : '아직 판이 없어요.')));
    kids.push(el('div', { class: 'aa-acts fb-bar' }, el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(!!st.verOpen), onclick: () => { st.verOpen = !st.verOpen; redraw(); } }, '새 판 올리기')));
    if (st.verOpen) kids.push(verForm(st, redraw));
    kids.push(el('div', { class: 'aa-grid' }, ...items.map(v => {
      const future = t.today && v.ver > t.today;
      return el('div', { class: 'card aa-card' + (!future && v.ver !== t.current ? ' stopped' : '') },
        el('div', { class: 'aa-head' }, el('b', null, ymdKo(v.ver) + ' 판'), v.ver === t.current ? el('span', { class: 'own-tag' }, '지금') : future ? el('span', { class: 'ch-todo warn' }, '예정') : null),
        v.note ? el('p', { class: 'fb-text' }, String(v.note)) : null,
        el('p', { class: 'hint' }, '동의 ' + (Number(v.agreed) || 0) + '개 (코이데에서 ' + (Number(v.koide) || 0) + ', 디다코에서 ' + (Number(v.didako) || 0) + ', 도키마에서 ' + (Number(v.dokima) || 0) + ', 텔리오에서 ' + (Number(v.telio) || 0) + ')'));
    })));
    kids.push(lookup(st, redraw));
    return el('section', { class: 'pv-part' }, ...kids);
  }

  function verForm(st, redraw) {
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const day = el('input', { class: 'field', type: 'date', min: todayStr(), value: todayStr() });
    const note = el('textarea', { class: 'field pv-text', maxlength: '200', rows: '3', placeholder: '무엇이 바뀌었나요? 동의 창에 그대로 보여요' });
    const acts = el('div', { class: 'actions' });
    const showErr = m => { err.textContent = m; err.hidden = !m; };
    function stepEdit() {
      day.disabled = false; note.disabled = false;
      acts.replaceChildren(el('button', { class: 'btn small', type: 'button', onclick: stepAsk }, '다음'),
        el('button', { class: 'link quiet', type: 'button', onclick: () => { st.verOpen = false; redraw(); } }, '닫기'));
    }
    function stepAsk() {
      if (!day.value) return showErr('시행일을 골라 주세요.');
      if (!note.value.trim()) return showErr('무엇이 바뀌었는지 적어 주세요.');
      showErr(''); day.disabled = true; note.disabled = true;
      acts.replaceChildren(el('p', { class: 'msg' }, ymdKo(day.value) + '부터 로그인한 모든 회원에게 다시 동의를 받아요. 올린 판은 고칠 수 없어요. 올릴까요?'),
        el('button', { class: 'btn small', type: 'button', onclick: run }, '올리기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: stepEdit }, '돌아가기'));
    }
    async function run() {
      acts.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try { st.terms = await api.termsVersionAdd(day.value, note.value.trim()); st.verOpen = false; toast('새 판을 올렸어요.'); redraw(); }
      catch (e) { showErr(e.message || '올리지 못했어요.'); stepEdit(); }
    }
    stepEdit();
    return el('div', { class: 'card aa-card aa-form' }, el('label', { class: 'f' }, '시행일'), day, el('label', { class: 'f' }, '바뀐 점'), note, err, acts);
  }

  function lookup(st, redraw) {
    const q = el('input', { class: 'field', type: 'search', maxlength: '80', autocomplete: 'off', placeholder: '이메일 일부나 계정 번호', 'aria-label': '동의 기록 찾기', value: st.q || '' });
    const go = el('button', { class: 'btn small', type: 'button' }, '찾기');
    const run = async () => {
      st.q = q.value.trim(); go.disabled = true;
      try { st.found = await api.termsLookup(st.q); st.foundErr = ''; }
      catch (e) { st.found = null; st.foundErr = e.message || '찾지 못했어요.'; }
      redraw();
    };
    go.addEventListener('click', run);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    const kids = [el('b', null, '계정 하나의 동의 기록'), el('div', { class: 'actions pv-find' }, q, go)];
    if (st.foundErr) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.foundErr));
    if (st.found) {
      const items = st.found.items || [];
      if (!items.length) kids.push(el('p', { class: 'hint' }, '찾은 계정이 없어요.'));
      items.forEach(a => kids.push(el('div', { class: 'pv-acct' },
        el('p', null, String(a.email || '이메일 없는 계정'), el('span', { class: 'hint' }, ' 번호 ' + String(a.uid || '').slice(0, 6) + ', ' + md(a.created_at) + ' 가입')),
        ...((a.consents || []).length ? a.consents.map(c => el('p', { class: 'hint' }, ymdKo(c.ver) + ' 판에 ' + (APP[c.app] || c.app) + '에서 ' + mdt(c.at) + ' 동의'))
          : [el('p', { class: 'hint' }, '동의 기록이 없어요.')]))));
    }
    return el('div', { class: 'card aa-card pv-look' }, ...kids);
  }

  function render(d, ctx) {
    const st = Object.assign({ list: d.list, terms: d.terms, termsErr: d.termsErr, addOpen: false, showDone: false, edit: null, verOpen: false, q: '', found: null, foundErr: '' }, { changed: ctx && ctx.changed ? () => ctx.changed(st.list) : null });
    const sec = el('section', null);
    const redraw = () => {
      if (d.error) { sec.replaceChildren(el('h1', null, '개인정보'), el('div', { class: 'card' }, el('p', { class: 'msg' }, d.error))); return; }
      sec.replaceChildren(el('h1', null, '개인정보'), requests(st, redraw), terms(st, redraw));
    };
    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { privacy: { render } });
})();
