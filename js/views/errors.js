/* 앱 오류: 회원 휴대폰·브라우저에서 난 오류를 같은 것끼리 묶어 횟수로 보인다(pray-for supabase/061_privacy_care.sql의 app_error).
   계정·이름·직접 쓴 글은 서버에 오지 않는다(앱과 서버가 오류 글에서 이메일·긴 숫자·따옴표 안 글을 지운다). 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const APP = { koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오' };
  const PLACE = { note: '노트', check: '진단 페이지', church: '교회', community: '공동체', app: '공동체·교회' };
  const PLATFORM = { 'ios-app': '아이폰 앱', home: '홈 화면 앱', web: '브라우저' };
  const DEVICE = { phone: '휴대폰', tablet: '태블릿', pc: 'PC' };
  const DAYS = [[1, '오늘'], [7, '7일'], [30, '30일']];
  const mdt = v => { const d = new Date(v); return isNaN(d) ? '-' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function render(first, ctx) {
    const st = { data: first, app: '', days: 7, busy: false, err: '' };
    const sec = el('section', null);
    const redraw = () => sec.replaceChildren(...build());

    async function reload() {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { st.data = await api.errorList(st.app || null, st.days); if (ctx && ctx.changed) ctx.changed(); }
      catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; redraw();
    }
    async function resolve(it, on) {
      try { await api.errorResolve(it.id, on); it.resolved_at = on ? new Date().toISOString() : null; toast(on ? '고친 오류로 내렸어요. 다시 나면 저절로 올라와요.' : '고친 표시를 풀었어요.'); if (ctx && ctx.changed) ctx.changed(); redraw(); }
      catch (e) { toast(e.message || '바꾸지 못했어요.'); }
    }

    function card(it) {
      const done = !!it.resolved_at;
      const env = [it.ver ? '판 ' + it.ver : '', PLATFORM[it.platform] || '', DEVICE[it.device] || '', it.browser || ''].filter(Boolean).join(', ');
      return el('div', { class: 'card aa-card' + (done ? ' stopped' : '') },
        el('div', { class: 'aa-head' }, el('span', { class: 'own-tag' }, APP[it.app] || it.app), el('span', { class: 'hint' }, PLACE[it.place] || it.place),
          done ? el('span', { class: 'ch-todo warn' }, '고침') : null,
          el('span', { class: 'hint fb-when' }, '마지막 ' + mdt(it.last_at))),
        el('p', { class: 'fb-text er-msg' }, String(it.msg || '')),
        it.src ? el('p', { class: 'hint er-src' }, '위치 ' + String(it.src)) : null,
        el('p', { class: 'hint' }, '이 기간 ' + (Number(it.in_days) || 0) + '번, 모두 ' + (Number(it.n) || 0) + '번. 처음 ' + mdt(it.first_at)),
        env ? el('p', { class: 'hint' }, '마지막 환경: ' + env) : null,
        el('div', { class: 'aa-acts' }, el('button', { class: 'btn small' + (done ? ' ghost' : ''), type: 'button', onclick: () => resolve(it, !done) }, done ? '고침 풀기' : '고쳤어요')));
    }

    function build() {
      const items = (st.data && st.data.items) || [];
      const open = items.filter(i => !i.resolved_at);
      const h1 = UI.withInfo(el('h1', null, '앱 오류'), ['회원 휴대폰과 브라우저에서 난 오류를 같은 것끼리 묶어 몇 번 났는지 보여요. 계정, 이름, 직접 쓴 글은 오지 않아요.',
          '고친 뒤 [고쳤어요]를 누르면 아래로 내려가고, 다시 나면 저절로 위로 올라와요. 마지막으로 난 지 30일이 지나면 저절로 지워져요.',
          '위치는 오류가 난 파일과 줄 번호예요. 인터넷이 끊겨서 난 오류는 모으지 않아요.']);
      if (st.data && st.data.error) return [h1, el('div', { class: 'card' }, el('p', { class: 'msg' }, st.data.error))];
      const kids = [h1,
        el('p', { class: 'aa-sum' }, '고치지 않은 오류 ' + open.length + '가지, 이 기간에 ' + open.reduce((n, i) => n + (Number(i.in_days) || 0), 0) + '번'),
        el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '앱 거르기' },
          ...[['', '모든 앱'], ['koide', '코이데'], ['didako', '디다코'], ['dokima', '도키마'], ['telio', '텔리오']].map(([k, n]) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st.app === k), disabled: st.busy, onclick: () => { st.app = k; reload(); } }, n))),
        el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '기간' },
          ...DAYS.map(([n, name]) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st.days === n), disabled: st.busy, onclick: () => { st.days = n; reload(); } }, name)))];
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!items.length) { kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, '이 기간에 난 오류가 없어요.'))); return kids; }
      kids.push(el('div', { class: 'aa-grid' }, ...items.map(card)));
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { errors: { render } });
})();
