/* 공동체 점검: ① 신고 들어온 공동체 ② 앱별 합계 ③ 공동체 목록(서버 062, 만든 날 최신순, 앱·상태·찾기) ④ 직접 찾기.
   목록 한 줄에는 이름·상태·인원 수·모임장 계정 이메일·날짜·신고 수만 있다. 회원 이름·기도제목은 서버가 주지 않는다(운영자에게 이메일 전체를 보인다는 2026-12-13 결정).
   신고 글(note)에는 이름이 적혀 있을 수 있다. 운영자가 읽으라고 받은 글이라 가리지 않지만 메모리에서만 쓰고
   복사·저장 기능을 두지 않는다. 공동체 번호·초대 토큰은 저장하지 않고, 토큰 입력 칸은 글자를 가린다. 글은 textContent로만 넣는다. */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const MASK = '5명 미만이라 가렸어요';
  const MASK_PLACE = '5곳 미만이라 가렸어요';   // 공동체 수를 세는 칸

  function when(v) {
    const d = new Date(v);
    return isNaN(d) ? '-' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  const ymd = v => (v ? String(v).slice(0, 10) : '-');
  const APP = { koide: '코이데', didako: '디다코' };
  // 접수 뒤 지난 시간. 앱 심사(App Store 1.2)가 신고를 24시간 안에 확인하라고 해서, 20시간이 넘으면 눈에 띄게 한다
  const WARN_H = 20;
  function hoursSince(v) { const d = new Date(v); return isNaN(d) ? null : Math.max(0, (Date.now() - d.getTime()) / 36e5); }
  function ageText(v) {
    const h = hoursSince(v);
    if (h == null) return '';
    return h < 1 ? '방금 들어왔어요' : h < 48 ? Math.floor(h) + '시간 전에 들어왔어요' : Math.floor(h / 24) + '일 전에 들어왔어요';
  }

  // 옛 서버가 가림 값(small)을 주면 0이 아니라 안내 글로 보인다
  function stat(label, o, fmt, mask) {
    return el('div', null, el('dt', null, label), el('dd', { class: o && o.small ? 'st-mask' : null }, o && !o.small ? fmt(o) : (mask || MASK)));
  }

  // 상세(신고 목록 포함), 새 신고 처리함으로 바꾸기, 신고된 지체 내보내기, 공동체 닫기. onChange는 일을 한 뒤 목록과 상세를 새로 받아 오라는 신호
  function detail(d, onChange, bare) {
    const app = d.app === 'didako' ? 'didako' : 'koide';
    const box = el('div', { class: bare ? 'cm-detail' : 'aa-link cm-detail' });
    const reports = Array.isArray(d.reports) ? d.reports : [];
    const newCount = reports.filter(r => r.status === '새로').length;
    const acts = el('div', { class: 'actions' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    let busy = false;
    function stepIdle() {
      if (d.status === '닫음' || d.status === '끝남') { acts.replaceChildren(el('span', { class: 'hint' }, d.status === '닫음' ? '이미 닫은 공동체예요.' : '이미 끝난 공동체예요.')); return; }
      acts.replaceChildren(el('button', { class: 'btn small', type: 'button', onclick: stepAsk }, '닫기'));
    }
    function stepAsk() {
      acts.replaceChildren(
        el('p', { class: 'msg' }, '닫으면 되돌릴 수 없고 30일 뒤 지워져요. 닫을까요?'),
        el('button', { class: 'btn small', type: 'button', onclick: run }, '닫기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: stepIdle }, '돌아가기'));
    }
    async function run() {
      if (busy) return;
      busy = true; acts.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try { await api.communityClose(d.id, app); toast('공동체를 닫았어요.'); busy = false; d.status = '닫음'; stepIdle(); if (onChange) onChange(); }
      catch (e) { busy = false; err.textContent = e.message || '닫지 못했어요.'; err.hidden = false; stepAsk(); }
    }
    // 신고를 확인했고 더 할 일이 없을 때: 새 신고를 모두 처리함으로
    const doneBtn = el('button', { class: 'btn small', type: 'button' }, '새 신고 확인했어요');
    doneBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true; doneBtn.disabled = true;
      try { await api.communityReportDone(d.id, app); toast('새 신고를 처리함으로 바꿨어요.'); busy = false; if (onChange) await onChange(); }
      catch (e) { busy = false; doneBtn.disabled = false; err.textContent = e.message || '바꾸지 못했어요.'; err.hidden = false; }
    });
    // 신고된 지체 내보내기: 한 번 더 묻는다
    function removeRow(r) {
      const row = el('div', { class: 'actions' });
      const idle = () => row.replaceChildren(el('button', { class: 'btn small ghost warn', type: 'button', onclick: ask }, '이 지체 내보내기'));
      const ask = () => row.replaceChildren(
        el('p', { class: 'msg' }, '내보내면 이 공동체에서 이 지체의 기도제목과 이름이 사라져요. 내보낼까요?'),
        el('button', { class: 'btn small warn', type: 'button', onclick: go }, '내보내기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '돌아가기'));
      const go = async () => {
        if (busy) return;
        busy = true; row.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try { await api.communityMemberRemove(d.id, r.target, app); toast('지체를 내보냈어요.'); busy = false; if (onChange) await onChange(); }
        catch (e) { busy = false; err.textContent = e.message || '내보내지 못했어요.'; err.hidden = false; ask(); }
      };
      idle();
      return row;
    }
    stepIdle();
    box.append(...[...(bare ? [] : [
      el('p', { class: 'msg' }, el('b', null, String(d.name || '이름 없음')), el('span', { class: 'own-tag' }, APP[app])),
      el('dl', { class: 'ap-info' },
        el('dt', null, '상태'), el('dd', null, String(d.status || '-')),
        el('dt', null, '만든 날'), el('dd', null, ymd(d.created_at)),
        el('dt', null, '끝나는 날'), el('dd', null, ymd(d.endsOn)),
        el('dt', null, '함께하는 사람'), el('dd', null, num(d.n) + '명'))]),
      el('p', { class: 'label' }, reports.length ? '신고 ' + reports.length + '건' : '들어온 신고가 없어요.'),
      ...reports.map(r => el('div', { class: 'cm-rep' },
        el('p', { class: 'hint' }, when(r.at) + ' ' + String(r.reason || '') + ' ' + String(r.status || '')),
        r.member ? el('p', { class: 'msg' }, '신고된 지체: ' + String(r.member)) : null,
        r.note ? el('p', { class: 'fb-text' }, String(r.note)) : null,
        r.status === '새로' && r.target ? removeRow(r) : null)),
      newCount ? el('div', { class: 'actions' }, doneBtn) : null,
      err, acts].filter(x => x != null));   // null을 그대로 넣으면 "null" 글자가 보인다
    return box;
  }

  const SIZE = 50;
  const STATUSES = ['열림', '끝맺음', '닫음'];
  // 한국 날짜로 오늘부터 n일 뒤 'YYYY-MM-DD'
  function dayAfter(n) {
    const d = new Date(Date.now() + 9 * 36e5 + n * 864e5);
    return d.toISOString().slice(0, 10);
  }

  function render(d) {
    const list = d.list && !d.list.error ? d.list : null;
    const st = { health: d.health, reports: d.reports, open: {}, found: null, findErr: '',
      list, listErr: d.list && d.list.error ? String(d.list.error) : '', items: list ? (list.items || []) : [], total: list ? num(list.total) : 0,
      app: '', status: '', q: '', offset: 0, busy: false, exp: null, expData: null, expErr: '' };
    const ctx = d.ctx || {};
    const sec = el('section', null);
    const listBox = el('div', { class: 'cm-listbox' });
    const redraw = () => sec.replaceChildren(...build().filter(x => x != null));
    // 새 신고 숫자(오늘 화면과 메뉴의 표시): 세 앱을 더한다
    const tell = () => { if (ctx.changed) ctx.changed(((st.reports && st.reports.items) || []).reduce((n, i) => n + num(i.new_count), 0) + dok.count() + tel.count()); };
    const dok = Views.dokima.make(d.dokima, tell, 'dokima'), tel = Views.dokima.make(d.telio, tell, 'telio');
    const keyOf = it => (it.app || 'koide') + ':' + it.community_id;
    const rowKey = c => c.app + ':' + c.id;

    // 목록 한 쪽을 받는다. keep이면 지금 쪽을 그대로 둔다(일을 한 뒤 새로 받을 때)
    async function loadList(keep) {
      if (!st.list) return;
      if (!keep) st.offset = 0;
      st.busy = true; drawList();
      try {
        let r = await api.communityList({ app: st.app, status: st.status, q: st.q, limit: SIZE, offset: st.offset });
        if (!(r.items || []).length && st.offset > 0) { st.offset = Math.max(0, st.offset - SIZE); r = await api.communityList({ app: st.app, status: st.status, q: st.q, limit: SIZE, offset: st.offset }); }
        st.list = r; st.items = r.items || []; st.total = num(r.total); st.listErr = '';
        if (st.exp && !st.items.some(c => rowKey(c) === st.exp)) { st.exp = null; st.expData = null; }
      } catch (e) { st.listErr = e.message || '목록을 불러오지 못했어요.'; }
      st.busy = false;
      redraw();
    }

    // 목록과 열려 있는 상세를 모두 새로 받는다. 일을 한 뒤(처리함·내보내기·닫기)에 쓴다
    async function refresh() {
      try {
        const r = await Promise.all([api.communityHealth(), api.communityReports()]);
        st.health = r[0]; st.reports = r[1];
        tell();
      } catch (e) { toast(e.message || '목록을 새로 받지 못했어요.'); }
      for (const k of Object.keys(st.open)) {
        const cur = st.open[k], id = k.slice(k.indexOf(':') + 1);
        try { st.open[k] = await api.communityLookup(id, cur.app); } catch (e) { delete st.open[k]; }
      }
      if (st.found) { try { st.found = await api.communityLookup(st.found.id, st.found.app); } catch (e) { st.found = null; } }
      if (st.exp) { const id = st.exp.slice(st.exp.indexOf(':') + 1), app = st.exp.slice(0, st.exp.indexOf(':')); try { st.expData = await api.communityLookup(id, app); } catch (e) { st.expData = null; } }
      if (st.list) await loadList(true); else redraw();
    }

    async function openDetail(it) {
      const k = keyOf(it);
      if (st.open[k]) { delete st.open[k]; return redraw(); }
      try { st.open[k] = await api.communityLookup(it.community_id, it.app || 'koide'); redraw(); }
      catch (e) { toast(e.message || '자세히 불러오지 못했어요.'); }
    }

    // 목록 줄을 펼친다(한 번에 하나). 신고 글과 닫기 단추는 상세(lookup)에서 받아 온다
    async function toggleRow(c) {
      const k = rowKey(c);
      if (st.exp === k) { st.exp = null; st.expData = null; return drawList(); }
      st.exp = k; st.expData = null; st.expErr = ''; drawList();
      try { const r = await api.communityLookup(c.id, c.app); if (st.exp === k) st.expData = r; }
      catch (e) { if (st.exp === k) st.expErr = e.message || '자세히 불러오지 못했어요.'; }
      if (st.exp === k) drawList();
    }

    function reportCard(it) {
      const reasons = Object.entries(it.reasons || {}).map(([k, n]) => el('span', { class: 'ch-todo warn' }, k + ' ' + num(n) + '건'));
      if (num(it.member_new)) reasons.push(el('span', { class: 'ch-todo warn' }, '지체 신고 ' + num(it.member_new) + '건'));
      const d2 = st.open[keyOf(it)];
      const h = hoursSince(it.first_at);
      const late = h != null && h >= WARN_H;
      return el('div', { class: 'card aa-card' },
        el('div', { class: 'aa-head' }, el('b', null, String(it.name || '이름 없음')),
          el('span', { class: 'own-tag' }, APP[it.app] || APP.koide), el('span', { class: 'own-tag' }, String(it.status || ''))),
        el('p', { class: 'hint' }, '새 신고 ' + num(it.new_count) + '건 (전체 ' + num(it.total_count) + '건), 마지막 ' + when(it.last_at)),
        it.first_at ? el('div', { class: 'ch-todos' }, el('span', { class: late ? 'ch-todo' : 'ch-todo warn' },
          (late ? '하루가 다 돼 가요, 바로 확인해 주세요. ' : '') + '가장 오래된 새 신고는 ' + ageText(it.first_at))) : null,
        reasons.length ? el('div', { class: 'ch-todos' }, ...reasons) : null,
        d2 ? detail(d2, refresh) : null,
        el('div', { class: 'aa-acts' }, el('button', { class: 'btn small ghost', type: 'button', onclick: () => openDetail(it) }, d2 ? '접기' : '자세히 보기')));
    }

    function finder() {
      const key = el('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: '공동체 번호 또는 초대 토큰', 'aria-label': '공동체 번호 또는 초대 토큰' });
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: !st.findErr }, st.findErr);
      const go = async () => {
        const k = key.value.trim();
        if (!k) return;
        st.findErr = ''; st.found = null;
        try { st.found = await api.communityLookup(k); } catch (e) { st.findErr = e.message || '찾지 못했어요.'; }
        key.value = ''; redraw();
      };
      key.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      return el('div', { class: 'card aa-form' },
        UI.withInfo(el('label', { class: 'f' }, '초대 링크로 찾기'), '회원이 보내 준 초대 링크의 토큰이나 공동체 번호를 넣어요. 입력한 값은 저장하지 않고, 초대 토큰은 비밀이라 글자를 가려요. 코이데에서 먼저 찾고 없으면 디다코에서 찾아요.'), key,
        err,
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', onclick: go }, '찾기')),
        st.found ? detail(st.found, refresh) : null);
    }

    // 앱별 합계(062). 두 앱을 나란히 두지만 순위나 비율은 없다
    function sumCards() {
      const s = (st.list && st.list.summary) || {};
      const tile = (label, v, unit) => el('div', null, el('dt', null, label), el('dd', null, num(v) + unit));
      const one = k => {
        const o = s[k] || {};
        return el('div', { class: 'card cm-sum-app' }, el('p', { class: 'label' }, APP[k]),
          el('dl', { class: 'ac-tiles cm-tiles' },
            tile('열림', o.open, '곳'), tile('끝맺음', o.ended, '곳'), tile('닫음', o.closed, '곳'),
            tile('함께하는 사람', o.members_open, '명'), tile('최근 30일 새로', o.new_30d, '곳'), tile('14일 안에 끝남', o.ending_14d, '곳')));
      };
      return el('div', { class: 'cm-sum' }, one('koide'), one('didako'));
    }
    // 062가 없는 서버: 예전 코이데 합계
    function oldHealth() {
      const h = st.health || {}, bs = h.by_status || {};
      return el('div', { class: 'card' }, el('dl', { class: 'aa-stats three' },
        stat('열림', bs['열림'], o => o.n + '곳', MASK_PLACE), stat('끝맺음', bs['끝맺음'], o => o.n + '곳', MASK_PLACE), stat('닫음', bs['닫음'], o => o.n + '곳', MASK_PLACE),
        stat('열린 곳 평균 인원', h.avg_members_open, o => (Math.round(num(o.v) * 10) / 10) + '명'),
        stat('14일 안에 끝나는 곳', h.ending_14d, o => o.n + '곳', MASK_PLACE)));
    }

    // 공동체 한 줄: 이름·앱·상태·새 신고, 사람, 모임장, 만든 날, 끝나는 날. 누르면 아래로 펼쳐 신고와 닫기
    function row(c) {
      const k = rowKey(c), open = st.exp === k;
      const soon = c.status === '열림' && c.ends_on && String(c.ends_on) <= dayAfter(14);
      const cell = (label, value, cls) => el('span', { class: 'cl-c' + (cls ? ' ' + cls : '') }, el('span', { class: 'cl-l' }, label), el('span', { class: 'cl-v' }, value));
      const people = num(c.members) + '명' + (num(c.waiting) ? ', 기다림 ' + num(c.waiting) + '명' : '');
      const end = c.status === '닫음' ? (c.closed_at ? ymd(c.closed_at) + ' 닫음' : '닫음') : c.ends_on ? ymd(c.ends_on) : '정하지 않음';
      const head = el('button', { class: 'cl-row', type: 'button', 'aria-expanded': String(open), 'aria-controls': 'cm-d-' + c.app + '-' + c.id, onclick: () => toggleRow(c) },
        el('span', { class: 'cl-name' }, el('b', null, String(c.name || '이름 없음')), el('span', { class: 'own-tag' }, APP[c.app] || APP.koide),
          c.status !== '열림' ? el('span', { class: 'ch-todo warn' }, String(c.status || '')) : null,
          num(c.reports_new) ? el('span', { class: 'ch-todo' }, '새 신고 ' + num(c.reports_new) + '건') : null),
        cell('사람', people),
        cell('모임장', c.leader_email ? String(c.leader_email) : '없음', 'cm-em'),
        cell('만든 날', ymd(c.created_at)),
        cell(c.status === '닫음' ? '닫은 날' : '끝나는 날', end, soon ? 'late' : null),
        el('span', { class: 'cl-chev', 'aria-hidden': 'true' }, '›'));
      const kids = [head];
      if (open) {
        const facts = [c.months ? '기간 ' + num(c.months) + '개월' : '기간을 정하지 않았어요',
          '신고 모두 ' + num(c.reports) + '건' + (num(c.reports_new) ? '(새로 ' + num(c.reports_new) + '건)' : ''),
          c.status === '닫음' && c.closed_by ? (c.closed_by === '모임장' ? '모임장이' : '운영자가') + ' 닫았어요' : null].filter(Boolean);
        kids.push(el('div', { class: 'cl-detail', id: 'cm-d-' + c.app + '-' + c.id },
          el('p', { class: 'hint' }, facts.join(', ')),
          st.expErr ? el('p', { class: 'aa-err', role: 'alert' }, st.expErr)
            : st.expData ? detail(st.expData, refresh, true) : el('p', { class: 'hint' }, '불러오는 중…')));
      }
      return el('div', { class: 'cl-item' + (open ? ' open' : '') + (c.status === '닫음' ? ' stopped' : ''), 'data-id': k }, ...kids);
    }

    const filtered = () => !!(st.q || st.app || st.status);
    const countText = () => (filtered() ? '맞는 공동체 ' : '공동체 ') + st.total + '곳, 만든 날 최신순' + (st.busy ? ', 불러오는 중…' : '');
    function pager() {
      if (st.total <= SIZE && st.offset === 0) return null;
      const from = st.total ? st.offset + 1 : 0, to = Math.min(st.offset + st.items.length, st.total);
      return el('div', { class: 'ac-pager' },
        el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy || st.offset === 0, onclick: () => { st.offset = Math.max(0, st.offset - SIZE); loadList(true); } }, '이전'),
        el('span', { class: 'aa-sum' }, from + '–' + to + ' / ' + st.total + '곳'),
        el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy || to >= st.total, onclick: () => { st.offset += SIZE; loadList(true); } }, '다음'));
    }
    function drawList() {
      const kids = [];
      if (st.listErr) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.listErr));
      if (!st.items.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.busy ? '불러오는 중…' : filtered() ? '맞는 공동체가 없어요.' : '아직 공동체가 없어요.')));
      else kids.push(el('div', { class: 'card cl-list cm-list' },
        el('div', { class: 'cl-th', 'aria-hidden': 'true' }, el('span', null, '공동체'), el('span', null, '사람'), el('span', null, '모임장'), el('span', null, '만든 날'), el('span', null, '끝나는 날'), el('span', null, '')),
        ...st.items.map(row)));
      kids.push(pager());
      listBox.classList.toggle('busy', st.busy);
      listBox.setAttribute('aria-busy', String(st.busy));
      listBox.replaceChildren(...kids.filter(x => x != null));
      const cnt = sec.querySelector('.cm-count');
      if (cnt) cnt.textContent = countText();
    }
    function sel(label, opts, key) {
      const s = el('select', { class: 'field', 'aria-label': label }, ...opts.map(([v, t]) => el('option', { value: v }, t)));
      s.value = st[key];
      s.addEventListener('change', () => { st[key] = s.value; st.exp = null; loadList(); });
      return el('label', { class: 'ac-f' }, el('span', { class: 'label' }, label), s);
    }
    function tools() {
      const form = el('form', { class: 'ac-search', role: 'search' });
      const inp = el('input', { class: 'field', type: 'text', maxlength: '40', autocomplete: 'off', value: st.q, placeholder: '공동체 이름, 모임장 이메일', 'aria-label': '공동체 찾기' });
      form.append(inp, el('button', { class: 'btn', type: 'submit' }, '찾기'));
      form.addEventListener('submit', e => { e.preventDefault(); st.q = inp.value.trim(); st.exp = null; loadList(); });
      return el('div', { class: 'card ac-tools' }, form,
        el('div', { class: 'ac-filters cm-filters' },
          sel('앱', [['', '전체'], ['koide', '코이데'], ['didako', '디다코']], 'app'),
          sel('상태', [['', '전체']].concat(STATUSES.map(x => [x, x])), 'status')));
    }

    function build() {
      const items = (st.reports && st.reports.items) || [];
      const kids = [UI.withInfo(el('h1', null, '공동체'), [
        '코이데와 디다코의 공동체예요. 도키마와 텔리오의 공동체와 교회는 맨 아래에 있어요. 줄을 누르면 신고 글과 [닫기]가 나와요.',
        '모임장 계정의 이메일은 운영자에게만 보여요. 회원 이름과 기도제목은 서버가 주지 않아요.',
        '신고 글에는 이름이 적혀 있을 수 있어서 복사나 저장 기능을 두지 않았어요.'])];
      // 신고가 있으면 맨 위에 둔다(하루 안에 확인)
      kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '신고가 들어온 공동체'), '코이데와 디다코를 함께 보여 주고 도키마와 텔리오는 그 아래에 이어져요. 오래된 신고가 위에 와요. 신고는 하루 안에 확인해 주세요. 확인한 신고는 [새 신고 확인했어요]로 처리함으로 바꾸고, 문제가 있는 지체는 [이 지체 내보내기], 공동체 자체가 문제면 [닫기]를 써요.'));
      if (!items.length && !dok.count() && !tel.count()) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, '새 신고가 없어요.')));
      else if (items.length) kids.push(el('div', { class: 'aa-grid' }, ...items.map(reportCard)));
      kids.push(dok.top, tel.top);
      if (st.reports && st.reports.missingDidako) kids.push(el('p', { class: 'hint' }, '디다코 공동체 신고는 디다코 서버 SQL 042를 넣으면 함께 보여요.'));

      kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '지금 상태'), st.list ? '앱마다 공동체 수의 합계예요. 함께하는 사람은 열린 공동체에 들어와 있는 사람을 모두 더한 수예요(한 사람이 두 곳에 있으면 두 번 세요). 닫은 공동체는 30일 뒤 지워져서 그 뒤에는 세지 않아요.' : '코이데 공동체 합계예요.'));
      kids.push(st.list ? sumCards() : oldHealth());

      kids.push(el('p', { class: 'eyebrow' }, '공동체 목록'));
      if (!st.list) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.listErr || '공동체 목록을 불러오지 못했어요.')));
      else {
        kids.push(tools(),
          el('div', { class: 'ac-bar' }, el('p', { class: 'aa-sum cm-count', role: 'status' }, countText()),
            filtered() ? el('button', { class: 'link', type: 'button', onclick: () => { st.q = st.app = st.status = ''; st.exp = null; redraw(); loadList(); } }, '초기화') : null),
          listBox);
        drawList();
      }
      kids.push(finder(), ...dok.list(), ...tel.list());
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { community: { render, SIZE } });
})();
