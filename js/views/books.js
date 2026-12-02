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
      busy: false, err: '', note: '', ask: null, plan: null, results: null, tab: 'write', base: null, leave: false, pvLeader: false, print: null, printErr: '', pf: null };
    let qSerial = 0;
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
      if (!st.print && !st.printErr) { await loadPrint(); if (st.cur === id && st.lesson == null) redraw(); }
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

    // ---- 과 고치기: 앱의 교재 만들기 과 편집과 같은 틀(쓰기/미리보기, 단계 카드, 질문·읽을 글 추가·복제·위아래·지우기)이다 ----
    // 고친 것은 [저장]을 누를 때만 서버에 간다(글자와 단계·질문 구조 모두). 과 추가·복제·지우기는 누르면 바로 서버에 간다
    const newQid = () => 'q' + Date.now().toString(36) + (++qSerial);
    const newTriple = () => [['아버지', '이 본문에서 알 수 있는 하나님은 어떤 분이신가요?'], ['아들', '이 본문은 예수님을 어떻게 가리키나요?'], ['성령', '오늘 성령님은 나를 어디로 이끄시는 것 같나요?']].map(([who, t]) => ({ id: newQid(), who, t }));
    const newGuide = () => ({ guide: '', stages: ['마음 열기', '말씀 관찰', '말씀 해석', '삶에 적용'].map(name => ({ name, qs: [] })), triple: newTriple() });
    const metaOf = L => ({ name: str(L.name), ref: str(L.ref), intro: str(L.intro), body: str(L.body), wrap: str(L.wrap) });
    const keepY = fn => { const y = window.scrollY; fn(); redraw(); window.scrollTo(0, y); };
    function openLesson(id, no) {
      const x = dataOf(id), L = x && (x.lessons || []).find(l => Number(l.no) === no) || {};
      const g = st.guides[id] && st.guides[id][String(no)];
      st.lesson = no; st.err = ''; st.note = ''; st.ask = null; st.tab = 'write'; st.leave = false; st.pvLeader = false;
      st.work = { meta: metaOf(L), guide: g ? clone(g) : null };
      st.base = clone(st.work);
      redraw(); window.scrollTo(0, 0);
    }
    const dirty = () => !!st.work && !same(st.work, st.base);
    function saveLesson(id, no) {
      const w = st.work, x = dataOf(id);
      if (!w.meta.name.trim()) { st.err = '과 제목을 적어 주세요.'; st.note = ''; return redraw(); }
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
        st.work = { meta: metaOf(nd.lessons.find(l => Number(l.no) === no) || {}), guide: g ? clone(g) : null };
        st.base = clone(st.work);
      }, '저장했어요. 앱에서는 다음에 이 교재를 열 때부터 새 글이 보여요.');
    }
    // 과 하나를 더하거나(끝에), 복제하거나, 마지막 과를 지운다. 책 줄과 본문 표를 함께 바꾼다
    function lessonOp(id, kind, no) {
      const x = dataOf(id), s0 = st.guides[id];
      if (!x || !s0) { st.err = '본문을 받은 뒤에 할 수 있어요.'; return redraw(); }
      const nd = clone(x), ng = clone(s0), last = Math.max(0, ...nd.lessons.map(l => Number(l.no)));
      let go = null, msg = '';
      if (kind === 'add' || kind === 'dup') {
        if (last >= 999) { st.err = '과는 999번까지예요.'; return redraw(); }
        const n = last + 1, src = nd.lessons.find(l => Number(l.no) === no);
        const L = kind === 'dup' && src ? Object.assign(clone(src), { no: n, name: str(src.name) + ' (복사본)' }) : { no: n, name: '', ref: '', intro: '', body: '', wrap: '', date: '', state: 'upcoming' };
        const g = kind === 'dup' && ng[String(no)] ? clone(ng[String(no)]) : newGuide();
        g.stages.forEach(s => (s.qs || []).forEach(q => { q.id = newQid(); })); (g.triple || []).forEach(t => { t.id = newQid(); });
        nd.lessons.push(L); ng[String(n)] = g; go = n; msg = kind === 'dup' ? '과를 복제했어요.' : '과를 더했어요. 제목을 적고 저장해 주세요.';
      } else {
        if (nd.lessons.length <= 1 || Number(no) !== last) { st.err = '마지막 과만 지울 수 있어요(번호가 비지 않게).'; st.note = ''; return redraw(); }
        nd.lessons = nd.lessons.filter(l => Number(l.no) !== no); delete ng[String(no)]; msg = '과를 지웠어요.';
      }
      if (bytes(ng) > MAX || bytes(nd) > MAX) { st.err = '한 권이 너무 길어요(512KB까지).'; st.note = ''; return redraw(); }
      run(async () => {
        await api.baseGuidesSeed(id, ng); st.guides[id] = ng;
        await api.baseSave(id, nd);
        await refresh();
        st.ask = null;
        if (go != null) openLesson(id, go); else { st.lesson = null; st.work = null; }
      }, msg);
    }
    // 단계·질문 구조 바꾸기(저장 전에는 화면에서만 바뀐다)
    const sg = () => st.work.guide;
    const qOp = (si, qi, act) => keepY(() => {
      const s = sg().stages[si]; if (!s) return;
      if (act === 'add') s.qs.push({ id: newQid(), t: '', sub: '', vs: [], lead: '' });
      else if (act === 'read') s.qs.push({ id: newQid(), kind: 'read', h: '', t: '', vs: [] });
      else {
        const q = s.qs[qi]; if (!q) return;
        if (act === 'dup') s.qs.splice(qi + 1, 0, Object.assign(clone(q), { id: newQid() }));
        else if (act === 'del') s.qs.splice(qi, 1);
        else { const t = qi + (act === 'up' ? -1 : 1); if (t < 0 || t >= s.qs.length) return; [s.qs[qi], s.qs[t]] = [s.qs[t], s.qs[qi]]; }
      }
    });
    const stageOp = (si, act) => keepY(() => {
      if (act === 'add') sg().stages.push({ name: '', qs: [] });
      else if (act === 'del' && sg().stages.length > 1) sg().stages.splice(si, 1);
    });
    const ta = (label, get, set, rows, max, help) => {
      const t = el('textarea', { class: 'field bk-ta', rows: String(rows), maxlength: String(max || 20000), 'aria-label': label, oninput: ev => set(ev.target.value) });
      t.value = get();
      return el('div', { class: 'bk-f' }, el('span', { class: 'label' }, label), t, help ? el('p', { class: 'hint' }, help) : null);
    };
    const line = (label, get, set, max, ph) => {
      const t = el('input', { class: 'field', type: 'text', maxlength: String(max || 200), placeholder: ph || null, 'aria-label': label, autocomplete: 'off', oninput: ev => set(ev.target.value) });
      t.value = get();
      return el('div', { class: 'bk-f' }, el('span', { class: 'label' }, label), t);
    };
    const isRead = q => !!q && q.kind === 'read';
    const qNo = (s, qi) => s.qs.slice(0, qi).filter(q => !isRead(q)).length + 1;
    const vsLine = (q, label, ph) => line(label, () => (Array.isArray(q.vs) ? q.vs : []).join(', '), v => { q.vs = v.split(',').map(s => s.trim()).filter(Boolean).slice(0, 20); }, 300, ph);
    function questionEd(s, si, q, qi) {
      const tool = (act, label) => el('button', { class: 'btn ghost small', type: 'button', 'aria-label': label + ' ' + (qi + 1) + '번째', disabled: (act === 'up' && qi === 0) || (act === 'down' && qi === s.qs.length - 1), onclick: () => qOp(si, qi, act) }, label);
      const kids = [el('div', { class: 'bk-qhead' }, el('p', { class: 'bk-pills' }, el('span', { class: 'own-tag' }, str(s.name) || '단계'), el('span', { class: 'own-tag' }, isRead(q) ? '읽을 글' : qNo(s, qi))),
        el('div', { class: 'bk-tools' }, tool('up', '위로'), tool('down', '아래로'), tool('dup', '복제'), tool('del', '지우기')))];
      if (isRead(q)) {
        kids.push(line('제목 (선택)', () => str(q.h), v => { q.h = v; }, 100), ta('글', () => str(q.t), v => { q.t = v; }, 8, 12000),
          el('p', { class: 'hint' }, '쓸 수 있는 꾸미기: **굵게**  *기울임*  ### 소제목  - 목록  > 인용  | 표 |'),
          vsLine(q, '관련 구절 (선택)', '예: 요한복음 3:16'));
        if (Array.isArray(q.imgs) && q.imgs.length) kids.push(el('p', { class: 'hint' }, '그림 ' + q.imgs.length + '장이 붙어 있어요. 여기서는 바꿀 수 없고 그대로 유지돼요.'));
      } else {
        kids.push(ta('질문', () => str(q.t), v => { q.t = v; }, 3, 1000), line('보조 설명', () => str(q.sub), v => { q.sub = v; }, 300),
          vsLine(q, '관련 구절', '예: 요한복음 10:11, 이사야 5:1~2'), ta('모임장 해설', () => str(q.lead), v => { q.lead = v; }, 3, 1500));
      }
      return el('div', { class: 'bk-q' }, ...kids);
    }
    function writeView(id, no) {
      const w = st.work, m = w.meta, kids = [];
      kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '기본 정보'),
        line('과 제목', () => m.name, v => { m.name = v; }, 100), line('본문 장절', () => m.ref, v => { m.ref = v; }, 200, '예: 요한복음 15:1~8'),
        ta('소개', () => m.intro, v => { m.intro = v; }, 2, 300), ta('이번 과에서 읽는 내용', () => m.body, v => { m.body = v; }, 3, 1000)));
      if (!w.guide) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.gerr || '이 과의 본문이 서버에 없어요. 교재 파일을 올리면 여기서 고칠 수 있어요.'))); }
      else {
        const g = w.guide;
        kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '전체 진행 안내'), ta('모임장에게 보이는 이 과 안내', () => str(g.guide), v => { g.guide = v; }, 5, 4000)));
        g.stages.forEach((s, si) => {
          kids.push(el('section', { class: 'card aa-form' }, el('div', { class: 'bk-stage-head' }, el('span', { class: 'bk-stage-no', 'aria-hidden': 'true' }, si + 1),
            el('div', { class: 'bk-grow' }, line('단계 이름', () => str(s.name), v => { s.name = v; }, 60)),
            g.stages.length > 1 ? el('button', { class: 'link quiet', type: 'button', 'aria-label': (si + 1) + '단계 지우기', onclick: () => stageOp(si, 'del') }, '단계 지우기') : null),
            ...s.qs.map((q, qi) => questionEd(s, si, q, qi)),
            el('div', { class: 'actions bk-stage-add' }, el('button', { class: 'btn ghost small', type: 'button', onclick: () => qOp(si, -1, 'add') }, '질문 추가'),
              el('button', { class: 'btn ghost small', type: 'button', onclick: () => qOp(si, -1, 'read') }, '읽을 글 추가'))));
        });
        kids.push(el('button', { class: 'btn ghost wide', type: 'button', onclick: () => stageOp(-1, 'add') }, '단계 추가'));
        if (Array.isArray(g.triple) && g.triple.length) {
          kids.push(el('div', { class: 'card aa-form' }, el('h2', null, '깊이 묵상하기'),
            ...g.triple.map((t, ti) => el('div', { class: 'bk-q' }, el('p', { class: 'eyebrow' }, str(t.who) || ('칸 ' + (ti + 1))), ta('질문', () => str(t.t), v => { t.t = v; }, 2, 600)))));
        }
        kids.push(el('div', { class: 'card aa-form' }, ta('마무리 적용·기도 안내 (선택)', () => m.wrap, v => { m.wrap = v; }, 3, 600)));
      }
      const last = Math.max(0, ...((dataOf(id) || {}).lessons || []).map(l => Number(l.no)));
      kids.push(el('div', { class: 'actions bk-end' }, el('button', { class: 'btn ghost', type: 'button', disabled: st.busy || dirty() || !st.guides[id], onclick: () => lessonOp(id, 'dup', no) }, '이 과 복제'),
        el('button', { class: 'btn ghost', type: 'button', disabled: st.busy || no !== last, onclick: () => { st.ask = { del: no }; redraw(); } }, '이 과 지우기')));
      if (dirty()) kids.push(el('p', { class: 'hint' }, '복제는 저장한 뒤에 할 수 있어요.'));
      if (no !== last) kids.push(el('p', { class: 'hint' }, '과 번호가 비지 않도록 마지막 과만 지울 수 있어요.'));
      if (st.ask && st.ask.del === no) kids.push(el('div', { class: 'aa-link' }, el('p', { class: 'msg' }, '이 과를 지울까요? 되돌릴 수 없어요. 이 교재를 읽고 있는 공동체가 있으면 그 과가 비어 보일 수 있어요.'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => lessonOp(id, 'del', no) }, '지우기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.ask = null; redraw(); } }, '돌아가기'))));
      return kids;
    }
    // 미리보기: 앱 화면의 차례(단계 → 질문·읽을 글 → 깊이 묵상하기 → 마무리)를 같은 순서로 보인다. 모임장 보기는 해설을 더한다
    function previewView(id, no) {
      const w = st.work, m = w.meta, g = w.guide, lead = st.pvLeader, kids = [];
      kids.push(el('div', { class: 'bk-tabs', role: 'group', 'aria-label': '보는 사람' },
        el('button', { class: 'btn small' + (lead ? ' ghost' : ''), type: 'button', 'aria-pressed': String(!lead), onclick: () => keepY(() => { st.pvLeader = false; }) }, '참여자가 보는 모습'),
        el('button', { class: 'btn small' + (lead ? '' : ' ghost'), type: 'button', 'aria-pressed': String(lead), onclick: () => keepY(() => { st.pvLeader = true; }) }, '모임장이 보는 모습')));
      kids.push(el('section', { class: 'card bk-pv' }, el('p', { class: 'hint' }, titleOf(id)), el('h2', null, '제' + no + '과 ' + (m.name || '(제목을 적어 주세요)')),
        m.ref ? el('span', { class: 'own-tag' }, m.ref) : null, m.intro ? el('p', { class: 'hint' }, m.intro) : null));
      if (!g) return kids.concat(el('div', { class: 'card' }, el('p', { class: 'msg' }, '이 과의 본문이 없어요.')));
      if (lead && g.guide) kids.push(el('section', { class: 'card bk-pv' }, el('p', { class: 'label' }, '전체 진행 안내'), el('p', { class: 'bk-pre' }, g.guide)));
      g.stages.filter(s => s.qs.length).forEach(s => {
        const sec = el('section', { class: 'bk-pv-stage' }, el('h3', null, str(s.name) || '단계'));
        s.qs.forEach((q, qi) => {
          if (isRead(q)) sec.append(el('article', { class: 'card bk-pv' }, el('span', { class: 'own-tag' }, '읽을 글'), q.h ? el('h4', null, q.h) : null, Markdown.render(str(q.t)),
            (q.vs || []).length ? el('p', { class: 'hint' }, q.vs.join(' · ')) : null));
          else sec.append(el('article', { class: 'card bk-pv' }, el('p', { class: 'bk-pills' }, el('span', { class: 'own-tag' }, str(s.name) || '단계'), el('span', { class: 'own-tag' }, qNo(s, qi))),
            el('h4', null, q.t || '(질문을 적어 주세요)'), q.sub ? el('p', { class: 'hint' }, q.sub) : null, (q.vs || []).length ? el('p', { class: 'hint' }, q.vs.join(' · ')) : null,
            lead && q.lead ? el('div', { class: 'aa-link' }, el('p', { class: 'label' }, '모임장'), el('p', { class: 'bk-pre' }, q.lead)) : null));
        });
        kids.push(sec);
      });
      if ((g.triple || []).length) kids.push(el('section', { class: 'card bk-pv' }, el('p', { class: 'label' }, '깊이 묵상하기'), ...g.triple.map(t => el('div', { class: 'bk-q' }, el('b', null, str(t.who)), el('p', null, str(t.t))))));
      if (m.wrap) kids.push(el('section', { class: 'card bk-pv' }, el('p', { class: 'label' }, '마무리 적용·기도 안내'), el('p', { class: 'bk-pre' }, m.wrap)));
      kids.push(el('p', { class: 'hint' }, '실제 앱에서는 글꼴과 색이 조금 달라 보일 수 있어요. 표(| 표 |)는 여기서는 글자로 보여요.'));
      return kids;
    }
    function lessonView(id, no) {
      const kids = [];
      const leave = () => { st.lesson = null; st.work = null; st.base = null; st.err = ''; st.note = ''; st.leave = false; st.ask = null; redraw(); window.scrollTo(0, 0); };
      kids.push(el('button', { class: 'link bk-back', type: 'button', onclick: () => { if (dirty()) { st.leave = true; redraw(); } else leave(); } }, '‹ ' + titleOf(id)));
      kids.push(el('h1', null, '제' + no + '과 편집'));
      kids.push(el('p', { class: 'hint' }, '성경 본문은 붙여 넣지 말고 장절만 적어 주세요. [저장]을 누르면 서버에 올라가요.'));
      kids.push(el('div', { class: 'actions' }, pdfLink('이 과 인쇄(참여자판)', printUrl(id, 'lesson', '&no=' + no + '&who=member'), true, dirty() || st.busy), pdfLink('이 과 인쇄(모임장판)', printUrl(id, 'lesson', '&no=' + no + '&who=leader'), true, dirty() || st.busy)));
      if (dirty()) kids.push(el('p', { class: 'hint' }, '인쇄는 저장한 글로 만들어요. 먼저 저장해 주세요.'));
      kids.push(el('div', { class: 'bk-tabs', role: 'group', 'aria-label': '편집 방식' },
        el('button', { class: 'btn small' + (st.tab === 'write' ? '' : ' ghost'), type: 'button', 'aria-pressed': String(st.tab === 'write'), onclick: () => keepY(() => { st.tab = 'write'; }) }, '쓰기'),
        el('button', { class: 'btn small' + (st.tab === 'preview' ? '' : ' ghost'), type: 'button', 'aria-pressed': String(st.tab === 'preview'), onclick: () => keepY(() => { st.tab = 'preview'; }) }, '미리보기')));
      kids.push(...(st.tab === 'preview' ? previewView(id, no) : writeView(id, no)));
      if (st.leave) kids.push(el('div', { class: 'aa-link' }, el('p', { class: 'msg' }, '저장하지 않은 고침이 있어요. 그래도 목록으로 나갈까요?'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', onclick: leave }, '저장하지 않고 나가기'), el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.leave = false; redraw(); } }, '계속 고치기'))));
      if (st.note) kids.push(el('p', { class: 'msg', role: 'status' }, st.note));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      kids.push(el('div', { class: 'bk-bar' }, el('button', { class: 'btn', type: 'button', disabled: st.busy, onclick: () => saveLesson(id, no) }, st.busy ? '저장하는 중이에요' : '저장'),
        el('button', { class: 'btn ghost', type: 'button', disabled: st.busy, onclick: () => { if (dirty()) { st.leave = true; redraw(); } else leave(); } }, '목록으로'),
        dirty() ? el('span', { class: 'hint' }, '저장하지 않은 고침이 있어요') : null));
      return kids;
    }

    // ---- 종이책(퍼플 규격) PDF: 제본용 책 정보를 서버에 두고, 본문·표지·과 인쇄 PDF는 새 탭(print.html)에서 만든다 ----
    const PAGES_KEY = 'koinobia-admin-print-pages';
    const pagesOf = id => { try { const o = JSON.parse(localStorage.getItem(PAGES_KEY) || '{}'); return Number(o && o[id]) || 0; } catch (e) { return 0; } };
    const BP = () => window.DidakoBookPrint;
    async function loadPrint() {
      st.printErr = '';
      try { const r = await api.basePrintList(); st.print = isObj(r) ? r : {}; }
      catch (e) { st.print = null; st.printErr = e && e.code === 'sql' ? '제본용 책 정보 칸이 서버에 아직 없어요(gbs 서버 SQL 032·033).' : (e && e.message) || '제본용 책 정보를 받지 못했어요.'; }
    }
    // 폼에서 고치는 값은 st.pf = { id, info, base }. 서버에 저장하기 전에는 PDF 쪽이 모르므로, 고친 채로는 PDF 단추를 막는다
    const pfOf = id => {
      if (!st.pf || st.pf.id !== id) { const info = BP().infoOf(id, st.print && st.print[id]); if (info.author === '이준유 + Claude.ai') info.author = '이준유 with Claude.ai'; st.pf = { id, info, base: clone(info) }; }
      return st.pf;
    };
    const printDirty = id => !!st.pf && st.pf.id === id && !same(st.pf.info, st.pf.base);
    const pdfLink = (label, href, ghost, off) => off ? el('span', { class: 'btn small' + (ghost ? ' ghost' : ''), 'aria-disabled': 'true' }, label)
      : el('a', { class: 'btn small' + (ghost ? ' ghost' : ''), href, target: '_blank', rel: 'noopener' }, label);
    const printUrl = (id, kind, extra) => 'print.html?' + (window.AdminDemo ? 'demo&' : '') + 'book=' + encodeURIComponent(id) + '&kind=' + kind + (extra || '');
    function printCard(id) {
      const kids = [el('h2', null, '종이책 만들기(퍼플 규격)')];
      if (st.printErr) return el('div', { class: 'card aa-form' }, ...kids, el('p', { class: 'aa-err', role: 'alert' }, st.printErr));
      if (!st.print) return el('div', { class: 'card aa-form' }, ...kids, el('p', { class: 'hint' }, '책 정보를 받는 중이에요…'));
      const pf = pfOf(id), i = pf.info, pages = pagesOf(id);
      const inp = (label, key, max, ph, mode) => el('div', { class: 'bk-f' }, el('label', { class: 'label', for: 'bkp-' + key }, label),
        el('input', { class: 'field', id: 'bkp-' + key, type: 'text', maxlength: String(max), placeholder: ph || null, autocomplete: 'off', inputmode: mode || null, value: str(i[key]), oninput: ev => { i[key] = ev.target.value; refreshBtns(); } }));
      const area = (label, key, rows, max, help) => el('div', { class: 'bk-f' }, el('label', { class: 'label', for: 'bkp-' + key }, label),
        el('textarea', { class: 'field bk-ta', id: 'bkp-' + key, rows: String(rows), maxlength: String(max), oninput: ev => { i[key] = ev.target.value; refreshBtns(); } }, str(i[key])), help ? el('p', { class: 'hint' }, help) : null);
      const sel = (label, key, rows, toVal) => el('div', { class: 'bk-f' }, el('label', { class: 'label', for: 'bkp-' + key }, label),
        el('select', { class: 'field', id: 'bkp-' + key, onchange: ev => { i[key] = toVal(ev.target.value); refreshBtns(); } }, ...rows.map(([v, n]) => el('option', { value: String(v), selected: String(v) === String(key === 'lines' ? i.lines : i[key]) }, n))));
      const wrapBtns = el('div', { class: 'actions' }), hintEl = el('p', { class: 'hint' }), saveBtn = el('button', { class: 'btn small', type: 'button', onclick: () => save() }, '제본용 책 정보 저장');
      function refreshBtns() {
        wrapBtns.replaceChildren(...btns()); const d = printDirty(id); saveBtn.disabled = st.busy || !d;
        hintEl.textContent = d ? '책 정보를 고친 뒤에는 먼저 [제본용 책 정보 저장]을 눌러 주세요(저장한 값으로 만들어요).' : pages ? '마지막으로 만든 본문은 ' + pages + '쪽이에요. 표지의 책등은 이 쪽수로 셈해요(쪽수×0.0583+0.67mm).' : '표지 PDF는 본문을 한 번 만든 뒤에 만들 수 있어요(책등 폭을 아래에 직접 적어도 돼요).';
      }
      function btns() {
        const off = printDirty(id) || st.busy || legacy(id) || !st.guides[id] && !!st.status[id] && !st.gerr;
        const noSpine = !(Number(i.spine) > 0) && !pages;
        return [pdfLink('본문 PDF 만들기', printUrl(id, 'body'), false, off), pdfLink('빠르게 보기(자리 맞춤 없이)', printUrl(id, 'body', '&fit=0'), true, off),
          pdfLink('표지 PDF 만들기', printUrl(id, 'cover'), true, off || noSpine)];
      }
      const save = () => {
        const nd = Object.assign({}, i, { spine: str(i.spine).replace(/[^\d.]/g, '').slice(0, 8), lines: Number(i.lines) });
        run(async () => {
          const r = await api.basePrintSave(id, nd);
          st.print = Object.assign({}, st.print, { [id]: isObj(r && r.info) ? r.info : nd }); st.pf = null;
        }, '제본용 책 정보를 저장했어요.');
      };
      kids.push(el('p', { class: 'hint' }, '크라운판 176×248mm, 내지 흑백, 재단 여백 3mm, 퍼플 판권 쪽으로 만들어요. 새 탭에서 쪽을 나눈 뒤 [PDF로 저장]을 눌러 받아요. 책 한 권이라 몇 분 걸려요.'));
      kids.push(wrapBtns, hintEl);
      kids.push(el('h2', null, '제본용 책 정보'),
        inp('만든 날(발행일)', 'madeAt', 30, '비우면 PDF를 만드는 날'), inp('ISBN', 'isbn', 30, '예: 979-11-000000-0-0', 'numeric'),
        area('표4 소개 글', 'blurb', 5, 500, '첫 줄은 크게, 줄을 바꾼 뒤의 글은 작게 보여요. 비우면 기본 소개 글이 들어가요.'),
        inp('지은이', 'author', 60), area('지은이 소개(표2)', 'bio', 7, 600, '짧은 한 줄(이름)은 굵게, 줄을 바꾼 글은 문단으로 보여요. 비우면 표2를 비워 둬요.'),
        area('만든 과정(표3)', 'process', 10, 800, "한 줄이 한 단계예요. '제목 | 설명'으로 쓰고, 줄 앞에 +를 붙이면 앞 단계와 나란히 서며, ※로 시작하면 아래 덧붙임 글이에요."),
        sel('질문 밑 쓰는 줄', 'lines', [[0, '없음(읽는 책)'], [2, '두 줄'], [3, '세 줄']], Number),
        inp('책등 폭(mm)', 'spine', 8, pages ? '비우면 쪽수로 셈해요(지금 ' + (Math.round((pages * 0.058333 + 0.666667) * 10) / 10) + 'mm)' : '비우면 본문 쪽수로 셈해요', 'decimal'),
        sel('감수 전 표시', 'review', [['false', '넣지 않기'], ['true', '판권 쪽에 넣기']], v => v === 'true'),
        sel('이 책을 읽는 법 쪽', 'guide', [['true', '넣기'], ['false', '넣지 않기']], v => v !== 'false'));
      kids.push(el('div', { class: 'actions' }, saveBtn)); refreshBtns();
      return el('div', { class: 'card aa-form' }, ...kids);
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
      if (L.length && !legacy(id) && st.guides[id]) kids.push(el('button', { class: 'btn ghost wide', type: 'button', disabled: st.busy, onclick: () => lessonOp(id, 'add') }, '과 추가'));
      if (s && x && !legacy(id)) kids.push(printCard(id));
      if (s) kids.push(el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy, onclick: () => exportBook(id) }, '내려받기(교재 파일)')));
      kids.push(uploadCard());
      return kids;
    }
    function build() {
      const head = UI.withInfo(el('h1', null, '교재'), ['디다코 기본 교재의 원본은 서버 한 곳이에요. 여기서 고치면 앱이 다음에 그 교재를 열 때부터 새 글을 보여요.',
        '공개·숨김, 책 정보와 과 이름, 과별 본문(질문·읽을 글)을 고치고, 교재 파일(.json)로 한꺼번에 올리거나 내려받아요.',
        '교재 안의 [종이책 만들기]에서 본문 PDF(제본용)와 표지 PDF를 만들고, 과 고치기 화면에서 그 과를 A4로 인쇄해요. 새 교재 만들기는 아직 앱이나 교재 파일로 해요.'], { label: '교재 도움말' });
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
