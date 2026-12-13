/* 나쁜 말 목록: 다른 사람이 보는 글에서 걸러 낼 낱말을 넣고 뺀다(pray-for supabase/059, admin_word_*). 걸러내기 자체는 서버(049·디다코 041)가 한다.
   운영자가 더한 낱말은 글자 그대로 찾는다(정규식이 아니다). 기본 목록은 한 줄이 여러 낱말을 함께 찾는 묶음이라 메모를 이름으로 보이고 찾는 식은 작게 둔다.
   기본 목록에서 뺀 묶음은 [기본 목록에서 뺀 것]에 남아 [복원]할 수 있고, 기본 SQL을 다시 Run해도 돌아오지 않는다.
   시험 글은 서버가 어디에도 남기지 않는다. 서버 글은 모두 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const day = v => { const d = new Date(v); return isNaN(d) ? '' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };

  function render(first) {
    const sec = el('section', null);
    const title = UI.withInfo(el('h1', null, '나쁜 말'), ['다른 사람이 보는 글(공동체와 교회의 이름, 기도제목, 디다코 교재 같은 것)에 이 목록의 낱말이 들어 있으면 서버가 저장하지 않고 "쓸 수 없는 말이 들어 있어요"를 보여요.',
      '내 노트, 설문 응답, 신고, 의견은 거르지 않아요. 코이데와 디다코에 함께 적용돼요.']);
    if (first && first.error) {
      sec.replaceChildren(title, el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, first.error)));
      return sec;
    }
    const st = { items: first.items || [], removed: first.removed || [], ask: null, busy: false, test: '', result: null, word: '', note: '' };
    const redraw = () => sec.replaceChildren(...build());
    const setList = r => { st.items = r.items || []; st.removed = r.removed || []; };
    async function act(errNode, call, after, okMsg) {
      if (st.busy) return;
      st.busy = true; if (errNode) errNode.hidden = true;
      sec.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = true; });
      try {
        const r = await call();
        st.busy = false; after(r); if (okMsg) toast(okMsg); redraw();
      } catch (e) {
        st.busy = false;
        sec.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = false; });
        if (errNode) { errNode.textContent = e.message || '하지 못했어요.'; errNode.hidden = false; } else toast(e.message || '하지 못했어요.');
      }
    }
    const errP = () => el('p', { class: 'aa-err', role: 'alert', hidden: true });

    // ---- 글 시험 ----
    function testCard() {
      const err = errP();
      const inp = el('input', { class: 'field', type: 'text', maxlength: '500', value: st.test, autocomplete: 'off', placeholder: '시험할 글', 'aria-label': '시험할 글' });
      const go = el('button', { class: 'btn small', type: 'button', disabled: !st.test.trim() }, '확인');
      inp.addEventListener('input', () => { st.test = inp.value; go.disabled = !inp.value.trim(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && inp.value.trim()) go.click(); });
      go.addEventListener('click', () => act(err, () => api.wordTest(st.test), r => { st.result = { text: st.test, r }; }));
      let res = null;
      if (st.result) {
        const r = st.result.r || {}, hits = r.hits || [];
        res = r.blocked
          ? el('div', { class: 'aa-link wd-res' }, el('p', { class: 'msg' }, el('b', null, '걸려요')),
            ...hits.map(h => el('p', { class: 'msg' }, h.base ? '기본 목록: ' + (h.note || h.pattern) : '더한 낱말: ' + (h.word || h.pattern))))
          : el('div', { class: 'aa-link wd-res' }, el('p', { class: 'msg' }, '걸리지 않아요.'));
      }
      return el('div', { class: 'card aa-form wd-card' },
        UI.withInfo(el('h2', null, '글 시험'), '낱말을 더하기 전에 평범한 글이 걸리지 않는지 확인해요. 시험한 글은 어디에도 남지 않아요.'),
        el('div', { class: 'aa-head wd-test' }, inp, go), err, res);
    }

    // ---- 낱말 추가 ----
    function addCard() {
      const err = errP();
      const w = el('input', { class: 'field', type: 'text', maxlength: '40', value: st.word, autocomplete: 'off', placeholder: '낱말', 'aria-label': '더할 낱말' });
      const n = el('input', { class: 'field', type: 'text', maxlength: '60', value: st.note, autocomplete: 'off', placeholder: '메모(없어도 돼요)', 'aria-label': '메모' });
      const go = el('button', { class: 'btn small', type: 'button', disabled: w.value.trim().length < 2 }, '추가');
      w.addEventListener('input', () => { st.word = w.value; go.disabled = w.value.trim().length < 2; });
      n.addEventListener('input', () => { st.note = n.value; });
      go.addEventListener('click', () => act(err, () => api.wordAdd(st.word, st.note), r => { setList(r); st.word = ''; st.note = ''; }, '더했어요.'));
      return el('div', { class: 'card aa-form wd-card' },
        UI.withInfo(el('h2', null, '낱말 추가'), ['적은 글자가 그대로 들어 있으면 걸려요(점이나 괄호도 글자 그대로). 대문자와 소문자는 가리지 않아요.', '두 글자 이상 40자까지예요. 한 글자는 평범한 글까지 너무 많이 걸려요.']),
        w, n, err, el('div', { class: 'actions' }, go));
    }

    // ---- 목록 한 줄: 이름, 작은 설명, [삭제] 또는 [복원]. 누르면 확인 상자가 열린다 ----
    function line(kind, it) {
      const id = kind + ':' + it.pattern, asking = st.ask === id;
      const name = kind === 'mine' ? it.word || it.pattern : it.note || it.pattern;
      const sub = kind === 'mine' ? [it.note, day(it.added_at) ? day(it.added_at) + ' 더함' : ''].filter(Boolean).join(', ')
        : kind === 'removed' ? (day(it.removed_at) ? day(it.removed_at) + ' 뺌' : '') : '';
      const label = el('span', { class: 'sw-name' }, el('b', null, name));
      const head = kind === 'mine' ? label : UI.withInfo(label, '찾는 식: ' + it.pattern, { label: name + ' 찾는 식 보기' });
      const btnTxt = kind === 'removed' ? '복원' : '삭제';
      const kids = [el('div', null, head, sub ? el('p', { class: 'hint' }, sub) : null),
        el('button', { class: 'btn small ghost' + (kind === 'removed' ? '' : ' warn'), type: 'button', disabled: st.busy, onclick: () => { st.ask = asking ? null : id; redraw(); } }, btnTxt)];
      if (asking) {
        const err = errP();
        const go = el('button', { class: 'btn small' + (kind === 'removed' ? '' : ' warn'), type: 'button' }, btnTxt);
        go.addEventListener('click', () => act(err, () => kind === 'removed' ? api.wordRestore(it.pattern) : api.wordRemove(it.pattern),
          r => { setList(r); st.ask = null; }, kind === 'removed' ? '다시 넣었어요.' : '뺐어요.'));
        kids.push(el('div', { class: 'aa-link' },
          el('p', { class: 'msg' }, el('b', null, name), kind === 'removed' ? ': 다시 걸러 낼까요?' : ': 목록에서 뺄까요?'),
          kind === 'base' ? el('p', { class: 'msg' }, '기본 목록에서 뺀 것은 아래 [기본 목록에서 뺀 것]에 남아서 다시 복원할 수 있어요.') : null,
          err, el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.ask = null; redraw(); } }, '돌아가기'))));
      }
      return el('div', { class: 'sw-row wd-row' }, ...kids);
    }
    const listCard = (kind, rows, empty) => el('div', { class: 'card sw-list' }, ...(rows.length ? rows.map(it => line(kind, it)) : [el('p', { class: 'msg us-empty' }, empty)]));

    function build() {
      const mine = st.items.filter(x => !x.base), base = st.items.filter(x => x.base);
      const kids = [title, el('p', { class: 'aa-sum' }, '걸러 내는 것 ' + st.items.length + '개'), testCard(), addCard(),
        el('p', { class: 'eyebrow' }, '더한 낱말 ' + mine.length + '개'), listCard('mine', mine, '아직 더한 낱말이 없어요.'),
        UI.withInfo(el('p', { class: 'eyebrow' }, '기본 목록 ' + base.length + '개'), '처음부터 넣어 둔 분명한 욕설 묶음이에요. 한 줄이 비슷한 낱말 여럿을 함께 찾아요. 이름 옆 ?를 누르면 찾는 식이 보여요.'),
        listCard('base', base, '기본 목록이 비어 있어요.')];
      if (st.removed.length) kids.push(el('p', { class: 'eyebrow' }, '기본 목록에서 뺀 것 ' + st.removed.length + '개'), listCard('removed', st.removed, ''));
      return kids;
    }
    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { words: { render } });
})();
