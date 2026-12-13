/* 서버 상태: Supabase 무료 요금제 한도(DB·파일·쓴 사람), 깨어 있음(7일 쉬면 잠듦), 오류(자동 작업·앱 오류 사건·밀린 알림), 접속 수(서버 058),
   목록·백업 내려받기, 저장 공간(admin_db_size)과 서버 준비 상태. 사람 수가 아니라 서버 크기와 상태라 가리지 않는다.
   설명 글은 ⓘ 도움말에만 둔다. 반원 게이지는 SVG 속성으로만 그린다(style 속성 없음). 모양은 CSS 클래스로 정한다. 글은 textContent로만 넣는다(UI.el). */
(function () {
  const { el, toast } = UI;
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const mb = b => (num(b) / 1048576).toFixed(1) + 'MB';
  const size = b => (num(b) >= 1073741824 ? (num(b) / 1073741824).toFixed(2) + 'GB' : mb(b));
  const pct = (a, b) => (num(b) > 0 ? Math.round(num(a) * 1000 / num(b)) / 10 : 0);
  const n = v => num(v).toLocaleString('ko-KR');
  const SEOUL = { timeZone: 'Asia/Seoul' };
  const CFG = window.ADMIN_CONFIG || {};
  // 자동 작업(pg_cron) 이름을 알아보기 쉬운 말로. 모르는 이름은 그대로 쓴다
  const JOB = { church_tidy: '교회 정리(매일)', usage_cleanup: '오래된 이용 기록 접기(매달)' };

  function dayKey(d) { return d.toLocaleDateString('en-CA', SEOUL); }
  function ago(v) {
    const d = new Date(v);
    if (!v || isNaN(d)) return '기록이 없어요';
    const k = Math.round((new Date(dayKey(new Date())) - new Date(dayKey(d))) / 864e5);
    return k <= 0 ? '오늘' : k === 1 ? '어제' : k + '일 전';
  }
  const idleDays = v => { const d = new Date(v); return !v || isNaN(d) ? null : Math.floor((Date.now() - d) / 864e5); };
  function when(v) {
    const d = new Date(v);
    return !v || isNaN(d) ? '-' : d.toLocaleString('ko-KR', Object.assign({ month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }, SEOUL));
  }
  const supaRef = () => (/^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(CFG.SUPABASE_URL || '') || [])[1] || '';

  // 살펴볼 것: [수준('bad'·'warn'), 글]. 한도는 70%에서 주의, 90%에서 한도 임박
  function warnings(s, db) {
    const out = [], lim = (name, used, max) => {
      const p = pct(used, max);
      if (p >= 90) out.push(['bad', name + '이 한도의 ' + p + '%예요. 곧 넘쳐요.']);
      else if (p >= 70) out.push(['warn', name + '이 한도의 ' + p + '%예요.']);
    };
    lim('DB 용량', db.bytes, db.limit_bytes || (s.db && s.db.limit));
    if (s.files && s.files.ok) lim('파일 저장 공간', s.files.bytes, s.files.limit);
    lim('최근 30일 쓴 사람 수', s.users && s.users.active30, s.users && s.users.limit);
    const a = s.activity || {}, last = [a.last_use, a.last_sign_in].filter(Boolean).sort().pop(), idle = idleDays(last), stop = num(a.pause_days) || 7;
    if (idle != null && idle >= stop) out.push(['bad', idle + '일 동안 아무도 앱을 쓰지 않았어요. 서버가 곧 잠들 수 있어요.']);
    else if (idle != null && idle >= stop - 2) out.push(['warn', idle + '일 동안 아무도 앱을 쓰지 않았어요. ' + stop + '일이 되면 서버가 잠들어요.']);
    const c = s.cron || {};
    if (c.ok) {
      const fails = (c.jobs || []).reduce((t, j) => t + num(j.fails7), 0);
      if (fails) out.push(['bad', '자동 작업이 최근 7일에 ' + fails + '번 실패했어요.']);
      (c.jobs || []).filter(j => j.active === false).forEach(j => out.push(['warn', '꺼진 자동 작업이 있어요: ' + (JOB[j.name] || String(j.name))]));
    }
    const e = s.errors || {};
    if (e.ok) [['koide', '코이데'], ['didako', '디다코']].forEach(([k, name]) => {
      const now = num(e[k]), before = num(e[k + '_before']);
      if (now >= 10 && now >= before * 2) out.push(['warn', name + ' 앱 오류가 지난주보다 많이 늘었어요(최근 7일 ' + n(now) + '건).']);
    });
    const p = s.push || {};
    if (p.ok && num(p.pending) > 0 && idleDays(p.oldest_at) != null && Date.now() - new Date(p.oldest_at) > 30 * 60000) out.push(['warn', '보내지 못한 새 신청 알림이 ' + n(p.pending) + '개 밀려 있어요.']);
    const cn = s.connections || {};
    if (num(cn.max) > 0 && pct(cn.now, cn.max) >= 80) out.push(['warn', 'DB 접속이 ' + n(cn.now) + '개로 한도(' + n(cn.max) + '개)에 가까워요.']);
    return out;
  }

  function render(d) {
    const db = d.db || {}, s = d.status || {}, ok = !s.error;
    const kids = [UI.withInfo(el('h1', null, '서버 상태'), [
      'Supabase 무료 요금제의 한도와 서버가 잘 도는지 한곳에서 봐요. 이 메뉴를 열 때마다 새로 받아요.',
      '아래 [Supabase 콘솔]에서 더 자세한 사용량과 로그를 볼 수 있어요.'], { label: '서버 상태 도움말' })];

    if (s.error === 'sql') kids.push(el('div', { class: 'card st-note' }, el('p', { class: 'msg' }, '서버 SQL 058이 아직 없어서 저장 공간만 보여요. pray-for 저장소 supabase 폴더의 058_admin_server_backup.sql을 넣으면 나머지가 보여요.')));
    else if (s.error) kids.push(el('div', { class: 'card st-note bad' }, el('p', { class: 'msg' }, '서버 상태를 불러오지 못했어요. ' + String(s.error))));

    if (ok) {
      const w = warnings(s, db);
      kids.push(el('p', { class: 'eyebrow' }, '살펴볼 것'));
      kids.push(w.length
        ? el('div', { class: 'card st-note' + (w.some(x => x[0] === 'bad') ? ' bad' : '') }, el('ul', { class: 'sv-warn' }, ...w.map(x => el('li', { class: x[0] }, x[1]))))
        : el('div', { class: 'card st-note' }, el('p', { class: 'msg' }, '지금은 살펴볼 것이 없어요.')));
    }

    // 한도
    const dbPct = num(db.percent);
    kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '한도'), [
      '무료 요금제 한도예요(2026년 12월 기준): DB 500MB, 파일 저장 공간 1GB, 한 달에 쓰는 사람 5만 명.',
      '70%를 넘으면 주의, 90%를 넘으면 한도 임박으로 위에 알려요. 넘치면 Supabase Pro로 올리거나 오래된 기록을 정리해야 해요.',
      '쓴 사람 수는 최근 30일에 로그인했거나 앱을 연 계정 수예요. Supabase가 세는 방법과 조금 달라 대략이에요.'], { label: '한도 도움말' }));
    const lims = [el('dt', null, 'DB 용량'), el('dd', null, mb(db.bytes) + ' / ' + mb(db.limit_bytes) + ' (' + dbPct + '%)')];
    if (ok) {
      const f = s.files || {}, u = s.users || {};
      lims.push(el('dt', null, '파일 저장 공간'), el('dd', null, f.ok ? size(f.bytes) + ' / ' + size(f.limit) + ' (' + pct(f.bytes, f.limit) + '%, 파일 ' + n(f.count) + '개)' : '확인하지 못했어요'));
      lims.push(el('dt', null, '최근 30일 쓴 사람'), el('dd', null, n(u.active30) + '명 / ' + n(u.limit) + '명 (' + pct(u.active30, u.limit) + '%)'));
      lims.push(el('dt', null, '가입한 계정'), el('dd', null, n(u.total) + '개'));
    }
    kids.push(el('div', { class: 'card' },
      el('p', { class: 'st-big' }, mb(db.bytes) + ' 사용 중'),
      Charts.gauge(dbPct, { label: 'DB 용량 ' + dbPct + '% 사용. 70%에서 주의, 90%에서 한도 임박', sub: 'DB 용량' }),
      el('dl', { class: 'ap-info sv-lims' }, ...lims)));

    if (ok) {
      // 깨어 있음
      const a = s.activity || {};
      kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '깨어 있음'), [
        '무료 요금제는 ' + (num(a.pause_days) || 7) + '일 동안 서버를 아무도 쓰지 않으면 잠들어요. 잠들면 두 앱과 이 사이트가 열리지 않아요.',
        '잠들었으면 Supabase 콘솔의 프로젝트 화면에서 [Restore]를 눌러 깨워요. 깨는 데 몇 분 걸리고 데이터는 그대로예요.'], { label: '깨어 있음 도움말' }));
      kids.push(el('div', { class: 'card' }, el('dl', { class: 'ap-info' },
        el('dt', null, '마지막으로 앱을 쓴 때'), el('dd', null, a.last_use ? ago(a.last_use) + ' (' + when(a.last_use) + ')' : '기록이 없어요'),
        el('dt', null, '마지막 로그인'), el('dd', null, a.last_sign_in ? ago(a.last_sign_in) + ' (' + when(a.last_sign_in) + ')' : '기록이 없어요'),
        el('dt', null, '지금 DB 접속'), el('dd', null, n((s.connections || {}).now) + '개 / ' + n((s.connections || {}).max) + '개'))));

      // 오류
      kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '오류'), [
        '자동 작업은 서버가 정해진 때에 스스로 하는 일이에요(교회 정리, 오래된 이용 기록 접기). 실패하면 여기에 남아요.',
        '앱 오류는 두 앱이 이용 기록으로 보낸 오류 사건 수예요(노트 동기화 실패, 로그인 실패 등). 이용 기록을 끄면 늘지 않아요.',
        '서버 요청 오류(API 오류)는 여기서 볼 수 없어요. [Supabase 콘솔]의 Logs에서 봐요.'], { label: '오류 도움말' }));
      const c = s.cron || {}, e = s.errors || {}, p = s.push || {}, rows = [];
      if (c.ok) {
        (c.jobs || []).forEach(j => rows.push(el('dt', null, JOB[j.name] || String(j.name)),
          el('dd', null, (j.active === false ? '꺼짐, ' : '') + (j.last_at ? '마지막 ' + ago(j.last_at) + ' ' + (j.last_status === 'failed' ? '실패' : j.last_status === 'succeeded' ? '성공' : String(j.last_status || '')) : '아직 돈 적 없어요') + ', 최근 7일 실패 ' + n(j.fails7) + '번')));
        if (!(c.jobs || []).length) rows.push(el('dt', null, '자동 작업'), el('dd', null, '없어요'));
      } else rows.push(el('dt', null, '자동 작업'), el('dd', null, '확인하지 못했어요(pg_cron이 꺼져 있을 수 있어요)'));
      if (e.ok) rows.push(el('dt', null, '앱 오류(최근 7일)'), el('dd', null, '코이데 ' + n(e.koide) + '건, 디다코 ' + n(e.didako) + '건 (그 앞 7일 ' + n(num(e.koide_before) + num(e.didako_before)) + '건)'));
      if (p.ok) rows.push(el('dt', null, '밀린 새 신청 알림'), el('dd', null, num(p.pending) ? n(p.pending) + '개 (가장 오래된 것 ' + when(p.oldest_at) + ')' : '없어요'));
      const box = [el('dl', { class: 'ap-info' }, ...rows)];
      if (c.ok && c.last_fail) box.push(el('p', { class: 'hint' }, '마지막 실패: ' + (JOB[c.last_fail.name] || String(c.last_fail.name || '')) + ', ' + when(c.last_fail.at) + (c.last_fail.msg ? ', ' + String(c.last_fail.msg) : '')));
      kids.push(el('div', { class: 'card' }, ...box));

      // Supabase 콘솔 바로 가기
      const ref = supaRef();
      if (ref) kids.push(el('div', { class: 'actions sv-links' },
        el('a', { class: 'btn small ghost', href: 'https://supabase.com/dashboard/project/' + ref, target: '_blank', rel: 'noopener' }, 'Supabase 콘솔'),
        el('a', { class: 'btn small ghost', href: 'https://supabase.com/dashboard/project/' + ref + '/logs/explorer', target: '_blank', rel: 'noopener' }, '로그'),
        el('a', { class: 'btn small ghost', href: 'https://supabase.com/dashboard/project/' + ref + '/settings/billing/usage', target: '_blank', rel: 'noopener' }, '사용량')));
    }

    kids.push(downloads(s.error !== 'sql'));

    const tables = Array.isArray(db.top_tables) ? db.top_tables : [];
    const oldest = db.oldest_event ? String(db.oldest_event).slice(0, 10) : '';
    kids.push(UI.withInfo(el('p', { class: 'eyebrow' }, '쌓인 이용 기록'), '오래된 기록은 매달 1일 새벽 3시 10분에 자동으로 정리돼요(pg_cron이 켜져 있을 때).'));
    kids.push(el('div', { class: 'card' },
      el('dl', { class: 'ap-info' },
        el('dt', null, '줄 수'), el('dd', null, num(db.usage_events).toLocaleString('ko-KR') + '줄'),
        el('dt', null, '가장 오래된 날'), el('dd', null, oldest || '없음'))));
    kids.push(el('p', { class: 'eyebrow' }, '큰 표 ' + Math.min(10, tables.length) + '개'));
    if (!tables.length) kids.push(el('div', { class: 'card' }, el('p', { class: 'msg' }, '표 정보가 없어요.')));
    else kids.push(el('div', { class: 'card st-tbl-wrap' }, el('table', { class: 'st-tbl' },
      el('thead', null, el('tr', null, el('th', null, '표 이름'), el('th', null, '크기'), el('th', null, '대략 줄 수'))),
      el('tbody', null, ...tables.slice(0, 10).map(t => el('tr', null,
        el('td', null, String(t.table || '')), el('td', null, mb(t.bytes)), el('td', null, num(t.rows).toLocaleString('ko-KR'))))))));
    kids.push(serverCard());
    return el('section', { class: 'sv' }, ...kids);
  }

  // ---- 내려받기: 계정 목록·교회 목록(CSV, 엑셀에서 열림)과 전체 백업(JSON) ----
  const today = () => dayKey(new Date());
  const PROV = { kakao: '카카오', google: '구글', apple: '애플', email: '이메일', other: '기타' };
  const APP = { koide: '코이데', didako: '디다코' };
  const yes = v => (v ? '예' : '');
  function seoulTime(v) {
    const d = new Date(v);
    return !v || isNaN(d) ? '' : d.toLocaleString('sv-SE', SEOUL).slice(0, 16);
  }

  async function accountsCsv(progress) {
    const all = [];
    let total = null;
    for (let off = 0, guard = 0; guard < 1000 && (total == null || off < total); guard++) {
      const r = await api.accountList({ limit: 100, offset: off, sort: 'old' });
      const items = (r && r.items) || [];
      total = num(r && r.total);
      all.push(...items);
      off += items.length;
      progress(all.length + ' / ' + total);
      if (!items.length) break;
    }
    const head = ['이메일', '이메일 확인', '로그인 방법', '가입', '마지막 로그인', '마지막 접속', '써 본 앱', '교회', '역할', '운영자',
      '코이데 공동체 수', '디다코 공동체 수', '코이데 노트 동기화', '디다코 노트 동기화', '교회 신청', '계정 번호'];
    const rows = all.map(a => [
      a.email || '', yes(a.email_confirmed),
      (Array.isArray(a.providers) && a.providers.length ? a.providers : [a.provider]).map(k => PROV[k] || '기타').join(', '),
      seoulTime(a.created_at), seoulTime(a.last_sign_in_at), seoulTime(a.last_seen),
      (a.apps || []).map(k => APP[k] || k).join(', '),
      a.church ? String(a.church.name || '') + (a.church.status === '멈춤' ? ' (멈춤)' : '') : '',
      (a.roles || []).map(r => (APP[r.app] || '앱') + ' ' + (r.scope === '전체' ? '교회 관리자' : '부서 관리자') + (r.church_name ? '(' + r.church_name + ')' : '')).join(', '),
      yes(a.app_admin),
      num(a.community && a.community.koide), num(a.community && a.community.didako),
      yes(a.sync && a.sync.koide), yes(a.sync && a.sync.didako),
      a.apply ? String(a.apply.name || '') + ' ' + (APP[a.apply.app] || '') + ' ' + String(a.apply.status || '') : '',
      a.uid || '']);
    Csv.download('koinobia-accounts-' + today(), ['코이노비아 계정 목록 (운영용, 이메일이 들어 있어요)', '내려받은 때 ' + seoulTime(new Date()) + ' (한국 시각)', '계정 ' + all.length + '개, 가입 오래된 순'], head, rows);
    return all.length;
  }

  async function churchesCsv() {
    const r = await api.churchList();
    const items = (r && r.items) || [];
    // 교회별 회원 수 같은 합계는 넣지 않는다(교회 화면 CSV와 같은 약속: 교회끼리 비교가 되지 않게)
    const head = ['교회 이름', '종류', '상태', '이용 단계', '이용 기간 끝', '이용 단계 메모', '교회 코드', '만든 날', '활동 관리자 있음', '관리자 초대 중', '교회 번호'];
    const rows = items.map(c => [c.name || '', c.kind || '', c.status || '', c.plan || '', c.plan_until || '', c.plan_note || '',
      (c.codes || []).map(x => String(x.code) + (x.status && x.status !== '열림' ? '(' + x.status + ')' : '')).join(', '),
      seoulTime(c.created_at), yes(c.has_admin), yes(c.invite_pending), c.id || '']);
    Csv.download('koinobia-churches-' + today(), ['코이노비아 교회 목록 (운영용)', '내려받은 때 ' + seoulTime(new Date()) + ' (한국 시각)', '교회 ' + items.length + '곳, 만든 순서', '이용 단계 메모는 운영자만 보는 글이에요. 파일을 다른 사람에게 보내지 마세요'], head, rows);
    return items.length;
  }

  async function backupJson(progress) {
    const list = await api.backupList();
    const items = (list && list.items) || [], tables = {};
    let i = 0;
    for (const t of items) {
      i++;
      const rows = [];
      let off = 0;
      for (let guard = 0; guard < 10000; guard++) {
        progress(i + ' / ' + items.length + ' 표');
        const r = await api.backupPage(t.key, off);
        rows.push(...((r && r.rows) || []));
        if (r == null || r.next == null) break;
        off = num(r.next);
      }
      tables[t.key] = rows;
    }
    const out = { kind: 'koinobia-admin-backup', v: 1, made_at: new Date().toISOString(), note: '운영자 사이트에서 볼 수 있는 표만 담았어요. 노트·기도제목·명단·공동체 글·교회가 만든 교재는 없어요.',
      counts: Object.fromEntries(Object.keys(tables).map(k => [k, tables[k].length])), tables };
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'koinobia-backup-' + today() + '.json'; a.hidden = true;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return Object.keys(tables).length;
  }

  function downloads(hasBackup) {
    const err = el('p', { class: 'aa-err', role: 'alert', hidden: true });
    let busy = false;
    const row = (title, tip, run, done) => {
      const btn = el('button', { class: 'btn small ghost', type: 'button' }, '내려받기');
      const state = el('span', { class: 'hint sv-dl-state' });
      btn.addEventListener('click', async () => {
        if (busy) return;
        busy = true; err.hidden = true; btn.disabled = true; btn.textContent = '받는 중…';
        try { const k = await run(t => { state.textContent = t; }); state.textContent = ''; toast(done(k)); UI.say(done(k)); }
        catch (e) {
          state.textContent = '';
          err.textContent = e && e.code === 'sql' ? '서버 SQL 058이 아직 없어요.' : (e && e.message) || '내려받지 못했어요.';
          err.hidden = false;
        }
        busy = false; btn.disabled = false; btn.textContent = '내려받기';
      });
      return el('div', { class: 'sv-dl' }, UI.withInfo(el('p', { class: 'label' }, title), tip, { label: title + ' 도움말' }), el('div', { class: 'actions' }, btn, state));
    };
    const box = el('div', { class: 'card sv-dls' },
      row('계정 목록 (엑셀)', ['두 앱에 가입한 계정 전부를 CSV 파일로 받아요. 엑셀에서 바로 열려요.', '이메일, 로그인 방법, 가입과 마지막 접속, 교회, 역할이 들어 있어요. 이름과 기록 글은 없어요.', '이메일이 든 파일이니 다 쓰면 지워 주세요.'],
        accountsCsv, k => '계정 ' + k + '개를 내려받았어요.'),
      row('교회 목록 (엑셀)', ['교회 전부를 CSV 파일로 받아요. 엑셀에서 바로 열려요.', '이름, 종류, 상태, 이용 단계와 메모, 교회 코드, 만든 날이 들어 있어요. 교회끼리 비교가 되지 않게 회원 수 같은 합계는 넣지 않아요.'],
        () => churchesCsv(), k => '교회 ' + k + '곳을 내려받았어요.'),
      hasBackup ? row('전체 백업', ['운영자 사이트에서 볼 수 있는 표를 한 파일(JSON)로 받아요. 서버에 문제가 생겼을 때 이 파일로 되살릴 수 있어요(Claude에게 맡기면 돼요).',
        '담는 것: 계정, 운영자, 교회, 교회 관리자, 교회 신청, 의견함, 응원 글, 소식 글, 스위치, 걸러낼 낱말, 디다코 기본 교재, 운영 기록.',
        '담지 않는 것: 노트, 기도제목, 명단, 공동체 글, 교회가 만든 교재와 설문, 이용 기록. 이것들은 Supabase Pro의 자동 백업이 지켜요.',
        '이메일과 연락처가 든 파일이니 내 컴퓨터의 안전한 곳에 두세요. 받을 때마다 운영 기록에 남아요.'],
        backupJson, k => '표 ' + k + '개를 백업 파일로 내려받았어요.') : null,
      err);
    return el('div', null, UI.withInfo(el('p', { class: 'eyebrow' }, '내려받기'), '파일은 이 컴퓨터의 내려받기 폴더에 저장돼요. 서버에는 아무것도 바꾸지 않아요.', { label: '내려받기 도움말' }), box);
  }

  // 서버 준비 상태: 단추를 눌렀을 때만 읽기 함수를 불러 본다. 없는 번호는 pray-for supabase 폴더에서 넣는다
  const STATE = { ok: '있음', missing: '없음', unknown: '확인하지 못했어요' };
  function serverCard() {
    const box = el('div', { class: 'card sv-check' });
    let busy = false, res = null;
    const paint = () => {
      const go = el('button', { class: 'btn small ghost', type: 'button', disabled: busy, onclick: run }, busy ? '점검 중…' : res ? '다시 점검하기' : '점검하기');
      const kids = [go];
      if (res) {
        kids.push(el('dl', { class: 'ap-info' }, ...res.flatMap(r => [el('dt', null, r.num + ' · ' + r.use),
          el('dd', null, r.state === 'ok' ? STATE.ok : el('span', { class: 'ch-todo' + (r.state === 'missing' ? '' : ' warn') }, STATE[r.state]))])));
        const miss = res.filter(r => r.state === 'missing').map(r => r.num);
        if (miss.length) kids.push(el('p', { class: 'hint' }, '없는 번호(' + miss.join(', ') + ')는 pray-for 저장소 supabase 폴더의 같은 번호 파일을 Supabase 콘솔 SQL Editor에서 실행하면 돼요.'));
      }
      box.replaceChildren(...kids);
    };
    async function run() {
      if (busy) return;
      busy = true; paint();
      try { res = await api.serverCheck(); } catch (e) { res = null; }
      busy = false; paint();
    }
    paint();
    return el('div', null,
      UI.withInfo(el('p', { class: 'eyebrow' }, '서버 준비 상태'), '서버 SQL 번호가 Supabase에 들어갔는지 읽기만 해서 알려 줘요. 아무것도 바꾸지 않아요. 036·037·039·040·041·042·045·046·051·053·054·058을 봐요.', { label: '서버 준비 상태 도움말' }),
      box);
  }
  window.Views = Object.assign(window.Views || {}, { storage: { render } });
})();
