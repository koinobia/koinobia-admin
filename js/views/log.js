/* 운영 기록: 운영자가 바꾼 일을 한 줄씩 보여 준다(서버 pray-for 056 admin_log_page). 1년 동안 남는다.
   누가(운영자 이메일) 언제 무엇을 했는지만 있고 회원 이름·글은 없다. 종류 단추로 거르고, 더 보기로 오래된 쪽을 50건씩 이어 본다.
   PC 폭에서는 표, 휴대폰 폭에서는 카드처럼 쌓인다(CSS). 서버 글은 모두 textContent로만 넣는다(UI.el). */
(function () {
  const { el } = UI;
  const ACTION = {
    'church-create': '교회 만듦', 'church-rename': '이름 고침', 'church-plan': '이용 단계 기록', 'church-state': '멈춤·풀기', 'church-delete': '교회 삭제',
    'code-add': '코드 더함', 'code-stop': '코드 멈춤', 'code-open': '코드 풀기', invite: '초대 링크 만듦', 'apply-delete': '신청 삭제',
    setting: '스위치 바꿈', 'usage-collect-log': '수집 변경 기록', 'news-save': '소식 글 저장', 'news-delete': '소식 글 지움',
    member_remove: '공동체 지체 내보냄', report_done: '신고 처리함',
    account_delete: '회원 삭제', account_suspend: '계정 막음', account_unsuspend: '계정 막기 해제',
    admin_set: '교회 관리자 정함', admin_unset: '교회 관리자 해제', app_admin_add: '운영자 넣음', app_admin_remove: '운영자 뺌',
    'word-add': '나쁜 말 추가', 'word-remove': '나쁜 말 삭제', 'word-restore': '나쁜 말 복원', feature: '기능 전환',
    'notice-add': '공지 올림', 'notice-edit': '공지 수정', 'notice-end': '공지 내림', 'notice-delete': '공지 삭제',
    'inquiry-reply': '문의 답함', 'inquiry-close': '문의 닫음', 'inquiry-reopen': '문의 다시 엶', 'version-set': '업데이트 기준 바꿈',
    report_add: '리포트 의뢰 넣음', report_accept: '리포트 수락', report_reject: '리포트 거절', report_paid: '리포트 입금 확인', report_close: '리포트 설문 닫음', report_send: '리포트 보냄', report_lecture: '리포트 강의 자료', report_cancel: '리포트 취소', report_delete: '리포트 삭제', report_rows: '리포트 응답 봄', report_setting: '리포트 설정 바꿈'
  };
  // 종류 단추: 누르면 그 이름 묶음으로 서버에서 다시 받는다
  const KINDS = [
    ['', '전체', null],
    ['account', '계정', ['account_delete', 'account_suspend', 'account_unsuspend', 'admin_set', 'admin_unset', 'app_admin_add', 'app_admin_remove']],
    ['church', '교회', ['church-create', 'church-rename', 'church-state', 'church-plan', 'church-delete', 'code-add', 'code-stop', 'code-open', 'invite', 'apply-delete']],
    ['report', '리포트', ['report_add', 'report_accept', 'report_reject', 'report_paid', 'report_close', 'report_send', 'report_lecture', 'report_cancel', 'report_delete', 'report_rows', 'report_setting']],
    ['community', '공동체', ['member_remove', 'report_done']],
    ['setting', '설정', ['setting', 'usage-collect-log', 'feature', 'word-add', 'word-remove', 'word-restore']],
    ['news', '소식', ['news-save', 'news-delete']],
    ['notice', '공지·문의', ['notice-add', 'notice-edit', 'notice-end', 'notice-delete', 'inquiry-reply', 'inquiry-close', 'inquiry-reopen', 'version-set']]
  ];
  const SWITCH = { church_open: '교회 문', church_apply: '교회 신청', community_open: '코이데 공동체', didako_community_open: '디다코 공동체', usage_track: '이용 통계 기록' };
  const SW = { off: '꺼짐', admins: '관리자만', on: '켜짐' };
  const FEATURE = { sync: '노트 동기화', support: '후원 안내', survey: '교회 설문', feedback: '의견 보내기', accounts: '계정 바꾸기' };   // 기능 켜고 끄기(059)
  const REASON = { report: '신고가 쌓임', abuse: '나쁜 말이나 괴롭힘', spam: '광고나 도배', other: '기타' };
  const APPS = { koide: '코이데', didako: '디다코' };
  const PROV = { kakao: '카카오', google: '구글', apple: '애플', email: '이메일' };
  const PLAN_ARROW = '→';

  function when(v) {
    const d = new Date(v);
    if (isNaN(d)) return String(v || '');
    return (d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 '
      + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function render(d) {
    const sec = el('section', { class: 'lg' });
    const head = UI.withInfo(el('h1', null, '운영 기록'), '운영자가 바꾼 일을 1년 동안 남겨요. 누가 언제 무엇을 했는지만 적고, 회원 이름이나 글은 적지 않아요.');
    if (d && d.error) {
      sec.replaceChildren(head, el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, d.error)));
      return sec;
    }
    const churches = (d.churches && d.churches.items) || [];
    const st = { items: (d.page && d.page.items || []).slice(), more: !!(d.page && d.page.more), kind: '', busy: false, err: '' };
    const listBox = el('div', { class: 'lg-list' });
    const bar = el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '운영 기록 종류 거르기' });
    const actsOf = k => (KINDS.find(x => x[0] === k) || KINDS[0])[2];
    const cname = id => { const c = churches.find(x => String(x.id) === String(id)); return c ? String(c.name) : ''; };

    // 대상 풀어 쓰기. 모르는 모양은 서버 글 그대로 둔다
    function target(action, t) {
      const x = String(t || '');
      if (!x) return '';
      let m;
      if (action === 'report_rows') return { A: '교인 전체', B: '섬기는 사람', C: '새가족', dept: '부서' }[x] || x;
      if (action === 'report_setting') return { accepting: '리포트 의뢰 받기', pilot: '리포트 무료로 맡을 교회 수', bank: '입금 안내', reply_to: '답장 받을 주소', t_accepting: '교사 의뢰 받기', t_pilot: '교사 무료로 맡을 교회 수', l_accepting: '리더 의뢰 받기', l_pilot: '리더 무료로 맡을 교회 수', p_accepting: '부모 의뢰 받기', p_pilot: '부모 무료로 맡을 교회 수', m_accepting: '재정 의뢰 받기', m_pilot: '재정 무료로 맡을 교회 수', w_accepting: '결혼 의뢰 받기', w_pilot: '결혼 무료로 맡을 교회 수' }[x] || x;
      if (/^report_/.test(action)) return '의뢰 ' + x + '번';
      if (action === 'account_suspend' && (m = /^days=(\d+),reason=(\w+)$/.exec(x))) return m[1] + '일, ' + (REASON[m[2]] || m[2]);
      if (action === 'feature' && (m = /^(\w+):(\w+)=(\w+)$/.exec(x))) return (APPS[m[1]] || m[1]) + ' ' + (FEATURE[m[2]] || m[2]) + ' ' + PLAN_ARROW + ' ' + (SW[m[3]] || m[3]);
      if (action === 'setting' && (m = /^([^=]+)=(.*)$/.exec(x))) return (SWITCH[m[1]] || m[1]) + ' ' + PLAN_ARROW + ' ' + (SW[m[2]] || m[2]);
      if ((action === 'admin_set' || action === 'admin_unset') && (m = /^(\w+):(.+)$/.exec(x))) return (APPS[m[1]] || m[1]) + ', ' + (cname(m[2]) || m[2]);
      if (action === 'church-state' && (m = /^(.+)=(.+)$/.exec(x))) return (cname(m[1]) || m[1]) + ' ' + PLAN_ARROW + ' ' + m[2];
      if (action === 'church-plan' && (m = /^(.+?)=(.+)$/.exec(x))) return (cname(m[1]) || m[1]) + ' ' + PLAN_ARROW + ' ' + m[2].replace('~', ', ~ ');
      if (action === 'church-delete' || action === 'apply-delete') { m = /^(?:kind|status)=(.*)$/.exec(x); return m ? m[1] : x; }
      if (action === 'account_delete' && (m = /^provider=(.*)$/.exec(x))) return (PROV[m[1]] || m[1]) + ' 계정';
      if (/^(notice-add|notice-edit|inquiry-reply|inquiry-close|inquiry-reopen)$/.test(action) && (m = /^app=(\w+)$/.exec(x))) return { all: '모든 앱', koide: '코이데', didako: '디다코', dokima: '도키마', telio: '텔리오' }[m[1]] || m[1];
      if (action === 'version-set' && (m = /^app=(\w+) min=([\d.]*) latest=([\d.]*)$/.exec(x))) return (APPS[m[1]] || m[1]) + ', 최신 ' + (m[3] || '없음') + ', 꼭 ' + (m[2] || '없음');
      if (/^(church-create|church-rename|code-add|code-stop|code-open|invite)$/.test(action)) return cname(x) || x;
      return x;
    }
    const who = x => String(x.who || '') || '알 수 없음';

    function list() {
      if (!st.items.length) return el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, st.busy ? '불러오는 중…' : '기록이 없어요.'));
      const th = t => el('th', { scope: 'col' }, t);
      return el('div', { class: 'card lg-tblw' },
        el('table', { class: 'lg-tbl' },
          el('thead', null, el('tr', null, th('날짜'), th('한 일'), th('대상'), th('한 사람'))),
          el('tbody', null, ...st.items.map(x => el('tr', null,
            el('td', { class: 'lg-at', 'data-l': '날짜' }, when(x.at)),
            el('td', { class: 'lg-do', 'data-l': '한 일' }, ACTION[x.action] || String(x.action || '')),
            el('td', { class: 'lg-to', 'data-l': '대상' }, target(x.action, x.target) || '-'),
            el('td', { class: 'lg-who', 'data-l': '한 사람' }, who(x)))))));
    }
    function draw() {
      bar.replaceChildren(...KINDS.map(([k, label]) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st.kind === k), disabled: st.busy,
        onclick: () => pick(k) }, label)));
      const kids = [list()];
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (st.more && st.items.length) kids.push(el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy, onclick: more }, '더 보기')));
      listBox.classList.toggle('busy', st.busy);
      listBox.setAttribute('aria-busy', String(st.busy));
      listBox.replaceChildren(...kids);
    }
    async function pick(k) {
      if (st.busy || k === st.kind) return;
      st.busy = true; st.err = ''; draw();
      try {
        const r = await api.logPage({ limit: 50, actions: actsOf(k) });
        st.items = r.items || []; st.more = !!r.more; st.kind = k;
      } catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; draw();
    }
    async function more() {
      if (st.busy || !st.items.length) return;
      st.busy = true; st.err = ''; draw();
      try {
        const r = await api.logPage({ limit: 50, before: st.items[st.items.length - 1].id, actions: actsOf(st.kind) });
        st.items = st.items.concat(r.items || []); st.more = !!r.more;
      } catch (e) { st.err = e.message || '더 불러오지 못했어요.'; }
      st.busy = false; draw();
    }
    sec.append(head, bar, listBox);
    draw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { log: { render } });
})();
