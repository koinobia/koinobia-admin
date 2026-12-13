/* 스위치 카드(교회 문·교회 신청·두 앱 공동체·이용 통계 기록, admin_setting_list·admin_setting_set). 2026-12-13부터 [스위치와 기능] 화면에 있다(전에는 [교회]).
   한 줄 행: 이름과 도움말, 세그먼트 단추. 칸을 누르면 값을 '고르기'만 하고(서버에 안 보냄) 확정 상자가 열린다. 서버에 가는 단추는 확정 상자 안의 하나뿐이다.
   서버 글은 모두 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const SW = { off: '꺼짐', admins: '관리자만', on: '켜짐' };
  const SWITCHES = [
    ['church_open', '교회 문', '교회 기능을 쓸 수 있는 사람을 정해요. 코이데와 디다코 교회에 함께 적용돼요.'],
    ['church_apply', '교회 신청', '교회 신청서를 낼 수 있는 사람을 정해요.'],
    ['community_open', '코이데 공동체', '코이데 공동체를 쓸 수 있는 사람을 정해요.'],
    ['didako_community_open', '디다코 공동체', '디다코 공동체를 쓸 수 있는 사람을 정해요.'],
    ['usage_track', '이용 통계 기록', '앱이 이름 없는 이용 기록을 서버에 보낼지 정해요. 코이데와 디다코에 함께 적용돼요.']
  ];
  // 값마다 바꾸면 어떻게 되는지(확정 상자에 보인다)
  const MEANS = {
    church_open: { off: '아무도 교회 기능을 쓸 수 없어요.', admins: '앱 관리자 계정만 교회 기능을 써요.', on: '누구나 교회 기능을 쓸 수 있어요.' },
    church_apply: { off: '교회 신청을 받지 않아요.', admins: '앱 관리자만 교회 신청서를 낼 수 있어요.', on: '누구나 교회 신청서를 낼 수 있어요.' },
    community_open: { off: '코이데 공동체를 닫아요.', admins: '앱 관리자 계정만 코이데 공동체를 써요.', on: '누구나 코이데 공동체를 쓸 수 있어요.' },
    didako_community_open: { off: '디다코 공동체를 닫아요.', admins: '앱 관리자 계정만 디다코 공동체를 써요.', on: '누구나 디다코 공동체를 쓸 수 있어요.' },
    usage_track: { off: '이용 기록을 받지 않아요.', on: '앱이 이름 없는 이용 기록을 보내요.' }
  };
  const NEED_OK = ['church_open', 'church_apply', 'usage_track'];   // '켜짐'으로 바꿀 때 준비 확인 체크가 필요한 것

  // settings: admin_setting_list 결과. 카드 하나를 돌려주고, 바꾼 뒤에는 그 카드만 다시 그린다
  function card(settings) {
    const st = { sw: (settings && settings.items) || [], pick: {}, ask: null, busy: false };
    const box = el('div', { class: 'card sw-list' });
    const redraw = () => box.replaceChildren(...SWITCHES.filter(([k]) => k !== 'didako_community_open' || st.sw.some(x => x.key === k)).map(([k, n, d]) => row(k, n, d)));
    function row(key, name, desc) {
      const item = st.sw.find(x => x.key === key) || {};
      const cur = item.value, allowed = item.allowed || [];
      const opts = ['off', 'admins', 'on'].filter(o => allowed.includes(o));
      const to = st.pick[key];
      const seg = el('div', { class: 'sw-seg', role: 'group', 'aria-label': name + ' 값' }, ...opts.map(o => el('button', {
        class: 'sw-opt' + (to === o && o !== cur ? ' pending' : ''), type: 'button', 'aria-pressed': String(o === cur), 'data-sw': key + ':' + o,
        onclick: () => {
          if (o === cur || st.busy) return;
          st.pick[key] = o; st.ask = key; redraw();
          const b = box.querySelector('[data-sw="' + key + ':' + o + '"]'); if (b) b.focus();
        } }, SW[o] || o)));
      const label = el('span', { class: 'sw-name' }, el('b', null, name), cur ? null : el('span', { class: 'own-tag' }, '정해지지 않음'));
      const kids = [UI.withInfo(label, desc, { label: name + ' 도움말' }), seg];
      if (st.ask === key && to && to !== cur) {
        const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
        const needOk = to === 'on' && NEED_OK.includes(key);
        const ok = el('input', { type: 'checkbox' });
        const wait = el('p', { class: 'hint' }, '위 확인에 체크하면 눌러져요');
        const go = el('button', { class: 'btn small', type: 'button', disabled: needOk }, '바꾸기 확정');
        ok.addEventListener('change', () => { go.disabled = !ok.checked; wait.hidden = ok.checked; });
        go.addEventListener('click', async () => {
          if (st.busy) return;
          st.busy = true; err.hidden = true;
          box.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = true; });
          try {
            const r = await api.settingSet(key, to);
            st.sw = r.items || []; st.ask = null; delete st.pick[key]; st.busy = false;
            toast(name + ': ' + (SW[to] || to) + '으로 바꿨어요.');
            redraw();
          } catch (e) {
            st.busy = false;
            box.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = false; });
            if (needOk) go.disabled = !ok.checked;
            err.textContent = e.message || '하지 못했어요.'; err.hidden = false;
          }
        });
        kids.push(el('div', { class: 'aa-link' },
          el('p', { class: 'msg' }, el('b', null, name + ': ' + (SW[cur] || '정해지지 않음') + ' → ' + (SW[to] || to))),
          (MEANS[key] || {})[to] ? el('p', { class: 'msg' }, '바꾸면: ' + MEANS[key][to]) : null,
          needOk ? el('label', { class: 'check' }, ok, '개인정보 처리방침과 준비를 마쳤어요') : null,
          err,
          el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: () => { delete st.pick[key]; st.ask = null; redraw(); } }, '돌아가기')),
          needOk ? wait : null));
      }
      return el('div', { class: 'sw-row' }, ...kids);
    }
    redraw();
    return box;
  }
  window.Views = Object.assign(window.Views || {}, { switches: { card, SWITCHES } });
})();
