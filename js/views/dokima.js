/* 도키마와 텔리오의 공동체와 교회(서버 dokima supabase/004, prokope supabase/002). 두 앱이 같은 모양이다. [공동체] 화면 안에 그린다: ① 새 신고가 있는 곳의 카드 ② 목록.
   한 줄에는 이름, 상태, 사람 수, 맡은 분 계정 이메일, 날짜, 신고만 있다. 함께하는 사람의 이름과 점수, 목표는 서버가 주지 않는다.
   신고 글에는 이름이 적혀 있을 수 있어 메모리에서만 쓰고 복사·저장 기능을 두지 않는다. 글은 textContent로만 넣는다. */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const ymd = v => (v ? String(v).slice(0, 10) : '-');
  const kday = v => { const t = new Date(v); return isNaN(t) ? '-' : new Date(t.getTime() + 9 * 36e5).toISOString().slice(0, 10); };
  const fresh = c => (Array.isArray(c.reports) ? c.reports : []).filter(r => r.status === '새로');

  const APPS = {
    dokima: { name: '도키마', load: q => api.dokimaGroups(q), set: (id, what) => api.dokimaGroupSet(id, what), last: '끝나는 날', cell: c => (c.kind === '교회' ? '-' : c.ends_on ? ymd(c.ends_on) : '정하지 않음'), hide: '이름과 점수는' },
    telio: { name: '텔리오', load: q => api.telioGroups(q), set: (id, what) => api.telioGroupSet(id, what), last: '승인 기다림', cell: c => num(c.waiting) + '명', hide: '이름은' },
  };
  // data: {items, reports_new} 또는 {error}. onCount(n): 새 신고 수가 바뀌었을 때. app: dokima, telio
  function make(data, onCount, app) {
    const A = APPS[app || 'dokima'];
    const st = { items: [], err: '', q: '', open: null, busy: false };
    const take = d => { st.err = (d && d.error) || ''; st.items = (d && d.items) || []; };
    const top = el('div', { class: 'aa-grid dk-top' }), box = el('div', { class: 'cm-listbox' });
    take(data);
    const count = () => (data && !data.error ? num(data.reports_new) : 0);
    async function reload() {
      try { data = await A.load(st.q); take(data); } catch (e) { st.err = e.message || '목록을 불러오지 못했어요.'; }
      draw(); if (onCount) onCount();
    }

    // 신고 글과 할 수 있는 일
    function detail(c) {
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: true }), acts = el('div', { class: 'actions' }), reports = Array.isArray(c.reports) ? c.reports : [];
      async function run(what, done) {
        if (st.busy) return;
        st.busy = true; acts.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try { await A.set(c.id, what); toast(done); st.busy = false; await reload(); }
        catch (e) { st.busy = false; idle(); err.textContent = e.message || '바꾸지 못했어요.'; err.hidden = false; }
      }
      const btn = (t, f, cls) => el('button', { class: 'btn small' + (cls ? ' ' + cls : ''), type: 'button', onclick: f }, t);
      function idle() {
        acts.replaceChildren(...[fresh(c).length ? btn('새 신고 확인했어요', () => run('처리함', '새 신고를 처리함으로 바꿨어요.')) : null,
          c.status === '닫음' ? btn('다시 열기', () => run('열림', '다시 열었어요.'), 'ghost') : btn('닫기', ask, 'ghost')].filter(Boolean));
      }
      function ask() {
        acts.replaceChildren(el('p', { class: 'msg' }, '닫으면 함께하는 사람의 화면에서 이곳이 사라져요. 다시 열 수 있어요. 닫을까요?'), btn('닫기', () => run('닫음', '닫았어요.'), 'warn'), btn('돌아가기', idle, 'ghost'));
      }
      idle();
      return el('div', { class: 'cm-detail' },
        el('p', { class: 'label' }, reports.length ? '신고 ' + reports.length + '건' : '들어온 신고가 없어요.'),
        ...reports.map(r => el('div', { class: 'cm-rep' },
          el('p', { class: 'hint' }, [kday(r.at), r.where && r.where !== c.name ? String(r.where) + ':' : '', String(r.reason || ''), '(' + String(r.status || '') + ')'].filter(Boolean).join(' ')),
          r.note ? el('p', { class: 'fb-text' }, String(r.note)) : null)), err, acts);
    }
    const tags = c => [el('span', { class: 'own-tag' }, A.name + ' ' + String(c.kind || '')), c.status !== '열림' ? el('span', { class: 'ch-todo warn' }, String(c.status || '')) : null];
    function row(c) {
      const open = st.open === c.id, n = fresh(c).length, id = 'dk-d-' + c.id;
      const cell = (label, value, cls) => el('span', { class: 'cl-c' + (cls ? ' ' + cls : '') }, el('span', { class: 'cl-l' }, label), el('span', { class: 'cl-v' }, value));
      return el('div', { class: 'cl-item' + (open ? ' open' : '') + (c.status === '닫음' ? ' stopped' : '') },
        el('button', { class: 'cl-row', type: 'button', 'aria-expanded': String(open), 'aria-controls': id, onclick: () => { st.open = open ? null : c.id; draw(); } },
          el('span', { class: 'cl-name' }, el('b', null, String(c.name || '이름 없음')), ...tags(c), n ? el('span', { class: 'ch-todo' }, '새 신고 ' + n + '건') : null),
          cell('사람', num(c.members) + '명' + (num(c.waiting) && A.name === '도키마' ? ', 기다림 ' + num(c.waiting) + '명' : '') + (c.kind === '교회' ? ', 부서 ' + num(c.depts) + '곳' : '')),
          cell('모임장', c.leader_email ? String(c.leader_email) : '없음', 'cm-em'),
          cell('만든 날', kday(c.created_at)),
          cell(A.last, A.cell(c)),
          el('span', { class: 'cl-chev', 'aria-hidden': 'true' }, '›')),
        open ? el('div', { class: 'cl-detail', id }, detail(c)) : null);
    }
    function draw() {
      const hot = st.items.filter(c => fresh(c).length);
      top.hidden = !hot.length;
      top.replaceChildren(...hot.map(c => el('div', { class: 'card aa-card' }, el('div', { class: 'aa-head' }, el('b', null, String(c.name || '이름 없음')), ...tags(c)), detail(c))));
      box.replaceChildren(...[st.err ? el('div', { class: 'card' }, el('p', { class: 'msg' }, st.err)) : null,
        !st.err && !st.items.length ? el('div', { class: 'card' }, el('p', { class: 'msg' }, st.q ? '맞는 곳이 없어요.' : '아직 ' + A.name + ' 공동체와 교회가 없어요.')) : null,
        st.items.length ? el('div', { class: 'card cl-list cm-list' },
          el('div', { class: 'cl-th', 'aria-hidden': 'true' }, ...['공동체와 교회', '사람', '모임장, 관리자', '만든 날', A.last, ''].map(t => el('span', null, t))), ...st.items.map(row)) : null].filter(Boolean));
    }
    function list() {
      const inp = el('input', { class: 'field', type: 'text', maxlength: '40', autocomplete: 'off', value: st.q, placeholder: '공동체나 교회 이름', 'aria-label': A.name + ' 공동체와 교회 찾기' });
      const form = el('form', { class: 'ac-search', role: 'search' }, inp, el('button', { class: 'btn', type: 'submit' }, '찾기'));
      form.addEventListener('submit', e => { e.preventDefault(); st.q = inp.value.trim(); st.open = null; reload(); });
      return [UI.withInfo(el('p', { class: 'eyebrow' }, A.name + '의 공동체와 교회'), ['만든 날 최신순으로 200곳까지 보여요. 줄을 누르면 신고 글과 [닫기]가 나와요.', '교회의 부서는 따로 세지 않고 교회 한 줄에 모아요. 함께하는 사람의 ' + A.hide + ' 서버가 주지 않아요.']),
        data && data.error ? null : el('div', { class: 'card ac-tools' }, form), box].filter(Boolean);
    }
    draw();
    return { top, list, count };
  }
  window.Views = Object.assign(window.Views || {}, { dokima: { make } });
})();
