/* 교회 신청 화면: church_apply_admin_list 결과를 기다림 → 만듦 → 거절 순서(서버 순서 그대로)로 그린다.
   연락처·대표 목사님 이름은 이 화면에만 쓰려고 받은 것이다. 메모리에서만 쓰고 저장·콘솔 출력·정렬 기준으로 쓰지 않는다.
   서버 글은 모두 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const CODE_RULE = '영문·숫자·한글 3~30자. 소문자는 대문자로 저장돼요.';
  const OPEN = { off: '지금은 신청을 받지 않아요', admins: '지금은 앱 관리자만 신청을 받아요', on: '지금 신청을 받고 있어요' };
  const GROUPS = [['대기', '기다림'], ['만듦', '만듦, 관리자 정하기 남음', '교회는 만들었는데 신청한 분이 아직 관리자가 아닌 경우예요(다른 교회에 들어가 있는 등)'], ['거절', '거절']];
  const PHONE = /^[0-9+() -]{9,20}$/;
  const CFG = window.ADMIN_CONFIG || {};
  // 거절 사유 자주 쓰는 문구(신청한 분에게 그대로 보인다. 60자 안)
  const REASONS = ['같은 교회의 신청이 이미 있어요', '신청 정보를 확인할 수 없었어요', '연락처를 확인하지 못했어요', '지금은 새 교회를 받지 않아요'];

  // 코드 정규화: 대문자로 바꾸고 영문 대문자·숫자·한글만 남긴다(서버와 같은 규칙, 마지막 판단은 서버)
  const norm = v => String(v || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
  // 소개 주소는 http(s)일 때만 링크로 만든다
  function safeUrl(v) {
    try { const u = new URL(String(v)); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null; } catch (e) { return null; }
  }
  // 신청일 글('11월 19일' 또는 날짜 글)에서 기다린 날 수를 센다. 읽지 못하면 null
  function waitDays(at) {
    const t = String(at || ''), now = new Date(), day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let d = null;
    const m = /^(\d{1,2})월 (\d{1,2})일/.exec(t);
    if (m) { d = new Date(now.getFullYear(), Number(m[1]) - 1, Number(m[2])); if (d > day0) d = new Date(now.getFullYear() - 1, Number(m[1]) - 1, Number(m[2])); }
    else { const x = new Date(t); if (!isNaN(x)) d = new Date(x.getFullYear(), x.getMonth(), x.getDate()); }
    if (!d) return null;
    return Math.max(0, Math.round((day0 - d) / 864e5));
  }
  // 교회를 만든 뒤 신청한 분께 보낼 안내 글. 연락처·목사님 이름은 넣지 않는다(교회 이름과, 알 때만 코드)
  const APPNAME = { koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오' };
  function welcomeText(name, code, admin, app) {
    const an = APPNAME[app] || '코이데';
    return ['안녕하세요, 코이노비아입니다.',
      '\'' + name + '\' 신청을 확인해서 교회를 만들었어요.',
      admin ? '신청하신 계정이 이 교회의 관리자로 정해져 있어요. ' + an + ' 앱을 열어 교회 관리 화면을 확인해 주세요.' : an + ' 앱에서 첫 관리자로 시작하기를 눌러 주세요.',
      code ? '교회 코드는 ' + code + ' 예요.' : null,
      CFG.APPS && CFG.APPS[app || 'koide'] ? an + ': ' + CFG.APPS[app || 'koide'] : null,
      '궁금한 점은 편하게 알려 주세요.'].filter(Boolean).join('\n');
  }
  const val = (label, node) => [el('dt', null, label), el('dd', null, node)];
  const text = v => (v ? String(v) : '-');

  function contactNode(v) {
    const t = String(v || '');
    if (!t) return '-';
    return PHONE.test(t) ? el('a', { class: 'aa-a', href: 'tel:' + t.replace(/[^0-9+]/g, '') }, t) : t;
  }
  function siteNode(v) {
    const t = String(v || '');
    if (!t) return '-';
    const href = safeUrl(t);
    return href ? el('a', { class: 'aa-a', href, target: '_blank', rel: 'noopener noreferrer' }, t) : t;
  }

  function render(first, ctx) {
    const st = { data: first, open: {}, made: {}, madeMsg: {}, done: [], busy: false };   // open: 신청 번호 → 'make'|'give'|'reject'|'delete'. done: 방금 관리자까지 정해진 교회(신청 줄은 서버에서 지워져서 여기에만 남긴다)
    const sec = el('section', null);

    function setData(d) { st.data = { open: d.open, items: d.items || [] }; if (ctx && ctx.changed) ctx.changed(st.data); }
    const redraw = () => sec.replaceChildren(...build());

    function tags(it) {
      const t = [];
      const w = it.status === '대기' ? waitDays(it.at) : null;
      if (w != null && w >= 1) t.push({ text: '기다린 지 ' + w + '일', old: w >= 3 });
      if (it.dup > 0) t.push('같은 이름의 신청 ' + it.dup + '건 더 있어요');
      if (it.sameChurch) t.push('같은 이름의 교회가 이미 있어요');
      if (it.inChurch) t.push('신청한 분이 이미 다른 교회에 들어가 있어요');
      return t.length ? el('div', { class: 'ch-todos' }, ...t.map(x => typeof x === 'string' ? el('span', { class: 'ch-todo' }, x) : el('span', { class: 'ch-todo' + (x.old ? '' : ' warn') }, x.text))) : null;
    }

    // 만들기 폼. 입력하는 동안 다시 그리지 않는다(미리보기 글만 바꾼다)
    function makeForm(it) {
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
      const name = el('input', { class: 'field', type: 'text', maxlength: '40', value: it.name || '', autocomplete: 'off' });
      const code = el('input', { class: 'field', type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'characters', placeholder: '예: SAMPLE1' });
      const dept = el('input', { class: 'field', type: 'text', maxlength: '12', value: '첫 부서', autocomplete: 'off' });
      const prev = el('p', { class: 'hint', hidden: true });
      code.addEventListener('input', () => {
        const n = norm(code.value);
        prev.textContent = n ? '이렇게 저장돼요: ' + n : ''; prev.hidden = !n;
      });
      const actions = el('div', { class: 'actions' });
      const showErr = m => { err.textContent = m; err.hidden = !m; };
      const form = el('div', { class: 'aa-form' },
        el('label', { class: 'f' }, '교회 이름'), name,
        UI.withInfo(el('label', { class: 'f' }, '코드 (필수)'), CODE_RULE, { label: '코드 도움말' }), code, prev,
        el('label', { class: 'f' }, '첫 부서 이름'), dept,
        err, actions);

      function stepAsk() {
        const n = name.value.trim(), c = norm(code.value), d = dept.value.trim();
        if (n.length < 1 || n.length > 40) return showErr('교회 이름은 1~40자로 적어 주세요.');
        if (c.length < 3 || c.length > 30) return showErr('코드는 영문·숫자·한글 3~30자로 적어 주세요.');
        if (d.length < 1 || d.length > 12) return showErr('부서 이름은 1~12자로 적어 주세요.');
        showErr('');
        [name, code, dept].forEach(x => { x.disabled = true; });
        actions.replaceChildren(
          el('p', { class: 'msg' }, '이 교회를 만들까요? 되돌릴 수 없어요.'),
          el('button', { class: 'btn small', type: 'button', onclick: () => run(n, c, d) }, '만들기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: stepEdit }, '다시 고치기'));
      }
      function stepEdit() {
        [name, code, dept].forEach(x => { x.disabled = false; });
        actions.replaceChildren(
          el('button', { class: 'btn small', type: 'button', onclick: stepAsk }, '다음'),
          el('button', { class: 'link quiet', type: 'button', onclick: () => { delete st.open[it.id]; redraw(); } }, '닫기'));
      }
      async function run(n, c, d) {
        if (st.busy) return;
        st.busy = true;
        actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
          const r = await api.applyMake(it.id, n, c, d);
          setData(r);
          st.made[it.id] = r.made && r.made.code || c;
          if (r.made && r.made.admin) st.done.unshift({ name: n, code: st.made[it.id], app: it.app || r.made.app });
          else if (r.made && r.made.adminMsg) st.madeMsg[it.id] = r.made.adminMsg;
          delete st.open[it.id];
          toast(r.made && r.made.admin ? '교회를 만들고 신청한 분을 관리자로 정했어요.' : '교회를 만들었어요.');
          st.busy = false; redraw();
        } catch (e) {
          st.busy = false;
          stepEdit(); showErr(e.message || '만들지 못했어요.');
        }
      }
      stepEdit();
      return form;
    }

    // 만든 뒤에도 신청한 분이 관리자가 아닐 때(다른 교회에 들어가 있었던 경우 등) 다시 정한다
    function giveForm(it) {
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
      const actions = el('div', { class: 'actions' });
      const showErr = m => { err.textContent = m; err.hidden = !m; };
      async function run() {
        if (st.busy) return;
        st.busy = true;
        actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
          const r = await api.applyGiveAdmin(it.id);
          setData(r);
          st.done.unshift({ name: String(it.name || ''), code: st.made[it.id] || '', app: it.app });
          delete st.open[it.id]; delete st.madeMsg[it.id];
          toast('신청한 분을 관리자로 정했어요.');
          st.busy = false; redraw();
        } catch (e) { st.busy = false; ask(); showErr(e.message || '정하지 못했어요.'); }
      }
      function ask() {
        actions.replaceChildren(
          el('p', { class: 'msg' }, '신청한 분을 ' + (APPNAME[it.app] || '코이데') + ' 교회 관리자로 정할까요?'),
          el('button', { class: 'btn small', type: 'button', onclick: run }, '정하기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { delete st.open[it.id]; redraw(); } }, '닫기'));
      }
      ask();
      return el('div', { class: 'aa-form' }, err, actions);
    }

    function rejectForm(it) {
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
      const why = el('input', { class: 'field', type: 'text', maxlength: '60', autocomplete: 'off', placeholder: '사유 (선택, 60자까지)' });
      const actions = el('div', { class: 'actions' });
      const showErr = m => { err.textContent = m; err.hidden = !m; };
      const chips = el('div', { class: 'ch-todos' }, ...REASONS.map(r => el('button', { class: 'btn small ghost', type: 'button', onclick: () => { why.value = r; why.focus(); } }, r)));
      const form = el('div', { class: 'aa-form' },
        el('label', { class: 'f' }, '거절 사유'), chips, why,
        el('p', { class: 'hint' }, '적은 사유는 신청한 분에게 그대로 보여요.'), err, actions);
      function stepEdit() {
        why.disabled = false; chips.querySelectorAll('button').forEach(b => { b.disabled = false; });
        actions.replaceChildren(
          el('button', { class: 'btn small', type: 'button', onclick: stepAsk }, '다음'),
          el('button', { class: 'link quiet', type: 'button', onclick: () => { delete st.open[it.id]; redraw(); } }, '닫기'));
      }
      function stepAsk() {
        why.disabled = true; chips.querySelectorAll('button').forEach(b => { b.disabled = true; });
        actions.replaceChildren(
          el('p', { class: 'msg' }, '이 신청을 거절할까요?'),
          el('button', { class: 'btn small', type: 'button', onclick: run }, '거절하기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: stepEdit }, '돌아가기'));
      }
      async function run() {
        if (st.busy) return;
        st.busy = true;
        actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
          setData(await api.applyReject(it.id, why.value.trim()));
          delete st.open[it.id];
          toast('신청을 거절했어요.');
          st.busy = false; redraw();
        } catch (e) { st.busy = false; stepEdit(); showErr(e.message || '거절하지 못했어요.'); }
      }
      stepEdit();
      return form;
    }

    // 신청 지우기(055): 목록에서 없애고 신청서(연락처 등)를 바로 지운다. 만든 교회는 그대로 둔다
    const DEL_TIP = { '대기': '목록에서 없어지고 연락처도 바로 지워져요. 신청한 분의 앱에서도 신청이 사라져서 다시 신청할 수 있어요. 알리고 싶으면 거절을 써 주세요.',
      '만듦': '목록에서 없어지고 연락처도 바로 지워져요. 만든 교회는 그대로 남아요. 신청한 분은 앱에서 첫 관리자로 시작하기를 더는 못 눌러요.',
      '거절': '목록에서 없어지고 연락처도 바로 지워져요. 신청한 분의 앱에서 거절 안내가 사라져요.' };
    const delBtn = it => UI.withInfo(el('button', { class: 'btn small ghost warn', type: 'button', onclick: () => { st.open[it.id] = 'delete'; redraw(); } }, '삭제'),
      DEL_TIP[it.status] || DEL_TIP['거절'], { label: '삭제 도움말', left: true });
    function deleteForm(it) {
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
      const actions = el('div', { class: 'actions' });
      const showErr = m => { err.textContent = m; err.hidden = !m; };
      async function run() {
        if (st.busy) return;
        st.busy = true;
        actions.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
          setData(await api.applyDelete(it.id));
          delete st.open[it.id]; delete st.made[it.id]; delete st.madeMsg[it.id];
          toast('신청을 지웠어요.');
          st.busy = false; redraw();
        } catch (e) { st.busy = false; ask(); showErr(e.message || '지우지 못했어요.'); }
      }
      function ask() {
        actions.replaceChildren(
          el('p', { class: 'msg' }, '이 신청을 지울까요? 되돌릴 수 없어요.'),
          el('button', { class: 'btn small warn', type: 'button', onclick: run }, '삭제'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { delete st.open[it.id]; redraw(); } }, '취소'));
      }
      ask();
      return el('div', { class: 'aa-form' }, err, actions);
    }

    function card(it) {
      const kind = st.open[it.id];
      const dl = el('dl', { class: 'ap-info' },
        ...val('신청일', text(it.at)), ...val('지역', text(it.region)), ...val('교단', text(it.denom)),
        ...val('대표 목사님', text(it.pastor)), ...val('연락처', contactNode(it.contact)),
        ...val('대략 인원', text(it.size)), ...val('소개 주소', siteNode(it.site)));
      const kids = [
        el('div', { class: 'aa-head' }, el('b', null, text(it.name)),
          it.status !== '대기' ? el('span', { class: 'own-tag' }, it.status) : null),
        tags(it), dl];
      if (it.status === '거절' && it.reason) kids.push(el('p', { class: 'hint' }, '거절 사유: ' + it.reason));
      if (it.status === '만듦') {
        const c = st.made[it.id], why = st.madeMsg[it.id];
        kids.push(el('div', { class: 'aa-link' },
          UI.withInfo(el('p', { class: 'msg' }, (c ? '교회를 만들었어요. 코드: ' + c : '교회를 만들었어요.') + ' 신청한 분은 아직 관리자가 아니에요.'),
            '신청한 분이 다른 교회에 들어가 있으면 자동으로 정하지 못해요. 그 분이 앱에서 교회를 나온 뒤 아래 단추를 누르거나, 앱에서 첫 관리자로 시작하기를 누르게 해도 돼요.', { label: '다음에 할 일 도움말' }),
          why && kind !== 'give' ? el('p', { class: 'hint' }, why) : null,
          kind === 'give' ? giveForm(it) : null,
          kind === 'delete' ? deleteForm(it) : null,
          kind === 'delete' ? null : el('div', { class: 'actions' },
            kind === 'give' ? null : el('button', { class: 'btn small', type: 'button', onclick: () => { st.open[it.id] = 'give'; redraw(); } }, '신청한 분을 관리자로 정하기'),
            UI.withInfo(el('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
              try { await navigator.clipboard.writeText(welcomeText(text(it.name), c, false, it.app)); toast('안내 문구를 복사했어요.'); } catch (e) { toast('복사하지 못했어요.'); }
            } }, '안내 문구 복사'), '신청한 분께 연락할 때 붙여 넣어 쓰세요. 연락처와 목사님 이름은 들어가지 않아요.', { label: '안내 문구 복사 도움말' }),
            kind === 'give' ? null : delBtn(it))));
      }
      if (it.status === '거절') kids.push(kind === 'delete' ? deleteForm(it) : el('div', { class: 'aa-acts' }, delBtn(it)));
      if (it.status === '대기') {
        if (kind === 'make') kids.push(makeForm(it));
        else if (kind === 'reject') kids.push(rejectForm(it));
        else if (kind === 'delete') kids.push(deleteForm(it));
        else kids.push(el('div', { class: 'aa-acts' },
          el('button', { class: 'btn small', type: 'button', onclick: () => { st.open[it.id] = 'make'; redraw(); } }, '만들기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.open[it.id] = 'reject'; redraw(); } }, '거절'),
          delBtn(it)));
      }
      return el('div', { class: 'card aa-card' + (it.status === '거절' ? ' stopped' : '') }, ...kids);
    }

    function build() {
      const d = st.data, items = d.items || [];
      const kids = [el('h1', null, '교회 신청'),
        el('p', { class: 'aa-sum' }, OPEN[d.open] || '신청 상태를 알 수 없어요', ' (바꾸는 곳은 ', el('a', { class: 'aa-a', href: '#/church' }, '교회 메뉴'), '예요)')];
      if (st.done.length) {
        kids.push(UI.withInfo(el('p', { class: 'eyebrow ap-group' }, '방금 만든 교회 ' + st.done.length + '건'),
          '신청한 분이 이 교회의 관리자로 정해졌어요. 신청 줄(연락처 등)은 서버에서 지워졌고, 이 화면을 닫으면 이 칸도 사라져요.', { label: '방금 만든 교회 도움말' }));
        kids.push(el('div', { class: 'aa-grid' }, ...st.done.map(x => el('div', { class: 'card aa-card' },
          el('div', { class: 'aa-head' }, el('b', null, text(x.name)), el('span', { class: 'own-tag' }, APPNAME[x.app] || '코이데')),
          el('p', { class: 'msg' }, '교회를 만들었고 신청한 분을 교회 관리자로 정했어요.' + (x.code ? ' 코드: ' + x.code : '')),
          el('div', { class: 'actions' }, UI.withInfo(el('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
            try { await navigator.clipboard.writeText(welcomeText(text(x.name), x.code, true, x.app)); toast('안내 문구를 복사했어요.'); } catch (e) { toast('복사하지 못했어요.'); }
          } }, '안내 문구 복사'), '신청한 분께 연락할 때 붙여 넣어 쓰세요. 연락처와 목사님 이름은 들어가지 않아요.', { label: '안내 문구 복사 도움말' }))))));
      }
      if (!items.length) { if (!st.done.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '신청이 없어요.'))); return kids; }
      GROUPS.forEach(([status, label, tip]) => {
        const list = items.filter(i => i.status === status);
        if (!list.length) return;
        kids.push(UI.withInfo(el('p', { class: 'eyebrow ap-group' }, label + ' ' + list.length + '건'), tip, { label: label + ' 도움말' }));
        kids.push(el('div', { class: 'aa-grid' }, ...list.map(card)));
      });
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { apply: { render } });
})();
