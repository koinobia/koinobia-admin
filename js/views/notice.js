/* 공지: 앱(코이데·디다코·도키마·텔리오) 화면 맨 위에 띄울 공지를 쓰고, 고치고, 내리고, 지운다. 아래에는 아이폰 앱 업데이트 안내 기준(버전)을 정한다(서버 pray-for 057).
   공지는 앱을 쓰는 모두에게 보이는 글이다(사람이 앱에 적은 기록 내용이 아니다). 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const APP = { all: '모든 앱', koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오' };
  const STATE = { on: '보이는 중', soon: '예정', off: '끝남' };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  // 서버 시각(timestamptz)을 한국 날짜 'YYYY-MM-DD'로. 끝 시각은 다음 날 0시라 하루 빼서 '끝 날짜'로 보인다
  const kday = (v, minus) => { const d = new Date(v); if (isNaN(d)) return ''; if (minus) d.setTime(d.getTime() - 1000); return ymd(new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }))); };
  const md = s => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(s || ''); return m ? (+m[1]) + '월 ' + (+m[2]) + '일' : ''; };
  const blank = () => ({ id: null, app: 'all', tone: 'info', title: '', body: '', from: '', to: plus(7) });

  function seg(label, opts, cur, pick, busy) {
    return el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': label },
      ...opts.map(([v, name]) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(cur === v), disabled: busy, onclick: () => pick(v) }, name)));
  }

  // d: {notices: {items}, versions: {items}} 또는 {error}
  function render(d) {
    const st = { items: (d.notices && d.notices.items) || [], vers: (d.versions && d.versions.items) || [], error: d.error || '', verError: d.verError || '',
      ed: null, busy: false, err: '', ask: null, done: '' };
    const sec = el('section', null);
    const redraw = () => sec.replaceChildren(...build());

    function open(it) {
      st.ed = it ? { id: it.id, app: it.app, tone: it.tone, title: it.title, body: it.body || '', from: it.state === 'soon' ? kday(it.starts_at) : '', to: kday(it.ends_at, true) } : blank();
      st.err = ''; st.done = ''; st.ask = null; redraw();
    }
    async function run(fn, msg) {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { const r = await fn(); st.items = (r && r.items) || st.items; st.ed = null; st.ask = null; st.done = msg; }
      catch (x) { st.err = x.code === 'sql' ? '서버 SQL 057이 아직 없어요. pray-for docs/setup.md의 안내대로 넣어 주세요.' : (x.message || '저장하지 못했어요.'); }
      st.busy = false; redraw();
    }
    const save = () => { const e = st.ed; return run(() => api.noticeSave(e), e.id ? '수정했어요. 앱을 새로 열면 바뀐 공지가 보여요.' : '올렸어요. 앱을 새로 열면 공지가 떠요.'); };

    function editor() {
      const e = st.ed;
      const title = el('input', { class: 'field', id: 'nq-title', maxlength: '40', value: e.title, autocomplete: 'off', oninput: ev => { e.title = ev.target.value; cnt1.textContent = e.title.length + '/40'; } });
      const body = el('textarea', { class: 'field nq-body', id: 'nq-body', maxlength: '300', rows: '4', oninput: ev => { e.body = ev.target.value; cnt2.textContent = e.body.length + '/300'; } });
      body.value = e.body;
      const cnt1 = el('span', { class: 'hint' }, e.title.length + '/40'), cnt2 = el('span', { class: 'hint' }, e.body.length + '/300');
      const from = el('input', { class: 'field', id: 'nq-from', type: 'date', value: e.from, min: plus(0), oninput: ev => { e.from = ev.target.value; } });
      const to = el('input', { class: 'field', id: 'nq-to', type: 'date', value: e.to, min: plus(0), max: plus(92), oninput: ev => { e.to = ev.target.value; } });
      return [el('div', { class: 'card aa-form nq-ed' },
        el('h2', null, e.id ? '공지 수정' : '새 공지'),
        el('p', { class: 'label' }, '보일 앱'),
        seg('보일 앱', [['all', '모든 앱'], ['koide', '코이데'], ['didako', '디다코'], ['dokima', '도키마'], ['telio', '텔리오']], e.app, v => { e.app = v; redraw(); }, st.busy),
        el('p', { class: 'label' }, '종류'),
        seg('종류', [['info', '공지'], ['warn', '중요 공지']], e.tone, v => { e.tone = v; redraw(); }, st.busy),
        el('label', { class: 'f', for: 'nq-title' }, '제목'), title, cnt1,
        el('label', { class: 'f', for: 'nq-body' }, '내용(선택)'), body, cnt2,
        el('div', { class: 'nq-dates' },
          el('div', null, UI.withInfo(el('label', { class: 'f', for: 'nq-from' }, '시작일'), '비워 두면 올리는 즉시 보여요.', { label: '시작일 도움말' }), from),
          el('div', null, UI.withInfo(el('label', { class: 'f', for: 'nq-to' }, '끝 날짜'), '그날 밤 12시까지 보여요. 석 달 안으로 골라요.', { label: '끝 날짜 도움말' }), to)),
        st.err ? el('p', { class: 'aa-err', role: 'alert' }, st.err) : null,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: save }, e.id ? '수정 올리기' : '올리기'),
          el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy, onclick: () => { st.ed = null; st.err = ''; redraw(); } }, '돌아가기')))];
    }

    function card(it) {
      const ask = st.ask && st.ask.id === it.id ? st.ask.kind : '';
      const end = md(kday(it.ends_at, true));
      const period = it.state === 'soon' ? md(kday(it.starts_at)) + '부터 ' + end + '까지' : it.state === 'on' ? end + '까지' : end + '에 끝남';
      const kids = [
        el('div', { class: 'aa-head' }, el('span', { class: 'own-tag' }, APP[it.app] || it.app),
          it.tone === 'warn' ? el('span', { class: 'ch-todo' }, '중요') : null,
          el('span', { class: 'hint fb-when' }, STATE[it.state] || '')),
        el('b', { class: 'nq-title' }, it.title),
        it.body ? el('p', { class: 'fb-text nq-text' }, it.body) : null,
        el('p', { class: 'hint' }, period)];
      if (ask) kids.push(el('div', { class: 'aa-acts' },
        el('p', { class: 'msg' }, ask === 'end' ? '지금 내릴까요? 앱에서 바로 안 보여요.' : '이 공지를 삭제할까요? 되돌릴 수 없어요.'),
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', disabled: st.busy,
            onclick: () => ask === 'end' ? run(() => api.noticeEnd(it.id), '내렸어요.') : run(() => api.noticeDelete(it.id), '삭제했어요.') }, ask === 'end' ? '내리기' : '삭제'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.ask = null; redraw(); } }, '돌아가기'))));
      else kids.push(el('div', { class: 'aa-acts' },
        it.state !== 'off' ? el('button', { class: 'link', type: 'button', disabled: st.busy, onclick: () => open(it) }, '수정') : null,
        it.state !== 'off' ? el('button', { class: 'link', type: 'button', disabled: st.busy, onclick: () => { st.ask = { id: it.id, kind: 'end' }; redraw(); } }, '지금 내리기') : null,
        el('button', { class: 'link quiet', type: 'button', disabled: st.busy, onclick: () => { st.ask = { id: it.id, kind: 'del' }; redraw(); } }, '삭제')));
      return el('div', { class: 'card aa-card' + (it.state === 'off' ? ' stopped' : '') }, ...kids);
    }

    // 아이폰 앱 업데이트 안내 기준: 앱마다 최신 버전·꼭 바꿀 버전·앱스토어 주소
    function verCard(v) {
      const f = { min: v.min_ver || '', latest: v.latest_ver || '', url: v.store_url || '' };
      const id = k => 'nq-' + v.app + '-' + k;
      const inp = (k, ph, type) => el('input', { class: 'field', id: id(k), value: f[k], placeholder: ph, type: type || 'text', inputmode: type ? null : 'decimal', autocomplete: 'off', oninput: ev => { f[k] = ev.target.value; } });
      const status = !f.min && !f.latest ? '안내 안 함' : f.min ? f.min + ' 아래는 쓸 수 없어요' : f.latest + ' 아래에 띠';
      return el('div', { class: 'card aa-card aa-form' },
        el('div', { class: 'aa-head' }, el('b', null, APP[v.app] + ' 아이폰 앱'), el('span', { class: 'hint fb-when' }, status)),
        el('div', { class: 'nq-dates' },
          el('div', null, el('label', { class: 'f', for: id('latest') }, '최신 버전'), inp('latest', '예: 1.2')),
          el('div', null, el('label', { class: 'f', for: id('min') }, '꼭 바꿀 버전'), inp('min', '비워 두기'))),
        el('label', { class: 'f', for: id('url') }, '앱스토어 주소'), inp('url', 'https://apps.apple.com/…', 'url'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: async () => {
          if (st.busy) return;
          st.busy = true; st.err = ''; redraw();
          try { const r = await api.versionSet({ app: v.app, min: f.min, latest: f.latest, url: f.url }); st.vers = r.items || st.vers; toast('저장했어요.'); }
          catch (x) { st.err = x.code === 'sql' ? '서버 SQL 057이 아직 없어요.' : (x.message || '저장하지 못했어요.'); }
          st.busy = false; redraw();
        } }, '저장')));
    }

    function build() {
      const kids = [UI.withInfo(el('h1', null, '공지'), ['여기서 올린 공지는 코이데·디다코 앱 화면 맨 위에 띠로 떠요. 한 분이 닫으면 그 기기에서는 다시 뜨지 않아요.',
        '중요 공지(점검 같은 것)는 다른 공지보다 먼저, 테두리 색을 달리해 보여요. 한 번에 세 개까지 보여요.',
        '앱의 더보기 › 공지와 문의에도 지금 보이는 공지가 모여 있어요. 푸시 알림은 보내지 않아요.'], { label: '공지 도움말' })];
      if (st.error) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.error))); return kids; }
      if (st.ed) return kids.concat(editor());
      const on = st.items.filter(x => x.state !== 'off').length;
      kids.push(el('p', { class: 'aa-sum' }, '보이는 중이거나 예정인 공지 ' + on + '개'));
      if (st.done) kids.push(el('div', { class: 'card aa-card' }, el('p', { class: 'msg', role: 'status' }, st.done)));
      if (st.err && !st.ask) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      kids.push(el('div', { class: 'actions nw-new' }, el('button', { class: 'btn', type: 'button', onclick: () => open(null) }, '새 공지 쓰기')));
      kids.push(st.items.length ? el('div', { class: 'aa-grid' }, ...st.items.map(card)) : el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '아직 올린 공지가 없어요.')));

      kids.push(UI.withInfo(el('h2', { class: 'nq-h2' }, '앱 업데이트 안내'), ['아이폰 앱 버전이 최신 버전보다 낮으면 앱 위에 "새 버전이 나왔어요" 띠가 떠요. 닫으면 사흘 뒤에 다시 떠요.',
        '꼭 바꿀 버전보다 낮으면 앱을 쓸 수 없고 업데이트 화면만 보여요. 서버를 크게 바꿔 옛 앱이 고장 날 때만 써요.',
        '비워 두면 안내하지 않아요. 웹(사파리·홈 화면 앱)은 늘 새 버전이라 띄우지 않아요. 2026년 12월 13일 뒤에 만든 아이폰 앱부터 작동해요.'], { label: '앱 업데이트 안내 도움말' }));
      if (st.verError) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, st.verError)));
      else kids.push(el('div', { class: 'aa-grid' }, ...st.vers.map(verCard)));
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { notice: { render } });
})();
