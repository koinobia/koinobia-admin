/* 메뉴 뼈대(2026-12-13 A안): 메뉴 19개를 여섯 묶음으로 나눠 PC는 왼쪽 메뉴, 휴대폰은 위 막대 + 묶음 안 탭 + 아래 메뉴 다섯 칸으로 보인다.
   찾기 창(Ctrl K)은 메뉴 이름과 계정·교회 찾기로 보낸다. 서버는 부르지 않는다(배지 숫자는 app.js가 넘겨준다).
   그림은 SVG 속성으로만 그린다(style 속성 없음). 글은 모두 글자 노드로 넣는다. */
(function () {
  const { el } = UI;
  const GROUPS = [
    { key: 'today', name: '오늘', items: [['today', '오늘']] },
    { key: 'church', name: '교회', items: [['apply', '교회 신청'], ['church', '교회'], ['report', '리포트'], ['seminar', '교사 세미나'], ['leader', '리더 세미나'], ['books', '교재']] },
    { key: 'people', name: '회원', items: [['accounts', '계정'], ['community', '공동체'], ['privacy', '개인정보']] },
    { key: 'talk', name: '소통', items: [['feedback', '의견함'], ['inquiry', '문의함'], ['cheers', '응원 글'], ['notice', '공지'], ['news', '소식']] },
    { key: 'nums', name: '숫자', items: [['usage', '이용 통계'], ['sums', '합계']] },
    { key: 'admin', name: '관리', items: [['features', '스위치와 기능'], ['words', '나쁜 말'], ['errors', '앱 오류'], ['storage', '서버 상태'], ['log', '운영 기록']] }
  ];
  const MENU = GROUPS.flatMap(g => g.items);
  // 휴대폰 아래 메뉴: 앞 네 묶음 + 더 보기(숫자·관리·내 계정)
  const TABS = [['today', '오늘'], ['church', '교회'], ['people', '회원'], ['talk', '소통'], ['more', '더 보기']];
  const MORE = ['nums', 'admin'];
  const groupOf = k => GROUPS.find(g => g.items.some(x => x[0] === k)) || GROUPS[0];
  const nameOf = k => (MENU.find(x => x[0] === k) || [k, k === 'more' ? '더 보기' : ''])[1];
  const tabOf = k => (k === 'more' ? 'more' : MORE.includes(groupOf(k).key) ? 'more' : groupOf(k).key);

  // 묶음마다 마지막에 본 메뉴를 이 기기에 기억한다(아래 메뉴를 누르면 그 화면으로). 메뉴 이름만 담는다
  const LAST_KEY = 'koinobia-admin-nav';
  function lastMap() { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function remember(k) {
    if (k === 'more' || !MENU.some(x => x[0] === k)) return;
    const m = lastMap(); m[groupOf(k).key] = k;
    try { localStorage.setItem(LAST_KEY, JSON.stringify(m)); } catch (e) { /* 기억만 못 한다 */ }
  }
  function lastOf(gkey) {
    const g = GROUPS.find(x => x.key === gkey);
    const k = lastMap()[gkey];
    return g && g.items.some(x => x[0] === k) ? k : (g ? g.items[0][0] : 'today');
  }

  // ---- 그림(선 그림 24칸). 경로만 적는다 ----
  const P = {
    today: ['M3 11l9-7 9 7', 'M5 9.5V20h14V9.5', 'M10 20v-5h4v5'],
    apply: ['M6 3h9l4 4v14H6z', 'M14 3v5h5', 'M12.5 11v6', 'M9.5 14h6'],
    church: ['M12 2v5', 'M10 4h4', 'M5 21V11l7-4 7 4v10', 'M10 21v-5h4v5', 'M3 21h18'],
    report: ['M6 3h9l4 4v14H6z', 'M14 3v5h5', 'M9 17v-3', 'M12.5 17v-6', 'M16 17v-4'],
    leader: ['M12 4.5a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2', 'M6.5 20v-2.2a5.5 5.5 0 0 1 11 0V20', 'M4.2 9.2v4', 'M19.8 9.2v4'],
    seminar: ['M3 4h18v11H3z', 'M12 15v5', 'M8.5 20h7', 'M7.5 8h9', 'M7.5 11.3h5'],
    books: ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', 'M5 17a3 3 0 0 1 3-3h11'],
    accounts: ['M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8', 'M4 21a8 8 0 0 1 16 0'],
    community: ['M9 4a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.5a3.3 3.3 0 0 1 0 6.3', 'M18 14a6 6 0 0 1 3.5 6'],
    privacy: ['M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
    feedback: ['M4 5h16v11H9l-5 4z'],
    inquiry: ['M4 5h16v11H9l-5 4z', 'M10 8.8a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.5', 'M12 13.6v.1'],
    cheers: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
    notice: ['M3 10v4h4l8 5V5L7 10z', 'M18.5 9a4 4 0 0 1 0 6'],
    news: ['M4 5h13v14H6a2 2 0 0 1-2-2z', 'M17 9h3v8a2 2 0 0 1-2 2', 'M7 9h7', 'M7 13h7'],
    usage: ['M4 20h16', 'M7 16v-5', 'M12 16V7', 'M17 16v-8'],
    sums: ['M17 5H7l5 7-5 7h10'],
    features: ['M7 4h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8z', 'M17 6a2 2 0 1 1 0 4a2 2 0 1 1 0-4', 'M7 13h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8z', 'M7 15a2 2 0 1 1 0 4a2 2 0 1 1 0-4'],
    words: ['M4 5h16l-6 8v6l-4-2v-4z'],
    errors: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17v.1'],
    storage: ['M4 4h16v6H4z', 'M4 14h16v6H4z', 'M8 7h.1', 'M8 17h.1'],
    log: ['M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'M12 7v5l3 2'],
    people: null, talk: null,
    more: ['M5 12h.1', 'M12 12h.1', 'M19 12h.1'],
    search: ['M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14', 'M20 20l-4-4'],
    logout: ['M15 4h4v16h-4', 'M10 8l-4 4 4 4', 'M6 12h10'],
    chev: ['M9 6l6 6-6 6']
  };
  P.people = P.community; P.talk = P.feedback;
  const NS = 'http://www.w3.org/2000/svg';
  function icon(name, cls) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('class', 'nv-ic' + (cls ? ' ' + cls : '') + (name === 'more' ? ' dots' : ''));
    (P[name] || P.more).forEach(d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }
  const badgeEl = (n, cls) => (n > 0 ? el('span', { class: 'aa-badge' + (cls ? ' ' + cls : ''), 'aria-label': n + '건' }, n) : null);
  const groupBadge = (g, badge) => g.items.reduce((s, [k]) => s + badge(k), 0);

  // ---- PC 왼쪽 메뉴 ----
  function side(cur, badge, me) {
    const kids = [el('a', { class: 'nv-logo', href: '#/today' }, el('img', { src: 'img/koinobia-wordmark.svg', alt: '코이노비아' }), el('span', { class: 'own-tag' }, '운영'))];
    GROUPS.forEach(g => {
      const list = el('div', { class: 'nv-list' }, ...g.items.map(([k, name]) =>
        el('a', { class: 'nv-it', href: '#/' + k, 'aria-current': k === cur ? 'page' : null }, icon(k), el('span', { class: 'nv-t' }, name), badgeEl(badge(k)))));
      kids.push(g.items.length > 1 ? el('div', { class: 'nv-grp', role: 'group', 'aria-label': g.name }, el('p', { class: 'nv-gname', 'aria-hidden': 'true' }, g.name), list) : list);
    });
    kids.push(me);   // 내 계정은 메뉴 맨 아래(메뉴와 함께 밀린다)
    return el('nav', { class: 'nv-side', 'aria-label': '메뉴' }, el('div', { class: 'nv-scroll' }, ...kids));
  }

  // ---- 위 막대: PC는 지금 위치와 찾기 칸, 휴대폰은 로고와 찾기 단추 ----
  function bar(cur, openFind) {
    const g = groupOf(cur);
    const crumb = cur === 'more' ? [el('b', null, '더 보기')] : g.items.length > 1 ? [el('span', null, g.name), icon('chev', 'nv-sep'), el('b', null, nameOf(cur))] : [el('b', null, nameOf(cur))];
    return el('div', { class: 'nv-bar' },
      el('a', { class: 'nv-logo nv-m', href: '#/today' }, el('img', { src: 'img/koinobia-wordmark.svg', alt: '코이노비아' }), el('span', { class: 'own-tag' }, '운영')),
      el('p', { class: 'nv-crumb nv-pc' }, ...crumb),
      el('button', { class: 'nv-find nv-pc', type: 'button', onclick: openFind, 'aria-haspopup': 'dialog' }, icon('search'), el('span', null, '메뉴, 계정, 교회 찾기'), el('kbd', null, 'Ctrl K')),
      el('button', { class: 'nv-findbtn nv-m', type: 'button', onclick: openFind, 'aria-haspopup': 'dialog', 'aria-label': '찾기' }, icon('search')));
  }

  // ---- 휴대폰: 묶음 안 탭(메뉴가 둘 이상인 묶음만) ----
  function sub(cur, badge) {
    if (cur === 'more') return null;
    const g = groupOf(cur);
    if (g.items.length < 2) return null;
    const box = el('nav', { class: 'nv-sub', 'aria-label': g.name + ' 메뉴' }, ...g.items.map(([k, name]) =>
      el('a', { class: 'nv-chip', href: '#/' + k, 'aria-current': k === cur ? 'page' : null }, name, badgeEl(badge(k)))));
    // 지금 탭이 보이게 가로로 밀어 둔다(그린 뒤)
    requestAnimationFrame(() => {
      const on = box.querySelector('[aria-current]');
      if (!on || box.scrollWidth <= box.clientWidth) return;
      const r = on.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.left < b.left || r.right > b.right) box.scrollLeft += r.left - b.left - 16;
    });
    return box;
  }

  // ---- 휴대폰: 아래 메뉴 다섯 칸(떠 있는 둥근 막대) ----
  function tabs(cur, badge) {
    const on = tabOf(cur);
    return el('nav', { class: 'nv-tabs', 'aria-label': '아래 메뉴' }, ...TABS.map(([gk, name]) => {
      const n = gk === 'more' ? GROUPS.filter(g => MORE.includes(g.key)).reduce((s, g) => s + groupBadge(g, badge), 0) : groupBadge(GROUPS.find(g => g.key === gk), badge);
      return el('a', { class: 'nv-tab', href: '#/' + (gk === 'more' ? 'more' : lastOf(gk)), 'aria-current': gk === on ? 'page' : null }, icon(gk), el('span', null, name), badgeEl(n, 'nv-tbd'));
    }));
  }

  // ---- 더 보기 화면(휴대폰): 숫자·관리 묶음과 내 계정 ----
  function more(badge, me) {
    const kids = [el('h1', null, '더 보기')];
    GROUPS.filter(g => MORE.includes(g.key)).forEach(g => {
      kids.push(el('p', { class: 'eyebrow' }, g.name), el('div', { class: 'card nv-rows' }, ...g.items.map(([k, name]) =>
        el('a', { class: 'nv-row', href: '#/' + k }, icon(k), el('span', { class: 'nv-t' }, name), badgeEl(badge(k)), icon('chev', 'nv-go')))));
    });
    kids.push(el('p', { class: 'eyebrow' }, '내 계정'), me);
    return el('section', { class: 'nv-more' }, ...kids);
  }

  // ---- 찾기 창(Ctrl K): 메뉴 이름으로 가기, 계정·교회 화면에서 찾기 ----
  let dlg = null;
  function openFind() {
    if (dlg && dlg.open) return;
    const inp = el('input', { class: 'field nv-q', type: 'text', enterkeyhint: 'go', maxlength: '60', autocomplete: 'off', spellcheck: 'false', placeholder: '메뉴 이름, 이메일, 교회 이름', 'aria-label': '찾기', 'aria-controls': 'nv-res', 'aria-autocomplete': 'list' });
    const list = el('ul', { class: 'nv-res', id: 'nv-res', role: 'listbox', 'aria-label': '찾은 것' });
    let items = [], pick = 0;
    function go(it) { close(); location.hash = it.href; }
    function paint() {
      const q = inp.value.trim();
      const low = q.toLowerCase();
      items = MENU.filter(([k, name]) => !q || name.toLowerCase().includes(low) || groupOf(k).name.includes(q))
        .map(([k, name]) => ({ href: '#/' + k, label: name, sub: groupOf(k).items.length > 1 ? groupOf(k).name : '', ic: k }));
      if (q.length >= 2) {
        const v = q.slice(0, 40);
        items.push({ href: '#/accounts?q=' + encodeURIComponent(v), label: '계정에서 "' + v + '" 찾기', sub: '이메일, 교회 이름, 계정 번호', ic: 'accounts' });
        items.push({ href: '#/church?q=' + encodeURIComponent(v), label: '교회에서 "' + v + '" 찾기', sub: '교회 이름, 코드', ic: 'church' });
      }
      pick = Math.min(pick, Math.max(0, items.length - 1));
      list.replaceChildren(...(items.length ? items.map((it, i) => {
        const li = el('li', { class: 'nv-opt', role: 'option', id: 'nv-o' + i, 'aria-selected': String(i === pick) }, icon(it.ic), el('span', { class: 'nv-t' }, it.label), it.sub ? el('span', { class: 'nv-osub' }, it.sub) : null);
        li.addEventListener('click', () => go(it));
        li.addEventListener('pointermove', () => { if (pick !== i) { pick = i; mark(); } });
        return li;
      }) : [el('li', { class: 'nv-none' }, '맞는 메뉴가 없어요. 두 글자 이상 적으면 계정과 교회에서 찾아요.')]));
      mark();
    }
    function mark() {
      list.querySelectorAll('.nv-opt').forEach((li, i) => li.setAttribute('aria-selected', String(i === pick)));
      const on = list.querySelector('[aria-selected="true"]');
      if (on) { inp.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant');
    }
    inp.addEventListener('input', () => { pick = 0; paint(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { pick = (pick + 1) % items.length; mark(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { pick = (pick - 1 + items.length) % items.length; mark(); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[pick]) go(items[pick]); }
    });
    function close() { if (dlg) { dlg.close(); } }
    dlg = el('dialog', { class: 'nv-dlg', 'aria-label': '찾기' },
      el('div', { class: 'nv-dlg-in' },
        el('div', { class: 'nv-qrow' }, icon('search'), inp, el('button', { class: 'link', type: 'button', onclick: close }, '닫기')),
        list,
        el('p', { class: 'hint nv-keys' }, '위아래 화살표로 고르고 Enter로 가요. Esc는 닫기.')));
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });   // 바깥(어두운 곳)을 누르면 닫는다
    dlg.addEventListener('close', () => { const d = dlg; dlg = null; d.remove(); });
    document.body.appendChild(dlg);
    paint();
    dlg.showModal();
    inp.focus();
  }
  // Ctrl K(맥은 Cmd K)와 '/'로 찾기 창을 연다. 글을 쓰는 중에는 '/'를 가로채지 않는다
  function keys(isOn) {
    document.addEventListener('keydown', e => {
      if (!isOn()) return;
      const k = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); openFind(); return; }
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));
      if (k === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openFind(); }
    });
  }

  window.Nav = { GROUPS, MENU, nameOf, groupOf, remember, side, bar, sub, tabs, more, openFind, keys, icon };
})();
