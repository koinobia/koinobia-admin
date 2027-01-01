/* 껍데기와 라우터. 해시 주소(#/today 등)로 메뉴를 바꾸고, 서버는 api.*로만 부른다.
   서버가 준 글은 모두 textContent로만 넣는다(UI.el). 관리자 판정은 서버(admin_me)만 믿는다. */
(function () {
  const CFG = window.ADMIN_CONFIG || {};
  const { el, toast } = UI;
  const root = document.getElementById('app');
  const MENU = Nav.MENU.concat([['more', '더 보기']]);   // 메뉴 묶음은 js/nav.js
  const S = { today: null, sess: null, admin: false, seq: 0, last: 0 };
  const BASE_TITLE = document.title;
  const EVERY = 5 * 60 * 1000;   // 열어 둔 화면의 '오늘' 숫자를 이 간격으로 조용히 다시 받는다
  // 교사 세미나와 리더 세미나 메뉴는 [교육] 하나로 합쳤다(2027-01-02). 이미 보낸 알림 메일의 옛 주소는 그 분야를 고른 채로 연다
  const OLD_EDU = { seminar: 'T', leader: 'L' };
  const hashKey = () => (location.hash.match(/^#\/([a-z]+)/) || [])[1] || '';
  const curKey = () => { const k = OLD_EDU[hashKey()] ? 'edu' : hashKey(); return MENU.some(x => x[0] === k) ? k : 'today'; };

  const loading = () => el('p', { class: 'loading' }, '불러오는 중…');
  // shell: 메뉴 뼈대가 있는 화면이면 true. 로그인·관리자 아님·오류 화면은 예전처럼 위 막대 + 가운데 카드로 둔다
  function paint(node, shell) { document.body.classList.toggle('in-shell', !!shell); root.replaceChildren(node); setTitle(); }
  function errorView(msg, retry, net) {
    return el('div', { class: 'gate' }, el('h1', null, '코이노비아 앱 관리'),
      el('div', { class: 'card' },
        el('p', { class: 'msg' }, msg || '불러오지 못했어요.'),
        net ? sleepHint() : null,
        el('button', { class: 'btn wide', type: 'button', onclick: retry }, '다시 해 보기'),
        el('button', { class: 'btn ghost wide', type: 'button', onclick: logout }, '로그아웃')));
  }

  // 서버가 답하지 않을 때: 무료 요금제는 7일 동안 아무도 안 쓰면 잠든다. 깨우는 곳(Supabase 콘솔)을 알려 준다
  function sleepHint() {
    const ref = (/^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(CFG.SUPABASE_URL || '') || [])[1];
    if (!ref) return null;
    return el('p', { class: 'hint' }, '계속 안 되면 서버가 잠들었을 수 있어요. ',
      el('a', { class: 'link inline', href: 'https://supabase.com/dashboard/project/' + ref, target: '_blank', rel: 'noopener' }, 'Supabase 콘솔'),
      '에서 깨워 주세요(Restore).');
  }

  async function showLogin(msg) {
    S.today = null; S.admin = false; setTitle();
    paint(loading());
    const providers = await api.providers();
    paint(Auth.loginView(providers, msg || '', async p => {
      try { await api.login(p); } catch (e) { toast('로그인하지 못했어요.'); }
    }));
  }
  async function logout() {
    await api.logout();
    if (window.AdminDemo) { location.search = '?demo=out'; return; }
    showLogin();
  }
  function showNotAdmin() { S.admin = false; setTitle(); paint(Auth.notAdminView(S.sess, logout)); }
  function fail(e) {
    if (e.code === 'login') return showLogin();
    if (e.code === 'mfa') {   // 2단계 확인을 마치지 않았다: 상태를 다시 보고 2단계 화면으로 보낸다
      // 브라우저는 확인을 마쳤다고 보는데 서버가 계속 mfa라고 하면 끝없이 돈다: 방금(15초 안) 통과했으면 멈추고 안내한다
      if (S.mfaOkAt && Date.now() - S.mfaOkAt < 15000) return paint(errorView('2단계 확인이 서버와 맞지 않아요. 로그아웃한 뒤 다시 로그인해 주세요.', load));
      return load();
    }
    if (e.code === 'forbidden') return showNotAdmin();
    paint(errorView(e.message, load, e.code === 'net' || e.code === 'slow'));
  }

  function badge(key) {
    const t = S.today || {};
    const n = key === 'apply' ? (t.apply && t.apply.pending) : key === 'feedback' ? t.feedback_unread : key === 'community' ? t.reports_new : key === 'inquiry' ? t.inquiry_open
      : key === 'privacy' ? t.privacy_open : key === 'errors' ? t.errors_new : 0;
    return Number(n) > 0 ? Number(n) : 0;
  }
  // 브라우저 탭 제목 앞에 할 일 개수(신청 기다림 + 안 읽은 의견 + 새 신고 + 답 기다리는 문의 + 끝나지 않은 개인정보 요청)를 붙인다. 다른 일을 하다가도 알 수 있다
  function setTitle() {
    const n = S.admin ? badge('apply') + badge('feedback') + badge('community') + badge('inquiry') + badge('privacy') : 0;
    document.title = n ? '(' + n + ') ' + BASE_TITLE : BASE_TITLE;
  }
  // 메뉴 뼈대: PC 왼쪽 메뉴(아래에 내 계정), 위 막대, 휴대폰 묶음 안 탭과 아래 메뉴. 가운데(.nv-body)에 화면이 들어간다
  function frame(cur, body) {
    return el('div', { class: 'nv-shell' }, Nav.side(cur, badge, me('side')),
      el('div', { class: 'nv-main' }, Nav.bar(cur, Nav.openFind), Nav.sub(cur, badge), el('div', { class: 'nv-body' }, body)),
      Nav.tabs(cur, badge));
  }
  // 배지 숫자가 바뀌면 메뉴만 다시 그린다(화면은 그대로)
  function renav(cur) {
    const swap = (sel, node) => { const old = root.querySelector(sel); if (old && node) old.replaceWith(node); };
    swap('.nv-side', Nav.side(cur, badge, me('side')));
    swap('.nv-sub', Nav.sub(cur, badge));
    swap('.nv-tabs', Nav.tabs(cur, badge));
    if (cur === 'more') swap('.nv-more', Nav.more(badge, me('more')));
    setTitle();
  }
  // 내 계정: 로그인 방법(옆 도움말 안에 화면 버전)·로그아웃·공용 컴퓨터 안내. PC는 왼쪽 메뉴 아래, 휴대폰은 더 보기 화면
  function me(where) {
    const prov = S.sess && S.sess.provider || '';
    const first = prov ? UI.withInfo(el('span', null, '로그인 방법 ' + prov), '화면 버전 ' + (CFG.VERSION || ''), { up: where === 'side', label: '화면 버전 보기' }) : el('span', null, '로그인 방법');
    return el('div', { class: 'nv-me ' + (where === 'side' ? 'nv-me-side' : 'card') },
      el('div', { class: 'nv-me-row' }, first, el('button', { class: 'btn ghost small', type: 'button', onclick: logout }, Nav.icon('logout'), '로그아웃')),
      el('p', { class: 'hint' }, '공용 컴퓨터에서는 다 쓰고 로그아웃해 주세요.'));
  }
  function soon(name) {
    return el('section', null, el('h1', null, name), el('div', { class: 'card' }, el('p', { class: 'msg' }, '준비 중이에요.')));
  }

  // 신청 목록이 바뀌면 메뉴 옆 숫자를 맞춘다(오늘 결과가 있을 때만)
  function applyChanged(list) {
    if (!S.today) return;
    const items = list.items || [];
    S.today.apply = { pending: items.filter(i => i.status === '대기').length, made: items.filter(i => i.status === '만듦').length };
    renav('apply');
  }

  // 안 읽은 의견·새 신고 개수가 바뀌면 메뉴 옆 숫자를 맞춘다
  function countChanged(key, n, cur) {
    if (!S.today) return;
    S.today[key] = n;
    renav(cur);
  }

  async function showShell() {
    const cur = curKey();
    const my = ++S.seq;           // 늦게 온 옛 요청은 버린다
    let body;
    Nav.remember(cur);
    paint(frame(cur, loading()), true);
    // 오늘 숫자를 아직 안 받았으면(다른 메뉴로 바로 들어옴) 뒤에서 받아 메뉴 배지만 채운다. 실패해도 조용히 넘어간다
    if (!S.today && cur !== 'today') api.today().then(t => { if (!S.admin) return; if (!S.today) { S.today = t; S.last = Date.now(); } if (my === S.seq) renav(cur); }, () => {});
    if (cur === 'today') {
      let al = null;
      try {
        // 이상 신호(040)는 못 받아도 오늘 화면은 그대로 그린다
        const r = await Promise.all([api.today(), api.usage.alerts().then(x => x, e => (e && e.code === 'sql' ? 'sql' : null))]);
        S.today = r[0]; al = r[1]; S.alerts = al; S.last = Date.now();
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.today.render(S.today, al);
    } else if (cur === 'apply') {
      let list;
      try {
        const need = S.today ? null : api.today().then(t => { S.today = t; }, () => {});
        list = await api.applyList();
        if (need) await need;
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.apply.render(list, { changed: applyChanged });
      paint(frame(cur, body), true);
      return;
    } else if (cur === 'church') {
      let d;
      try {
        // 이번 주 숫자(060)는 못 받아도 교회 화면은 그대로 그린다(그 줄만 빠진다)
        const r = await Promise.all([api.churchList(), api.logList().catch(() => null), api.churchUsage().catch(e => (e && (e.code === 'login' || e.code === 'forbidden') ? Promise.reject(e) : null))]);
        d = { churches: r[0], log: r[1], usage: r[2] };
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.churches.render(d);
    } else if (cur === 'accounts') {
      let d, q = '';
      try {
        // 찾기 창에서 온 주소(#/accounts?q=…)면 그 글로 찾은 목록부터 받는다. 주소는 깨끗이 되돌린다
        const hq = /^#\/accounts\?(.*)$/.exec(location.hash);
        q = hq ? String(new URLSearchParams(hq[1]).get('q') || '').trim().slice(0, 60) : '';
        if (hq) { try { history.replaceState(null, '', location.pathname + location.search + '#/accounts'); } catch (e) { /* 주소만 못 지운다 */ } }
        const r = await Promise.all([api.accountSummary(), api.accountList(Object.assign({ limit: Views.accounts.pageSize(), sort: Views.accounts.sortPref() }, q ? { q } : {})), api.churchList(),
          api.accountSuspended().catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e) : null))]);
        d = { summary: r[0], list: r[1], churches: r[2], suspended: r[3], q };   // suspended가 null이면 서버 SQL 056이 없는 것
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 053이 아직 없어요. pray-for docs/setup.md의 안내대로 053_admin_accounts_full.sql까지 넣으면 계정을 볼 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.accounts.render(d);
    } else if (cur === 'feedback') {
      let d;
      try { d = await api.feedbackList(50, false); } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      if (S.today) S.today.feedback_unread = d.unread;
      body = Views.feedback.render(d, { changed: n => countChanged('feedback_unread', n, 'feedback') });
      paint(frame(cur, body), true);
      return;
    } else if (cur === 'inquiry') {
      let d;
      try {
        const need = S.today ? null : api.today().then(t => { S.today = t; }, () => {});
        d = await api.inquiryList('open', null, 50);
        if (need) await need;
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') return my === S.seq && fail(e);
        if (my !== S.seq) return;
        body = el('section', null, el('h1', null, '문의함'), el('div', { class: 'card' }, el('p', { class: 'msg' },
          e.code === 'sql' ? '서버 SQL 057이 아직 없어요. pray-for docs/setup.md의 안내대로 057_notice_inquiry_version.sql을 넣으면 문의를 볼 수 있어요.' : (e.message || '불러오지 못했어요.'))));
        paint(frame(cur, body), true);
        return;
      }
      if (my !== S.seq) return;
      if (S.today) S.today.inquiry_open = Number(d.counts && d.counts.open) || 0;
      body = Views.inquiry.render(d, { today: S.today, changed: n => countChanged('inquiry_open', n, 'inquiry') });
      paint(frame(cur, body), true);
      return;
    } else if (cur === 'notice') {
      let d;
      try {
        const r = await Promise.all([api.noticeList(), api.versionList()]);
        d = { notices: r[0], versions: r[1] };
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 057이 아직 없어요. pray-for docs/setup.md의 안내대로 057_notice_inquiry_version.sql을 넣으면 공지를 쓸 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.notice.render(d);
    } else if (cur === 'cheers') {
      let d;
      try { d = await api.cheerList(null); }
      catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '디다코 서버 SQL 037(함께하기 응원 글)이 아직 없어요. docs/setup.md의 안내대로 넣어 주세요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.cheers.render(d);
    } else if (cur === 'sums') {
      body = Views.sums.render();
    } else if (cur === 'report' || cur === 'edu') {
      let d;
      try { d = { list: await api.reportList() }; }
      catch (e) {
        if (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '리포트 서버 SQL이 아직 없어요. docs/setup.md의 안내대로 001_report.sql과 002_report_templates.sql을 넣으면 리포트를 볼 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.report.render(d, cur === 'edu', OLD_EDU[hashKey()]);
    } else if (cur === 'books') {
      let d;
      try {
        const r = await Promise.all([api.baseList(), api.baseGuidesStatus().catch(e => (e && (e.code === 'login' || e.code === 'forbidden') ? Promise.reject(e) : {}))]);
        d = { rows: r[0], status: r[1] };
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '디다코 서버 SQL(005·007·034)이 아직 없어요. 디다코 저장소의 docs/setup.md 3-23을 보세요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.books.render(d);
    } else if (cur === 'community') {
      let d;
      try {
        // 목록(062)은 못 받으면 그 칸에만 안내를 두고, 합계·신고는 예전처럼 보인다
        const r = await Promise.all([api.communityHealth(), api.communityReports(), api.communityList({ limit: Views.community.SIZE }).catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e)
          : { error: e.code === 'sql' ? '공동체 목록은 서버 SQL 062를 넣으면 보여요. pray-for docs/setup.md 65장을 보세요.' : (e.message || '목록을 불러오지 못했어요.') })), api.dokimaGroups().catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e)
          : { error: e.code === 'sql' ? '도키마 서버 SQL 004를 넣으면 보여요. dokima docs/setup.md를 보세요.' : (e.message || '목록을 불러오지 못했어요.') })),
          api.telioGroups().catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e)
          : { error: e.code === 'sql' ? '텔리오 서버 SQL 002를 넣으면 보여요. prokope docs/setup.md를 보세요.' : (e.message || '목록을 불러오지 못했어요.') }))]);
        d = { health: r[0], reports: r[1], list: r[2], dokima: r[3], telio: r[4], ctx: { changed: n => countChanged('reports_new', n, 'community') } };
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.community.render(d);
    } else if (cur === 'features') {
      // 스위치(admin_setting_list)는 늘 그리고, 기능 목록(059)은 못 받으면 그 칸에만 안내를 둔다
      let d;
      try {
        const r = await Promise.all([api.settingList(), api.featureList().catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e)
          : { error: e.code === 'sql' ? '서버 SQL 059가 아직 없어요. pray-for docs/setup.md 59장의 안내대로 059_admin_words_features.sql을 넣어 주세요.' : (e.message || '불러오지 못했어요.') }))]);
        d = Object.assign({}, r[1], { settings: r[0] });
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.features.render(d);
    } else if (cur === 'words') {
      let d;
      try { d = await api.wordList(); }
      catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 059가 아직 없어요. pray-for docs/setup.md 59장의 안내대로 059_admin_words_features.sql을 넣어 주세요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.words.render(d);
    } else if (cur === 'privacy') {
      let d;
      try {
        const r = await Promise.all([api.privacyList(30), api.termsOverview().catch(e => (e && (e.code === 'login' || e.code === 'forbidden') ? Promise.reject(e) : { err: e }))]);
        d = r[1] && r[1].err ? { list: r[0], terms: null, termsErr: r[1].err.message } : { list: r[0], terms: r[1] };
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 061이 아직 없어요. pray-for docs/setup.md의 안내대로 061_privacy_care.sql을 넣으면 요청함과 약관 동의를 볼 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.privacy.render(d, { changed: list => countChanged('privacy_open', ((list && list.items) || []).filter(i => i.status !== '끝남').length, 'privacy') });
    } else if (cur === 'errors') {
      let d;
      try { d = await api.errorList(null, 7); }
      catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 061이 아직 없어요. pray-for docs/setup.md의 안내대로 061_privacy_care.sql을 넣으면 앱 오류를 볼 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.errors.render(d, { changed: () => api.careCounts().then(c => countChanged('errors_new', Number(c && c.errors_new) || 0, 'errors'), () => {}) });
    } else if (cur === 'storage') {
      let d;
      try {
        // 서버 상태(058)는 못 받아도 저장 공간 칸은 그대로 그린다
        const r = await Promise.all([api.dbSize(), api.serverStatus().then(x => x, e => (e && (e.code === 'login' || e.code === 'forbidden') ? Promise.reject(e) : { error: e.code === 'sql' ? 'sql' : (e.message || '불러오지 못했어요.') }))]);
        d = { db: r[0], status: r[1] };
      } catch (e) { return my === S.seq && fail(e); }
      if (my !== S.seq) return;
      body = Views.storage.render(d);
    } else if (cur === 'news') {
      let d;
      try { d = await api.newsList(); }
      catch (e) {
        if (e.code === 'login' || e.code === 'forbidden') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 045가 아직 없어요. docs/setup.md의 안내대로 045_news_post.sql을 넣으면 소식 글을 쓸 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.news.render(d);
    } else if (cur === 'log') {
      let d;
      try {
        const r = await Promise.all([api.logPage({ limit: 50 }), api.churchList().catch(e => (e && (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') ? Promise.reject(e) : null))]);
        d = { page: r[0], churches: r[1] };
      } catch (e) {
        if (e.code === 'login' || e.code === 'forbidden' || e.code === 'mfa') return my === S.seq && fail(e);
        d = { error: e.code === 'sql' ? '서버 SQL 056이 아직 없어요. pray-for docs/setup.md의 안내대로 056_admin_security.sql을 넣으면 운영 기록을 볼 수 있어요.' : (e.message || '불러오지 못했어요.') };
      }
      if (my !== S.seq) return;
      body = Views.log.render(d);
    } else if (cur === 'usage') {
      body = Views.stats.render();
    } else if (cur === 'more') {
      body = Nav.more(badge, me('more'));
    } else body = soon(MENU.find(x => x[0] === cur)[1]);
    paint(frame(cur, body), true);
    setTitle();
  }

  // 열어 둔 화면의 '오늘' 숫자를 조용히 다시 받아 메뉴 배지와 탭 제목을 맞춘다. 오늘 화면이면 그 화면도 새로 그린다.
  // 다른 화면은 입력 중일 수 있어 건드리지 않는다. 실패해도 아무 말 없이 다음에 다시 한다
  async function refreshQuiet() {
    if (!S.admin || document.hidden) return;
    const my = S.seq, cur = curKey();
    try {
      const r = await Promise.all([api.today(), cur === 'today' ? api.usage.alerts().then(x => x, e => (e && e.code === 'sql' ? 'sql' : null)) : null]);
      if (!S.admin || my !== S.seq) return;
      S.today = r[0]; S.last = Date.now();
      renav(cur);
      if (cur === 'today') { S.alerts = r[1]; const sec = root.querySelector('.nv-body > section'); if (sec) sec.replaceWith(Views.today.render(S.today, r[1])); }
    } catch (e) { /* 조용히 넘어간다 */ }
  }

  // 2단계 로그인(056): 처음이면 인증 앱에 등록하고 번호를 넣고, 이미 켰으면 번호만 넣는다. 맞으면 load()를 다시 한다
  async function showMfa(state) {
    S.admin = false; setTitle();
    const verify = id => async code => { await api.mfaVerify(id, code); load(); };
    if (state.need === 'verify') return paint(Auth.mfaCodeView(verify(state.factorId), logout));
    paint(loading());
    let info;
    try { info = await api.mfaEnroll(); } catch (e) { return paint(errorView(e.message, load)); }
    paint(Auth.mfaEnrollView(info, verify(info.factorId), logout));
  }

  async function load() {
    paint(loading());
    let state;
    try {
      const me = await api.me();
      S.sess = await api.session();
      if (!me || me.admin !== true) return showNotAdmin();
      state = await api.mfaState();
    } catch (e) { return e.code === 'mfa' ? paint(errorView(e.message, load)) : fail(e); }
    if (state.need !== 'none') return showMfa(state);
    S.mfaOkAt = Date.now();   // 2단계 확인을 통과한 때(fail()의 무한 반복 막기에 쓴다)
    S.admin = true;
    showShell();
  }

  async function boot() {
    api.onSlow(() => { const l = root.querySelector('.loading'); if (l) l.textContent = '서버를 깨우는 중이에요. 처음에는 20초쯤 걸릴 수 있어요…'; });
    api.onSignedOut(() => { if (!window.AdminDemo) showLogin(); });
    // 교재 화면 안에서만 주소가 바뀌면(#/books/…) 교재 화면이 직접 옮겨 간다. 쓰던 과를 다시 받지 않는다
    window.addEventListener('hashchange', () => { if (!S.admin) return; if (curKey() === 'books' && Views.books && Views.books.onHash && Views.books.onHash()) return; showShell(); });
    Nav.keys(() => S.admin);
    setInterval(refreshQuiet, EVERY);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.last > 60000) refreshQuiet(); });
    const back = await api.init();
    if (!(await api.hasSession())) return showLogin(back.loginError ? '로그인하지 못했어요. 다시 해 주세요.' : '');
    load();
  }
  boot();
})();
