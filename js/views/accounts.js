/* 계정: 두 앱(코이데·디다코)에 가입한 회원을 한 곳에서 보고, 교회 관리자(전체 범위)를 정하고 해제하고, 회원을 지운다(서버 pray-for 051·053).
   ① 맨 위 합계(사람 줄 없음) ② 찾기·거르기·정렬과 [표]·[카드] 전환 ③ 표(엑셀처럼 한 줄에 한 사람) 또는 카드 ④ 쪽 넘기기.
   줄이나 카드의 [자세히]를 누르면 상자가 열리고, 거기서 계정 번호 복사, 교회 관리자 정하기·해제, 회원 삭제를 한다.
   운영자만 들어오는 사이트라 이메일은 전체가 보인다(2026-12-13). 기도제목·노트·이름은 서버가 주지 않는다. 쓴 횟수 같은 숫자는 없고 순위·비교도 없다.
   글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const PROV = { kakao: '카카오', google: '구글', apple: '애플', email: '이메일', other: '기타' };
  const APP = { koide: '코이데', didako: '디다코' };
  const SORTS = [['new', '가입 최신순'], ['old', '가입 오래된순'], ['seen', '최근 접속순'], ['email', '이메일순']];
  const SIZES = [30, 50, 100];
  const KEY = 'koinobia-admin-accounts';   // 이 기기에 기억하는 보기 방식(표·카드), 한 쪽 줄 수, 정렬

  function pref() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function savePref(o) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(pref(), o))); } catch (e) { /* 저장 못 해도 화면은 돈다 */ } }
  function pageSize() { const n = Number(pref().size); return SIZES.includes(n) ? n : 50; }
  function sortPref() { const s = pref().sort; return SORTS.some(x => x[0] === s) ? s : 'new'; }
  // 고른 적이 없으면 휴대폰 폭(700px 미만)은 카드, 넓은 화면은 표
  function viewPref() { const v = pref().view; return v === 'card' || v === 'table' ? v : (window.innerWidth < 700 ? 'card' : 'table'); }

  const REASONS = [['report', '신고가 쌓임'], ['abuse', '나쁜 말이나 괴롭힘'], ['spam', '광고나 도배'], ['other', '기타']];
  const DAYS = [1, 3, 7, 30, 90];
  let susp = null;      // 막힌 계정 지도 uid -> {until, reason}. null이면 서버 SQL 056이 없다(막기 기능을 못 쓴다)
  let meUid = '';       // 내 계정 번호(내 계정은 막을 수 없다고 미리 알려 주려는 것. 틀려도 서버가 거절한다)
  function suspMap(r) { const o = {}; ((r && r.items) || []).forEach(i => { o[String(i.uid)] = { until: i.until, reason: i.reason }; }); return o; }

  const SEOUL = { timeZone: 'Asia/Seoul' };
  function day(v) {
    const d = new Date(v);
    return !v || isNaN(d) ? '-' : d.toLocaleDateString('ko-KR', Object.assign({ year: 'numeric', month: '2-digit', day: '2-digit' }, SEOUL));
  }
  function dayTime(v) {
    const d = new Date(v);
    return !v || isNaN(d) ? '기록이 없어요' : d.toLocaleString('ko-KR', Object.assign({ year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }, SEOUL));
  }
  // 마지막 접속(앱을 연 기록)은 '오늘', '3일 전'처럼 쓴다
  function ago(v) {
    const d = new Date(v);
    if (!v || isNaN(d)) return '-';
    const key = x => x.toLocaleDateString('en-CA', SEOUL);
    const n = Math.round((new Date(key(new Date())) - new Date(key(d))) / 864e5);
    return n <= 0 ? '오늘' : n === 1 ? '어제' : n + '일 전';
  }
  const provs = a => (Array.isArray(a.providers) && a.providers.length ? a.providers : [a.provider]).map(k => PROV[k] || '기타');
  const appsOf = a => (a.apps || []).map(k => APP[k] || k);
  const roleText = r => (APP[r.app] || '앱') + ' ' + (r.scope === '전체' ? '교회 관리자' : '부서 관리자');
  const rolesOf = a => (a.app_admin ? ['운영자'] : []).concat((a.roles || []).map(roleText));
  const churchOf = a => (a.church ? String(a.church.name) + (a.church.status === '멈춤' ? ' (멈춤)' : '') : '');
  const commOf = a => { const c = a.community || {}; const k = num(c.koide), d = num(c.didako); return k || d ? [k ? '코이데 ' + k + '곳' : '', d ? '디다코 ' + d + '곳' : ''].filter(Boolean).join(', ') : ''; };
  const syncOf = a => ['koide', 'didako'].filter(k => a.sync && a.sync[k]).map(k => APP[k]);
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
    return el('details', { class: 'card aa-card ac-sum' },
      el('summary', null, el('span', { class: 'ac-sum-t' }, '한눈에'),
        el('span', { class: 'ac-sum-k' }, '가입 ' + num(s.total) + '명, 최근 7일 쓴 사람 ' + num(s.active_7) + '명')),
      UI.withInfo(el('p', { class: 'label' }, '전체'), [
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

  // 교회 관리자 지정 패널. 앱 고르기, (교회에 없으면) 교회 고르기, 이름 적기 → 한 번 더 확인 → 지정
  function assignPanel(acct, churches, onDone) {
    const box = el('div', { class: 'aa-link ac-assign' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
    const open = (churches || []).filter(c => c.status === '열림');
    const mine = acct.church && acct.church.id ? acct.church : null;
    const appSel = el('select', { class: 'field', 'aria-label': '앱' }, el('option', { value: 'koide' }, '코이데'), el('option', { value: 'didako' }, '디다코'));
    const chSel = el('select', { class: 'field', 'aria-label': '교회' }, ...open.map(c => el('option', { value: c.id }, String(c.name))));
    // 이 계정이 낸 교회 신청이 있으면 그 앱과 그 교회를 먼저 골라 둔다
    if (acct.apply && APP[acct.apply.app]) appSel.value = acct.apply.app;
    if (!mine && acct.apply && acct.apply.church_id && open.some(c => c.id === acct.apply.church_id)) chSel.value = acct.apply.church_id;
    const nameInp = el('input', { class: 'field', type: 'text', maxlength: '20', autocomplete: 'off', placeholder: '교회 관리자', 'aria-label': '앱 안에 보일 이름' });
    let busy = false;
    function form() {
      showErr('');
      box.replaceChildren(...[
        el('p', { class: 'label' }, '교회 관리자로 정하기'),
        el('label', { class: 'f' }, '앱'), appSel,
        el('label', { class: 'f' }, '교회'),
        mine ? el('p', { class: 'msg' }, String(mine.name) + (mine.status === '멈춤' ? ' (멈춰 있어요)' : ''))
             : (open.length ? chSel : el('p', { class: 'msg' }, '열려 있는 교회가 없어요.')),
        mine ? null : el('p', { class: 'hint' }, '아직 어느 교회에도 없어서, 정하면 이 교회에 들어가요.'),
        UI.withInfo(el('label', { class: 'f' }, '앱 안에 보일 이름'), '교회 변경 기록에 남는 이름이에요. 안 적으면 "교회 관리자"로 남아요.'), nameInp,
        err,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', onclick: ask, disabled: !mine && !open.length }, '다음'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: () => onDone(false) }, '취소'))].filter(x => x != null));
    }
    const churchId = () => (mine ? mine.id : chSel.value);
    const churchName = () => (mine ? String(mine.name) : (chSel.selectedOptions[0] ? chSel.selectedOptions[0].textContent : ''));
    function ask() {
      showErr('');
      box.replaceChildren(
        el('p', { class: 'msg' }, churchName() + '의 ' + APP[appSel.value] + ' 교회 관리자로 정할까요?'),
        el('p', { class: 'hint' }, '잘못 정했으면 바로 해제할 수 있어요.'),
        err,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', onclick: run }, '정하기'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: form }, '이전')));
    }
    async function run() {
      if (busy) return;
      busy = true; box.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        await api.churchAdminSet(appSel.value, churchId(), acct.uid, nameInp.value.trim());
        toast('교회 관리자로 정했어요.'); busy = false; await onDone(true);
      } catch (e) { busy = false; showErr(e.message || '정하지 못했어요.'); box.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
    }
    form();
    return box;
  }

  // 관리자 줄 하나와 [해제](한 번 더 묻는다)
  function roleRow(r, onDone) {
    const row = el('div', { class: 'ac-role' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    let busy = false;
    const label = el('span', { class: 'msg' }, roleText(r) + ', ' + String(r.church_name || ''));
    const idle = () => row.replaceChildren(label, el('button', { class: 'link', type: 'button', onclick: ask }, '해제'), err);
    const ask = () => row.replaceChildren(label,
      el('p', { class: 'msg' }, '해제하면 이 계정은 그 앱에서 교회 관리 화면을 열 수 없어요. 해제할까요?'),
      el('div', { class: 'actions' },
        el('button', { class: 'btn small warn', type: 'button', onclick: go }, '해제'),
        el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '취소')), err);
    async function go() {
      if (busy) return;
      busy = true; row.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try { await api.churchAdminUnset(r.app, r.admin_id); toast('관리자를 해제했어요.'); busy = false; await onDone(); }
      catch (e) { busy = false; err.textContent = e.message || '해제하지 못했어요.'; err.hidden = false; ask(); }
    }
    idle();
    return row;
  }

  // 회원 삭제 칸: [회원 삭제] → 서버 확인(막힘 이유 또는 지워질 것) → 이메일 다시 쓰기 → [삭제]
  function deleteBox(acct, onGone) {
    const box = el('div', { class: 'ac-danger' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
    let busy = false;
    function idle() {
      showErr('');
      box.replaceChildren(
        UI.withInfo(el('p', { class: 'label' }, '회원 삭제'), [
          '앱 안에서 탈퇴할 때와 똑같이 지워요. 계정, 노트 보관함, 공동체 소속, 교회 소속과 가정 기록, 이용 기록이 함께 지워지고 되돌릴 수 없어요.',
          '모임장이던 공동체는 가장 먼저 들어온 분에게 넘어가고, 혼자 있던 공동체는 사라져요.',
          '운영자 계정과 내 계정은 지울 수 없어요. 코이데 교회 관리자는 먼저 해제해 주세요.',
          '애플로 로그인한 분의 애플 쪽 연결은 그분 기기에서만 끊을 수 있어서 여기서는 끊지 않아요.']),
        el('div', { class: 'actions' }, el('button', { class: 'btn small ghost warn', type: 'button', onclick: check }, '회원 삭제')), err);
    }
    async function check() {
      if (busy) return;
      busy = true; showErr(''); box.querySelectorAll('button').forEach(b => { b.disabled = true; });
      let r;
      try { r = await api.accountDeleteCheck(acct.uid); }
      catch (e) { busy = false; box.querySelectorAll('button').forEach(b => { b.disabled = false; }); showErr(e.message || '확인하지 못했어요.'); return; }
      busy = false;
      if (!r || !r.ok) { idle(); showErr((r && r.msg) || '지울 수 없는 계정이에요.'); return; }
      confirmForm(r);
    }
    function confirmForm(r) {
      const w = r.will || {}, email = String(r.email || '');
      const lines = [];
      if (num(w.communities)) lines.push('공동체 ' + num(w.communities) + '곳에서 나가요' + (num(w.leaderOf) ? '(모임장인 ' + num(w.leaderOf) + '곳은 다음 분에게 넘어가요).' : '.'));
      if (w.church) lines.push(String(w.church) + '에서 빠지고 가정 기록이 정리돼요.');
      if (w.didakoAdmin) lines.push('디다코 교회 관리자 자리도 함께 없어져요.');
      if (w.noteVault || w.didakoVault) lines.push('맡겨 둔 노트 보관함(' + [w.noteVault ? '코이데' : '', w.didakoVault ? '디다코' : ''].filter(Boolean).join(', ') + ')이 지워져요.');
      lines.push('계정과 이용 기록이 지워지고 되돌릴 수 없어요.');
      const want = email ? email.trim().toLowerCase() : '삭제';
      const inp = el('input', { class: 'field', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: email || '삭제', 'aria-label': '확인 글' });
      const go = el('button', { class: 'btn small warn', type: 'button', disabled: true, onclick: run }, '삭제');
      inp.addEventListener('input', () => { go.disabled = inp.value.trim().toLowerCase() !== want; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) run(); });
      async function run() {
        if (busy || go.disabled) return;
        busy = true; showErr(''); box.querySelectorAll('button, input').forEach(b => { b.disabled = true; });
        try { await api.accountDelete(acct.uid, inp.value.trim()); busy = false; toast('회원을 삭제했어요.'); await onGone(); }
        catch (e) { busy = false; box.querySelectorAll('button, input').forEach(b => { b.disabled = false; }); go.disabled = inp.value.trim().toLowerCase() !== want; showErr(e.message || '지우지 못했어요.'); }
      }
      box.replaceChildren(
        el('p', { class: 'label' }, '회원 삭제'),
        el('ul', { class: 'ac-will' }, ...lines.map(t => el('li', null, t))),
        el('label', { class: 'f' }, email ? '지우려면 이 계정의 이메일을 그대로 써 주세요' : '이메일이 없는 계정이에요. 지우려면 "삭제"라고 써 주세요'),
        email ? el('p', { class: 'ac-mono' }, email) : null,
        inp, err,
        el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '취소')));
      inp.focus();
    }
    idle();
    return box;
  }

  // 운영자(앱 관리자) 칸: 넣기와 빼기 모두 그 계정의 이메일 전체를 다시 써야 [넣기]·[빼기]가 켜진다(서버 054도 같은 것을 본다)
  function operatorBox(acct, onDone) {
    const box = el('div', { class: 'ac-roles' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
    const on = !!acct.app_admin, email = String(acct.email || '');
    let busy = false;
    const head = () => UI.withInfo(el('p', { class: 'label' }, '운영자'), [
      '운영자는 이 사이트에 들어와 모든 교회와 회원을 다룰 수 있어요. 믿을 수 있는 분만 넣어 주세요.',
      '넣을 때도 뺄 때도 그 계정의 이메일을 다시 써야 해요. 내 계정은 여기서 뺄 수 없고, 운영자는 한 명 이상 남아야 해요.']);
    function idle() {
      showErr('');
      box.replaceChildren(...[head(),
        el('p', { class: 'hint' }, on ? '이 계정은 운영자예요.' : '운영자가 아니에요.'),
        el('div', { class: 'actions' }, el('button', { class: 'btn small ghost' + (on ? ' warn' : ''), type: 'button', onclick: ask,
          disabled: !on && !email }, on ? '운영자에서 빼기' : '운영자로 정하기')),
        !on && !email ? el('p', { class: 'hint' }, '이메일이 없는 계정은 운영자로 정할 수 없어요.') : null, err].filter(x => x != null));   // null을 그대로 넣으면 "null" 글자가 보인다
    }
    function ask() {
      const want = email ? email.trim().toLowerCase() : '해제';
      const inp = el('input', { class: 'field', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: email || '해제', 'aria-label': '확인 글' });
      const go = el('button', { class: 'btn small' + (on ? ' warn' : ''), type: 'button', disabled: true, onclick: run }, on ? '빼기' : '넣기');
      inp.addEventListener('input', () => { go.disabled = inp.value.trim().toLowerCase() !== want; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) run(); });
      async function run() {
        if (busy || go.disabled) return;
        busy = true; showErr(''); box.querySelectorAll('button, input').forEach(b => { b.disabled = true; });
        try {
          if (on) await api.appAdminUnset(acct.uid, inp.value.trim()); else await api.appAdminSet(acct.uid, inp.value.trim());
          busy = false; toast(on ? '운영자에서 뺐어요.' : '운영자로 정했어요.'); await onDone();
        } catch (e) { busy = false; box.querySelectorAll('button, input').forEach(b => { b.disabled = false; }); go.disabled = inp.value.trim().toLowerCase() !== want; showErr(e.message || '바꾸지 못했어요.'); }
      }
      box.replaceChildren(head(),
        el('p', { class: 'msg' }, on ? '이 계정을 운영자에서 뺄까요? 빼면 이 사이트에 들어올 수 없어요.' : '이 계정을 운영자로 정할까요? 정하면 이 사이트에서 모든 교회와 회원을 다룰 수 있어요.'),
        el('label', { class: 'f' }, email ? '계속하려면 이 계정의 이메일을 그대로 써 주세요' : '계속하려면 "해제"라고 써 주세요'),
        email ? el('p', { class: 'ac-mono' }, email) : null,
        inp, err,
        el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '취소')));
      inp.focus();
    }
    idle();
    return box;
  }

  // 계정 잠시 막기 칸(056): 막혀 있으면 끝나는 때와 이유와 [해제], 아니면 [막기] → 기간·이유 고르기 → [막기]. 운영자·내 계정은 못 막는다
  function suspendBox(acct, onDone) {
    const box = el('div', { class: 'ac-roles ac-susp' });
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
    const title = () => UI.withInfo(el('p', { class: 'label' }, '계정 잠시 막기'),
      '막는 동안 이 계정은 두 앱에 로그인할 수 없고, 쓰던 기기도 1시간 안에 로그아웃돼요. 기간이 끝나면 저절로 풀려요. 글과 기록은 지우지 않아요.');
    let busy = false;
    const lock = on => box.querySelectorAll('button, select').forEach(b => { b.disabled = on; });
    async function run(job, done) {
      if (busy) return;
      busy = true; showErr(''); lock(true);
      try { await job(); busy = false; toast(done); await onDone(); }
      catch (e) { busy = false; lock(false); showErr(e.message || '처리하지 못했어요.'); }
    }
    if (!susp) { box.replaceChildren(title(), el('p', { class: 'hint' }, '서버 SQL 056을 넣으면 쓸 수 있어요.')); return box; }
    if (acct.app_admin || (meUid && acct.uid === meUid)) { box.replaceChildren(title(), el('p', { class: 'hint' }, '운영자 계정은 막을 수 없어요.')); return box; }
    const now = susp[String(acct.uid)];
    function idle() {
      showErr('');
      if (now) {
        const why = (REASONS.find(r => r[0] === now.reason) || [])[1] || '';
        box.replaceChildren(title(), el('p', { class: 'msg' }, dayTime(now.until) + '까지 막힘' + (why ? ', ' + why : '')),
          el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', onclick: askOff }, '해제')), err);
      } else {
        box.replaceChildren(title(), el('div', { class: 'actions' }, el('button', { class: 'btn small ghost warn', type: 'button', onclick: form }, '막기')), err);
      }
    }
    function askOff() {
      showErr('');
      box.replaceChildren(title(), el('p', { class: 'msg' }, '막기를 해제할까요?'), err,
        el('div', { class: 'actions' },
          el('button', { class: 'btn small', type: 'button', onclick: () => run(() => api.accountUnsuspend(acct.uid), '막기를 해제했어요.') }, '해제'),
          el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '취소')));
    }
    function form() {
      showErr('');
      const dsel = el('select', { class: 'field', 'aria-label': '막을 기간' }, ...DAYS.map(n => el('option', { value: String(n) }, n + '일')));
      dsel.value = '7';
      const rsel = el('select', { class: 'field', 'aria-label': '막는 이유' }, el('option', { value: '' }, '이유 고르기'), ...REASONS.map(r => el('option', { value: r[0] }, r[1])));
      const go = el('button', { class: 'btn small warn', type: 'button', disabled: true,
        onclick: () => run(() => api.accountSuspend(acct.uid, Number(dsel.value), rsel.value), '계정을 막았어요.') }, '막기');
      rsel.addEventListener('change', () => { go.disabled = !rsel.value; });
      box.replaceChildren(title(), el('label', { class: 'f' }, '기간'), dsel, el('label', { class: 'f' }, '이유'), rsel, err,
        el('div', { class: 'actions' }, go, el('button', { class: 'btn small ghost', type: 'button', onclick: idle }, '취소')));
    }
    idle();
    return box;
  }

  function infoList(a) {
    const syncs = syncOf(a), comm = commOf(a);
    return el('dl', { class: 'ap-info' },
      el('dt', null, '로그인 방법'), el('dd', null, provs(a).join(', ')),
      el('dt', null, '이메일 확인'), el('dd', null, a.email ? (a.email_confirmed ? '확인됨' : '확인 전') : '이메일 없음'),
      el('dt', null, '가입'), el('dd', null, dayTime(a.created_at)),
      el('dt', null, '마지막 로그인'), el('dd', null, dayTime(a.last_sign_in_at)),
      el('dt', null, '마지막 접속'), el('dd', null, a.last_seen ? ago(a.last_seen) + ' (' + dayTime(a.last_seen) + ')' : '기록이 없어요'),
      el('dt', null, '써 본 앱'), el('dd', null, appsOf(a).join(', ') || '기록이 없어요'),
      el('dt', null, '교회'), el('dd', null, churchOf(a) || '없어요'),
      a.apply ? el('dt', null, '교회 신청') : null, a.apply ? el('dd', null, applyText(a.apply)) : null,
      el('dt', null, '공동체'), el('dd', null, comm || '없어요'),
      el('dt', null, '노트 동기화'), el('dd', null, syncs.length ? syncs.join(', ') + ' 켜 둠' : '안 켜 뒀어요'),
      el('dt', null, '역할'), el('dd', null, rolesOf(a).join(', ') || '없어요'));
  }

  // 계정 하나 자세히 보기 상자. 지정·해제·삭제 뒤에는 서버에서 이 계정을 새로 받아 다시 그린다
  function openDetail(acct, ctx) {
    let a = acct, panel = false;
    const d = el('dialog', { class: 'bk-dlg ac-dlg', 'aria-label': (a.email || '이메일 없는 계정') + ' 자세히' });
    const close = () => { if (d.open) d.close(); };
    d.addEventListener('close', () => { d.remove(); ctx.onClose(); });
    d.addEventListener('click', e => { if (e.target === d) close(); });
    const inner = el('div', { class: 'bk-dlg-in' });
    d.append(inner);
    async function refresh() {
      try { const r = await api.accountList({ q: a.uid, limit: 1 }); const f = (r.items || [])[0]; if (f) { a = f; ctx.replace(f); } }
      catch (e) { toast(e.message || '새로 받지 못했어요.'); }
      panel = false; draw();
    }
    function draw() {
      const copy = el('button', { class: 'link', type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(String(a.uid)); toast('계정 번호를 복사했어요.'); } catch (e) { toast('복사하지 못했어요. 번호를 길게 눌러 복사해 주세요.'); }
      } }, '복사');
      const roles = a.roles || [];
      inner.replaceChildren(...[
        el('div', { class: 'bk-dlg-head' }, el('h2', { class: 'ac-dlg-t' }, a.email || '이메일 없는 계정'), el('button', { class: 'bk-dlg-x', type: 'button', 'aria-label': '닫기', onclick: close }, '×')),
        tags(a),
        infoList(a),
        el('div', { class: 'ac-uidrow' }, el('span', { class: 'label' }, '계정 번호'), el('code', { class: 'ac-mono' }, String(a.uid || '')), copy),
        el('div', { class: 'ac-roles' }, ...[
          UI.withInfo(el('p', { class: 'label' }, '교회 관리자'), '교회 전체를 맡는 관리자만 여기서 정하고 해제해요. 코이데와 디다코는 따로 정해요. 부서 관리자와 리더는 앱 안에서 정해요.'),
          ...roles.map(r => roleRow(r, refresh)),
          roles.length ? null : el('p', { class: 'hint' }, '맡은 교회가 없어요.'),
          panel ? assignPanel(a, ctx.churches, async ok => { if (ok) await refresh(); else { panel = false; draw(); } })
                : el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', onclick: () => { panel = true; draw(); } }, '교회 관리자로 정하기'))].filter(x => x != null)),
        operatorBox(a, async () => { await refresh(); ctx.summary(); }),
        suspendBox(a, async () => { await ctx.suspReload(); await refresh(); }),
        deleteBox(a, async () => { ctx.gone(a.uid); close(); })].filter(x => x != null));
    }
    draw();
    document.body.append(d); d.showModal();
  }

  function tags(a) {
    const t = [];
    if (a.app_admin) t.push(el('span', { class: 'own-tag' }, '운영자'));
    if (susp && susp[String(a.uid)]) t.push(el('span', { class: 'own-tag soft' }, '막힘'));
    if ((a.roles || []).some(r => r.scope === '전체')) t.push(el('span', { class: 'own-tag' }, '교회 관리자'));
    if (a.email && !a.email_confirmed) t.push(el('span', { class: 'own-tag soft' }, '이메일 확인 전'));
    return t.length ? el('div', { class: 'ac-tags' }, ...t) : null;
  }

  function render(d) {
    const sec = el('section', { class: 'ac' });
    if (d && d.error) {
      sec.replaceChildren(el('h1', null, '계정'), el('div', { class: 'card' }, el('p', { class: 'msg us-empty', role: 'alert' }, d.error)));
      return sec;
    }
    const st = { summary: d.summary, items: (d.list.items || []).slice(), total: num(d.list.total), offset: 0, size: pageSize(), view: viewPref(),
      q: String(d.q || ''), sort: sortPref(), app: '', provider: '', role: '', church: '', busy: false, err: '' };
    const churches = (d.churches && d.churches.items) || [];
    susp = d.suspended ? suspMap(d.suspended) : null;
    api.session().then(x => { meUid = String(x && x.uid || ''); }, () => {});
    const listBox = el('div', { class: 'ac-list' });
    const redraw = () => sec.replaceChildren(...build().filter(x => x != null));
    const opts = () => ({ q: st.q, limit: st.size, offset: st.offset, sort: st.sort, app: st.app, provider: st.provider, role: st.role, church: st.church });

    async function load(keepPage) {
      if (!keepPage) st.offset = 0;
      st.busy = true; st.err = ''; drawList();
      try {
        let r = await api.accountList(opts());
        // 지운 뒤 이 쪽이 비었으면 앞 쪽으로 간다
        if (!(r.items || []).length && st.offset > 0) { st.offset = Math.max(0, st.offset - st.size); r = await api.accountList(opts()); }
        st.items = r.items || []; st.total = num(r.total);
      }
      catch (e) { st.err = e.message || '불러오지 못했어요.'; }
      st.busy = false; drawList();
    }
    async function reloadSummary() { try { st.summary = await api.accountSummary(); } catch (e) { /* 합계는 다음에 */ } }
    const ctx = {
      churches,
      replace: f => { const k = st.items.findIndex(x => x.uid === f.uid); if (k >= 0) st.items[k] = f; },
      gone: async () => { await reloadSummary(); await load(true); },
      summary: () => reloadSummary(),
      suspReload: async () => { try { susp = suspMap(await api.accountSuspended()); } catch (e) { /* 꼬리표는 다음에 */ } },
      onClose: () => redraw()
    };
    const more = a => el('button', { class: 'link', type: 'button', onclick: () => openDetail(a, ctx), 'aria-label': (a.email || '이메일 없는 계정') + ' 자세히' }, '자세히');

    // 표: 이메일 칸은 옆으로 밀어도 왼쪽에 붙어 있다. 머리의 이메일·가입·마지막 접속을 누르면 그 순서로 줄을 세운다
    function sortHead(label, keys) {
      const on = keys.includes(st.sort);
      const dir = st.sort === 'old' || st.sort === 'email' ? 'ascending' : 'descending';
      const next = keys.length > 1 && on ? keys[(keys.indexOf(st.sort) + 1) % keys.length] : keys[0];
      return el('th', { scope: 'col', 'aria-sort': on ? dir : null },
        el('button', { class: 'ac-th' + (on ? ' on' : ''), type: 'button', onclick: () => { st.sort = next; savePref({ sort: next }); redraw(); load(); } },
          label, on ? el('span', { class: 'ac-arrow', 'aria-hidden': 'true' }, dir === 'ascending' ? '▲' : '▼') : null));
    }
    function table() {
      const th = t => el('th', { scope: 'col' }, t);
      return el('div', { class: 'card ac-tblw', tabindex: '0', role: 'region', 'aria-label': '회원 표, 옆으로 밀어 더 볼 수 있어요' },
        el('table', { class: 'ac-tbl' },
          el('thead', null, el('tr', null, sortHead('이메일', ['email']), th('로그인'), sortHead('가입', ['new', 'old']), th('마지막 로그인'), sortHead('마지막 접속', ['seen']),
            th('앱'), th('교회'), th('역할'), th('공동체'), el('th', { scope: 'col' }, el('span', { class: 'sr' }, '자세히')))),
          el('tbody', null, ...st.items.map(a => el('tr', null,
            el('td', { class: 'ac-em' }, el('span', { class: 'ac-em-t' }, a.email || '이메일 없음'), a.email && !a.email_confirmed ? el('span', { class: 'own-tag soft' }, '확인 전') : null, susp && susp[String(a.uid)] ? el('span', { class: 'own-tag soft' }, '막힘') : null),
            el('td', null, provs(a).join(', ')),
            el('td', { class: 'n' }, day(a.created_at)),
            el('td', { class: 'n' }, day(a.last_sign_in_at)),
            el('td', { class: 'n' }, ago(a.last_seen)),
            el('td', null, appsOf(a).join(', ') || '-'),
            el('td', { class: 'w' }, churchOf(a) || '-'),
            el('td', { class: 'w' }, rolesOf(a).join(', ') || '-'),
            el('td', { class: 'w' }, commOf(a) || '-'),
            el('td', { class: 'ac-go' }, more(a)))))));
    }
    function cards() {
      return el('div', { class: 'aa-grid' }, ...st.items.map(a => el('div', { class: 'card aa-card ac-card' },
        el('div', { class: 'aa-head' }, el('b', null, a.email || '이메일 없음')),
        tags(a),
        el('dl', { class: 'ap-info' },
          el('dt', null, '로그인'), el('dd', null, provs(a).join(', ')),
          el('dt', null, '가입'), el('dd', null, day(a.created_at)),
          el('dt', null, '마지막 접속'), el('dd', null, a.last_seen ? ago(a.last_seen) : '기록이 없어요'),
          el('dt', null, '앱'), el('dd', null, appsOf(a).join(', ') || '기록이 없어요'),
          el('dt', null, '교회'), el('dd', null, churchOf(a) || '없어요'),
          el('dt', null, '역할'), el('dd', null, rolesOf(a).join(', ') || '없어요'),
          el('dt', null, '공동체'), el('dd', null, commOf(a) || '없어요')),
        el('div', { class: 'actions' }, el('button', { class: 'btn small ghost', type: 'button', onclick: () => openDetail(a, ctx) }, '자세히')))));
    }
    function pager() {
      if (st.total <= st.size && st.offset === 0) return null;
      const from = st.total ? st.offset + 1 : 0, to = Math.min(st.offset + st.items.length, st.total);
      return el('div', { class: 'ac-pager' },
        el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy || st.offset === 0, onclick: () => { st.offset = Math.max(0, st.offset - st.size); load(true); } }, '이전'),
        el('span', { class: 'aa-sum' }, from + '–' + to + ' / ' + st.total + '명'),
        el('button', { class: 'btn small ghost', type: 'button', disabled: st.busy || to >= st.total, onclick: () => { st.offset += st.size; load(true); } }, '다음'));
    }
    function drawList() {
      const kids = [];
      if (st.err) kids.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!st.items.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg us-empty' }, st.busy ? '불러오는 중…' : (filtered() ? '맞는 회원이 없어요.' : '가입한 회원이 없어요.'))));
      else kids.push(st.view === 'card' ? cards() : table());
      kids.push(pager());
      listBox.classList.toggle('busy', st.busy);
      listBox.setAttribute('aria-busy', String(st.busy));
      listBox.replaceChildren(...kids.filter(x => x != null));
      const cnt = sec.querySelector('.ac-count');
      if (cnt) cnt.textContent = countText();
    }
    const filtered = () => !!(st.q || st.app || st.provider || st.role || st.church);
    const countText = () => (filtered() ? '맞는 회원 ' : '회원 ') + st.total + '명' + (st.busy ? ', 불러오는 중…' : '');

    function sel(label, list, key) {
      const s = el('select', { class: 'field', 'aria-label': label }, ...list.map(([v, t]) => el('option', { value: v }, t)));
      s.value = st[key];
      s.addEventListener('change', () => { st[key] = s.value; if (key === 'sort') savePref({ sort: s.value }); redraw(); load(); });
      return el('label', { class: 'ac-f' }, el('span', { class: 'label' }, label), s);
    }
    function viewSeg() {
      const b = (v, t) => el('button', { class: 'sw-opt', type: 'button', 'aria-pressed': String(st.view === v), onclick: () => { if (st.view === v) return; st.view = v; savePref({ view: v }); redraw(); } }, t);
      return el('div', { class: 'sw-seg ac-view', role: 'group', 'aria-label': '보기 전환' }, b('table', '표'), b('card', '카드'));
    }

    function build() {
      const form = el('form', { class: 'ac-search', role: 'search' });
      const inp = el('input', { class: 'field', type: 'search', maxlength: '60', autocomplete: 'off', value: st.q, placeholder: '이메일, 교회 이름, 계정 번호', 'aria-label': '회원 찾기' });
      form.append(inp, el('button', { class: 'btn', type: 'submit' }, '찾기'));
      form.addEventListener('submit', e => {
        e.preventDefault();
        const t = inp.value.trim();
        if (t && t.length < 2) { toast('두 글자 이상 써 주세요.'); return; }
        st.q = t; redraw(); load();
      });
      const size = el('select', { class: 'field', 'aria-label': '한 쪽에 보일 줄 수' }, ...SIZES.map(n => el('option', { value: String(n) }, n + '줄')));
      size.value = String(st.size);
      size.addEventListener('change', () => { st.size = Number(size.value); savePref({ size: st.size }); load(); });
      const reset = filtered() ? el('button', { class: 'link', type: 'button', onclick: () => { st.q = st.app = st.provider = st.role = st.church = ''; redraw(); load(); } }, '초기화') : null;
      drawList();
      return [
        UI.withInfo(el('h1', null, '계정'), [
          '코이데와 디다코에 가입한 회원이에요. 두 앱이 같은 서버를 써서 한 곳에서 봐요.',
          '운영자만 들어오는 화면이라 이메일이 그대로 보여요. 이름, 기도제목, 노트 글, 연락처는 서버가 주지 않아서 볼 수 없어요.',
          '줄 끝의 [자세히]에서 계정 번호 복사, 교회 관리자 정하기와 해제, 운영자 넣고 빼기, 회원 삭제를 해요.']),
        summaryCard(st.summary || {}),
        el('div', { class: 'card ac-tools' },
          form,
          el('div', { class: 'ac-filters' },
            sel('앱', [['', '전체'], ['koide', '코이데'], ['didako', '디다코']], 'app'),
            sel('로그인', [['', '전체'], ['kakao', '카카오'], ['google', '구글'], ['apple', '애플'], ['email', '이메일']], 'provider'),
            sel('역할', [['', '전체'], ['church_admin', '교회 관리자'], ['app_admin', '운영자'], ['none', '없음']], 'role'),
            sel('교회', [['', '전체'], ['in', '있음'], ['out', '없음']], 'church'),
            sel('정렬', SORTS, 'sort'))),
        el('div', { class: 'ac-bar' },
          el('p', { class: 'aa-sum ac-count', role: 'status' }, countText()), reset,
          el('span', { class: 'ac-bar-r' }, size, viewSeg())),
        listBox
      ];
    }
    redraw();
    return sec;
  }

  window.Views = window.Views || {};
  window.Views.accounts = { render, pageSize, sortPref };
})();
