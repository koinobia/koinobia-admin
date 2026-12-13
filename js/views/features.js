/* 스위치와 기능: 맨 위 스위치 카드(교회 문·교회 신청·공동체·이용 통계 기록, js/views/switches.js)와
   기능 켜고 끄기: 문제가 생긴 기능을 앱 업데이트 없이 잠깐 멈춘다(pray-for supabase/059, admin_feature_list·admin_feature_set).
   앱(코이데·디다코)은 열 때와 다시 볼 때 꺼 둔 기능을 받아(공용 family-flags.js) 그 기능을 숨기거나 "잠시 쉬고 있어요"를 보인다.
   칸을 누르면 값을 고르기만 하고, 서버에 가는 단추는 확정 상자의 [전환] 하나뿐이다(교회 스위치와 같은 틀).
   서버 글은 모두 textContent로만 넣는다(UI.el). */
(function () {
  const { el } = UI;
  const APPS = [['koide', '코이데'], ['didako', '디다코']];
  // 키, 이름, 끄면 어떻게 되는지(이름 옆 ⓘ와 확정 상자에 보인다)
  const FEATURES = [
    ['sync', '노트 동기화', '노트 기록을 서버에 맡기지도 받아 오지도 않아요. 기록은 각 기기에 그대로 있고, 다시 켜면 이어서 맞춰요.'],
    ['support', '후원 안내', '더보기의 후원 안내 줄과 아이폰 앱 안 함께하기 카드가 보이지 않아요.'],
    ['survey', '교회 설문', '회원에게 설문 카드와 줄이 보이지 않고, 설문을 만드는 화면과 답하는 쪽에는 쉰다는 글만 보여요.'],
    ['feedback', '의견 보내기', '의견 보내기 화면에 쉰다는 글만 보이고 보낼 수 없어요.'],
    ['accounts', '계정 바꾸기', '이 기기에서 로그인했던 다른 계정으로 바꾸는 목록이 보이지 않아요. 지금 로그인한 계정은 그대로 써요.']
  ];
  const day = v => { const d = new Date(v); return isNaN(d) ? '' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };

  function render(first) {
    const sec = el('section', null);
    const title = el('h1', null, '스위치와 기능');
    // 스위치 카드는 한 번만 만들어 두고 기능 칸을 다시 그려도 그대로 둔다(고르던 값이 지워지지 않게)
    const swHead = UI.withInfo(el('p', { class: 'eyebrow' }, '스위치'), '교회 문, 교회 신청, 두 앱 공동체, 이용 통계 기록을 누가 쓸 수 있는지 정해요. 값을 누르면 확정 상자가 열리고, 거기서 확정해야 바뀌어요.', { label: '스위치 도움말' });
    const swCard = Views.switches.card(first && first.settings);
    const ftHead = UI.withInfo(el('p', { class: 'eyebrow' }, '기능 켜고 끄기'), ['문제가 생긴 기능을 앱 업데이트 없이 잠깐 멈춰요. 앱은 열 때와 다시 볼 때 이 목록을 받아서, 1분쯤 안에 적용돼요.',
      '아이폰 앱은 이 기능이 들어간 판부터 들어요.'], { label: '기능 켜고 끄기 도움말' });
    if (first && first.error) {
      sec.replaceChildren(title, swHead, swCard, ftHead, el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, first.error)));
      return sec;
    }
    const st = { items: first.items || [], pick: null, busy: false };
    const redraw = () => sec.replaceChildren(...build());
    const item = (app, key) => st.items.find(x => x.app === app && x.key === key) || {};

    function row(app, appName, f) {
      const [key, name, means] = f, it = item(app, key), off = !!it.off;
      const id = app + ':' + key, to = st.pick && st.pick.id === id ? st.pick.off : null;
      const seg = el('div', { class: 'sw-seg', role: 'group', 'aria-label': appName + ' ' + name + ' 값' }, ...[[true, '꺼짐'], [false, '켜짐']].map(([v, t]) => el('button', {
        class: 'sw-opt' + (to === v && v !== off ? ' pending' : ''), type: 'button', 'aria-pressed': String(v === off), 'data-ft': id + ':' + v, disabled: st.busy,
        onclick: () => {
          if (v === off || st.busy) return;
          st.pick = { id, off: v }; redraw();
          const b = sec.querySelector('[data-ft="' + id + ':' + v + '"]'); if (b) b.focus();
        } }, t)));
      const label = el('span', { class: 'sw-name' }, el('b', null, name), off ? el('span', { class: 'own-tag soft' }, (day(it.off_at) ? day(it.off_at) + '부터 ' : '') + '꺼짐') : null);
      const kids = [UI.withInfo(label, '끄면: ' + means, { label: appName + ' ' + name + ' 도움말' }), seg];
      if (to !== null && to !== off) {
        const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
        const go = el('button', { class: 'btn small' + (to ? ' warn' : ''), type: 'button' }, '전환');
        go.addEventListener('click', async () => {
          if (st.busy) return;
          st.busy = true; err.hidden = true;
          sec.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = true; });
          try {
            const r = await api.featureSet(app, key, to);
            st.items = r.items || st.items; st.pick = null; st.busy = false;
            UI.toast(appName + ' ' + name + ': ' + (to ? '껐어요.' : '켰어요.'));
            redraw();
          } catch (e) {
            st.busy = false;
            sec.querySelectorAll('button:not(.tip-btn)').forEach(b => { b.disabled = false; });
            err.textContent = e.message || '하지 못했어요.'; err.hidden = false;
          }
        });
        kids.push(el('div', { class: 'aa-link' },
          el('p', { class: 'msg' }, el('b', null, appName + ' ' + name + ': ' + (off ? '꺼짐' : '켜짐') + ' → ' + (to ? '꺼짐' : '켜짐'))),
          el('p', { class: 'msg' }, to ? '끄면: ' + means : '켜면: 다시 보통처럼 써요.'),
          err,
          el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: () => { st.pick = null; redraw(); } }, '돌아가기'))));
      }
      return el('div', { class: 'sw-row' }, ...kids);
    }

    function build() {
      const offN = st.items.filter(x => x.off).length;
      const kids = [title, swHead, swCard, ftHead, el('p', { class: 'aa-sum' }, offN ? '꺼 둔 기능 ' + offN + '개' : '모든 기능이 켜져 있어요')];
      APPS.forEach(([app, appName]) => {
        kids.push(el('p', { class: 'eyebrow ft-app' }, appName));
        kids.push(el('div', { class: 'card sw-list' }, ...FEATURES.map(f => row(app, appName, f))));
      });
      return kids;
    }
    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { features: { render } });
})();
