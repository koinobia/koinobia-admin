/* 서버(Supabase) 부르기는 이 파일 한 곳에만 둔다. 화면은 api.today()처럼 뜻으로만 부르고 서버 함수 이름·요청 모양을 모른다.
   실패는 {code, message}로 던진다. 비밀·토큰은 콘솔에 찍지 않는다. ?demo면 AdminDemo(가짜 서버)가 대신 답한다. */
(function () {
  const CFG = window.ADMIN_CONFIG || {};
  const DEMO = window.AdminDemo || null;
  const PROV_ALL = ['kakao', 'google', 'apple'];
  const PROV_KEY = 'koinobia-admin-providers';
  const LIMIT = 60000, SLOW = 4000;
  const fail = (code, message) => ({ code, message });
  let client = null, slowFn = null, outFn = null;

  function sb() {
    if (client) return client;
    if (!CFG.SUPABASE_URL || !CFG.SUPABASE_KEY || !window.supabase || !window.supabase.createClient) throw fail('net', '로그인 도구를 불러오지 못했어요.');
    client = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: 'koinobia-admin-sb' }
    });
    client.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && outFn) outFn(); });
    return client;
  }

  // 서버 오류를 {code, message}로 바꾼다(한 곳)
  function convert(err, status) {
    const msg = String(err && err.message || ''), sql = String(err && err.code || '');
    if (msg === 'login' || sql === '28000' || status === 401) return fail('login', '로그인이 필요해요.');
    let m = /^forbidden: ([\s\S]*)$/.exec(msg) || /^bad: (앱 관리자만[\s\S]*)$/.exec(msg);
    if (m) return fail('forbidden', m[1]);
    m = /^(bad|busy): ([\s\S]*)$/.exec(msg);
    if (m) return fail(m[1], m[2]);
    if (sql === 'PGRST202' || status === 404) return fail('sql', '서버 SQL이 아직 없어요. docs/setup.md의 안내대로 036·037·040·045·051 중 필요한 번호를 넣어 주세요(교재는 디다코 005·007·034).');
    if (sql === '57014') return fail('slow', '서버가 시간 안에 답하지 못했어요. 기간을 줄여 보세요.');
    if (status === 0 || /fetch|network|abort/i.test(msg + String(err && err.name || ''))) return fail('net', '서버가 답하지 않아요. 잠시 뒤 다시 해 주세요.');
    return fail('bad', '서버가 받지 못했어요. 잠시 뒤 다시 해 주세요.');
  }

  async function rpc(name, args) {
    const timer = setTimeout(() => { if (slowFn) slowFn(); }, SLOW);
    try {
      if (DEMO) {
        try { return await DEMO.rpc(name, args || {}); }
        catch (e) { throw convert(e, e && e.status); }
      }
      const c = sb();
      const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), LIMIT);
      let r;
      try { r = await c.rpc(name, args || {}).abortSignal(ctl.signal); }
      catch (e) { throw convert(e, 0); }
      finally { clearTimeout(stop); }
      if (r.error) {
        const e = convert(r.error, r.status);
        if (e.code === 'login') { try { await c.auth.signOut({ scope: 'local' }); } catch (x) { /* 이미 로그아웃 */ } }
        throw e;
      }
      return r.data;
    } finally { clearTimeout(timer); }
  }

  // 로그인 방법 목록을 이 기기에 기억해 바로 그린다(1시간 안이면 다시 받지 않는다). 실패하면 ['kakao']
  function provMem() {
    try {
      const x = JSON.parse(localStorage.getItem(PROV_KEY) || 'null');
      if (!x || !Array.isArray(x.list) || !(Date.now() - x.at < 30 * 864e5)) return null;
      const list = PROV_ALL.filter(k => x.list.includes(k));
      return list.length ? { list, at: x.at } : null;
    } catch (e) { return null; }
  }
  async function providers() {
    if (DEMO) return ['kakao', 'google', 'apple'];
    const m = provMem();
    if (m && Date.now() - m.at < 36e5) return m.list;
    try {
      const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 6000);
      let res;
      try { res = await fetch(CFG.SUPABASE_URL.replace(/\/+$/, '') + '/auth/v1/settings', { headers: { apikey: CFG.SUPABASE_KEY }, signal: ctl.signal }); }
      finally { clearTimeout(stop); }
      const e = (await res.json() || {}).external || {};
      const list = PROV_ALL.filter(k => e[k]);
      if (list.length) {
        try { localStorage.setItem(PROV_KEY, JSON.stringify({ list, at: Date.now() })); } catch (x) { /* 저장이 안 되어도 목록은 쓴다 */ }
        return list;
      }
    } catch (e) { /* 아래 대체값 */ }
    const old = provMem();
    return old ? old.list : ['kakao'];
  }

  const api = {
    // 시작할 때 한 번. 로그인에서 돌아온 ?code·?error를 처리하고 주소에서 지운다. 돌려주는 값: {loginError}
    async init() {
      if (DEMO) return { loginError: false };
      const q = new URLSearchParams(location.search);
      const loginError = q.has('error') || q.has('error_description');
      const had = q.has('code') || loginError;
      try { await sb().auth.getSession(); } catch (e) { /* 아래에서 주소만 정리 */ }
      if (had) {
        ['code', 'error', 'error_code', 'error_description'].forEach(k => q.delete(k));
        const rest = q.toString();
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
      }
      return { loginError };
    },
    async hasSession() {
      if (DEMO) return DEMO.mode !== 'out';
      try { const r = await sb().auth.getSession(); return !!(r.data && r.data.session); } catch (e) { return false; }
    },
    // 내 계정 번호와 로그인 방법(본인에게만 보인다)
    async session() {
      if (DEMO) return { uid: '00000000-demo-0000-0000-000000000000', provider: 'kakao' };
      try {
        const r = await sb().auth.getSession(), s = r.data && r.data.session;
        if (!s) return null;
        const p = s.user && s.user.app_metadata && s.user.app_metadata.provider;
        return { uid: String(s.user && s.user.id || ''), provider: String(p || '') };
      } catch (e) { return null; }
    },
    providers,
    async login(provider) {
      if (!PROV_ALL.includes(provider)) throw fail('bad', '로그인 방법을 고를 수 없어요.');
      if (DEMO) { location.search = '?demo'; return; }
      const r = await sb().auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
      if (r.error) throw fail('bad', '로그인하지 못했어요.');
    },
    async logout() {
      if (DEMO) return;
      try { await sb().auth.signOut({ scope: 'local' }); } catch (e) { /* 이 기기에서는 이미 나간 것으로 본다 */ }
    },
    onSlow(fn) { slowFn = fn; },
    onSignedOut(fn) { outFn = fn; },
    me: () => rpc('admin_me'),
    // 오늘 할 일. 새 신고 숫자에는 디다코 공동체 신고(gbs 042)를 더한다. 디다코 서버 SQL이 없으면 코이데 숫자만 쓴다
    today: async () => {
      const t = await rpc('admin_today');
      try {
        const d = await rpc('didako_admin_cm_reports');
        t.reports_new = (Number(t.reports_new) || 0) + ((d && d.items) || []).reduce((n, i) => n + (Number(i.new_count) || 0), 0);
      } catch (e) { if (e && e.code === 'login') throw e; }
      // 개인정보 요청·앱 오류 숫자(061). 서버 SQL 061이 없으면 숫자 없이 그린다
      try {
        const c = await rpc('admin_care_counts');
        t.privacy_open = Number(c && c.privacy_open) || 0; t.privacy_late = Number(c && c.privacy_late) || 0; t.errors_new = Number(c && c.errors_new) || 0;
      } catch (e) { if (e && e.code === 'login') throw e; }
      return t;
    },
    // 교회 신청(035). 연락처·대표 목사님 이름이 들어 있으니 화면 메모리에서만 쓴다
    applyList: () => rpc('church_apply_admin_list'),
    applyMake: (id, name, code, dept) => rpc('church_apply_make', { p_id: id, p_name: name, p_code: code, p_dept: dept }),
    applyReject: (id, reason) => rpc('church_apply_reject', { p_id: id, p_reason: reason || '' }),
    applyGiveAdmin: id => rpc('church_apply_give_admin', { p_id: id }),
    // 교회 목록·스위치(036). 사람 이름·계정 번호는 오지 않는다
    churchList: () => rpc('admin_church_list'),
    churchCreate: (name, kind, code, dept) => rpc('admin_church_create', { p_name: name, p_kind: kind, p_code: code, p_dept: dept }),
    // 이용 단계 기록(042). 서버 SQL 042가 없으면 code:'sql'로 실패한다. 기능을 막지 않고 기록만 한다
    churchPlan: (id, plan, until, note) => rpc('admin_church_plan', { p_id: id, p_plan: plan, p_until: until || null, p_note: note || null }),
    churchRename: (id, name) => rpc('admin_church_rename', { p_id: id, p_name: name }),
    churchState: (id, status) => rpc('admin_church_state', { p_id: id, p_status: status }),
    churchCode: (id, code, op) => rpc('admin_church_code', { p_id: id, p_code: code, p_op: op }),
    churchInvite: id => rpc('admin_church_invite', { p_id: id }),
    // 계정(pray-for 051·053): 두 앱에 가입한 계정의 합계·목록(이메일 전체, 서버가 찾기·정렬·거르기)과 교회 관리자(전체 범위) 지정·해제, 회원 삭제. app은 'koide'나 'didako'.
    // 목록 o = {q, limit, offset, sort: new·old·seen·email, app, provider, role: church_admin·app_admin·none, church: in·out}. 서버 SQL 051이 없으면 code:'sql'로 실패한다
    accountSummary: () => rpc('admin_account_summary'),
    accountList: o => rpc('admin_account_list', { p_q: (o && o.q) || null, p_limit: (o && o.limit) || 30, p_offset: (o && o.offset) || 0, p_sort: (o && o.sort) || 'new',
      p_app: (o && o.app) || null, p_provider: (o && o.provider) || null, p_role: (o && o.role) || null, p_church: (o && o.church) || null }),
    // 회원 삭제(053). 확인은 막힘 이유나 지워질 것 요약을 돌려준다. 지우기는 확인 글(그 계정의 이메일 전체, 이메일이 없으면 '삭제')이 맞아야 서버가 지운다
    accountDeleteCheck: uid => rpc('admin_account_delete_check', { p_uid: uid }),
    accountDelete: (uid, confirm) => rpc('admin_account_delete', { p_uid: uid, p_confirm: confirm }),
    // 운영자(앱 관리자) 넣고 빼기(054). 확인 글은 그 계정의 이메일 전체. 서버가 내 계정 빼기와 마지막 운영자 빼기를 막는다
    appAdminSet: (uid, confirm) => rpc('admin_app_admin_set', { p_uid: uid, p_confirm: confirm }),
    appAdminUnset: (uid, confirm) => rpc('admin_app_admin_unset', { p_uid: uid, p_confirm: confirm }),
    churchAdminSet: (app, church, user, name) => rpc('admin_church_admin_set', { p_app: app, p_church: church, p_user: user, p_name: name || '' }),
    churchAdminUnset: (app, adminId) => rpc('admin_church_admin_unset', { p_app: app, p_admin: adminId }),
    settingList: () => rpc('admin_setting_list'),
    settingSet: (key, value) => rpc('admin_setting_set', { p_key: key, p_value: value }),
    logList: limit => rpc('admin_log_list', { p_limit: limit || 50 }),
    // 의견함·공동체 점검·저장 공간(036). 의견·신고 글은 운영자가 읽으라고 받은 것이라 화면 메모리에서만 쓴다
    feedbackList: (limit, unreadOnly) => rpc('admin_feedback_list', { p_limit: limit, p_unread_only: !!unreadOnly }),
    feedbackRead: id => rpc('admin_feedback_mark_read', { p_id: id }),
    // 디다코 함께하기 응원 글(gbs supabase/037). before: 앞서 본 마지막 번호(없으면 맨 새 글부터). 한 번에 50건
    cheerList: before => rpc('didako_support_cheer_list', { p_before: before == null ? null : Number(before), p_limit: 50 }),
    communityHealth: () => rpc('admin_community_health'),
    // 새 신고가 있는 공동체. 코이데(pray-for 036·050)와 디다코(gbs 042)를 합쳐 오래된 신고 순으로 준다. 줄마다 app이 'koide'나 'didako'다.
    // 디다코 서버 SQL이 없으면 코이데만 준다(missingDidako: true)
    communityReports: async () => {
      const k = await rpc('admin_community_reports');
      let d = null, missingDidako = false;
      try { d = await rpc('didako_admin_cm_reports'); } catch (e) { if (e && e.code === 'login') throw e; missingDidako = true; }
      const items = ((k && k.items) || []).map(i => Object.assign({}, i, { app: 'koide' }))
        .concat(((d && d.items) || []).map(i => Object.assign({}, i, { app: 'didako' })));
      items.sort((a, b) => String(a.first_at || a.last_at || '').localeCompare(String(b.first_at || b.last_at || '')));
      return { items, missingDidako };
    },
    // app을 모르는 직접 찾기는 코이데에서 먼저 찾고 없으면 디다코에서 찾는다
    communityLookup: async (key, app) => {
      const one = async a => Object.assign({}, await rpc(a === 'didako' ? 'didako_admin_cm_lookup' : 'admin_community_lookup', { p_key: key }), { app: a });
      if (app) return one(app);
      try { return await one('koide'); }
      catch (e) {
        if (e && e.code === 'bad' && /찾을 수 없/.test(e.message || '')) { try { return await one('didako'); } catch (e2) { if (!e2 || e2.code !== 'sql') throw e2; } }
        throw e;
      }
    },
    communityClose: (id, app) => rpc(app === 'didako' ? 'didako_admin_cm_close' : 'admin_community_close', { p_id: id }),
    // 신고 처리(코이데 050, 디다코 042): 새 신고를 처리함으로 바꾸기, 신고된 지체(모임장 제외) 내보내기
    communityReportDone: (id, app) => rpc(app === 'didako' ? 'didako_admin_cm_report_done' : 'admin_community_report_done', { p_id: id }),
    communityMemberRemove: (id, member, app) => rpc(app === 'didako' ? 'didako_admin_cm_member_remove' : 'admin_community_member_remove', { p_id: id, p_member: member }),
    dbSize: () => rpc('admin_db_size'),
    // 개인정보 요청함·약관 동의·앱 오류(pray-for 061). 요청 글·이메일은 운영자가 읽으라고 받은 것이라 화면 메모리에서만 쓴다. 서버 SQL 061이 없으면 code:'sql'로 실패한다
    careCounts: () => rpc('admin_care_counts'),
    privacyList: done => rpc('admin_privacy_list', { p_done: done || 30 }),
    privacyAdd: (kind, contact, text, received) => rpc('admin_privacy_add', { p_kind: kind, p_contact: contact, p_text: text || '', p_received: received || null }),
    privacyUpdate: (id, status, answer, memo) => rpc('admin_privacy_update', { p_id: id, p_status: status, p_answer: answer || '', p_memo: memo || '' }),
    termsOverview: () => rpc('admin_terms_overview'),
    termsVersionAdd: (ver, note) => rpc('admin_terms_version_add', { p_ver: ver, p_note: note }),
    termsLookup: q => rpc('admin_terms_lookup', { p_q: q }),
    // 앱 오류. app은 'koide'·'didako'·null(둘 다), days는 1·7·30
    errorList: (app, days) => rpc('admin_error_list', { p_app: app || null, p_days: days || 7 }),
    errorResolve: (id, on) => rpc('admin_error_resolve', { p_id: id, p_on: !!on }),
    // 소식 글(045). 대문 사이트에 올릴 공개 글이라 기록 내용이 아니다. 서버 SQL 045가 없으면 code:'sql'로 실패한다. 날짜는 'YYYY-MM-DD'
    newsList: () => rpc('admin_news_list'),
    // 종류(공지·개발 노트)·앱 이름·참고 자료는 서버 SQL 046부터다. a.old(목록에 v가 없는 045 서버)면 보내지 않는다
    newsSave: a => rpc('admin_news_save', Object.assign({ p_id: a.id || null, p_title: a.title, p_tag: a.tag || '', p_summary: a.summary || '', p_body: a.body, p_date: a.date || null, p_status: a.status },
      a.old ? {} : { p_kind: a.kind || '공지', p_app: a.app || '', p_source: a.source || '' })),
    newsDelete: id => rpc('admin_news_delete', { p_id: id }),
    // 디다코 기본 교재(gbs 서버 005·007·034). 교재는 공개 자료라 기록 내용이 아니다. 모든 함수가 안에서 앱 관리자를 본다. 책 정보·과 목록은 baseSave, 본문(질문 자료)은 baseGuidesSeed 한 곳에만 둔다
    baseList: () => rpc('didako_base_list'),
    baseGuides: id => rpc('didako_base_guides', { p_book: id }),
    baseGuidesStatus: () => rpc('didako_base_guides_status'),
    baseGuidesSeed: (id, guides) => rpc('didako_base_guides_seed', { p_book: id, p_guides: guides }),
    baseSave: (id, data) => rpc('didako_base_save', { p_book: id, p_data: data }),
    baseHide: (id, on) => rpc('didako_base_hide', { p_book: id, p_on: !!on }),
    // 교재 지우기(gbs 007). 읽고 있는 공동체가 있으면 서버가 막는다. 앱 파일에 든 교재는 지운 표시(removed)만 남는다
    baseDelete: id => rpc('didako_base_delete', { p_book: id }),
    // 제본용 책 정보(gbs 서버 032·033): 펴낸 곳·ISBN·소개 글·책등 폭 등. 교재 PDF를 만들 때 쓴다. 앱 관리자만 읽고 쓴다
    basePrintList: () => rpc('didako_base_print_list'),
    basePrintSave: (id, info) => rpc('didako_base_print_save', { p_book: id, p_info: info }),
    // 서버 SQL 준비 상태 점검. 이미 쓰는 읽기 함수를 하나씩 불러 보고 'ok'(있음)·'missing'(없음)·'unknown'(확인 못 함)만 돌려준다. 아무것도 바꾸지 않는다
    async serverCheck() {
      const need = (ok) => { if (!ok) throw fail('sql', ''); };
      const probes = [
        ['036', '오늘·교회·의견함·공동체', () => rpc('admin_log_list', { p_limit: 1 })],
        ['037', '이용 통계: 고착도·사용 빈도·머문 시간', () => rpc('admin_usage_frequency', { p_app: null, p_days: 7 })],
        ['039', '디다코 공동체 스위치', async () => { const r = await rpc('admin_setting_list'); need((r.items || []).some(i => i.key === 'didako_community_open')); }],
        ['040', '이용 통계: 핵심 지표·이상 신호·묶음 비교', () => rpc('admin_usage_alerts')],
        ['041', '이용 통계: 연구 탭', () => rpc('admin_usage_codebook')],
        ['042', '교회 이용 단계와 기간', async () => { const t = await rpc('admin_today'); need('plan_ending' in (t || {})); }],
        ['045', '소식 글 쓰기', () => rpc('admin_news_list')],
        ['046', '소식: 기존 글 옮기기·개발 노트', async () => { const r = await rpc('admin_news_list'); need(Number(r && r.v) >= 2); }],
        ['051', '계정 목록과 교회 관리자 지정', () => rpc('admin_account_summary')],
        ['053', '계정 표 보기와 회원 삭제', () => rpc('admin_account_list', { p_q: null, p_limit: 1, p_offset: 0, p_sort: 'email' })],
        ['061', '개인정보 요청함·약관 동의·앱 오류', () => rpc('admin_care_counts')],
        ['054', '운영자 넣고 빼기', async () => { try { await rpc('admin_app_admin_set', { p_uid: '00000000-0000-0000-0000-000000000000', p_confirm: '' }); } catch (e) { if (e && e.code === 'sql') throw e; } }]
      ];
      return Promise.all(probes.map(async ([num, use, call]) => {
        try { await call(); return { num, use, state: 'ok' }; }
        catch (e) { return { num, use, state: e && e.code === 'sql' ? 'missing' : 'unknown' }; }
      }));
    },
    // 이용 통계(006). 서버가 5명 미만을 이미 가려서 준다({n,small}). 사람·교회 번호는 오지 않는다. 기간은 'YYYY-MM-DD'(한국 날짜)
    usage: {
      active: a => rpc('admin_usage_active', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null, p_grain: a.grain || 'day' }),
      signups: a => rpc('admin_usage_signups', { p_from: a.from || null, p_to: a.to || null, p_grain: a.grain || 'month' }),
      retention: a => rpc('admin_usage_retention', { p_app: a.app || null, p_months: a.months || 6 }),
      features: a => rpc('admin_usage_features', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      funnel: a => rpc('admin_usage_funnel', { p_app: a.app, p_steps: a.steps, p_days: a.days || 7 }),
      heatmap: a => rpc('admin_usage_heatmap', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      devices: a => rpc('admin_usage_devices', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      crossApp: a => rpc('admin_usage_cross_app', { p_month: a.month || null }),
      dormant: a => rpc('admin_usage_dormant', { p_app: a.app || null }),
      // 행동 지표(037). 서버 SQL 037이 없으면 code:'sql'로 실패한다
      stickiness: a => rpc('admin_usage_stickiness', { p_app: a.app || null, p_months: a.months || 6 }),
      frequency: a => rpc('admin_usage_frequency', { p_app: a.app || null, p_days: a.days || 30 }),
      duration: a => rpc('admin_usage_duration', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      newReturning: a => rpc('admin_usage_new_returning', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null, p_grain: a.grain || 'week' }),
      // 핵심 지표판·오늘 이상 신호(040). 서버 SQL 040이 없으면 code:'sql'로 실패한다
      kpi: a => rpc('admin_usage_kpi', { p_app: a.app || null, p_days: a.days || 7 }),
      alerts: () => rpc('admin_usage_alerts'),
      // 기능과 다시 오기·묶음 비교·출시 표시(040). 묶음 p_by는 device·standalone·ver
      featureReturn: a => rpc('admin_usage_feature_return', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      segments: a => rpc('admin_usage_segments', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null, p_by: a.by || 'device' }),
      releases: a => rpc('admin_usage_releases', { p_app: a.app || null, p_from: a.from || null, p_to: a.to || null }),
      // 연구 탭(041). 코드북·수집 변경 기록·연구용 내보내기. 서버 SQL 041이 없으면 code:'sql'로 실패한다
      codebook: () => rpc('admin_usage_codebook'),
      collectLogAdd: a => rpc('admin_usage_collect_log_add', { p_day: a.day, p_app: a.app || null, p_ev: a.ev || null, p_kind: a.kind, p_note: a.note }),
      research: a => rpc('admin_usage_research', { p_table: a.table, p_app: a.app || null, p_from: a.from || null, p_to: a.to || null, p_grain: a.grain || 'week', p_steps: a.steps || null })
    }
  };
  window.api = api;
})();
