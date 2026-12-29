/* 문의함: 앱(더보기 › 공지와 문의)에서 보낸 문의를 보고 답한다(서버 pray-for 057). 답은 보낸 분의 앱에만 보인다.
   문의 글과 이메일은 운영자가 읽으라고 받은 글이라 가리지 않지만, 화면 메모리에서만 쓰고 복사·저장 기능을 두지 않는다. 글은 textContent로만 넣는다(UI.el).
   신고는 [공동체], 이름 없는 의견은 [의견함]에 그대로 두고 여기서는 숫자와 길만 보인다(겹치지 않게). */
(function () {
  const { el, toast } = UI;
  const APP = { koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오' };
  const PLACE = { note: '노트', church: '교회', community: '공동체' };
  const PROV = { kakao: '카카오', google: '구글', apple: 'Apple', email: '이메일' };
  const STEPS = [50, 100, 200];
  function when(v) {
    const d = new Date(v);
    if (isNaN(d)) return '-';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  // first: admin_inquiry_list 결과, ctx: { today: 오늘 숫자(신고·의견), changed: 답 기다림 수 => 메뉴 숫자 맞추기 }
  function render(first, ctx) {
    const st = { data: first || { counts: {}, items: [] }, status: 'open', app: '', limit: STEPS[0], busy: false, err: '', drafts: {}, editing: {} };
    const sec = el('section', null);
    const redraw = () => sec.replaceChildren(...build());
    const changed = () => { if (ctx && ctx.changed) ctx.changed(Number(st.data.counts && st.data.counts.open) || 0); };

    async function reload() {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { st.data = await api.inquiryList(st.status, st.app || null, st.limit); changed(); }
      catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; redraw();
    }
    async function act(fn, msg) {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { await fn(); st.busy = false; toast(msg); return reload(); }
      catch (e) { st.err = e.message || '저장하지 못했어요.'; st.busy = false; redraw(); }
    }

    function replyBox(it) {
      const ta = el('textarea', { class: 'field nq-body', maxlength: '1000', rows: '4', 'aria-label': '답', placeholder: '답을 적어 주세요. 보낸 분의 앱에 그대로 보여요.',
        oninput: ev => { st.drafts[it.id] = ev.target.value; } });
      ta.value = st.drafts[it.id] != null ? st.drafts[it.id] : (it.reply || '');
      return el('div', { class: 'aa-form' }, ta,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', disabled: st.busy, onclick: () => {
            const t = String(st.drafts[it.id] != null ? st.drafts[it.id] : ta.value).trim();
            if (!t) { st.err = '답을 적어 주세요.'; return redraw(); }
            return act(async () => { await api.inquiryReply(it.id, t); delete st.drafts[it.id]; delete st.editing[it.id]; }, it.reply ? '답을 수정했어요.' : '답을 보냈어요.');
          } }, it.reply ? '수정 보내기' : '답 보내기'),
          it.reply ? el('button', { class: 'btn small ghost', type: 'button', onclick: () => { delete st.editing[it.id]; delete st.drafts[it.id]; redraw(); } }, '돌아가기') : null));
    }

    function card(it) {
      const who = [it.email ? String(it.email) : '이메일 없음', PROV[it.provider] || it.provider || null, it.ver ? '앱 ' + it.ver : null].filter(Boolean).join(', ');
      const kids = [
        el('div', { class: 'aa-head' }, el('span', { class: 'own-tag' }, APP[it.app] || it.app),
          it.place ? el('span', { class: 'hint' }, PLACE[it.place] || '') : null,
          !it.reply && !it.closed ? el('span', { class: 'ch-todo' }, '답 기다림') : null,
          el('span', { class: 'hint fb-when' }, when(it.at))),
        el('p', { class: 'fb-text nq-text' }, String(it.body || '')),
        el('p', { class: 'hint' }, who)];
      if (it.reply && !st.editing[it.id]) {
        kids.push(el('div', { class: 'nq-reply' },
          el('p', { class: 'label' }, '보낸 답 ' + when(it.replied_at) + (it.seen ? ', 읽음' : ', 아직 안 읽음')),
          el('p', { class: 'fb-text nq-text' }, String(it.reply))));
      } else if (!it.closed) kids.push(replyBox(it));
      kids.push(el('div', { class: 'aa-acts' },
        it.reply && !st.editing[it.id] && !it.closed ? el('button', { class: 'link', type: 'button', disabled: st.busy, onclick: () => { st.editing[it.id] = true; redraw(); } }, '답 수정') : null,
        it.closed
          ? el('button', { class: 'link', type: 'button', disabled: st.busy, onclick: () => act(() => api.inquiryClose(it.id, false), '다시 열었어요.') }, '다시 열기')
          : UI.withInfo(el('button', { class: 'link quiet', type: 'button', disabled: st.busy, onclick: () => act(() => api.inquiryClose(it.id, true), '닫았어요.') }, '닫기'),
            '더 할 일이 없는 문의를 목록에서 치워요. 답 없이 닫으면 보낸 분의 앱에 "답 없이 마쳤어요"로 보여요.', { label: '닫기 도움말' })));
      return el('div', { class: 'card aa-card' + (it.closed ? ' stopped' : '') }, ...kids);
    }

    function build() {
      const c = st.data.counts || {}, t = (ctx && ctx.today) || {};
      const kids = [UI.withInfo(el('h1', null, '문의함'), ['앱의 더보기 › 공지와 문의에서 보낸 글이에요. 답을 보내면 보낸 분의 앱에 답이 보이고, 앱을 열 때 "답이 왔어요" 띠가 떠요.',
        '답을 수정하면 다시 새 답으로 알려요. 문의는 13개월이 지나면 저절로 지워져요.',
        '이메일이 함께 와서 복사나 저장 기능은 두지 않았어요. 신고는 [공동체], 이름 없는 의견은 [의견함]에서 봐요.'], { label: '문의함 도움말' })];
      kids.push(el('p', { class: 'aa-sum' }, '답 기다림 ' + (Number(c.open) || 0) + '건'));
      const reports = Number(t.reports_new) || 0, fb = Number(t.feedback_unread) || 0;
      if (reports || fb) kids.push(el('div', { class: 'aa-acts fb-bar nq-also' },
        reports ? el('a', { class: 'btn small ghost', href: '#/community' }, '새 신고 ' + reports + '건 보기') : null,
        fb ? el('a', { class: 'btn small ghost', href: '#/feedback' }, '안 읽은 의견 ' + fb + '건 보기') : null));
      const pick = (k, v) => { st[k] = v; st.limit = STEPS[0]; st.drafts = {}; st.editing = {}; reload(); };
      kids.push(el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '문의 상태' },
        ...[['open', '답 기다림', c.open], ['answered', '답함', c.answered], ['closed', '닫음', c.closed]].map(([v, name, n]) =>
          el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st.status === v), disabled: st.busy, onclick: () => pick('status', v) }, name + ' ' + (Number(n) || 0)))));
      kids.push(el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '앱' },
        ...[['', '모든 앱'], ['koide', '코이데'], ['didako', '디다코'], ['dokima', '도키마'], ['telio', '텔리오']].map(([v, name]) =>
          el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st.app === v), disabled: st.busy, onclick: () => pick('app', v) }, name))));
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      const items = st.data.items || [];
      if (!items.length) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, st.status === 'open' ? '답을 기다리는 문의가 없어요.' : '여기에 해당하는 문의가 없어요.'))); return kids; }
      kids.push(el('div', { class: 'aa-grid' }, ...items.map(card)));
      if (items.length >= st.limit) {
        const next = STEPS.find(x => x > st.limit);
        kids.push(next ? el('button', { class: 'btn ghost wide fb-more', type: 'button', disabled: st.busy, onclick: () => { st.limit = next; reload(); } }, '더 보기')
          : el('p', { class: 'hint' }, '가장 ' + (st.status === 'open' ? '오래된' : '최근') + ' ' + st.limit + '건까지 보여 줘요.'));
      }
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { inquiry: { render } });
})();
