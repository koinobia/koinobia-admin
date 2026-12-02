/* 교재: 디다코 기본 교재를 서버에서 관리한다(공개·숨김, 책 정보, 과 이름, 과별 본문, 파일 올리기·내보내기).
   교재는 모두에게 보이는 공개 자료이고 사람이 앱에 적은 기록 내용이 아니다. 교회·사람 단위가 아니며 교회 안의 교재 편성과도 상관없다.
   서버 함수는 gbs 저장소 supabase/005·007·034(디다코 번호)에 있고 모두 안에서 앱 관리자를 본다. 이 파일은 api.base*로만 서버를 부른다.
   서버의 교재 글은 모두 textContent·input.value로만 넣는다(UI.el). 교재 본문(질문 자료)은 서버 표 didako_base_guides 한 곳에만 둔다.
   교재 줄(didako_base_book.data)에는 책 정보·과 목록만 두고 본문(guides)은 두지 않는다. 예전 앱 관리자 화면이 data에 넣어 둔 본문이 있으면 '정리하기'로 옮긴다. */
(function () {
  const { el, toast } = UI;
  const MAX = 524288;                                   // 서버가 받는 한 권(책 정보·본문 각각)의 크기 한도
  const ID = /^[a-z0-9][a-z0-9-]{0,63}$/, NO = /^[1-9][0-9]{0,2}$/;
  const LEVELS = [['', '정하지 않음'], ['1', '별 1개 · 아주 쉬움'], ['2', '별 2개 · 쉬움'], ['3', '별 3개 · 보통'], ['4', '별 4개 · 어려움'], ['5', '별 5개 · 아주 어려움']];
  const LEVEL_OLD = { easy: '2', normal: '3', hard: '4' };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const str = v => (v == null ? '' : String(v));
  const bytes = v => new TextEncoder().encode(JSON.stringify(v)).length;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const strip = d => { const o = clone(d); delete o.guides; return o; };
  const chars = v => typeof v === 'string' ? v.length : Array.isArray(v) ? v.reduce((n, x) => n + chars(x), 0) : isObj(v) ? Object.values(v).reduce((n, x) => n + chars(x), 0) : 0;
  const when = v => { const d = new Date(v); return isNaN(d) ? '' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const levelOf = v => { const s = str(v), n = LEVEL_OLD[s] || s; return LEVELS.some(l => l[0] === n) ? n : ''; };

  // d: {rows, status} 또는 {error}. rows: didako_base_list의 줄, status: didako_base_guides_status의 { 교재 id: {lessons, chars, updatedAt} }
  function render(d) {
    const st = { rows: (d && d.rows) || [], status: (d && d.status) || {}, error: (d && d.error) || '', cur: null, lesson: null, guides: {}, gerr: '', work: null,
      busy: false, err: '', note: '', ask: null, plan: null, results: null };
    const sec = el('section', { class: 'bk' });
    const redraw = () => { sec.replaceChildren(...build()); };
    const rowOf = id => st.rows.find(r => r && r.id === id) || null;
    const dataOf = id => { const r = rowOf(id); return r && isObj(r.data) ? r.data : null; };
    const legacy = id => { const x = dataOf(id); return !!x && isObj(x.guides); };   // 예전 앱 관리자 화면이 책 줄에 본문까지 넣어 둔 것(앱은 이것을 먼저 보여 준다)
    const titleOf = id => { const x = dataOf(id); return x && str(x.title).trim() ? str(x.title) : id; };
    const ids = () => {
      const out = st.rows.filter(r => r && ID.test(str(r.id))).map(r => r.id);
      Object.keys(st.status).forEach(k => { if (!out.includes(k)) out.push(k); });
      return out;
    };
    async function refresh() {
      const r = await Promise.all([api.baseList(), api.baseGuidesStatus().catch(() => st.status)]);
      st.rows = r[0] || []; st.status = r[1] || {};
    }
    async function run(fn, okMsg) {
      if (st.busy) return false;
      st.busy = true; st.err = ''; st.note = ''; redraw();
      try { await fn(); if (okMsg) st.note = okMsg; st.busy = false; redraw(); return true; }
      catch (e) {
        if (e && (e.code === 'login' || e.code === 'forbidden')) { st.busy = false; return fail(e); }
        st.err = e && e.message ? e.message : '서버가 받지 못했어요.'; st.busy = false; redraw(); return false;
      }
    }
    const fail = e => { toast(e.message || '다시 로그인해 주세요.'); return false; };

    // 본문(질문 자료)은 열 때 한 번 받아 둔다. 서버가 앱 사용자에게 주는 판과 같다
    async function loadGuides(id) {
      if (st.guides[id]) return;
      st.gerr = '';
      try {
        const r = await api.baseGuides(id);
        st.guides[id] = isObj(r && r.guides) ? r.guides : {};
      } catch (e) { st.gerr = e && e.message ? e.message : '본문을 받지 못했어요.'; }
    }
    async function open(id) {
      st.cur = id; st.lesson = null; st.work = null; st.err = ''; st.note = ''; st.ask = null; st.gerr = '';
      redraw(); window.scrollTo(0, 0);
      if (!st.guides[id] && st.status[id] || legacy(id)) { await loadGuides(id); if (st.cur === id) redraw(); }
    }
    const back = () => { st.cur = null; st.lesson = null; st.work = null; st.err = ''; st.note = ''; st.ask = null; redraw(); window.scrollTo(0, 0); };

    // ---- 공개·숨김 ----
    const hideBook = (id, on) => run(async () => { await api.baseHide(id, on); st.ask = null; await refresh(); },
      on ? '숨겼어요. 공동체가 새로 고르는 곳에서 빠져요(이미 읽는 곳은 그대로 읽어요).' : '공개했어요. 공동체가 새로 고르는 곳에 보여요.');

    // ---- 예전 고친 판 정리: 서버가 앱 사용자에게 주던 본문을 본문 표로 옮기고, 책 줄에서는 본문을 뺀다 ----
    const clean = id => run(async () => {
      await loadGuides(id);
      if (!st.guides[id] || !Object.keys(st.guides[id]).length) throw { message: '옮길 본문을 받지 못했어요. 잠시 뒤 다시 해 주세요.' };
      await api.baseGuidesSeed(id, st.guides[id]);
      await api.baseSave(id, strip(dataOf(id)));
      st.ask = null; await refresh(); delete st.guides[id];
      await loadGuides(id);
    }, '정리했어요. 이제 본문은 서버 본문 표 한 곳에만 있어요.');

    // ---- 책 정보 고치기 ----
    function infoForm(id) {
      const x = dataOf(id), f = { title: str(x.title), coverName: str(x.coverName), kind: str(x.kind), range: str(x.range), source: str(x.source), level: levelOf(x.level), levelNote: str(x.levelNote) };
      const inp = (k, label, max, ph) => el('div', null, el('label', { class: 'f', for: 'bk-' + k }, label),
        el('input', { class: 'field', id: 'bk-' + k, type: 'text', maxlength: String(max), value: f[k], placeholder: ph || null, autocomplete: 'off', oninput: ev => { f[k] = ev.target.value; } }));
      const lvl = el('select', { class: 'field', id: 'bk-level', onchange: ev => { f.level = ev.target.value; } },
        ...LEVELS.map(([v, n]) => el('option', { value: v, selected: v === f.level }, n)));
      const save = () => {
        if (!f.title.trim()) { st.err = '제목을 적어 주세요.'; st.note = ''; return redraw(); }
        const nd = clone(x);
        nd.title = f.title.trim(); nd.coverName = f.coverName.trim(); nd.kind = f.kind.trim() || '자유 모임'; nd.range = f.range.trim(); nd.source = f.source.trim();
        nd.level = f.level; nd.levelNote = f.levelNote.trim();
        if (bytes(nd) > MAX) { st.err = '책 정보가 너무 길어요.'; st.note = ''; return redraw(); }
        run(async () => { await api.baseSave(id, nd); await refresh(); }, '책 정보를 저장했어요.');
      };
      return el('div', { class: 'card aa-form' }, el('h2', null, '책 정보'),
        inp('title', '제목', 100), inp('coverName', '표지에 쓰는 이름', 60, '비우면 제목을 써요'), inp('kind', '종류', 20, '예: 자유 모임'),
        inp('range', '본문 범위', 60, '예: 요한복음 1~15장'), inp('source', '바탕 책·출처', 100),
        el('div', null, el('label', { class: 'f', for: 'bk-level' }, '난이도'), lvl),
        inp('levelNote', '난이도 설명', 30),
        el('p', { class: 'hint' }, '표지 그림과 색은 앱 파일에 있어서 여기서 바꾸지 않아요.'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: save }, '책 정보 저장')));
    }

    // ---- 과 고치기 ----
    function openLesson(id, no) {
      const x = dataOf(id), L = x && (x.lessons || []).find(l => Number(l.no) === no) || {};
      const g = st.guides[id] && st.guides[id][String(no)];
      st.lesson = no; st.err = ''; st.note = ''; st.ask = null;
      st.work = { meta: { name: str(L.name), ref: str(L.ref), intro: str(L.intro), body: str(L.body), wrap: str(L.wrap) }, guide: g ? clone(g) : null };
      redraw(); window.scrollTo(0, 0);
    }
    function saveLesson(id, no) {
      const w = st.work, x = dataOf(id);
      if (!w.meta.name.trim()) { st.err = '과 이름을 적어 주세요.'; st.note = ''; return redraw(); }
      const nd = clone(x), L = nd.lessons.find(l => Number(l.no) === no);
      Object.assign(L, { name: w.meta.name.trim(), ref: w.meta.ref.trim(), intro: w.meta.intro.trim(), body: w.meta.body.trim(), wrap: w.meta.wrap.trim() });
      const metaChanged = !same(nd, x);
      let ng = null, gChanged = false;
      if (w.guide && st.guides[id]) {
        ng = clone(st.guides[id]); ng[String(no)] = w.guide;
        gChanged = !same(ng, st.guides[id]);
        if (gChanged && bytes(ng) > MAX) { st.err = '본문이 너무 길어요(한 권 512KB까지). 이 과를 줄여 주세요.'; st.note = ''; return redraw(); }
      }
      if (!metaChanged && !gChanged) { st.note = '바뀐 곳이 없어요.'; st.err = ''; return redraw(); }
      run(async () => {
        if (gChanged) { await api.baseGuidesSeed(id, ng); st.guides[id] = ng; }
        if (metaChanged) await api.baseSave(id, nd);
        await refresh();
        const g = st.guides[id] && st.guides[id][String(no)];
        st.work = { meta: { name: str(w.meta.name).trim(), ref: w.meta.ref.trim(), intro: w.meta.intro.trim(), body: w.meta.body.trim(), wrap: w.meta.wrap.trim() }, guide: g ? clone(g) : null };
      }, '저장했어요. 앱에서는 다음에 이 교재를 열 때부터 새 글이 보여요.');
    }
    const ta = (label, get, set, rows, max, help) => {
      const t = el('textarea', { class: 'field bk-ta', rows: String(rows), maxlength: String(max || 20000), 'aria-label': label, oninput: ev => set(ev.target.value) });
      t.value = get();
      return el('div', { class: 'bk-f' }, el('span', { class: 'label' }, label), t, help ? el('p', { class: 'hint' }, help) : null);
    };
    const line = (label, get, set, max) => {
      const t = el('input', { class: 'field', type: 'text', maxlength: String(max || 200), 'aria-label': label, autocomplete: 'off', oninput: ev => set(ev.target.value) });
      t.value = get();
      return el('div', { class: 'bk-f' }, el('span', { class: 'label' }, label), t);
    };
    // 질문 한 칸: 읽을 글(kind read)은 제목·글, 질문은 질문·덧붙임·인도자 도움·성경 구절(한 줄에 하나). 그림 칸은 그대로 둔다
    function questionEd(q, i) {
      const kids = [];
      if (q.kind === 'read') {
        kids.push(line('읽을 글 제목', () => str(q.h), v => { q.h = v; }, 100), ta('읽을 글', () => str(q.t), v => { q.t = v; }, 12, 12000));
        if (Array.isArray(q.imgs) && q.imgs.length) kids.push(el('p', { class: 'hint' }, '그림 ' + q.imgs.length + '장이 붙어 있어요. 여기서는 바꿀 수 없고 그대로 유지돼요.'));
      } else {
        kids.push(ta('질문', () => str(q.t), v => { q.t = v; }, 3, 1000), line('덧붙이는 말', () => str(q.sub), v => { q.sub = v; }, 300),
          ta('인도자 도움', () => str(q.lead), v => { q.lead = v; }, 3, 1500), ta('성경 구절(한 줄에 하나)', () => (Array.isArray(q.vs) ? q.vs : []).join('\n'), v => { q.vs = v.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20); }, 2, 600));
      }
      return el('div', { class: 'bk-q' }, el('p', { class: 'eyebrow' }, (q.kind === 'read' ? '읽을 글 ' : '질문 ') + (i + 1)), ...kids);
    }
    function lessonView(id, no) {
      const w = st.work, kids = [];
      const m = w.meta;
      kids.push(el('button', { class: 'link bk-back', type: 'button', onclick: () => { st.lesson = null; st.work = null; st.err = ''; st.note = ''; redraw(); } }, '‹ ' + titleOf(id)));
      kids.push(el('h1', null, no + '과 고치기'));
      kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '과 정보'),
        line('과 이름', () => m.name, v => { m.name = v; }, 100), line('성경 장절', () => m.ref, v => { m.ref = v; }, 200),
        ta('한 줄 소개', () => m.intro, v => { m.intro = v; }, 2, 300), ta('이번 과에서 읽는 내용', () => m.body, v => { m.body = v; }, 3, 1000), ta('다음 모임 전까지', () => m.wrap, v => { m.wrap = v; }, 2, 600)));
      if (!w.guide) {
        kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.gerr || '이 과의 본문이 서버에 없어요. 교재 파일을 올리면 여기서 고칠 수 있어요.')));
      } else {
        const g = w.guide;
        kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '인도자 안내'), ta('이 과를 이끄는 법', () => str(g.guide), v => { g.guide = v; }, 6, 4000)));
        (Array.isArray(g.stages) ? g.stages : []).forEach((s, si) => {
          kids.push(el('div', { class: 'card aa-form' }, el('h2', null, (si + 1) + '단계'), line('단계 이름', () => str(s.name), v => { s.name = v; }, 60),
            ...(Array.isArray(s.qs) ? s.qs : []).map((q, qi) => questionEd(q, qi))));
        });
        if (Array.isArray(g.triple) && g.triple.length) {
          kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '깊이 묵상하기'),
            ...g.triple.map((t, ti) => el('div', { class: 'bk-q' }, el('p', { class: 'eyebrow' }, str(t.who) || ('칸 ' + (ti + 1))), ta('질문', () => str(t.t), v => { t.t = v; }, 2, 600)))));
        }
        kids.push(el('p', { class: 'hint' }, '질문·읽을 글의 개수와 순서는 여기서 바꾸지 않아요. 크게 바꾸려면 교재 파일을 올려 주세요.'));
      }
      if (st.note) kids.push(el('p', { class: 'msg', role: 'status' }, st.note));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      kids.push(el('div', { class: 'bk-bar' }, el('button', { class: 'btn', type: 'button', disabled: st.busy, onclick: () => saveLesson(id, no) }, st.busy ? '저장하는 중이에요' : '저장'),
        el('button', { class: 'btn ghost', type: 'button', disabled: st.busy, onclick: () => { st.lesson = null; st.work = null; st.err = ''; st.note = ''; redraw(); } }, '목록으로')));
      return kids;
    }

    // ---- 내보내기: 서버에 있는 지금 판을 교재 파일 한 개로 받는다(종이책 원고·백업·다시 올리기에 쓴다) ----
    async function exportBook(id) {
      if (st.busy) return;
      st.err = ''; st.note = '';
      await run(async () => {
        await loadGuides(id);
        if (!st.guides[id]) throw { message: st.gerr || '본문을 받지 못했어요.' };
        const x = dataOf(id), r = rowOf(id);
        const out = { format: 'koinobia-didako-book', book: id, startHidden: !!(r && r.hidden), guides: st.guides[id] };
        if (x) out.data = strip(x);
        const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = Csv.safe(id) + '.book.json'; a.hidden = true;
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }, '내려받았어요. 이 파일에는 교재 본문이 들어 있으니 공개된 곳에 올리지 마세요.');
    }

    // ---- 교재 파일 올리기 ----
    // 파일 모양: {format?, book, startHidden?, data?, guides}. data는 책 정보·과 목록, guides는 { 과 번호: 본문 }.
    // 옛 모양 {book, guides}(본문만)도 받는다. 서버가 같은 검사를 한 번 더 한다
    async function readFile(f) {
      const name = str(f.name).slice(0, 60);
      if (f.size > 1.6 * 1024 * 1024) return { name, error: '파일이 너무 커요(1.5MB 이하).' };
      let j;
      try { j = JSON.parse(await f.text()); } catch (e) { return { name, error: '교재 파일이 아니에요.' }; }
      const id = isObj(j) && typeof j.book === 'string' ? j.book : '';
      if (!ID.test(id) || /^db/.test(id)) return { name, error: '교재 번호의 모양이 맞지 않아요.' };
      let data = isObj(j.data) ? clone(j.data) : null, guides = isObj(j.guides) ? j.guides : null;
      if (data && isObj(data.guides)) { if (!guides) guides = data.guides; delete data.guides; }
      if (!guides || !Object.keys(guides).length || Object.keys(guides).some(k => !NO.test(k) || !isObj(guides[k]))) return { name, error: '본문의 모양이 맞지 않아요.' };
      if (bytes(guides) > MAX) return { name, error: '본문이 너무 길어요(512KB까지).' };
      if (data) {
        const ls = Array.isArray(data.lessons) ? data.lessons : [];
        if (!str(data.title).trim() || !ls.length || ls.some(l => !isObj(l) || !Number.isInteger(l.no) || l.no < 1 || l.no > 999 || !str(l.name).trim())) return { name, error: '책 정보의 모양이 맞지 않아요.' };
        if (bytes(data) > MAX) return { name, error: '책 정보가 너무 길어요.' };
        const a = ls.map(l => String(l.no)).sort().join(','), b = Object.keys(guides).sort().join(',');
        if (a !== b) return { name, error: '과 목록(' + ls.length + '과)과 본문(' + Object.keys(guides).length + '과)의 과 번호가 달라요.' };
      }
      return { name, id, data, guides, startHidden: j.startHidden === true, lessons: Object.keys(guides).length, chars: chars(guides) };
    }
    async function pick(files) {
      if (st.busy || !files || !files.length) return;
      st.busy = true; st.err = ''; st.note = ''; st.results = null; redraw();
      try {
        await refresh();
        const plan = [];
        for (const f of Array.from(files).slice(0, 20)) plan.push(await readFile(f));
        st.plan = plan;
      } catch (e) { st.err = e && e.message ? e.message : '서버가 답하지 않아요.'; }
      st.busy = false; redraw();
    }
    async function apply() {
      const items = (st.plan || []).filter(p => !p.error);
      st.plan = null; st.results = [];
      await run(async () => {
        for (const p of items) {
          const r = rowOf(p.id);
          try {
            // 책 줄이 없는 처음 올리는 교재는 숨긴 채로 두어야 하면 먼저 숨김 줄을 만든다(그다음 저장해도 숨김은 그대로다)
            if (!r && p.startHidden) await api.baseHide(p.id, true);
            await api.baseGuidesSeed(p.id, p.guides);
            if (p.data) await api.baseSave(p.id, p.data);
            else if (r && legacy(p.id)) await api.baseSave(p.id, strip(r.data));   // 본문만 올린 경우에도 예전 고친 판이 앞서지 않게 책 줄에서 본문을 뺀다
            delete st.guides[p.id];
            st.results.push({ name: p.name, ok: true, text: p.id + ' · ' + p.lessons + '과를 올렸어요.' });
          } catch (e) {
            if (e && (e.code === 'login' || e.code === 'forbidden')) throw e;
            st.results.push({ name: p.name, ok: false, text: e && e.message ? e.message : '서버가 받지 못했어요.' });
          }
        }
        await refresh();
      });
    }

    // ---- 화면 ----
    function chip(t, warn) { return el('span', { class: warn ? 'ch-todo warn' : 'own-tag' }, t); }
    function card(id) {
      const r = rowOf(id), x = dataOf(id), s = st.status[id], hid = !!(r && r.hidden), gone = !!(r && r.removed);
      const n = x && Array.isArray(x.lessons) ? x.lessons.length : (s ? Number(s.lessons) || 0 : 0);
      const chips = [];
      if (gone) chips.push(chip('삭제됨', true));
      else if (!r) chips.push(chip('공개 여부는 앱 파일 기준'));
      else chips.push(chip(hid ? '숨김' : '공개'));
      if (legacy(id)) chips.push(chip('예전 고친 판이 앞서요', true));
      if (!s) chips.push(chip('서버에 본문 없음', true));
      const lines = [el('span', { class: 'hint' }, [id, n ? n + '과' : '', s ? '본문 ' + (Number(s.chars) || 0).toLocaleString('ko-KR') + '자 · ' + when(s.updatedAt) : ''].filter(Boolean).join(' · '))];
      const acts = [el('button', { class: 'btn small ghost', type: 'button', onclick: () => open(id) }, '열기')];
      if (r && !gone) {
        acts.push(el('button', { class: 'link', type: 'button', disabled: st.busy, onclick: () => { st.ask = { id, on: !hid }; redraw(); } }, hid ? '공개하기' : '숨기기'));
      }
      const ask = st.ask && st.ask.id === id ? el('div', { class: 'aa-link' },
        el('p', { class: 'msg' }, st.ask.on ? '숨길까요? 공동체가 새로 고르는 곳에서 빠져요. 이미 읽는 곳은 그대로 읽어요.' : '공개할까요? 앱의 모든 공동체가 이 교재를 고를 수 있게 돼요.'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => hideBook(id, st.ask.on) }, st.ask.on ? '숨기기' : '공개하기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.ask = null; redraw(); } }, '돌아가기'))) : null;
      return el('article', { class: 'card aa-card bk-card' }, el('div', { class: 'aa-head' }, el('h2', { class: 'bk-title' }, titleOf(id))), el('div', { class: 'ch-todos' }, ...chips), ...lines, el('div', { class: 'actions' }, ...acts), ask);
    }
    function uploadCard() {
      const kids = [el('h2', null, '교재 파일 올리기'),
        el('p', { class: 'hint' }, '교재 파일(.json)을 골라 서버에 올려요. 여러 개를 한꺼번에 골라도 돼요. 같은 교재는 파일의 글로 바뀌어요.')];
      const input = el('input', { type: 'file', accept: '.json,application/json', multiple: true, hidden: true, onchange: ev => { const f = Array.from(ev.target.files || []); ev.target.value = ''; pick(f); } });
      if (st.plan) {
        kids.push(el('ul', { class: 'aa-loglist' }, ...st.plan.map(p => {
          if (p.error) return el('li', null, el('b', null, p.name), ' ', el('span', { class: 'aa-err' }, p.error));
          const r = rowOf(p.id), s = st.status[p.id], over = (r && r.data) || s;
          return el('li', null, el('b', null, p.id), ' · 파일 ' + p.lessons + '과 ' + p.chars.toLocaleString('ko-KR') + '자',
            over ? el('span', { class: 'hint' }, ' — 서버에 있는 판' + (s ? '(' + (Number(s.lessons) || 0) + '과 ' + (Number(s.chars) || 0).toLocaleString('ko-KR') + '자)' : '') + '이 이 파일의 글로 바뀌어요' + (legacy(p.id) ? '. 예전 고친 판도 사라져요' : '')) : el('span', { class: 'hint' }, ' — 서버에 처음 올려요' + (!r && p.startHidden ? '(숨긴 채로)' : '')));
        })));
        const ok = st.plan.filter(p => !p.error).length;
        kids.push(el('div', { class: 'actions' },
          ok ? el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: apply }, ok + '권 올리기') : null,
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.plan = null; redraw(); } }, '그만두기')));
        if (ok) kids.push(el('p', { class: 'hint' }, '서버의 글이 바뀌면 되돌릴 수 없어요. 걱정되면 먼저 해당 교재를 열어 [내려받기]로 지금 판을 받아 두세요.'));
      } else {
        kids.push(el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => input.click() }, st.busy ? '확인하는 중이에요' : '교재 파일 고르기'), input));
      }
      if (st.results) kids.push(el('ul', { class: 'aa-loglist' }, ...st.results.map(r => el('li', null, el('b', null, r.name), ' ', el('span', { class: r.ok ? 'hint' : 'aa-err' }, r.text)))));
      return el('div', { class: 'card aa-form bk-upload' }, ...kids);
    }
    function detail(id) {
      if (st.lesson != null && st.work) return lessonView(id, st.lesson);
      const r = rowOf(id), x = dataOf(id), s = st.status[id], kids = [];
      kids.push(el('button', { class: 'link bk-back', type: 'button', onclick: back }, '‹ 교재 목록'));
      kids.push(el('h1', null, titleOf(id)));
      const chips = [];
      if (r && r.removed) chips.push(chip('삭제됨', true)); else if (!r) chips.push(chip('공개 여부는 앱 파일 기준')); else chips.push(chip(r.hidden ? '숨김' : '공개'));
      kids.push(el('div', { class: 'ch-todos' }, ...chips, el('span', { class: 'hint' }, id)));
      if (st.note) kids.push(el('p', { class: 'msg', role: 'status' }, st.note));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (legacy(id)) {
        kids.push(el('div', { class: 'card aa-card' }, el('p', { class: 'msg' }, '예전 앱 관리자 화면에서 고친 판이 책 줄에 들어 있어요. 앱은 이 판을 서버 본문보다 먼저 보여 줘요. 정리하면 지금 앱 사용자가 보는 본문을 서버 본문 표로 옮기고, 책 줄에서는 본문을 빼요. 책 정보(제목·과 이름)는 그대로 남아요.'),
          el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => clean(id) }, st.busy ? '정리하는 중이에요' : '정리하기'))));
      }
      if (!x) {
        kids.push(el('div', { class: 'card aa-card' }, el('p', { class: 'msg' }, '이 교재의 책 정보(제목·과 목록)가 서버에 없어요. 아래 [교재 파일 올리기]로 파일을 올리면 여기서 고칠 수 있어요.')));
      } else if (!legacy(id)) {
        kids.push(infoForm(id));
      }
      const L = x && Array.isArray(x.lessons) ? x.lessons.slice().sort((a, b) => a.no - b.no) : [];
      if (L.length) {
        kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '과 목록 ' + L.length + '개'),
          el('ul', { class: 'bk-lessons' }, ...L.map(l => el('li', null,
            el('div', { class: 'bk-ln' }, el('b', null, l.no + '과 ' + str(l.name)), el('span', { class: 'hint' }, str(l.ref))),
            el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy || legacy(id) || (!!s && !st.guides[id] && !st.gerr), onclick: () => openLesson(id, Number(l.no)) }, '고치기'))))));
        if (legacy(id)) kids.push(el('p', { class: 'hint' }, '과를 고치려면 먼저 위에서 정리해 주세요.'));
      }
      if (s) kids.push(el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy, onclick: () => exportBook(id) }, '내려받기(교재 파일)')));
      kids.push(uploadCard());
      return kids;
    }
    function build() {
      const head = UI.withInfo(el('h1', null, '교재'), ['디다코 기본 교재의 원본은 서버 한 곳이에요. 여기서 고치면 앱이 다음에 그 교재를 열 때부터 새 글을 보여요.',
        '공개·숨김, 책 정보와 과 이름, 과별 본문(질문·읽을 글)을 고치고, 교재 파일(.json)로 한꺼번에 올리거나 내려받아요.',
        '질문·읽을 글의 개수를 늘리거나 줄이는 큰 고침, 새 교재 만들기, 제본용 PDF는 아직 앱이나 교재 파일로 해요.'], { label: '교재 도움말' });
      if (st.error) return [head, el('div', { class: 'card' }, el('p', { class: 'msg' }, st.error))];
      if (st.cur && !st.rows.concat(Object.keys(st.status)).length) st.cur = null;
      if (st.cur) return detail(st.cur);
      const all = ids(), kids = [head];
      kids.push(el('p', { class: 'aa-sum' }, '서버에 있는 교재 ' + all.length + '권 · 공개 ' + all.filter(i => { const r = rowOf(i); return r && !r.hidden && !r.removed; }).length + ' · 숨김 ' + all.filter(i => { const r = rowOf(i); return r && r.hidden; }).length));
      if (st.note) kids.push(el('p', { class: 'msg', role: 'status' }, st.note));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!all.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '서버에 올라간 교재가 아직 없어요. 아래에서 교재 파일을 올려 주세요.')));
      else kids.push(el('div', { class: 'aa-grid' }, ...all.map(card)));
      kids.push(uploadCard());
      return kids;
    }
    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { books: { render } });
})();
