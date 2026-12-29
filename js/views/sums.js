/* 합계: 교회 사용(모든 교회 합계), 후원, 탈퇴 이유(서버 pray-for 060). 숫자만 보이고 사람·교회 이름은 없다.
   교회마다의 이번 주 숫자는 [교회] 메뉴의 카드에 있다(만든 순서, 순위 없음). 1~4명은 서버가 가려 '5명 미만'으로 그린다.
   카드마다 따로 부르고, 060이 서버에 없으면 그 카드에만 안내 한 줄을 보인다. 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const fmt = v => num(v).toLocaleString('ko-KR');
  const md = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? Number(m[2]) + '월 ' + Number(m[3]) + '일' : ''; };
  const ym = v => { const m = /^(\d{4})-(\d{2})/.exec(String(v || '')); return m ? m[1] + '년 ' + Number(m[2]) + '월' : ''; };
  const NO060 = '서버 SQL 060이 아직 없어요. pray-for docs/setup.md의 안내대로 060_admin_sums.sql을 넣으면 보여요.';
  // 탈퇴 이유 글(앱의 account-delete.js 목록과 같은 순서·같은 말)
  const REASONS = { rarely: '잘 쓰지 않게 됐어요', hard: '쓰기 어려웠어요', other: '다른 방법을 쓰기로 했어요', privacy: '개인정보가 걱정돼요',
    moved: '교회나 모임이 바뀌었어요', restart: '새 계정으로 다시 시작해요', etc: '그 밖의 이유', none: '고르지 않음' };
  const PERIODS = [[1, '이번 달'], [3, '3개월'], [12, '12개월']];
  const S = { months: 12 };

  const table = (head, rows) => el('div', { class: 'card st-tbl-wrap' }, el('table', { class: 'st-tbl' },
    el('thead', null, el('tr', null, ...head.map(h => el('th', { scope: 'col' }, h)))),
    el('tbody', null, ...rows.map(r => el('tr', null, ...r.map(c => el('td', null, c)))))));
  // 가린 값 {n:null, small:true}는 0이 아니라 '5명 미만'
  const cell = v => (v && v.small ? el('span', { class: 'hint' }, '5명 미만') : fmt(v && v.n) + '명');
  const note = msg => el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, msg));

  // 카드 하나: 제목(+도움말)과 내용. load()가 끝나면 내용만 바꾼다
  function block(title, help, load, draw) {
    const body = el('div', null, el('p', { class: 'loading' }, '불러오는 중…'));
    const wrap = el('div', null, UI.withInfo(el('p', { class: 'eyebrow' }, title), help, { label: title + ' 도움말' }), body);
    const run = async () => {
      body.replaceChildren(el('p', { class: 'loading' }, '불러오는 중…'));
      try { body.replaceChildren(...[].concat(draw(await load(), run))); }
      catch (e) { body.replaceChildren(note(e && e.code === 'sql' ? NO060 : ((e && e.message) || '불러오지 못했어요.'))); }
    };
    run();
    return wrap;
  }

  function usage(d) {
    const t = d.total || {}, k = t.koide || {}, dd = t.didako || {};
    return [el('p', { class: 'aa-sum' }, '교회 ' + fmt(t.churches) + '곳, 이번 주는 ' + md(d.week_start) + ' 주일부터'),
      table(['', '코이데', '디다코'], [
        ['연결된 사람이 있는 교회', fmt(k.churches) + '곳', fmt(dd.churches) + '곳'],
        ['연결된 사람', fmt(k.linked) + '명', fmt(dd.linked) + '명'],
        ['이번 주 쓴 사람', fmt(k.week) + '명', fmt(dd.week) + '명']])];
  }

  function support(d) {
    const j = d.join || {}, k = j.koide || {}, dd = j.didako || {}, c = d.cheers || {}, m = d.monthly;
    const out = [table(['', '이번 달', '전체'], [
      ['코이데 앱에서 동참을 시작한 분', fmt(k.month) + '명', fmt(k.total) + '명'],
      ['디다코 앱에서 동참을 시작한 분', fmt(dd.month) + '명', fmt(dd.total) + '명'],
      ['받은 응원 글', fmt(c.month) + '건', fmt(c.total) + '건']])];
    out.push(UI.withInfo(el('p', { class: 'eyebrow' }, '웹 매달 후원'), '대문 사이트(koinobia.com) 후원 페이지에서 카드로 등록한 매달 후원이에요. 금액은 지금 진행 중인 후원의 매달 금액을 더한 값이에요.', { label: '웹 매달 후원 도움말' }));
    if (!m) out.push(note('웹 매달 후원 서버(047)가 아직 없어서 보이지 않아요.'));
    else out.push(table(['', '합계'], [
      ['지금 진행 중인 매달 후원', fmt(m.active) + '건'],
      ['그 매달 금액 합계', fmt(m.amount) + '원'],
      ['지금까지 결제된 횟수', fmt(m.paid) + '번']]));
    return out;
  }

  function reasons(d, rerun) {
    const items = d.items || [], t = d.total || {};
    const pick = el('div', { class: 'aa-acts' }, ...PERIODS.map(([v, l]) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(S.months === v),
      onclick: () => { if (S.months === v) return; S.months = v; rerun(); } }, l)));
    const range = d.months === 1 ? ym(d.to) : ym(d.from) + '부터 ' + ym(d.to) + '까지';
    if (!num(t.all)) return [pick, el('p', { class: 'aa-sum' }, range), note('이 기간에 이유와 함께 센 탈퇴가 없어요.')];
    return [pick, el('p', { class: 'aa-sum' }, range + ', 탈퇴한 분 ' + fmt(t.all) + '명'),
      table(['이유', '코이데', '디다코', '도키마', '텔리오', '합'], items.map(r => [REASONS[r.reason] || String(r.reason || ''), cell(r.koide), cell(r.didako), cell(r.dokima), cell(r.telio || 0), cell(r.all)])
        .concat([['탈퇴한 분 모두', fmt(t.koide) + '명', fmt(t.didako) + '명', fmt(t.dokima) + '명', fmt(t.telio) + '명', fmt(t.all) + '명']]))];
  }

  function render() {
    return el('section', null,
      UI.withInfo(el('h1', null, '합계'), '숫자만 모아 봐요. 사람과 교회 이름은 없고, 교회끼리 견주는 순위도 없어요.'),
      block('교회 사용', '모든 교회를 더한 숫자예요. 이번 주는 주일부터 오늘까지예요. 코이데는 교회 화면을 연 사람, 디다코는 교회 앱을 연 사람을 세요. 교회마다의 숫자는 [교회] 메뉴의 카드에서 봐요.',
        () => api.churchUsage(), usage),
      block('후원', ['앱 안 후원 금액은 애플이 정산해서 서버에 없어요. 금액은 App Store Connect의 판매 보고서에서 봐요.',
        '동참을 시작한 분은 앱이 알려 준 거래 번호를 한 번씩 센 수예요. 매달 이어지는 결제는 다시 세지 않고, 시험 결제는 세지 않아요. 사람과 잇지 않아서 누가 했는지는 알 수 없어요.'],
        () => api.supportSums(), support),
      block('탈퇴 이유', ['탈퇴할 때 고른 이유를 앱과 달마다 숫자로만 남겨요. 계정과 잇지 않아서 누가 어떤 이유로 떠났는지는 알 수 없어요. 1~4명은 가려요.',
        '서버 060을 넣은 뒤 새 판 앱에서 탈퇴한 것부터 세요.'],
        () => api.leaveReasons(S.months), reasons));
  }
  window.Views = Object.assign(window.Views || {}, { sums: { render } });
})();
