/* 응원 글: 디다코 아이폰 앱 "사역에 동참하기"에서 보낸 응원 글을 새 글부터 그린다(didako_support_cheer_list, gbs supabase/037).
   글에는 보낸 사람 칸이 서버에 없다. 운영자는 누가 썼는지 알 수 없고 답장도 못 한다. 운영자가 읽으라고 받은 글이라 가리지 않지만,
   화면 메모리에서만 쓰고 복사·저장 기능을 두지 않으며 저장소·콘솔·주소에 남기지 않는다. 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el } = UI;

  function when(v) {
    const d = new Date(v);
    if (isNaN(d)) return '-';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function render(first) {
    const sec = el('section', null);
    if (first && first.error) {
      sec.replaceChildren(UI.withInfo(el('h1', null, '응원 글'), '보낸 사람은 서버에 남지 않아서 알 수 없어요.'),
        el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, first.error)));
      return sec;
    }
    const st = { total: Number(first.total) || 0, items: (first.items || []).slice(), busy: false, err: '' };
    const redraw = () => sec.replaceChildren(...build());

    async function more() {
      if (st.busy || !st.items.length) return;
      st.busy = true; st.err = ''; redraw();
      try {
        const d = await api.cheerList(st.items[st.items.length - 1].id);
        st.total = Number(d.total) || st.total; st.items = st.items.concat(d.items || []);
      } catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; redraw();
    }

    function card(it) {
      return el('div', { class: 'card aa-card' },
        el('div', { class: 'aa-head' }, el('span', { class: 'hint fb-when' }, when(it.at))),
        el('p', { class: 'fb-text' }, String(it.text || '')),
        it.ver ? el('p', { class: 'hint' }, '앱 ' + it.ver) : null);
    }

    function build() {
      const kids = [UI.withInfo(el('h1', null, '응원 글'), '보낸 사람은 서버에 남지 않아서 알 수 없어요. 답장도 할 수 없어요.'),
        el('p', { class: 'aa-sum' }, '받은 응원 글 ' + st.total + '건')];
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!st.items.length) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '받은 응원 글이 없어요.'))); return kids; }
      kids.push(el('div', { class: 'aa-grid' }, ...st.items.map(card)));
      if (st.items.length < st.total) kids.push(el('button', { class: 'btn ghost wide fb-more', type: 'button', disabled: st.busy, onclick: more }, '더 보기'));
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { cheers: { render } });
})();
