/* 교재: 디다코 기본 교재를 서버에서 관리한다. 화면의 틀과 동작은 디다코 앱의 [디다코 교재 만들기]와 같다(2026-12-03).
   목록(#/books) → 교재 화면(#/books/<id>: 과 목록 · 표지와 정보 · 메뉴) → 과 편집(#/books/<id>/<과>: 쓰기 | 미리보기, PC에서는 나란히)
   → 제본용 PDF 만들기(#/books/<id>/bind: 책 정보 | 본문 · 표지). 주소가 바뀌어도 이 화면 안에서 옮겨 가므로 쓰던 글을 다시 받지 않는다.
   과 편집은 앱처럼 쓰는 대로 서버에 저장한다(잠깐 멈추면 저장, [저장]을 누르면 바로). 저장하지 못한 글은 이 탭에 남겨 두고 다시 열면 이어 쓴다.
   교재는 모두에게 보이는 공개 자료이고 사람이 앱에 적은 기록 내용이 아니다. 교회·사람 단위가 아니며 교회 안의 교재 편성과도 상관없다.
   서버 함수는 gbs 저장소 supabase/005·007·032·034(디다코 번호)에 있고 모두 안에서 앱 관리자를 본다. 이 파일은 api.base*로만 서버를 부른다.
   서버의 교재 글은 모두 textContent·input.value로만 넣는다(UI.el). 읽을 글의 꾸미기는 Markdown.render(글자 노드만)로 그린다.
   교재 줄(didako_base_book.data)에는 책 정보·과 목록만 두고, 본문(질문 자료)은 서버 표 didako_base_guides 한 곳에만 둔다. */
(function () {
  const { el, toast } = UI;
  const MAX = 524288;                                   // 서버가 받는 한 권(책 정보·본문 각각)의 크기 한도
  const ID = /^[a-z0-9][a-z0-9-]{0,63}$/, NO = /^[1-9][0-9]{0,2}$/;
  const LEVELS = [['1', '아주 쉬움'], ['2', '쉬움'], ['3', '보통'], ['4', '어려움'], ['5', '아주 어려움']];
  const LEVEL_OLD = { easy: '2', normal: '3', hard: '4' };
  const KINDS = ['GBS', '새가족반', '가정예배', '주일학교 공과', '자유 모임'];   // 앱의 교재 정보 편집과 같은 다섯 가지
  const SAVE_WAIT = 1500;                               // 쓰기를 멈추고 이만큼 지나면 저장한다(밀리초)
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const str = v => (v == null ? '' : String(v));
  const bytes = v => new TextEncoder().encode(JSON.stringify(v)).length;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const strip = d => { const o = clone(d); delete o.guides; return o; };
  const chars = v => typeof v === 'string' ? v.length : Array.isArray(v) ? v.reduce((n, x) => n + chars(x), 0) : isObj(v) ? Object.values(v).reduce((n, x) => n + chars(x), 0) : 0;
  const hm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const when = v => { const d = new Date(v); return isNaN(d) ? '' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm(d); };
  const levelOf = v => { const s = str(v), n = LEVEL_OLD[s] || s; return LEVELS.some(l => l[0] === n) ? n : ''; };
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const isRead = q => !!q && q.kind === 'read';
  const qNo = (s, qi) => s.qs.slice(0, qi).filter(q => !isRead(q)).length + 1;
  const keyOf = (id, no) => id + ':' + no;

  // ---- 아이콘(앱과 같은 그림). SVG도 글자 노드처럼 요소로만 만든다 ----
  const SVG = 'http://www.w3.org/2000/svg';
  const ICONS = {
    up: [['path', 'M12 19V5M6 11l6-6 6 6']], down: [['path', 'M12 5v14M6 13l6 6 6-6']],
    copy: [['rect', { x: 8, y: 8, width: 11, height: 11, rx: 2 }], ['path', 'M5 15V7a2 2 0 0 1 2-2h8']],
    trash: [['path', 'M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12h9l1-12M10.5 11v5M13.5 11v5']],
    info: [['circle', { cx: 12, cy: 12, r: 8.5 }], ['path', 'M12 11v5.2'], ['circle', { cx: 12, cy: 7.9, r: 0.5 }]],
    back: [['path', 'M14.5 6l-6 6 6 6']], next: [['path', 'M9.5 6l6 6-6 6']]
  };
  function ic(name) {
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'bk-ic'); s.setAttribute('aria-hidden', 'true');
    ICONS[name].forEach(([t, a]) => { const n = document.createElementNS(SVG, t); if (typeof a === 'string') n.setAttribute('d', a); else Object.entries(a).forEach(([k, v]) => n.setAttribute(k, String(v))); s.append(n); });
    return s;
  }

  // ---- 확인 상자(앱의 아래 시트와 같은 쓰임). <dialog>로 띄우고 닫으면 지운다 ----
  function sheet(title, body, buttons) {
    const d = el('dialog', { class: 'bk-dlg', 'aria-label': title });
    const close = () => { if (d.open) d.close(); };
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d) close(); });
    d.append(el('div', { class: 'bk-dlg-in' },
      el('div', { class: 'bk-dlg-head' }, el('h2', null, title), el('button', { class: 'bk-dlg-x', type: 'button', 'aria-label': '닫기', onclick: close }, '×')),
      ...body, el('div', { class: 'bk-dlg-btns' }, ...buttons(close))));
    document.body.append(d); d.showModal();
    return { d, close };
  }
  const ask = (title, text, okLabel, onOk, warn) => sheet(title, [].concat(text).map(t => el('p', { class: 'bk-dlg-t' }, t)), close => [
    el('button', { class: 'btn ghost', type: 'button', onclick: close }, '그만두기'),
    el('button', { class: 'btn' + (warn ? ' warn' : ''), type: 'button', onclick: () => { close(); onOk(); } }, okLabel)]);

  // ---- 주소: #/books, #/books/<id>, #/books/<id>/<과>, #/books/<id>/bind ----
  function parseHash() {
    const m = location.hash.match(/^#\/books(?:\/([a-z0-9][a-z0-9-]{0,63}))?(?:\/([1-9][0-9]{0,2}|bind))?\/?$/);
    return m ? { id: m[1] || null, sub: m[2] || null } : { id: null, sub: null };
  }
  const hashOf = (id, sub) => '#/books' + (id ? '/' + id + (sub != null ? '/' + sub : '') : '');
  let active = null;   // 지금 화면에 붙어 있는 교재 화면. 주소가 바뀌면 app.js가 onHash로 알려 준다

  // 창을 닫으려 할 때 저장하지 못한 과가 있으면 붙잡는다
  window.addEventListener('beforeunload', e => { if (active && active.unsaved()) { e.preventDefault(); e.returnValue = ''; } });
  // 새 탭에서 본문 PDF를 만들고 돌아오면 쪽수 안내를 새로 그린다
  window.addEventListener('focus', () => { if (active && active.sec.isConnected) active.onFocus(); });

  // d: {rows, status} 또는 {error}. rows: didako_base_list의 줄, status: didako_base_guides_status의 { 교재 id: {lessons, chars, updatedAt} }
  function render(d) {
    const st = {
      rows: (d && d.rows) || [], status: (d && d.status) || {}, error: (d && d.error) || '',
      view: 'list', id: null, no: null, guides: {}, gerr: {}, busy: false, err: '',
      work: null, saved: {}, drafts: {}, chain: Promise.resolve(true), timer: 0, pvTimer: 0, save: { state: 'idle', msg: '', at: null },
      tab: 'write', pvLeader: false, leadOpen: true, helpOpen: new Set(), touched: new Set(),
      print: null, printErr: '', pf: null, plan: null, results: null, upBusy: false
    };
    let qSerial = 0;
    const sec = el('section', { class: 'bk' });
    const ui = {};   // 다시 그리지 않고 바꾸는 곳(저장 안내, 미리보기 칸 등)
    const redraw = () => { sec.replaceChildren(...build()); };
    const keepY = fn => { const y = window.scrollY; fn(); redraw(); window.scrollTo(0, y); };
    const rowOf = id => st.rows.find(r => r && r.id === id) || null;
    const dataOf = id => { const r = rowOf(id); return r && isObj(r.data) ? r.data : null; };
    const legacy = id => { const x = dataOf(id); return !!x && isObj(x.guides); };   // 예전 앱 관리자 화면이 책 줄에 본문까지 넣어 둔 것(앱은 이것을 먼저 보여 준다)
    const titleOf = id => { const x = dataOf(id); return x && str(x.title).trim() ? str(x.title) : id; };
    const lessonsOf = id => { const x = dataOf(id); return x && Array.isArray(x.lessons) ? x.lessons.slice().sort((a, b) => a.no - b.no) : []; };
    const ids = () => {
      const out = st.rows.filter(r => r && ID.test(str(r.id))).map(r => r.id);
      Object.keys(st.status).forEach(k => { if (!out.includes(k)) out.push(k); });
      return out;
    };
    const fail = e => { toast(e.message || '다시 로그인해 주세요.'); return false; };
    async function refresh() {
      const r = await Promise.all([api.baseList(), api.baseGuidesStatus().catch(() => st.status)]);
      st.rows = r[0] || []; st.status = r[1] || {};
    }
    // 서버에 보내는 동작 하나: 하는 동안 단추를 막고, 끝나면 알림으로 알린다. 실패하면 화면 위에도 남긴다
    async function run(fn, okMsg) {
      if (st.busy) return false;
      st.busy = true; st.err = ''; redraw();
      try { await fn(); st.busy = false; redraw(); if (okMsg) toast(okMsg); return true; }
      catch (e) {
        st.busy = false;
        if (e && (e.code === 'login' || e.code === 'forbidden')) { redraw(); return fail(e); }
        st.err = e && e.message ? e.message : '서버가 받지 못했어요.'; redraw(); toast(st.err); return false;
      }
    }

    // 본문(질문 자료)은 교재를 열 때 한 번 받아 둔다. 서버가 앱 사용자에게 주는 판과 같다
    async function loadGuides(id) {
      if (st.guides[id]) return true;
      delete st.gerr[id];
      try { const r = await api.baseGuides(id); st.guides[id] = isObj(r && r.guides) ? r.guides : {}; return true; }
      catch (e) { st.gerr[id] = e && e.message ? e.message : '본문을 받지 못했어요.'; return false; }
    }
    const needGuides = id => !st.guides[id] && !st.gerr[id] && (!!st.status[id] || legacy(id));
    async function loadPrint() {
      st.printErr = '';
      try { const r = await api.basePrintList(); st.print = isObj(r) ? r : {}; }
      catch (e) { st.print = null; st.printErr = e && e.code === 'sql' ? '제본용 책 정보 칸이 서버에 아직 없어요(gbs 서버 SQL 032·033).' : (e && e.message) || '제본용 책 정보를 받지 못했어요.'; }
    }

    // ---- 주소에 맞춰 화면을 고른다 ----
    function route() {
      const h = parseHash();
      const next = !h.id ? { view: 'list' } : h.sub === 'bind' ? { view: 'bind', id: h.id } : h.sub ? { view: 'lesson', id: h.id, no: Number(h.sub) } : { view: 'book', id: h.id };
      if (st.work && !(next.view === 'lesson' && next.id === st.id && next.no === st.no)) leaveLesson();
      const changed = next.view !== st.view || next.id !== st.id || next.no !== st.no;
      st.view = next.view; st.id = next.id || null; st.no = next.no || null; st.err = '';
      if (changed) { st.tab = 'write'; st.helpOpen.clear(); }
      if (st.id && !rowOf(st.id) && !st.status[st.id]) { st.view = 'list'; st.id = null; st.no = null; }
      if (st.view === 'lesson') openLesson();
      redraw(); if (changed) window.scrollTo(0, 0);
      const id = st.id;
      if (id && needGuides(id)) loadGuides(id).then(() => { if (st.id === id) { if (st.view === 'lesson') openLesson(); redraw(); } });
      if (id && (st.view === 'bind' || st.view === 'book') && !st.print && !st.printErr) loadPrint().then(() => { if (st.id === id && st.view === 'bind') redraw(); });
    }
    const go = (id, sub) => { const h = hashOf(id, sub); if (location.hash !== h) location.hash = h; else route(); };

    // ======================= 과 편집: 저장 =======================
    const metaOf = L => ({ name: str(L.name), ref: str(L.ref), intro: str(L.intro), body: str(L.body), wrap: str(L.wrap) });
    function serverWork(id, no) {
      const L = lessonsOf(id).find(l => Number(l.no) === no);
      if (!L) return null;
      const g = st.guides[id] && st.guides[id][String(no)];
      return { meta: metaOf(L), guide: g ? clone(g) : null };
    }
    // 과를 연다. 저장하지 못하고 남겨 둔 글이 있으면 그것으로 이어 쓴다
    function openLesson() {
      const id = st.id, no = st.no, key = keyOf(id, no);
      if (st.work && st.workKey === key) return;
      st.work = null; st.workKey = null;
      if (needGuides(id)) return;          // 본문을 받는 중. 받은 뒤 다시 연다
      const w = serverWork(id, no);
      if (!w) return;
      st.saved[key] = JSON.stringify(w);
      st.work = st.drafts[key] ? clone(st.drafts[key]) : w; st.workKey = key;
      st.save = { state: 'idle', msg: '', at: null }; st.touched.clear();
      if (dirty()) { st.save.state = 'wait'; schedule(); }
    }
    const dirty = () => !!st.work && JSON.stringify(st.work) !== st.saved[st.workKey];
    // 책 줄과 본문 표에 한 과를 써 넣는다(바뀐 쪽만 보낸다)
    async function persist(id, no, w) {
      const x = dataOf(id); if (!x) throw { message: '교재 정보를 찾지 못했어요.' };
      const nd = clone(x), L = (nd.lessons || []).find(l => Number(l.no) === no);
      if (!L) throw { message: '이 과를 찾지 못했어요. 목록을 새로 열어 주세요.' };
      Object.assign(L, { name: w.meta.name.trim(), ref: w.meta.ref.trim(), intro: w.meta.intro.trim(), body: w.meta.body.trim(), wrap: w.meta.wrap.trim() });
      const metaChanged = !same(nd, x);
      let ng = null, gChanged = false;
      if (w.guide && st.guides[id]) {
        ng = clone(st.guides[id]); ng[String(no)] = w.guide;
        gChanged = !same(ng, st.guides[id]);
        if (gChanged && bytes(ng) > MAX) throw { message: '본문이 너무 길어요(한 권 512KB까지). 이 과를 줄여 주세요.' };
      }
      if (metaChanged && bytes(nd) > MAX) throw { message: '책 정보가 너무 길어요.' };
      if (gChanged) {
        await api.baseGuidesSeed(id, ng); st.guides[id] = ng;
        st.status[id] = { lessons: Object.keys(ng).length, chars: chars(ng), updatedAt: new Date().toISOString() };
      }
      if (metaChanged) { await api.baseSave(id, nd); const r = rowOf(id); if (r) { r.data = nd; r.updatedAt = new Date().toISOString(); } }
    }
    // 저장은 한 줄로 차례차례 한다(겹쳐 보내지 않는다)
    function enqueue(id, no, w) {
      const key = keyOf(id, no), snap = JSON.stringify(w);
      const p = st.chain.then(async () => {
        if (st.saved[key] === snap) return true;
        if (!w.meta.name.trim()) throw { code: 'hold', message: '과 제목을 적으면 저장돼요.' };
        await persist(id, no, w);
        st.saved[key] = snap;
        if (st.drafts[key] && JSON.stringify(st.drafts[key]) === snap) delete st.drafts[key];
        return true;
      });
      st.chain = p.catch(() => false);
      return p;
    }
    function schedule() { clearTimeout(st.timer); st.timer = setTimeout(() => { flush(); }, SAVE_WAIT); }
    // 지금 연 과를 바로 저장한다. 성공하면 true
    async function flush() {
      clearTimeout(st.timer);
      if (!st.work) return true;
      const id = st.id, no = st.no, key = st.workKey, w = clone(st.work);
      if (st.saved[key] === JSON.stringify(w)) { if (st.save.state !== 'idle') setSave('done'); return true; }
      setSave('busy');
      try {
        await enqueue(id, no, w);
        if (st.workKey === key) { if (dirty()) { setSave('wait'); schedule(); } else setSave('done'); }
        return true;
      } catch (e) {
        if (e && (e.code === 'login' || e.code === 'forbidden')) { st.drafts[key] = w; setSave('err', '다시 로그인해 주세요.'); return fail(e); }
        if (st.workKey === key) setSave(e && e.code === 'hold' ? 'hold' : 'err', e && e.message);
        else { st.drafts[key] = w; toast('제' + no + '과를 저장하지 못했어요. 다시 열면 쓴 글이 그대로 있어요.'); }
        return false;
      }
    }
    // 과를 떠날 때: 저장하지 못한 글은 남겨 두고 뒤에서 저장한다
    function leaveLesson() {
      clearTimeout(st.timer); clearTimeout(st.pvTimer);
      if (dirty()) {
        const id = st.id, no = st.no, key = st.workKey, w = clone(st.work);
        st.drafts[key] = w;
        enqueue(id, no, w).then(() => { if (active === inst && st.view !== 'lesson') redraw(); }).catch(e => {
          if (e && (e.code === 'login' || e.code === 'forbidden')) return fail(e);
          toast('제' + no + '과를 저장하지 못했어요' + (e && e.code === 'hold' ? '(과 제목이 비어 있어요)' : '') + '. 다시 열면 쓴 글이 그대로 있어요.');
          if (active === inst && st.view !== 'lesson') redraw();
        });
      }
      st.work = null; st.workKey = null;
    }
    // 저장 안내 줄만 다시 그린다
    function setSave(state, msg) {
      st.save = { state, msg: msg || '', at: state === 'done' ? new Date() : st.save.at };
      paintSave();
    }
    function saveText() {
      const s = st.save;
      if (s.state === 'busy') return '저장하는 중이에요…';
      if (s.state === 'wait') return '쓰는 중이에요. 잠깐 멈추면 저장해요.';
      if (s.state === 'hold') return '과 제목을 적으면 저장돼요.';
      if (s.state === 'err') return '저장하지 못했어요' + (s.msg ? '(' + s.msg + ')' : '') + '. 쓴 글은 그대로 있어요.';
      if (s.state === 'done' && s.at) return hm(s.at) + '에 저장했어요.';
      return '쓰는 대로 서버에 저장돼요.';
    }
    function paintSave() {
      if (!ui.saveNote || !ui.saveNote.isConnected) return;
      ui.saveNote.textContent = saveText();
      ui.saveNote.classList.toggle('warn', st.save.state === 'err' || st.save.state === 'hold');
      ui.saveBtn.textContent = st.save.state === 'err' ? '다시 저장' : '저장';
      ui.saveBtn.disabled = st.save.state === 'busy';
    }
    // 글을 고칠 때마다: 저장을 예약하고 미리보기를 조금 늦게 다시 그린다
    function changed() {
      if (!st.work) return;
      if (st.save.state !== 'busy') setSave('wait');
      schedule();
      clearTimeout(st.pvTimer); st.pvTimer = setTimeout(paintPreview, 250);
    }
    // 단계·질문 구조를 바꾸면 쓰기 칸을 다시 그린다
    const structure = fn => { keepY(fn); changed(); };

    // ======================= 과 편집: 구조 바꾸기 =======================
    const newQid = () => 'q' + Date.now().toString(36) + (++qSerial);
    const newTriple = () => [['아버지', '이 본문에서 알 수 있는 하나님은 어떤 분이신가요?'], ['아들', '이 본문은 예수님을 어떻게 가리키나요?'], ['성령', '오늘 성령님은 나를 어디로 이끄시는 것 같나요?']].map(([who, t]) => ({ id: newQid(), who, t }));
    const newGuide = () => ({ guide: '', stages: ['마음 열기', '말씀 관찰', '말씀 해석', '삶에 적용'].map(name => ({ name, qs: [] })), triple: newTriple() });
    const sg = () => st.work.guide;
    function qOp(si, qi, act) {
      const s = sg().stages[si]; if (!s) return;
      const name = str(s.name) || '단계';
      if (act === 'del') {
        const q = s.qs[qi]; if (!q) return;
        return ask(isRead(q) ? '읽을 글 지우기' : '질문 지우기', isRead(q) ? "'" + name + "' 단계의 이 읽을 글을 지울까요?" : "'" + name + "' 단계의 " + qNo(s, qi) + '번 질문을 지울까요?', '지우기', () => structure(() => { s.qs.splice(qi, 1); }), true);
      }
      structure(() => {
        if (act === 'add') s.qs.push({ id: newQid(), t: '', sub: '', vs: [], lead: '' });
        else if (act === 'read') s.qs.push({ id: newQid(), kind: 'read', h: '', t: '', vs: [] });
        else {
          const q = s.qs[qi]; if (!q) return;
          if (act === 'dup') s.qs.splice(qi + 1, 0, Object.assign(clone(q), { id: newQid() }));
          else { const t = qi + (act === 'up' ? -1 : 1); if (t < 0 || t >= s.qs.length) return; [s.qs[qi], s.qs[t]] = [s.qs[t], s.qs[qi]]; }
        }
      });
    }
    function stageDel(si) {
      const s = sg().stages[si]; if (!s || sg().stages.length <= 1) return;
      const nq = s.qs.filter(q => !isRead(q)).length, nr = s.qs.length - nq;
      const parts = [nq ? '질문 ' + nq + '개' : '', nr ? '읽을 글 ' + nr + '개' : ''].filter(Boolean).join('와 ');
      ask('단계 지우기', "'" + (str(s.name) || (si + 1) + '단계') + "' 단계를 지울까요?" + (parts ? ' 안에 있는 ' + parts + '도 함께 지워져요.' : ''), '지우기', () => structure(() => { sg().stages.splice(si, 1); }), true);
    }
    function imgDel(si, qi, ii) {
      const q = sg().stages[si] && sg().stages[si].qs[qi]; if (!q || !Array.isArray(q.imgs) || !q.imgs[ii]) return;
      ask('그림 빼기', ['이 그림을 읽을 글에서 뺄까요?', '그림 파일은 앱에 남아 있어요. 다시 넣으려면 교재 파일로 올려 주세요.'], '빼기', () => structure(() => { q.imgs.splice(ii, 1); if (!q.imgs.length) delete q.imgs; }), true);
    }
    // 과 하나를 더하거나(끝에), 복제하거나, 마지막 과를 지운다. 책 줄과 본문 표를 함께 바꾸고 바로 서버에 보낸다
    async function lessonOp(id, kind, no) {
      if (st.work && !(await flush())) { toast('먼저 이 과를 저장해야 해요. 저장 안내를 확인해 주세요.'); return; }
      const x = dataOf(id), s0 = st.guides[id];
      if (!x || !s0) { toast('본문을 받은 뒤에 할 수 있어요.'); return; }
      const nd = clone(x), ng = clone(s0), last = Math.max(0, ...(nd.lessons || []).map(l => Number(l.no)));
      let goNo = null, msg = '';
      if (kind === 'add' || kind === 'dup') {
        if (last >= 999) { toast('과는 999번까지예요.'); return; }
        const n = last + 1, src = nd.lessons.find(l => Number(l.no) === no);
        const L = kind === 'dup' && src ? Object.assign(clone(src), { no: n, name: str(src.name) + ' (복사본)' }) : { no: n, name: '새 과', ref: '', intro: '', body: '', wrap: '', date: '', state: 'upcoming' };
        const g = kind === 'dup' && ng[String(no)] ? clone(ng[String(no)]) : newGuide();
        (g.stages || []).forEach(s => (s.qs || []).forEach(q => { q.id = newQid(); })); (g.triple || []).forEach(t => { t.id = newQid(); });
        nd.lessons.push(L); ng[String(n)] = g; goNo = n; msg = kind === 'dup' ? '과를 복제했어요.' : '과를 더했어요. 제목부터 적어 주세요.';
      } else {
        if (nd.lessons.length <= 1 || Number(no) !== last) { toast('마지막 과만 지울 수 있어요(번호가 비지 않게).'); return; }
        nd.lessons = nd.lessons.filter(l => Number(l.no) !== no); delete ng[String(no)]; msg = '과를 지웠어요.';
        delete st.drafts[keyOf(id, no)]; delete st.saved[keyOf(id, no)];
      }
      if (bytes(ng) > MAX || bytes(nd) > MAX) { toast('한 권이 너무 길어요(512KB까지).'); return; }
      const ok = await run(async () => {
        await api.baseGuidesSeed(id, ng); st.guides[id] = ng;
        await api.baseSave(id, nd);
        await refresh();
      }, msg);
      if (!ok) return;
      if (st.work) { st.work = null; st.workKey = null; }
      if (goNo != null) go(id, goNo); else go(id);
    }

    // ======================= 과 편집: 화면 =======================
    // 칸 하나(라벨 + 입력). set은 값을 받아 일하는 곳에 넣는다
    function field(label, value, set, o) {
      o = o || {};
      const id = 'bke-' + (++qSerial);
      const attrs = { class: 'field' + (o.ta ? ' bk-ta' : ''), id, placeholder: o.ph || null, maxlength: String(o.max || (o.ta ? 20000 : 300)), autocomplete: 'off',
        oninput: ev => { set(ev.target.value); if (o.onInput) o.onInput(ev.target); changed(); }, onblur: o.onBlur || null };
      const input = o.ta ? el('textarea', Object.assign(attrs, { rows: String(o.rows || 3) })) : el('input', Object.assign(attrs, { type: 'text' }));
      input.value = value == null ? '' : String(value);
      return el('div', { class: 'bk-fl' }, el('label', { for: id }, label, o.opt ? el('span', { class: 'hint' }, ' ' + o.opt) : null), input, o.after || null);
    }
    const pill = (t, ref) => el('span', { class: ref ? 'bk-ref' : 'bk-tag' }, t);
    function vsField(q, label, ph) {
      return field(label, (Array.isArray(q.vs) ? q.vs : []).join(', '), v => { q.vs = v.split(',').map(s => s.trim()).filter(Boolean).slice(0, 20); }, { ph, max: 300 });
    }
    // 과 제목·질문이 비면 칸 아래에 알려 준다(한 번 칸을 떠난 뒤부터)
    function needHint(key, text, value) {
      const p = el('p', { class: 'hint warn', hidden: !(st.touched.has(key) && !str(value).trim()) }, text);
      const check = t => { p.hidden = !(st.touched.has(key) && !t.value.trim()); };
      return { p, onInput: check, onBlur: ev => { st.touched.add(key); check(ev.target); } };
    }
    function questionBox(s, si, q, qi) {
      const label = isRead(q) ? '읽을 글' : qNo(s, qi) + '번 질문';
      const tool = (act, name, icon) => el('button', { class: 'btn ghost small bk-ib', type: 'button', title: name, 'aria-label': (str(s.name) || '단계') + ' ' + label + ' ' + name,
        disabled: (act === 'up' && qi === 0) || (act === 'down' && qi === s.qs.length - 1), onclick: () => qOp(si, qi, act) }, ic(icon));
      const head = el('div', { class: 'bk-q-head' },
        el('p', { class: 'bk-pills bk-q-pills' }, el('span', { class: 'bk-tag', 'data-stage-label': String(si) }, str(s.name) || '단계'), pill(isRead(q) ? '읽을 글' : String(qNo(s, qi)))),
        el('div', { class: 'bk-tools' }, tool('up', '위로', 'up'), tool('down', '아래로', 'down'), tool('dup', '복제', 'copy'), tool('del', '지우기', 'trash')));
      const form = el('div', { class: 'bk-form' });
      if (isRead(q)) {
        form.append(field('제목', q.h, v => { q.h = v; }, { opt: '선택', max: 100 }),
          field('글', q.t, v => { q.t = v; }, { ta: true, rows: 6, max: 12000 }),
          el('div', { class: 'bk-md' }, el('span', { class: 'bk-md-lbl' }, '쓸 수 있는 꾸미기'), ...['**굵게**', '*기울임*', '### 소제목', '- 목록', '> 인용', '| 표 |'].map(t => el('code', null, t))),
          vsField(q, '관련 구절 (선택)', '예: 요한복음 3:16'));
        (Array.isArray(q.imgs) ? q.imgs : []).forEach((im, ii) => {
          const img = el('img', { src: 'img/print/bw/' + encodeURIComponent(str(im && im.src)), alt: str(im && im.alt), loading: 'lazy' });
          img.addEventListener('error', () => { img.replaceWith(el('span', { class: 'bk-img-none' }, '그림')); });
          form.append(el('div', { class: 'bk-img-row' }, img, im && im.cap ? el('p', { class: 'hint' }, str(im.cap)) : el('p', { class: 'hint' }, '그림 ' + (ii + 1)),
            el('button', { class: 'btn ghost small', type: 'button', onclick: () => imgDel(si, qi, ii) }, '그림 빼기')));
        });
      } else {
        const hk = keyOf(st.id, st.no) + ':' + q.id, nh = needHint(hk, '질문을 적어 주세요', q.t);
        form.append(field('질문', q.t, v => { q.t = v; }, { ta: true, rows: 3, max: 1000, after: nh.p, onInput: nh.onInput, onBlur: nh.onBlur }),
          field('보조 설명', q.sub, v => { q.sub = v; }, { max: 300 }),
          vsField(q, '관련 구절', '예: 요한복음 10:11, 이사야 5:1~2'),
          field('모임장 해설', q.lead, v => { q.lead = v; }, { ta: true, rows: 3, max: 1500, opt: '모임장에게만 보여요' }));
      }
      return el('div', { class: 'bk-q' }, head, form);
    }
    function writeColumn(id, no) {
      const w = st.work, m = w.meta, kids = [];
      const nh = needHint(keyOf(id, no) + ':name', '과 제목을 적어 주세요', m.name);
      kids.push(el('section', { class: 'card' }, el('p', { class: 'bk-opt' }, '기본 정보'), el('div', { class: 'bk-form' },
        field('과 제목', m.name, v => { m.name = v; }, { max: 100, after: nh.p, onInput: nh.onInput, onBlur: nh.onBlur }),
        field('본문 장절', m.ref, v => { m.ref = v; }, { max: 200, ph: '예: 요한복음 15:1~8' }),
        field('소개', m.intro, v => { m.intro = v; }, { ta: true, rows: 3, max: 300 }),
        field('이번 과에서 읽는 내용', m.body, v => { m.body = v; }, { ta: true, rows: 3, max: 1000, opt: '선택' }))));
      if (!w.guide) {
        kids.push(el('section', { class: 'card' }, el('p', { class: 'msg' }, st.gerr[id] || '이 과의 본문이 서버에 없어요. 교재 파일을 올리면 여기서 고칠 수 있어요.')));
        return kids;
      }
      const g = w.guide;
      kids.push(el('section', { class: 'card' }, el('div', { class: 'bk-form bk-form-top' },
        field('전체 진행 안내', g.guide, v => { g.guide = v; }, { ta: true, rows: 3, max: 4000, opt: '선택, 모임장에게만 보여요' }))));
      g.stages.forEach((s, si) => {
        const nameIn = field('단계 이름', s.name, v => { s.name = v; }, { max: 60, onInput: t => { sec.querySelectorAll('[data-stage-label="' + si + '"]').forEach(n => { n.textContent = t.value || '단계'; }); } });
        kids.push(el('section', { class: 'card bk-stage' },
          el('div', { class: 'bk-stage-head' }, el('span', { class: 'bk-stage-no', 'aria-hidden': 'true' }, String(si + 1)),
            el('div', { class: 'bk-stage-row' }, nameIn,
              g.stages.length > 1 ? el('button', { class: 'btn ghost small bk-ib bk-stage-del', type: 'button', title: '단계 지우기', 'aria-label': (str(s.name) || (si + 1) + '단계') + ' 단계 지우기', onclick: () => stageDel(si) }, ic('trash')) : null)),
          ...s.qs.map((q, qi) => questionBox(s, si, q, qi)),
          el('div', { class: 'bk-stage-add' },
            el('button', { class: 'btn ghost small', type: 'button', onclick: () => qOp(si, -1, 'add') }, '질문 추가'),
            el('button', { class: 'btn ghost small', type: 'button', onclick: () => qOp(si, -1, 'read') }, '읽을 글 추가'))));
      });
      kids.push(el('button', { class: 'btn ghost wide bk-stage-new', type: 'button', onclick: () => structure(() => { sg().stages.push({ name: '', qs: [] }); }) }, '단계 추가'));
      if (!Array.isArray(g.triple)) g.triple = [];
      kids.push(el('section', { class: 'card' }, UI.withInfo(el('p', { class: 'bk-opt' }, '깊이 묵상하기'), '앱에서 과의 마지막에 아버지·아들·성령 세 질문으로 보여요. 교재마다 같은 질문으로 시작해요.', { label: '깊이 묵상하기 도움말' }),
        ...g.triple.map((t, ti) => el('div', { class: 'bk-tri' }, el('span', { class: 'bk-tag' }, str(t.who) || ('칸 ' + (ti + 1))),
          field(str(t.who) + ' 질문', t.t, v => { t.t = v; }, { ta: true, rows: 2, max: 600 })))));
      kids.push(el('section', { class: 'card' }, el('div', { class: 'bk-form bk-form-top' }, field('마무리 적용·기도 안내', m.wrap, v => { m.wrap = v; }, { ta: true, rows: 3, max: 600, opt: '선택' }))));
      kids.push(el('div', { class: 'bk-gc' },
        rowBtn('이 과 인쇄 (참여자용)', 'A4 한 장, 답을 쓰는 줄이 있어요', () => openPrint(printUrl(id, 'lesson', '&no=' + no + '&who=member'))),
        rowBtn('이 과 인쇄 (모임장용)', '진행 안내와 해설을 함께 넣어요', () => openPrint(printUrl(id, 'lesson', '&no=' + no + '&who=leader')))));
      const last = Math.max(0, ...lessonsOf(id).map(l => Number(l.no)));
      kids.push(el('div', { class: 'bk-end' },
        el('button', { class: 'btn ghost', type: 'button', disabled: st.busy, onclick: () => lessonOp(id, 'dup', no) }, '이 과 복제'),
        el('button', { class: 'btn ghost', type: 'button', disabled: st.busy || no !== last || lessonsOf(id).length <= 1,
          onclick: () => ask('과 지우기', ['제' + no + '과를 지울까요? 지우면 되돌릴 수 없어요.', '이 교재를 읽고 있는 공동체가 있으면 그 과가 비어 보일 수 있어요.'], '지우기', () => lessonOp(id, 'del', no), true) }, '이 과 지우기')));
      if (no !== last) kids.push(el('p', { class: 'hint bk-end-hint' }, '과 번호가 비지 않도록 마지막 과만 지울 수 있어요.'));
      return kids;
    }

    // ---- 미리보기: 앱 화면과 같은 차례(과 머리 → 단계별 질문·읽을 글 → 깊이 묵상하기 → 마무리). 모임장용은 진행 안내와 해설을 더한다 ----
    function refsRow(vs) {
      return (vs || []).length ? el('div', { class: 'bk-verse' }, el('span', { class: 'lab' }, '관련 구절'), ...vs.map(v => pill(str(v), true))) : null;
    }
    function previewNodes(id, no) {
      const w = st.work, m = w.meta, g = w.guide, lead = st.pvLeader, out = [];
      out.push(el('section', { class: 'card bk-pv-head' }, el('p', { class: 'bk-pv-book' }, titleOf(id)), el('h2', { class: 'bk-pv-title' }, '제' + no + '과 ' + (m.name.trim() || '(제목을 적어 주세요)')),
        m.ref.trim() ? el('span', { class: 'bk-passage' }, m.ref) : null, m.intro.trim() ? el('p', { class: 'hint bk-pre' }, m.intro) : null));
      if (!g) return out.concat(el('section', { class: 'card' }, el('p', { class: 'msg' }, '이 과의 본문이 없어요.')));
      if (lead && str(g.guide).trim()) out.push(el('section', { class: 'card' }, el('p', { class: 'bk-opt' }, '전체 진행 안내'), el('div', { class: 'bk-lead' }, el('p', { class: 'lab' }, '모임장'), el('p', { class: 'bk-pre' }, g.guide))));
      g.stages.filter(s => s.qs.length).forEach(s => {
        const box = el('section', { class: 'bk-stage-sec' }, el('h3', { class: 'bk-stage-h' }, str(s.name) || '단계'));
        s.qs.forEach((q, qi) => {
          if (isRead(q)) {
            const imgs = (Array.isArray(q.imgs) ? q.imgs : []).map(im => {
              const img = el('img', { src: 'img/print/bw/' + encodeURIComponent(str(im && im.src)), alt: str(im && im.alt), loading: 'lazy' });
              const fig = el('figure', { class: 'bk-fig' }, img, im && im.cap ? el('figcaption', null, str(im.cap)) : null);
              img.addEventListener('error', () => fig.remove());
              return fig;
            });
            box.append(el('article', { class: 'card bk-qcard' }, el('p', { class: 'bk-pills' }, pill(str(s.name) || '단계'), pill('읽을 글')),
              str(q.h).trim() ? el('h4', { class: 'bk-q-t' }, q.h) : null, el('div', { class: 'md bk-read' }, Markdown.render(str(q.t))), ...imgs, refsRow(q.vs)));
            return;
          }
          const hasHelp = str(q.sub).trim() || (q.vs || []).length, open = st.helpOpen.has(q.id);
          const card = el('article', { class: 'card bk-qcard' }, el('p', { class: 'bk-pills' }, pill(str(s.name) || '단계'), pill(String(qNo(s, qi)))),
            el('h4', { class: 'bk-q-t' + (str(q.t).trim() ? '' : ' empty') }, str(q.t).trim() || '(질문을 적어 주세요)'));
          if (hasHelp) {
            card.append(el('button', { class: 'bk-help' + (open ? ' on' : ''), type: 'button', 'aria-expanded': String(open), onclick: () => { if (open) st.helpOpen.delete(q.id); else st.helpOpen.add(q.id); paintPreview(); } }, ic('info'), '도움말'));
            if (open) card.append(el('div', { class: 'bk-help-body' }, str(q.sub).trim() ? el('p', null, q.sub) : null, refsRow(q.vs)));
          }
          if (lead) card.append(el('div', { class: 'bk-lead' + (st.leadOpen ? '' : ' closed') }, el('div', { class: 'bk-lead-h' }, el('p', { class: 'lab' }, '모임장'),
            el('button', { class: 'bk-fold', type: 'button', 'aria-expanded': String(st.leadOpen), onclick: () => { st.leadOpen = !st.leadOpen; paintPreview(); } }, st.leadOpen ? '접기' : '펼치기')),
            st.leadOpen ? el('p', { class: 'bk-pre' + (str(q.lead).trim() ? '' : ' empty') }, str(q.lead).trim() || '등록된 해설이 없어요') : null));
          box.append(card);
        });
        out.push(box);
      });
      if ((g.triple || []).length) out.push(el('section', { class: 'card bk-deep' }, el('p', { class: 'bk-eyebrow' }, '깊이 묵상하기'), el('h3', { class: 'bk-deep-lead' }, '오늘 말씀에서 삼위일체 하나님을 묵상해요.'),
        ...g.triple.map(t => el('div', { class: 'bk-tri' }, el('span', { class: 'bk-tag' }, str(t.who)), el('h4', { class: 'bk-q-t' }, str(t.t))))));
      if (m.wrap.trim()) out.push(el('section', { class: 'card' }, el('p', { class: 'bk-opt' }, '마무리 적용·기도 안내'), el('p', { class: 'bk-pre' }, m.wrap)));
      return out;
    }
    function paintPreview() {
      clearTimeout(st.pvTimer);
      if (!st.work || !ui.pvBody || !ui.pvBody.isConnected) return;
      ui.pvBody.replaceChildren(...previewNodes(st.id, st.no));
    }
    // 두 칸 고르기(앱의 seg)
    function seg(items, cur, pick, label) {
      return el('div', { class: 'bk-seg', role: 'group', 'aria-label': label }, ...items.map(([v, name]) =>
        el('button', { type: 'button', class: cur === v ? 'on' : null, 'aria-pressed': String(cur === v), onclick: () => pick(v) }, name)));
    }
    function lessonView(id, no) {
      const kids = [el('a', { class: 'bk-back', href: hashOf(id) }, ic('back'), titleOf(id))];
      if (!st.work) {
        kids.push(el('h1', null, '제' + no + '과 편집'));
        if (st.gerr[id]) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.gerr[id]), el('button', { class: 'btn small', type: 'button', onclick: () => { delete st.gerr[id]; route(); } }, '다시 불러오기')));
        else if (!lessonsOf(id).some(l => Number(l.no) === no)) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, '이 과가 없어요.')));
        else kids.push(el('p', { class: 'hint' }, '본문을 불러오는 중이에요…'));
        return kids;
      }
      kids.push(el('p', { class: 'bk-pills bk-top-pills' }, pill(titleOf(id))), el('h1', null, '제' + no + '과 편집'));
      kids.push(el('p', { class: 'bk-warn' }, ic('info'), el('span', null, '성경 본문은 붙여 넣지 말고 장절만 적어 주세요.')));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      kids.push(el('div', { class: 'bk-edit-tabs' }, seg([['write', '쓰기'], ['preview', '미리보기']], st.tab, v => keepY(() => { st.tab = v; }), '편집 방식')));
      ui.pvBody = el('div', { class: 'bk-pv-body' });
      const pvPane = el('div', { class: 'bk-pv-pane', hidden: st.tab !== 'preview' },
        el('section', { class: 'card bk-pv-top' }, el('p', { class: 'bk-opt' }, '미리보기'), seg([['member', '참여자용'], ['leader', '모임장용']], st.pvLeader ? 'leader' : 'member', v => { st.pvLeader = v === 'leader'; keepY(() => {}); }, '보는 사람')),
        ui.pvBody);
      kids.push(el('div', { class: 'bk-edit' }, el('div', { class: 'bk-write', hidden: st.tab !== 'write' }, ...writeColumn(id, no)), pvPane));
      ui.saveNote = el('p', { class: 'bk-save-note', role: 'status' });
      ui.saveBtn = el('button', { class: 'btn', type: 'button', onclick: async () => { if (await flush()) toast('저장했어요.'); } }, '저장');
      kids.push(el('div', { class: 'bk-dock' }, el('div', { class: 'bk-savebar' }, ui.saveNote, ui.saveBtn)));
      ui.pvBody.replaceChildren(...previewNodes(id, no));
      setTimeout(paintSave, 0);
      return kids;
    }

    // ======================= PDF·인쇄 =======================
    const PAGES_KEY = 'koinobia-admin-print-pages';
    const pagesOf = id => { try { const o = JSON.parse(localStorage.getItem(PAGES_KEY) || '{}'); return Number(o && o[id]) || 0; } catch (e) { return 0; } };
    const BP = () => window.DidakoBookPrint;
    const spineMm = n => Math.round((n * 0.058333 + 0.666667) * 10) / 10;
    const printUrl = (id, kind, extra) => 'print.html?' + (window.AdminDemo ? 'demo&' : '') + 'book=' + encodeURIComponent(id) + '&kind=' + kind + (extra || '');
    // 새 탭은 누른 순간에 열어 두고(막히지 않게), 저장을 마친 뒤에 PDF 쪽으로 보낸다. PDF 쪽은 서버에 저장된 글로 만든다
    async function openPrint(url, before) {
      const w = window.open('', '_blank');
      if (!w) { toast('새 탭이 막혔어요. 이 사이트의 팝업을 허용해 주세요.'); return; }
      try { w.document.title = '준비하고 있어요…'; w.document.body.textContent = '저장한 뒤 PDF 쪽을 열고 있어요…'; } catch (e) { /* 빈 탭에 글을 못 써도 된다 */ }
      const ok = before ? await before() : st.work ? await flush() : true;
      if (!ok) { w.close(); toast('저장하지 못해서 PDF 쪽을 열지 않았어요. 저장 안내를 확인해 주세요.'); return; }
      w.location.href = new URL(url, location.href).href;
    }
    // 제본용 책 정보: 폼에서 고치는 값은 st.pf = { id, info, base }
    const pfOf = id => {
      if (!st.pf || st.pf.id !== id) { const info = BP().infoOf(id, st.print && st.print[id]); if (info.author === '이준유 + Claude.ai') info.author = '이준유 with Claude.ai'; st.pf = { id, info, base: clone(info) }; }
      return st.pf;
    };
    const printDirty = id => !!st.pf && st.pf.id === id && !same(st.pf.info, st.pf.base);
    async function savePrint(id, quiet) {
      if (!printDirty(id)) return true;
      const i = st.pf.info, nd = Object.assign({}, i, { spine: str(i.spine).replace(/[^\d.]/g, '').slice(0, 8), lines: Number(i.lines) });
      try {
        const r = await api.basePrintSave(id, nd);
        st.print = Object.assign({}, st.print, { [id]: isObj(r && r.info) ? r.info : nd }); st.pf = null;
        if (!quiet) toast('책 정보를 저장했어요.');
        if (st.view === 'bind') keepY(() => {});
        return true;
      } catch (e) {
        if (e && (e.code === 'login' || e.code === 'forbidden')) return fail(e);
        toast((e && e.message) || '책 정보를 저장하지 못했어요.'); return false;
      }
    }
    function isbnHint(v) {
      const t = str(v).trim();
      if (!t) return '숫자 13자리(978 또는 979로 시작)를 적으면 표4에 번호와 바코드를 그려요. 하이픈은 있어도 없어도 돼요.';
      const d = BP().isbn13(t);
      if (d) return d !== t.replace(/\D/g, '').slice(0, 13) ? '바코드는 ' + d + '로 그려요.' : '올바른 번호예요. 표4에 번호와 바코드를 그려요.';
      return '올바른 ISBN이 아니에요(끝자리 확인 숫자가 맞지 않거나 자릿수가 달라요). 번호는 표4에 적히지만 바코드는 그리지 않아요.';
    }
    function bindView(id) {
      const x = dataOf(id);
      const kids = [el('a', { class: 'bk-back', href: hashOf(id) }, ic('back'), titleOf(id)), el('p', { class: 'bk-pills bk-top-pills' }, pill(titleOf(id)), x && x.kind ? pill(str(x.kind)) : null), el('h1', null, '제본용 PDF 만들기')];
      if (st.printErr) return kids.concat(el('div', { class: 'card' }, el('p', { class: 'aa-err', role: 'alert' }, st.printErr)));
      if (!st.print) return kids.concat(el('p', { class: 'hint' }, '책 정보를 불러오는 중이에요…'));
      if (!x || !st.status[id]) return kids.concat(el('div', { class: 'card' }, el('p', { class: 'msg' }, '책 정보와 본문이 서버에 있어야 만들 수 있어요.')));
      const pf = pfOf(id), i = pf.info, pages = pagesOf(id), named = lessonsOf(id).filter(l => str(l.name).trim()).length;
      const saveBtn = el('button', { class: 'btn ghost wide', type: 'button', onclick: () => savePrint(id) }, '책 정보 저장');
      const saveHint = el('p', { class: 'hint' });
      const off = legacy(id) || needGuides(id);
      const paint = () => { const d = printDirty(id); saveBtn.disabled = !d; saveHint.textContent = d ? '고친 책 정보는 PDF를 만들 때 함께 저장돼요.' : '앱 관리자만 보고 고칠 수 있어요.'; coverBtn.disabled = off || (!(Number(i.spine) > 0) && !pagesOf(id)); };
      const lab = (key, label, opt) => el('label', { for: 'bkp-' + key }, label, opt ? el('span', { class: 'hint' }, ' ' + opt) : null);
      const inp = (key, label, opt, max, ph, mode, after) => el('div', { class: 'bk-fl' }, lab(key, label, opt),
        el('input', { class: 'field', id: 'bkp-' + key, type: 'text', maxlength: String(max), placeholder: ph || null, autocomplete: 'off', inputmode: mode || null, value: str(i[key]),
          oninput: ev => { i[key] = ev.target.value; if (after) after(ev.target.value); paint(); } }), after ? after.node : null);
      const area = (key, label, opt, rows, max, help) => {
        const t = el('textarea', { class: 'field bk-ta', id: 'bkp-' + key, rows: String(rows), maxlength: String(max), oninput: ev => { i[key] = ev.target.value; paint(); } });
        t.value = str(i[key]);
        return el('div', { class: 'bk-fl' }, lab(key, label, opt), t, help ? el('p', { class: 'hint' }, help) : null);
      };
      const sel = (key, label, rows, toVal) => el('div', { class: 'bk-fl' }, lab(key, label),
        el('select', { class: 'field', id: 'bkp-' + key, onchange: ev => { i[key] = toVal(ev.target.value); paint(); } }, ...rows.map(([v, n]) => el('option', { value: String(v), selected: String(v) === String(i[key]) }, n))));
      const isbnP = el('p', { class: 'hint' }, isbnHint(i.isbn)), isbnAfter = v => { isbnP.textContent = isbnHint(v); }; isbnAfter.node = isbnP;
      const left = el('section', { class: 'card' }, el('p', { class: 'bk-eyebrow' }, '책 정보'), el('div', { class: 'bk-form' },
        inp('publisher', '펴낸 곳', '선택', 60),
        inp('madeAt', '만든 날', '비우면 PDF를 만드는 날', 30, '예: 2026년 12월 3일'),
        inp('isbn', 'ISBN', '선택', 30, '예: 979-11-000000-0-0', 'numeric', isbnAfter),
        area('blurb', '표4 소개 글', '선택, 500자까지', 5, 500, '첫 줄은 크게, 줄을 바꾼 뒤의 글은 작게 보여요. 비우면 기본 소개 글이 들어가요.'),
        inp('author', '지은이', '판권 쪽과 표2에 보여요', 60),
        area('bio', '지은이 소개', '표2, 600자까지', 7, 600, '짧은 한 줄(이름)은 굵게, 줄을 바꾼 글은 문단으로 보여요. 비우면 표2에 아무것도 넣지 않아요.'),
        area('process', '만든 과정', '표3 흐름도, 800자까지', 10, 800, "한 줄이 한 단계예요. '제목 | 설명'으로 쓰고, 줄 앞에 +를 붙이면 앞 단계와 나란히 서요. ※로 시작하는 줄은 아래 덧붙임 글이에요. 비우면 표3에 아무것도 넣지 않아요."),
        sel('lines', '질문 밑 쓰는 줄', [[0, '없음(읽는 책)'], [2, '두 줄'], [3, '세 줄']], Number),
        inp('spine', '책등 폭', 'mm, 비우면 쪽수로 셈해요', 8, pages ? '지금은 ' + spineMm(pages) + 'mm' : '본문을 만들면 알려 드려요', 'decimal'),
        sel('review', '감수 전 표시', [['false', '넣지 않기'], ['true', '판권 쪽에 넣기']], v => v === 'true'),
        sel('guide', '이 책을 읽는 법 쪽', [['true', '넣기'], ['false', '넣지 않기']], v => v !== 'false'),
        saveBtn, saveHint));
      ui.pagesHint = el('p', { class: 'hint' }, pages ? '마지막으로 만든 본문은 ' + pages + '쪽이에요(이 브라우저 기준).' : '아직 본문을 만들지 않았어요.');
      const coverBtn = el('button', { class: 'btn wide', type: 'button', disabled: off, onclick: () => openPrint(printUrl(id, 'cover'), () => savePrint(id, true)) }, '표지 PDF 만들기');
      ui.coverBtn = coverBtn;
      const right = el('div', null,
        el('section', { class: 'card' }, el('p', { class: 'bk-eyebrow' }, '1 본문'),
          el('p', { class: 'bk-lead-t' }, named + '과를 크라운판(176×248mm) 책 쪽으로 나눠요. 한 권이라 1~2분 걸려요. 새 탭이 열리면 [PDF로 저장]을 눌러 주세요.'),
          el('button', { class: 'btn wide', type: 'button', disabled: off, onclick: () => openPrint(printUrl(id, 'body'), () => savePrint(id, true)) }, '본문 PDF 만들기'),
          el('button', { class: 'link bk-quick', type: 'button', disabled: off, onclick: () => openPrint(printUrl(id, 'body', '&fit=0'), () => savePrint(id, true)) }, '빠르게 보기(자리 맞춤 없이)'),
          ui.pagesHint),
        el('section', { class: 'card' }, el('p', { class: 'bk-eyebrow' }, '2 표지'),
          el('p', { class: 'bk-lead-t' }, '표1(앞표지), 표4(뒤표지), 책등과 표2·표3(안쪽)을 만들어요. 책등 폭은 본문 쪽수로 셈하니 본문을 먼저 만들어 주세요.'),
          coverBtn,
          el('p', { class: 'hint' }, '크라운판(176×248mm)에 자르는 선 3mm를 더한 크기예요. 앞표지에만 퍼플 로고가 들어가요. 색은 화면 색이라 인쇄소에서 조금 달라질 수 있어요.')),
        off ? el('p', { class: 'hint' }, legacy(id) ? '교재 화면에서 [정리하기]를 먼저 해 주세요.' : '본문을 불러오는 중이에요…') : null);
      paint();
      kids.push(el('div', { class: 'bk-grid' }, el('div', null, left), right));
      return kids;
    }

    // ======================= 교재 화면 =======================
    // 표지 그림: 디다코 기본 교재는 앱 목록과 같은 앞표지(제목이 그림 안에 있다)의 작은 판(img/books/<id>.webp, 앱 img/book-covers/에서 만든다)이 있다. 없으면 표지 이름만 적은 빈 표지
    function cover(id, big) {
      const x = dataOf(id) || {}, name = str(x.coverName || x.title || id);
      const box = el('span', { class: 'bk-cover' + (big ? ' big' : ''), 'aria-hidden': 'true' });
      const ph = () => el('span', { class: 'bk-cover-ph' }, name);
      const img = el('img', { src: 'img/books/' + id + '.webp', alt: '', loading: 'lazy' });
      img.addEventListener('error', () => img.replaceWith(ph()));
      box.append(img);
      return box;
    }
    const rowBtn = (name, desc, onclick, o) => el('button', { class: 'bk-gr' + (o && o.warn ? ' warn' : ''), type: 'button', disabled: !!(o && o.off), onclick },
      el('span', { class: 'bk-gt' }, el('b', null, name), desc ? el('span', { class: 'bk-gd' }, desc) : null), ic('next'));
    const rowLink = (name, desc, href) => el('a', { class: 'bk-gr', href }, el('span', { class: 'bk-gt' }, el('b', null, name), desc ? el('span', { class: 'bk-gd' }, desc) : null), ic('next'));
    // 공개·숨김
    const askHide = (id, on) => ask(on ? '교재 숨기기' : '교재 공개하기', on ? ["'" + titleOf(id) + "'을(를) 숨길까요?", '공동체가 새로 고르는 곳에서 빠져요. 이미 읽고 있는 곳은 그대로 읽어요.'] : ["'" + titleOf(id) + "'을(를) 공개할까요?", '앱의 모든 공동체가 이 교재를 고를 수 있게 돼요.'],
      on ? '숨기기' : '공개하기', () => run(async () => { await api.baseHide(id, on); await refresh(); }, on ? '숨겼어요.' : '공개했어요. 모든 공동체의 책장에 보여요.'));
    // 지우기: 서버가 읽고 있는 공동체가 있으면 막는다. 앱 파일에 든 교재는 지운 표시만 남는다
    const askDelete = id => ask('교재 지우기', ["'" + titleOf(id) + "'을(를) 디다코 교재에서 지울까요?", '지우면 되살릴 수 없어요. 읽고 있는 공동체가 있으면 지울 수 없으니 숨겨 주세요.'], '지우기',
      () => run(async () => { await api.baseDelete(id); await refresh(); go(null); }, '지웠어요.'), true);
    // 예전 고친 판 정리: 서버가 앱 사용자에게 주던 본문을 본문 표로 옮기고, 책 줄에서는 본문을 뺀다
    const clean = id => run(async () => {
      await loadGuides(id);
      if (!st.guides[id] || !Object.keys(st.guides[id]).length) throw { message: '옮길 본문을 받지 못했어요. 잠시 뒤 다시 해 주세요.' };
      await api.baseGuidesSeed(id, st.guides[id]);
      await api.baseSave(id, strip(dataOf(id)));
      await refresh(); delete st.guides[id];
      await loadGuides(id);
    }, '정리했어요. 이제 본문은 서버 본문 표 한 곳에만 있어요.');
    // 교재 정보 편집(앱과 같이 시트로 연다)
    function infoSheet(id) {
      const x = dataOf(id), f = { title: str(x.title), coverName: str(x.coverName), kind: str(x.kind) || '자유 모임', range: str(x.range), source: str(x.source), level: levelOf(x.level), levelNote: str(x.levelNote) };
      const kinds = KINDS.includes(f.kind) ? KINDS : KINDS.concat(f.kind);
      const hint = el('p', { class: 'hint warn', hidden: true }, '교재 제목을 적어 주세요');
      const inp = (k, label, max, opt, ph) => el('div', { class: 'bk-fl' }, el('label', { for: 'bki-' + k }, label, opt ? el('span', { class: 'hint' }, ' ' + opt) : null),
        el('input', { class: 'field', id: 'bki-' + k, type: 'text', maxlength: String(max), value: f[k], placeholder: ph || null, autocomplete: 'off', oninput: ev => { f[k] = ev.target.value; if (k === 'title') hint.hidden = !!f.title.trim(); } }), k === 'title' ? hint : null);
      const pick = (k, label, rows) => el('div', { class: 'bk-fl' }, el('label', { for: 'bki-' + k }, label),
        el('select', { class: 'field', id: 'bki-' + k, onchange: ev => { f[k] = ev.target.value; } }, ...rows.map(([v, n]) => el('option', { value: v, selected: v === f[k] }, n))));
      sheet('교재 정보 편집', [el('div', { class: 'bk-form' },
        pick('kind', '종류', kinds.map(k => [k, k])),
        inp('title', '제목', 100),
        inp('coverName', '표지 이름', 60, '선택, 비우면 제목을 써요'),
        inp('range', '본문 범위', 60, '선택', '예: 요한복음 1~15장'),
        pick('level', '난이도', [['', '정하지 않음']].concat(LEVELS.map(([v, n]) => [v, stars(Number(v)) + ' ' + n]))),
        inp('levelNote', '난이도 설명', 30, '선택, 30자까지', '예: 역사 배경을 처음 만나요'),
        inp('source', '출처', 100, '선택', '예: ○○ 원고를 바탕으로'),
        el('p', { class: 'hint' }, '표지 그림과 색은 앱 파일에 있어서 여기서 바꾸지 않아요.'))], close => [
        el('button', { class: 'btn ghost', type: 'button', onclick: close }, '취소'),
        el('button', { class: 'btn', type: 'button', onclick: () => {
          if (!f.title.trim()) { hint.hidden = false; document.getElementById('bki-title').focus(); return; }
          const nd = clone(x);
          Object.assign(nd, { title: f.title.trim(), coverName: f.coverName.trim(), kind: f.kind.trim() || '자유 모임', range: f.range.trim(), source: f.source.trim(), level: f.level, levelNote: f.levelNote.trim() });
          if (bytes(nd) > MAX) { toast('책 정보가 너무 길어요.'); return; }
          close(); run(async () => { await api.baseSave(id, nd); await refresh(); }, '교재 정보를 저장했어요.');
        } }, '저장하기')]);
    }
    // 내려받기: 서버에 있는 지금 판을 교재 파일 한 개로 받는다(종이책 원고·백업·다시 올리기에 쓴다)
    const exportBook = id => run(async () => {
      if (!(await loadGuides(id))) throw { message: st.gerr[id] || '본문을 받지 못했어요.' };
      const x = dataOf(id), r = rowOf(id);
      const out = { format: 'koinobia-didako-book', book: id, startHidden: !!(r && r.hidden), guides: st.guides[id] };
      if (x) out.data = strip(x);
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = Csv.safe(id) + '.book.json'; a.hidden = true;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, '내려받았어요. 교재 본문이 들어 있으니 공개된 곳에 올리지 마세요.');

    function bookView(id) {
      const r = rowOf(id), x = dataOf(id), s = st.status[id], L = lessonsOf(id), lv = x ? levelOf(x.level) : '';
      const kids = [el('a', { class: 'bk-back', href: hashOf() }, ic('back'), '교재')];
      if (x) kids.push(el('p', { class: 'bk-pills bk-top-pills' }, x.kind ? pill(str(x.kind)) : null, lv ? pill('난이도 ' + stars(Number(lv))) : null));
      kids.push(el('h1', null, titleOf(id)));
      if (s && s.updatedAt) kids.push(el('p', { class: 'hint bk-fine' }, '본문은 ' + when(s.updatedAt) + '에 저장했어요.'));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (legacy(id)) {
        kids.push(el('div', { class: 'card bk-note' }, el('p', { class: 'msg' }, '예전 앱 관리자 화면에서 고친 판이 책 줄에 들어 있어요. 앱은 이 판을 서버 본문보다 먼저 보여 줘요. 정리하면 지금 앱 사용자가 보는 본문을 서버 본문 표로 옮기고, 책 줄에서는 본문을 빼요. 책 정보(제목·과 이름)는 그대로 남아요.'),
          el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => clean(id) }, st.busy ? '정리하는 중이에요' : '정리하기')));
      }
      if (!x) {
        kids.push(el('div', { class: 'card bk-note' }, el('p', { class: 'msg' }, '이 교재의 책 정보(제목·과 목록)가 서버에 없어요. 교재 목록 아래 [교재 파일 올리기]로 파일을 올리면 여기서 고칠 수 있어요.')));
        if (s) kids.push(el('div', { class: 'bk-gc' }, rowBtn('교재 파일 내려받기', '서버에 있는 본문을 .json으로 받아요', () => exportBook(id))));
        return kids;
      }
      const ready = !!st.guides[id] && !legacy(id);
      const lessonRows = L.map(l => {
        const noBody = st.guides[id] && !st.guides[id][String(l.no)], draft = st.drafts[keyOf(id, l.no)];
        const pills = [l.ref ? pill(str(l.ref), true) : null, noBody ? el('span', { class: 'bk-tag warn' }, '본문 없음') : null, draft ? el('span', { class: 'bk-tag warn' }, '저장하지 못한 글') : null].filter(Boolean);
        return legacy(id) ? el('div', { class: 'bk-gr off' }, el('span', { class: 'bk-gt' }, el('b', null, '제' + l.no + '과 ' + (str(l.name) || '(제목을 적어 주세요)')), pills.length ? el('span', { class: 'bk-gd bk-pills' }, ...pills) : null))
          : el('a', { class: 'bk-gr', href: hashOf(id, l.no) }, el('span', { class: 'bk-gt' }, el('b', null, '제' + l.no + '과 ' + (str(l.name) || '(제목을 적어 주세요)')), pills.length ? el('span', { class: 'bk-gd bk-pills' }, ...pills) : null), ic('next'));
      });
      const left = el('div', null,
        el('button', { class: 'btn wide', type: 'button', disabled: st.busy || !ready, onclick: () => lessonOp(id, 'add') }, '과 추가'),
        el('p', { class: 'bk-gl' }, '과'),
        el('div', { class: 'bk-gc' }, ...(lessonRows.length ? lessonRows : [el('div', { class: 'bk-gr off' }, el('span', { class: 'bk-gt' }, el('span', { class: 'bk-gd' }, '아직 과가 없어요. 과를 더해 시작해요.')))])),
        legacy(id) ? el('p', { class: 'hint' }, '과를 고치려면 먼저 위에서 정리해 주세요.') : needGuides(id) ? el('p', { class: 'hint' }, '본문을 불러오는 중이에요…') : st.gerr[id] ? el('p', { class: 'aa-err' }, st.gerr[id]) : null);
      const info = el('dl', { class: 'bk-info' },
        el('div', null, el('dt', null, '출처'), el('dd', null, el('span', { class: 'bk-pills' }, pill('디다코 교재'), x.source ? pill(str(x.source)) : null))),
        lv ? el('div', null, el('dt', null, '난이도'), el('dd', null, stars(Number(lv)) + ' ' + LEVELS[Number(lv) - 1][1] + (x.levelNote ? ' · ' + str(x.levelNote) : ''))) : null,
        x.range ? el('div', null, el('dt', null, '본문 범위'), el('dd', null, str(x.range))) : null,
        el('div', null, el('dt', null, '본문'), el('dd', null, s ? (Number(s.lessons) || 0) + '과 · ' + (Number(s.chars) || 0).toLocaleString('ko-KR') + '자' : '서버에 없음')),
        el('div', null, el('dt', null, '교재 번호'), el('dd', null, id)));
      const hidden = !!(r && r.hidden), removed = !!(r && r.removed);
      const right = el('div', null,
        el('div', { class: 'bk-gc' }, el('div', { class: 'bk-gr bk-cover-row' }, cover(id, true), el('span', { class: 'bk-gt' }, el('b', null, titleOf(id)), el('span', { class: 'bk-gd' }, str(x.kind)))), info),
        el('p', { class: 'hint bk-vis' }, removed ? '지운 교재예요.' : !r ? '공개 여부는 앱 파일을 따라요.' : hidden ? '지금은 숨겨져 있어 공동체에 보이지 않아요.' : '모든 공동체의 책장에 보여요.'),
        el('div', { class: 'bk-gc' },
          rowBtn('교재 정보 편집', '', () => infoSheet(id), { off: st.busy || legacy(id) }),
          s && !legacy(id) ? rowLink('제본용 PDF 만들기', '크라운판 책의 본문과 표지를 만들어요', hashOf(id, 'bind')) : null,
          s ? rowBtn('교재 파일 내려받기', '백업이나 종이책 원고로 쓰는 .json 파일', () => exportBook(id), { off: st.busy }) : null,
          r && !removed ? rowBtn(hidden ? '공개하기' : '숨기기', hidden ? '모든 공동체가 이 교재를 고를 수 있게 해요' : '공동체가 새로 고르는 곳에서 빼요', () => askHide(id, !hidden), { off: st.busy }) : null),
        removed ? null : el('div', { class: 'bk-gc' }, rowBtn('교재 지우기', '디다코 교재에서 지워요. 되살릴 수 없어요', () => askDelete(id), { warn: true, off: st.busy })));
      kids.push(el('div', { class: 'bk-grid' }, left, right));
      return kids;
    }

    // ======================= 교재 파일 올리기 =======================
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
      if (st.upBusy || !files || !files.length) return;
      st.upBusy = true; st.results = null; redraw();
      try {
        await refresh();
        const plan = [];
        for (const f of Array.from(files).slice(0, 20)) plan.push(await readFile(f));
        st.plan = plan;
      } catch (e) { toast(e && e.message ? e.message : '서버가 답하지 않아요.'); }
      st.upBusy = false; redraw();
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
            Object.keys(st.saved).filter(k => k.startsWith(p.id + ':')).forEach(k => { delete st.saved[k]; delete st.drafts[k]; });
            st.results.push({ name: p.name, ok: true, text: p.id + ' · ' + p.lessons + '과를 올렸어요.' });
          } catch (e) {
            if (e && (e.code === 'login' || e.code === 'forbidden')) throw e;
            st.results.push({ name: p.name, ok: false, text: e && e.message ? e.message : '서버가 받지 못했어요.' });
          }
        }
        await refresh();
      });
    }
    function uploadBlock() {
      const input = el('input', { type: 'file', accept: '.json,application/json', multiple: true, hidden: true, onchange: ev => { const f = Array.from(ev.target.files || []); ev.target.value = ''; pick(f); } });
      const kids = [el('p', { class: 'hint' }, '교재 파일(.json)을 골라 서버에 올려요. 여러 개를 한꺼번에 골라도 돼요. 같은 교재는 파일의 글로 바뀌어요.')];
      if (st.plan) {
        kids.push(el('ul', { class: 'bk-plan' }, ...st.plan.map(p => {
          if (p.error) return el('li', null, el('b', null, p.name), el('span', { class: 'aa-err' }, p.error));
          const r = rowOf(p.id), s = st.status[p.id], over = (r && r.data) || s;
          return el('li', null, el('b', null, (r && r.data ? titleOf(p.id) + ' · ' : '') + p.id), el('span', { class: 'hint' }, '파일 ' + p.lessons + '과 ' + p.chars.toLocaleString('ko-KR') + '자 — ' +
            (over ? '서버에 있는 판' + (s ? '(' + (Number(s.lessons) || 0) + '과 ' + (Number(s.chars) || 0).toLocaleString('ko-KR') + '자)' : '') + '이 이 파일의 글로 바뀌어요' + (legacy(p.id) ? '. 예전 고친 판도 사라져요' : '') : '서버에 처음 올려요' + (!r && p.startHidden ? '(숨긴 채로)' : ''))));
        })));
        const ok = st.plan.filter(p => !p.error).length;
        kids.push(el('div', { class: 'bk-pair' },
          el('button', { class: 'btn ghost', type: 'button', onclick: () => { st.plan = null; redraw(); } }, '그만두기'),
          ok ? el('button', { class: 'btn', type: 'button', disabled: st.busy, onclick: apply }, ok + '권 올리기') : null));
        if (ok) kids.push(el('p', { class: 'hint' }, '서버의 글이 바뀌면 되돌릴 수 없어요. 걱정되면 먼저 그 교재를 열어 [교재 파일 내려받기]로 지금 판을 받아 두세요.'));
      } else {
        kids.push(el('button', { class: 'btn wide', type: 'button', disabled: st.upBusy || st.busy, onclick: () => input.click() }, st.upBusy ? '확인하는 중이에요' : '교재 파일 고르기'), input);
      }
      if (st.results) kids.push(el('ul', { class: 'bk-plan' }, ...st.results.map(r => el('li', null, el('b', null, r.name), el('span', { class: r.ok ? 'hint' : 'aa-err' }, r.text)))));
      return el('div', { class: 'bk-gc bk-pad' }, ...kids);
    }

    // ======================= 목록 =======================
    function listView() {
      const head = UI.withInfo(el('h1', null, '교재'), ['디다코가 내는 교재예요. 원본은 서버 한 곳이고, 여기서 고치면 앱이 다음에 그 교재를 열 때부터 새 글을 보여요.',
        '숨긴 교재는 공동체가 새로 고르는 곳에서 빠지고, 이미 읽고 있는 공동체는 그대로 읽어요.', '새 교재는 교재 파일(.json)로 올려요.'], { label: '교재 도움말' });
      const all = ids(), kids = [head];
      kids.push(el('p', { class: 'aa-sum' }, '서버에 있는 교재 ' + all.length + '권 · 공개 ' + all.filter(i => { const r = rowOf(i); return r && !r.hidden && !r.removed; }).length + ' · 숨김 ' + all.filter(i => { const r = rowOf(i); return r && r.hidden; }).length));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!all.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '서버에 올라간 교재가 아직 없어요. 아래에서 교재 파일을 올려 주세요.')));
      else {
        // 공개 → 숨김 → 지운 교재 차례(같은 묶음 안에서는 서버가 준 차례)
        const rank = i => { const r = rowOf(i); return r && r.removed ? 2 : r && r.hidden ? 1 : 0; };
        const order = all.slice().sort((a, b) => rank(a) - rank(b));
        kids.push(el('div', { class: 'bk-gc bk-list' }, ...order.map(id => {
          const r = rowOf(id), x = dataOf(id), s = st.status[id], hid = !!(r && r.hidden), gone = !!(r && r.removed);
          const n = x && Array.isArray(x.lessons) ? x.lessons.length : (s ? Number(s.lessons) || 0 : 0);
          const tags = [hid ? el('span', { class: 'bk-tag' }, '숨김') : null, gone ? el('span', { class: 'bk-tag warn' }, '지움') : null,
            legacy(id) ? el('span', { class: 'bk-tag warn' }, '정리 필요') : null, !s ? el('span', { class: 'bk-tag warn' }, '본문 없음') : null,
            Object.keys(st.drafts).some(k => k.startsWith(id + ':')) ? el('span', { class: 'bk-tag warn' }, '저장하지 못한 글') : null].filter(Boolean);
          const btns = [];
          if (x && !gone) btns.push(el('a', { class: 'btn ghost small', href: hashOf(id), 'aria-label': titleOf(id) + ' 편집' }, '편집'));
          if (x && s && !gone && !legacy(id)) btns.push(el('a', { class: 'btn ghost small', href: hashOf(id, 'bind'), 'aria-label': titleOf(id) + ' 제본용 PDF' }, '제본'));
          if (r && !gone) btns.push(el('button', { class: 'btn ghost small', type: 'button', disabled: st.busy, 'aria-label': titleOf(id) + (hid ? ' 공개' : ' 숨김'), onclick: () => askHide(id, !hid) }, hid ? '공개' : '숨김'));
          return el('div', { class: 'bk-row' + (hid || gone ? ' dim' : '') },
            el('a', { class: 'bk-row-main', href: hashOf(id) }, cover(id), el('span', { class: 'bk-gt' }, el('b', null, titleOf(id)),
              tags.length ? el('span', { class: 'bk-gd bk-pills' }, ...tags) : null,
              el('span', { class: 'bk-gd' }, [n ? n + '과' : '', s && s.updatedAt ? when(s.updatedAt) + ' 저장' : ''].filter(Boolean).join(' · ')))),
            btns.length ? el('span', { class: 'bk-row-btns' }, ...btns) : null);
        })));
      }
      kids.push(UI.withInfo(el('p', { class: 'bk-gl' }, '교재 파일 올리기'), '새 교재나 크게 고친 교재를 교재 파일(.json)로 한꺼번에 올려요. 책 줄이 없는 감수 전 교재는 숨긴 채로 올라가요. 올린 뒤 목록에서 [공개]를 눌러요.', { label: '교재 파일 올리기 도움말' }));
      kids.push(uploadBlock());
      return kids;
    }

    function build() {
      if (st.error) return [el('h1', null, '교재'), el('div', { class: 'card' }, el('p', { class: 'msg' }, st.error))];
      if (st.view === 'lesson') return lessonView(st.id, st.no);
      if (st.view === 'bind') return bindView(st.id);
      if (st.view === 'book') return bookView(st.id);
      return listView();
    }

    const inst = {
      sec,
      route,
      unsaved: () => dirty() || Object.keys(st.drafts).length > 0 || st.save.state === 'busy',
      onFocus: () => {
        if (st.view !== 'bind' || !ui.pagesHint || !ui.pagesHint.isConnected) return;
        const n = pagesOf(st.id);
        ui.pagesHint.textContent = n ? '마지막으로 만든 본문은 ' + n + '쪽이에요(이 브라우저 기준).' : '아직 본문을 만들지 않았어요.';
        if (n && ui.coverBtn && !legacy(st.id) && !needGuides(st.id)) ui.coverBtn.disabled = false;
      }
    };
    active = inst;
    route();
    return sec;
  }
  // 주소가 #/books 안에서만 바뀌면 이 화면이 직접 옮겨 간다(다시 받지 않는다). 처리했으면 true
  const onHash = () => { if (!active || !active.sec.isConnected) return false; active.route(); return true; };
  window.Views = Object.assign(window.Views || {}, { books: { render, onHash } });
})();
