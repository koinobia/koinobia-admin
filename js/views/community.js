/* 공동체 점검: ① 상태별 요약 ② 신고 들어온 공동체 ③ 직접 찾기. 공동체 목록·회원 목록은 만들지 않는다(서버에 그런 함수가 없다).
   신고 글(note)에는 이름이 적혀 있을 수 있다. 운영자가 읽으라고 받은 글이라 가리지 않지만 메모리에서만 쓰고
   복사·저장 기능을 두지 않는다. 공동체 번호·초대 토큰은 저장하지 않고, 토큰 입력 칸은 글자를 가린다. 글은 textContent로만 넣는다. */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const MASK = '5명 미만이라 가렸어요';
  const MASK_PLACE = '5곳 미만이라 가렸어요';   // 공동체 수를 세는 칸

  function when(v) {
    const d = new Date(v);
    return isNaN(d) ? '-' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  const ymd = v => (v ? String(v).slice(0, 10) : '-');
  const APP = { koide: '코이데', didako: '디다코' };
  // 접수 뒤 지난 시간. 앱 심사(App Store 1.2)가 신고를 24시간 안에 확인하라고 해서, 20시간이 넘으면 눈에 띄게 한다
  const WARN_H = 20;
  function hoursSince(v) { const d = new Date(v); return isNaN(d) ? null : Math.max(0, (Date.now() - d.getTime()) / 36e5); }
  function ageText(v) {
    const h = hoursSince(v);
    if (h == null) return '';
    return h < 1 ? '방금 들어왔어요' : h < 48 ? Math.floor(h) + '시간 전에 들어왔어요' : Math.floor(h / 24) + '일 전에 들어왔어요';
  }

  // 옛 서버가 가림 값(small)을 주면 0이 아니라 안내 글로 보인다
  function stat(label, o, fmt, mask) {
    return el('div', null, el('dt', null, label), el('dd', { class: o && o.small ? 'st-mask' : null }, o && !o.small ? fmt(o) : (mask || MASK)));
  }

  // 상세(신고 목록 포함), 새 신고 처리함으로 바꾸기, 신고된 지체 내보내기, 공동체 닫기. onChange는 일을 한 뒤 목록과 상세를 새로 받아 오라는 신호
  function detail(d, onChange) {
    const app = d.app === 'didako' ? 'didako' : 'koide';
    const box = el('div', { class: 'aa-link cm-detail' });
    const reports = Array.isArray(d.reports) ? d.reports : [];
    const newCount = reports.filter(r => r.status === '새로').length;
    const acts = el('div', { class: 'actions' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    let busy = false;
    function stepIdle() {
      if (d.status === '닫음' || d.status === '끝남') { acts.replaceChildren(el('span', { class: 'hint' }, d.status === '닫음' ? '이미 닫은 공동체예요.' : '이미 끝난 공동체예요.')); return; }
      acts.replaceChildren(el('button', { class: 'btn small', type: 'button', onclick: stepAsk }, '닫기'));
    }
    function stepAsk() {
      acts.replaceChildren(
        el('p', { class: 'msg' }, '닫으면 되돌릴 수 없고 30일 뒤 지워져요. 닫을까요?'),
        el('button', { class: 'btn small', type: 'button', onclick: run }, '닫기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: stepIdle }, '돌아가기'));
    }
    async function run() {
      if (busy) return;
      busy = true; acts.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try { await api.communityClose(d.id, app); toast('공동체를 닫았어요.'); busy = false; d.status = '닫음'; stepIdle(); if (onChange) onChange(); }
      catch (e) { busy = false; err.textContent = e.message || '닫지 못했어요.'; err.hidden = false; stepAsk(); }
    }
    // 신고를 확인했고 더 할 일이 없을 때: 새 신고를 모두 처리함으로
    const doneBtn = el('button', { class: 'btn small', type: 'button' }, '새 신고 확인했어요');
    doneBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true; doneBtn.disabled = true;
      try { await api.communityReportDone(d.id, app); toast('새 신고를 처리함으로 바꿨어요.'); busy = false; if (onChange) await onChange(); }
      catch (e) { busy = false; doneBtn.disabled = false; err.textContent = e.message || '바꾸지 못했어요.'; err.hidden = false; }
    });
    // 신고된 지체 내보내기: 한 번 더 묻는다
    function removeRow(r) {
      const row = el('div', { class: 'actions' });
      const idle = () => row.replaceChildren(el('button', { class: 'btn small ghost warn', type: 'button', onclick: ask }, '이 지체 내보내기'));
      const ask = () => row.replaceChildren(
        el('p', { class: 'msg' }, '내보내면 이 공동체에서 이 지체의 기도제목과 이름이 사라져요. 내보낼까요?'),
        el('button', { class: 'btn small warn', type: 'button', onclick: go }, '내보내기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '돌아가기'));
      const go = async () => {
        if (busy) return;
        busy = true; row.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try { await api.communityMemberRemove(d.id, r.target, app); toast('지체를 내보냈어요.'); busy = false; if (onChange) await onChange(); }
        catch (e) { busy = false; err.textContent = e.message || '내보내지 못했어요.'; err.hidden = false; ask(); }
      };
      idle();
      return row;
    }
    stepIdle();
    box.append(
      el('p', { class: 'msg' }, el('b', null, String(d.name || '이름 없음')), el('span', { class: 'own-tag' }, APP[app])),
      el('dl', { class: 'ap-info' },
        el('dt', null, '상태'), el('dd', null, String(d.status || '-')),
        el('dt', null, '만든 날'), el('dd', null, ymd(d.created_at)),
        el('dt', null, '끝나는 날'), el('dd', null, ymd(d.endsOn)),
        el('dt', null, '함께하는 사람'), el('dd', null, num(d.n) + '명')),
      el('p', { class: 'label' }, '신고 ' + reports.length + '건'),
      ...reports.map(r => el('div', { class: 'cm-rep' },
        el('p', { class: 'hint' }, when(r.at) + ' ' + String(r.reason || '') + ' ' + String(r.status || '')),
        r.member ? el('p', { class: 'msg' }, '신고된 지체: ' + String(r.member)) : null,
        r.note ? el('p', { class: 'fb-text' }, String(r.note)) : null,
        r.status === '새로' && r.target ? removeRow(r) : null)),
      newCount ? el('div', { class: 'actions' }, doneBtn) : null,
      err, acts);
    return box;
  }

  function render(d) {
    const st = { health: d.health, reports: d.reports, open: {}, found: null, findErr: '' };
    const ctx = d.ctx || {};
    const sec = el('section', null);
    const redraw = () => sec.replaceChildren(...build());
    const keyOf = it => (it.app || 'koide') + ':' + it.community_id;

    // 목록과 열려 있는 상세를 모두 새로 받는다. 일을 한 뒤(처리함·내보내기·닫기)와 처음 열 때 쓴다
    async function refresh() {
      try {
        const r = await Promise.all([api.communityHealth(), api.communityReports()]);
        st.health = r[0]; st.reports = r[1];
        if (ctx.changed) ctx.changed((st.reports.items || []).reduce((n, i) => n + num(i.new_count), 0));
      } catch (e) { toast(e.message || '목록을 새로 받지 못했어요.'); }
      for (const k of Object.keys(st.open)) {
        const cur = st.open[k], id = k.slice(k.indexOf(':') + 1);
        try { st.open[k] = await api.communityLookup(id, cur.app); } catch (e) { delete st.open[k]; }
      }
      if (st.found) { try { st.found = await api.communityLookup(st.found.id, st.found.app); } catch (e) { st.found = null; } }
      redraw();
    }

    async function openDetail(it) {
      const k = keyOf(it);
      if (st.open[k]) { delete st.open[k]; return redraw(); }
      try { st.open[k] = await api.communityLookup(it.community_id, it.app || 'koide'); redraw(); }
      catch (e) { toast(e.message || '자세히 불러오지 못했어요.'); }
    }

    function reportCard(it) {
      const reasons = Object.entries(it.reasons || {}).map(([k, n]) => el('span', { class: 'ch-todo warn' }, k + ' ' + num(n) + '건'));
      if (num(it.member_new)) reasons.push(el('span', { class: 'ch-todo warn' }, '지체 신고 ' + num(it.member_new) + '건'));
      const d2 = st.open[keyOf(it)];
      const h = hoursSince(it.first_at);
      const late = h != null && h >= WARN_H;
      return el('div', { class: 'card aa-card' },
        el('div', { class: 'aa-head' }, el('b', null, String(it.name || '이름 없음')),
          el('span', { class: 'own-tag' }, APP[it.app] || APP.koide), el('span', { class: 'own-tag' }, String(it.status || ''))),
        el('p', { class: 'hint' }, '새 신고 ' + num(it.new_count) + '건 (전체 ' + num(it.total_count) + '건), 마지막 ' + when(it.last_at)),
        it.first_at ? el('div', { class: 'ch-todos' }, el('span', { class: late ? 'ch-todo' : 'ch-todo warn' },
          (late ? '하루가 다 돼 가요, 바로 확인해 주세요. ' : '') + '가장 오래된 새 신고는 ' + ageText(it.first_at))) : null,
        reasons.length ? el('div', { class: 'ch-todos' }, ...reasons) : null,
        d2 ? detail(d2, refresh) : null,
        el('div', { class: 'aa-acts' }, el('button', { class: 'btn small ghost', type: 'button', onclick: () => openDetail(it) }, d2 ? '접기' : '자세히 보기')));
    }

    function finder() {
      const key = el('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: '공동체 번호 또는 초대 토큰', 'aria-label': '공동체 번호 또는 초대 토큰' });
      const err = el('p', { class: 'aa-err', role: 'alert', hidden: !st.findErr }, st.findErr);
      const go = async () => {
        const k = key.value.trim();
        if (!k) return;
        st.findErr = ''; st.found = null;
        try { st.found = await api.communityLookup(k); } catch (e) { st.findErr = e.message || '찾지 못했어요.'; }
        key.value = ''; redraw();
      };
      key.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      return el('div', { class: 'card aa-form' },
        UI.withInfo(el('label', { class: 'f' }, '직접 찾기'), '입력한 값은 저장하지 않아요. 초대 토큰은 비밀이라 글자를 가려요. 코이데에서 먼저 찾고 없으면 디다코에서 찾아요.'), key,
        err,
        el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', onclick: go }, '찾기')),
        st.found ? detail(st.found, refresh) : null);
    }

    function build() {
      const h = st.health || {}, bs = h.by_status || {}, items = (st.reports && st.reports.items) || [];
      const kids = [UI.withInfo(el('h1', null, '공동체'), '신고 글에는 이름이 적혀 있을 수 있어서 복사나 저장 기능을 두지 않았어요.'),
        el('p', { class: 'eyebrow' }, '지금 상태'),
        el('div', { class: 'card' }, el('dl', { class: 'aa-stats three' },
          stat('열림', bs['열림'], o => o.n + '곳', MASK_PLACE), stat('끝맺음', bs['끝맺음'], o => o.n + '곳', MASK_PLACE), stat('닫음', bs['닫음'], o => o.n + '곳', MASK_PLACE),
          stat('열린 곳 평균 인원', h.avg_members_open, o => (Math.round(num(o.v) * 10) / 10) + '명'),
          stat('14일 안에 끝나는 곳', h.ending_14d, o => o.n + '곳', MASK_PLACE))),
        UI.withInfo(el('p', { class: 'eyebrow' }, '신고가 들어온 공동체'), '코이데와 디다코를 함께 보여 주고, 오래된 신고가 위에 와요. 신고는 하루 안에 확인해 주세요. 확인한 신고는 [새 신고 확인했어요]로 처리함으로 바꾸고, 문제가 있는 지체는 [이 지체 내보내기], 공동체 자체가 문제면 [닫기]를 써요.')];
      if (!items.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, '새 신고가 없어요.')));
      else kids.push(el('div', { class: 'aa-grid' }, ...items.map(reportCard)));
      if (st.reports && st.reports.missingDidako) kids.push(el('p', { class: 'hint' }, '디다코 공동체 신고는 디다코 서버 SQL 042를 넣으면 함께 보여요.'));
      kids.push(finder());
      return kids;
    }

    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { community: { render } });
})();
