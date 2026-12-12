/* 계정: 두 앱(코이데·디다코)에 가입한 계정을 한 곳에서 보고, 교회 관리자(전체 범위)를 버튼으로 정하고 해제한다(서버 pray-for 051).
   ① 맨 위 합계(가입자 수, 최근 7·30일 쓴 사람 수 등. 사람 줄 없음) ② 찾기 ③ 계정 목록(가입한 순서 최신부터).
   기도제목·노트·이름은 서버가 주지 않는다. 이메일은 서버가 앞 두 글자와 도메인만 남겨 준다. 마지막 접속은 날짜만 보이고 순위·비교는 없다.
   계정 번호(uid)는 지정·해제 호출에만 쓰고 화면에는 앞 6자만 보인다. 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const PROV = { kakao: '카카오', google: '구글', apple: '애플', email: '이메일', other: '기타' };
  const APP = { koide: '코이데', didako: '디다코' };
  const PAGE = 30;

  const SEOUL = { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' };
  function day(v) {
    const d = new Date(v);
    return isNaN(d) ? '-' : d.toLocaleDateString('ko-KR', SEOUL);
  }
  // 마지막 접속은 날짜만 쓴다(시각·시간대는 보이지 않는다)
  function ago(v) {
    const d = new Date(v);
    if (isNaN(d)) return '기록이 없어요';
    const key = x => x.toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
    const n = Math.round((new Date(key(new Date())) - new Date(key(d))) / 864e5);
    return n <= 0 ? '오늘' : n === 1 ? '어제' : n + '일 전';
  }

  // 교회 신청 한 줄: 교회 이름, 앱, 신청한 날, 상태만(연락처·목사님 이름은 서버가 주지 않는다)
  function applyText(x) {
    return String(x.name || '') + ' (' + (APP[x.app] || '앱') + ', ' + String(x.at || '') + ' 신청, ' + (x.status === '만듦' ? '교회는 만들어짐' : '기다리는 중') + ')';
  }

  function tiles(rows) {
    return el('dl', { class: 'ac-tiles' + (rows.length % 4 ? ' c3' : '') }, ...rows.map(r => el('div', null, el('dt', null, r[0]), el('dd', null, String(r[1])))));
  }

  function summaryCard(s) {
    const apps = s.apps || {}, ca = s.church_admins || {}, sy = s.sync || {}, cm = s.community || {};
    const a = k => apps[k] || {};
    const prov = Object.keys(s.providers || {}).map(k => (PROV[k] || '기타') + ' ' + num(s.providers[k]) + '명');
    return el('div', { class: 'card aa-card' },
      UI.withInfo(el('h2', null, '한눈에'), [
        '쓴 사람은 그 기간에 이용 기록(앱을 연 흔적)이 한 번이라도 있는 계정 수예요. 이용 기록을 끄면 이 숫자는 늘지 않아요.',
        '합계만 보이고, 누가 얼마나 썼는지 비교하는 화면은 없어요.']),
      tiles([['가입한 계정', num(s.total)], ['최근 7일 새로 가입', num(s.new_7)], ['최근 30일 새로 가입', num(s.new_30)],
        ['최근 7일 쓴 사람', num(s.active_7)], ['최근 30일 쓴 사람', num(s.active_30)], ['두 앱을 다 쓴 사람', num(s.both_apps)]]),
      el('p', { class: 'label' }, '앱별'),
      tiles([['코이데 써 본 사람', num(a('koide').ever)], ['코이데 최근 7일', num(a('koide').active_7)], ['코이데 최근 30일', num(a('koide').active_30)],
        ['디다코 써 본 사람', num(a('didako').ever)], ['디다코 최근 7일', num(a('didako').active_7)], ['디다코 최근 30일', num(a('didako').active_30)]]),
      el('p', { class: 'label' }, '교회와 모임'),
      tiles([['교회에 들어간 사람', num(s.in_church)], ['코이데 교회 관리자', num(ca.koide)], ['디다코 교회 관리자', num(ca.didako)],
        ['앱 관리자(운영자)', num(s.app_admins)], ['코이데 노트 동기화', num(sy.koide)], ['디다코 노트 동기화', num(sy.didako)],
        ['코이데 공동체에 있는 사람', num(cm.koide)], ['디다코 공동체에 있는 사람', num(cm.didako)]]),
      prov.length ? el('p', { class: 'hint' }, '로그인 방법: ' + prov.join(', ')) : null);
  }

  // 한 계정의 교회 관리자 지정 패널. 앱 고르기, (교회에 없으면) 교회 고르기, 이름 적기 → 한 번 더 확인 → 지정
  function assignPanel(acct, churches, onDone) {
    const box = el('div', { class: 'aa-link ac-assign' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
    const open = (churches || []).filter(c => c.status === '열림');
    const mine = acct.church && acct.church.id ? acct.church : null;
    const appSel = el('select', { class: 'field', 'aria-label': '앱' }, el('option', { value: 'koide' }, '코이데'), el('option', { value: 'didako' }, '디다코'));
    const chSel = el('select', { class: 'field', 'aria-label': '교회' }, ...open.map(c => el('option', { value: c.id }, String(c.name))));
    // 이 계정이 낸 교회 신청이 있으면 그 앱과 그 교회를 먼저 골라 둔다(사람이 이메일 조각으로 고르다 틀리지 않게)
    if (acct.apply && APP[acct.apply.app]) appSel.value = acct.apply.app;
    if (!mine && acct.apply && acct.apply.church_id && open.some(c => c.id === acct.apply.church_id)) chSel.value = acct.apply.church_id;
    const nameInp = el('input', { class: 'field', type: 'text', maxlength: '20', autocomplete: 'off', placeholder: '교회 관리자', 'aria-label': '앱 안에 보일 이름' });
    let busy = false;

    function form() {
      showErr('');
      box.replaceChildren(...[
        el('p', { class: 'label' }, '교회 관리자로 정하기'),
        el('label', { class: 'f' }, '어느 앱의 관리자로 할까요'), appSel,
        el('label', { class: 'f' }, '교회'),
        mine ? el('p', { class: 'msg' }, String(mine.name) + (mine.status === '멈춤' ? ' (멈춰 있어요)' : ''))
             : (open.length ? chSel : el('p', { class: 'msg' }, '열려 있는 교회가 없어요.')),
        mine ? null : el('p', { class: 'hint' }, '이 계정은 아직 어느 교회에도 없어서, 정하면 이 교회에 들어가요.'),
        el('label', { class: 'f' }, '앱 안 변경 기록에 보일 이름(안 적어도 돼요)'), nameInp,
        err,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', onclick: ask, disabled: !mine && !open.length }, '다음'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => { box.replaceWith(el('span')); if (onDone) onDone(false); } }, '닫기'))].filter(x => x != null));
    }
    function churchId() { return mine ? mine.id : chSel.value; }
    function churchName() { return mine ? String(mine.name) : (chSel.selectedOptions[0] ? chSel.selectedOptions[0].textContent : ''); }
    function ask() {
      showErr('');
      box.replaceChildren(
        el('p', { class: 'msg' }, churchName() + '의 ' + APP[appSel.value] + ' 교회 관리자로 정할까요?'),
        el('p', { class: 'hint' }, '정하면 이 계정은 그 앱에서 교회 전체 관리 화면을 열 수 있어요. 잘못 정했으면 바로 해제할 수 있어요.'),
        err,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', onclick: run }, '정하기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: form }, '돌아가기')));
    }
    async function run() {
      if (busy) return;
      busy = true; box.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        await api.churchAdminSet(appSel.value, churchId(), acct.uid, nameInp.value.trim());
        toast('교회 관리자로 정했어요.'); busy = false; if (onDone) await onDone(true);
      } catch (e) { busy = false; showErr(e.message || '정하지 못했어요.'); box.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
    }
    form();
    return box;
  }

  // 관리자 줄 하나와 해제 단추(한 번 더 묻는다)
  function roleRow(r, onDone) {
    const row = el('div', { class: 'ac-role' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    let busy = false;
    const label = el('span', { class: 'msg' }, (APP[r.app] || '앱') + ' ' + (r.scope === '전체' ? '교회 관리자' : '부서 관리자') + ', ' + String(r.church_name || ''));
    const idle = () => row.replaceChildren(label, el('button', { class: 'link', type: 'button', onclick: ask }, '해제'), err);
    const ask = () => row.replaceChildren(label,
      el('p', { class: 'msg' }, '해제하면 이 계정은 그 앱에서 교회 관리 화면을 열 수 없어요. 해제할까요?'),
      el('div', { class: 'actions' },
        el('button', { class: 'btn small warn', type: 'button', onclick: go }, '해제하기'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '돌아가기')), err);
    async function go() {
      if (busy) return;
      busy = true; row.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try { await api.churchAdminUnset(r.app, r.admin_id); toast('관리자를 해제했어요.'); busy = false; if (onDone) await onDone(true); }
      catch (e) { busy = false; err.textContent = e.message || '해제하지 못했어요.'; err.hidden = false; ask(); }
    }
    idle();
    return row;
  }

  function render(d) {
    const sec = el('section', null);
    if (d && d.error) {
      sec.replaceChildren(el('h1', null, '계정'), el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, d.error)));
      return sec;
    }
    const st = { summary: d.summary, items: (d.list.items || []).slice(), total: num(d.list.total), q: '', busy: false, err: '', panel: {} };
    const churches = (d.churches && d.churches.items) || [];
    const redraw = () => sec.replaceChildren(...build().filter(x => x != null));

    async function search(text) {
      const t = String(text || '').trim();
      if (t && t.length < 2) { toast('두 글자 이상 써 주세요.'); return; }
      st.busy = true; st.err = ''; redraw();
      try { const r = await api.accountList(t, PAGE, 0); st.items = r.items || []; st.total = num(r.total); st.q = t; st.panel = {}; }
      catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; redraw();
    }
    async function more() {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { const r = await api.accountList(st.q, PAGE, st.items.length); st.items = st.items.concat(r.items || []); st.total = num(r.total); }
      catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; redraw();
    }
    // 지정·해제 뒤: 합계를 다시 받고 이 계정 줄만 새로 받아 바꾼다
    async function reload(uid) {
      try {
        const r = await Promise.all([api.accountSummary(), api.accountList(uid, 1, 0)]);
        st.summary = r[0];
        const fresh = (r[1].items || [])[0], k = st.items.findIndex(x => x.uid === uid);
        if (fresh && k >= 0) st.items[k] = fresh;
      } catch (e) { toast(e.message || '새로 받지 못했어요.'); }
      delete st.panel[uid]; redraw();
    }

    function card(a) {
      const roles = a.roles || [];
      const apps = (a.apps || []).map(k => APP[k] || k);
      const sync = ['koide', 'didako'].filter(k => a.sync && a.sync[k]).map(k => APP[k]);
      const cm = a.community || {};
      const holder = el('div', null);
      const acts = el('div', { class: 'actions' });
      if (st.panel[a.uid]) holder.append(assignPanel(a, churches, async ok => { if (ok) await reload(a.uid); else { delete st.panel[a.uid]; redraw(); } }));
      else acts.append(el('button', { class: 'btn small', type: 'button', onclick: () => { st.panel[a.uid] = true; redraw(); } }, '교회 관리자로 정하기'));
      return el('div', { class: 'card aa-card ac-card', 'data-uid': a.uid },
        el('div', { class: 'aa-head' },
          el('b', null, a.email || '이메일 없음'),
          el('span', { class: 'own-tag' }, PROV[a.provider] || '기타'),
          a.app_admin ? el('span', { class: 'own-tag' }, '앱 관리자') : null),
        el('dl', { class: 'ap-info' },
          el('dt', null, '가입한 날'), el('dd', null, day(a.created_at)),
          el('dt', null, '마지막 접속'), el('dd', null, a.last_seen ? ago(a.last_seen) : '기록이 없어요'),
          el('dt', null, '써 본 앱'), el('dd', null, apps.length ? apps.join(', ') : '기록이 없어요'),
          a.apply ? el('dt', null, '교회 신청') : null,
          a.apply ? el('dd', null, applyText(a.apply)) : null,
          el('dt', null, '교회'), el('dd', null, a.church ? String(a.church.name) + (a.church.status === '멈춤' ? ' (멈춤)' : '') : '아직 없어요'),
          el('dt', null, '공동체'), el('dd', null, (num(cm.koide) || num(cm.didako)) ? '코이데 ' + num(cm.koide) + '곳, 디다코 ' + num(cm.didako) + '곳' : '없어요'),
          el('dt', null, '노트 동기화'), el('dd', null, sync.length ? sync.join(', ') + ' 켜 둠' : '안 켜 뒀어요'),
          el('dt', null, '계정 번호'), el('dd', { class: 'ac-uid' }, String(a.uid || '').slice(0, 6))),
        roles.length ? el('div', { class: 'ac-roles' }, ...roles.map(r => roleRow(r, async ok => { if (ok) await reload(a.uid); }))) : null,
        holder, acts.childElementCount ? acts : null);
    }

    function build() {
      const form = el('form', { class: 'ac-search', role: 'search' });
      const inp = el('input', { class: 'field', type: 'search', maxlength: '60', autocomplete: 'off', value: st.q, placeholder: '이메일 일부, 교회 이름, 신청한 교회 이름', 'aria-label': '계정 찾기' });
      form.append(inp, el('button', { class: 'btn', type: 'submit' }, '찾기'));
      if (st.q) form.append(el('button', { class: 'btn ghost', type: 'button', onclick: () => search('') }, '모두 보기'));
      form.addEventListener('submit', e => { e.preventDefault(); search(inp.value); });
      const shown = st.items.length;
      return [
        UI.withInfo(el('h1', null, '계정'), [
          '코이데·디다코에 가입한 계정이에요. 두 앱이 같은 서버를 쓰기 때문에 한 곳에서 봐요.',
          '이메일은 앞 두 글자와 끝 한 글자만 보여요. 교회 신청을 낸 계정에는 신청한 교회 이름과 날짜가 붙어요. 이름, 기도제목, 노트 글, 연락처는 서버가 주지 않아서 볼 수 없어요.',
          '마지막 접속은 날짜만 알려 줘요. 목록은 가입한 순서(최신부터)이고 순위나 비교는 없어요.']),
        summaryCard(st.summary || {}),
        form,
        el('p', { class: 'aa-sum' }, (st.q ? '"' + st.q + '" 찾은 계정 ' : '가입한 계정 ') + st.total + '개' + (shown < st.total ? ', ' + shown + '개를 보고 있어요' : '')),
        st.err ? el('p', { class: 'aa-err', role: 'alert' }, st.err) : null,
        shown ? el('div', { class: 'aa-grid' }, ...st.items.map(card))
              : el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, st.busy ? '불러오는 중…' : (st.q ? '찾는 계정이 없어요.' : '가입한 계정이 없어요.'))),
        shown < st.total ? el('div', { class: 'actions' }, el('button', { class: 'btn ghost', type: 'button', disabled: st.busy, onclick: more }, st.busy ? '불러오는 중…' : '더 보기')) : null
      ];
    }
    redraw();
    return sec;
  }

  window.Views = window.Views || {};
  window.Views.accounts = { render };
})();
