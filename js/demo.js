/* ?demo: 가짜 서버. 화면 확인용이라 이름과 숫자는 모두 지어낸 것이다. 쓰기는 메모리에만 반영한다.
   ?demo  앱 관리자   ?demo=out  로그인 전   ?demo=notadmin  앱 관리자 아님   ?demo=error  첫 호출 실패
   ?demo=empty  신청·의견·신고 없음(교회 목록은 그대로)   ?demo=small  038 이전 서버 모양(공동체가 적어 5명 미만 가림 값이 나옴)
   (이용 통계) ?demo=small 038 이전 서버 모양 확인용(거의 다 가림)  ?demo=empty 기록 없음(가린 값 없음)  ?demo=error 첫 호출 뒤 이용 통계 호출이 계속 실패
   (이용 단계 042) ?demo&no042 교회 카드에 이용 단계 칸이 없는 옛 서버 모양(오늘 화면 줄도 없음)  이용 단계 저장은 메모리에만 반영
   ?demo&db=72 / ?demo&db=95  저장 공간 사용 비율을 바꿔 본다(기본 50)
   (서버 상태 058) ?demo&srv=warn 경고가 모두 걸린 모양  ?demo&no058 함수가 없는 모양  ?demo=error&net 서버가 답하지 않을 때(잠든 서버 안내)
   (이용 통계 040) ?demo&no040 핵심 지표·이상 신호·기능과 다시 오기·묶음 비교·출시 표시 함수가 없는 모양  &floor 오래된 기록이 접힌 모양  &alert=none|off|quiet 이상 신호 없음·기록 꺼짐·조용한 앱
   (이용 통계 041) ?demo&no041 연구 탭(코드북·수집 변경 기록·연구용 내보내기) 함수가 없는 모양. 수집 변경 기록 추가는 메모리에만 반영
   (소식 045·046) ?demo&no045 소식 글 함수가 없는 모양  ?demo&no046 개발 노트·옮기기 전(045만 있는) 서버 모양  ?demo=empty 글이 없는 모양. 글 쓰기·올리기·지우기는 메모리에만 반영
   (계정 051) ?demo&no051 계정 목록·교회 관리자 지정 함수가 없는 모양  ?demo=empty 계정 없음. 지정·해제는 메모리에만 반영
   (공동체 신고 gbs 042) ?demo&nocm 디다코 공동체 신고 함수가 없는 모양(코이데만 보임)
   (공지·문의함 057) ?demo&no057 공지·문의·앱 버전 기준 함수가 없는 모양  ?demo=empty 공지·문의 없음. 쓰기는 메모리에만 반영
   (이름이 나오는 화면을 만들 때 `<b>굵게</b>`처럼 HTML을 넣어 글자로만 보이는지 본다) */
(function () {
  const q = new URLSearchParams(location.search);
  if (!q.has('demo')) return;
  const mode = q.get('demo') || 'in';
  let failed = false;
  // 서버가 돌려줄 오류와 같은 모양({code, message, status})으로 거절한다
  const err = (code, message, status) => Object.assign(new Error(message), { code, message, status });
  // 교회 신청(HTML이 든 이름은 글자로만 보이는지 보려고 일부러 넣었다)
  const applies = mode === 'empty' ? [] : [
    { id: 'a1', status: '대기', at: '11월 19일', region: '가상시 가나구', app: 'koide', uid: 'a4000000-0000-4000-8000-000000000004', name: '<b>은혜</b>교회', denom: '예시교단', pastor: '<i>김예시</i> 목사', contact: '010-0000-0001', size: '30명쯤', site: 'https://example.com/eunhye', reason: '', dup: 1, sameChurch: false, inChurch: false, churchId: null },
    { id: 'a2', status: '대기', at: '11월 18일', region: '가상시 나다구', app: 'didako', uid: 'a5000000-0000-4000-8000-000000000005', name: '샘물교회', denom: '', pastor: '이예시 목사', contact: 'pastor@example.com', size: '', site: 'javascript:alert(1)', reason: '', dup: 0, sameChurch: true, inChurch: false, churchId: null },
    { id: 'a3', status: '대기', at: '11월 17일', region: '', app: 'koide', uid: 'a3000000-0000-4000-8000-000000000003', name: '새벽빛교회', denom: '예시교단', pastor: '박예시 목사', contact: '02-000-0003', size: '10명 안팎', site: '', reason: '', dup: 0, sameChurch: false, inChurch: true, churchId: null },
    { id: 'a4', status: '만듦', at: '11월 10일', region: '가상시', app: 'koide', uid: 'a2000000-0000-4000-8000-000000000002', name: '소망교회', denom: '예시교단', pastor: '최예시 목사', contact: '010-0000-0004', size: '50명', site: '', reason: '', dup: 0, sameChurch: false, inChurch: false, churchId: 'c-demo-4' },
    { id: 'a5', status: '거절', at: '11월 5일', region: '', app: 'koide', uid: 'a6000000-0000-4000-8000-000000000006', name: '시험교회', denom: '', pastor: '정예시', contact: '', size: '', site: '', reason: '신청 정보를 확인할 수 없었어요', dup: 0, sameChurch: false, inChurch: false, churchId: null }
  ];
  const usedCodes = ['KOIDE1', 'SAMPLE'];
  const rank = { '대기': 0, '만듦': 1, '거절': 2 };
  const applyList = () => ({ open: 'on', items: JSON.parse(JSON.stringify(applies.slice().sort((a, b) => rank[a.status] - rank[b.status]))) });
  const bad = m => err('P0001', 'bad: ' + m, 400);
  // 만든 교회의 관리자로 신청한 계정을 정한다. 성공하면 ''(신청 줄도 지운다), 못 하면 이유를 돌려준다(서버 052와 같은 규칙)
  const demoGive = it => {
    const ac = accts.find(x => x.uid === it.uid);
    if (!ac) return '신청한 계정을 찾지 못했어요.';
    if (ac.church && ac.church !== it.churchId) return '이 계정은 다른 교회에 들어가 있어요. 그 교회에서 나온 뒤에 지정해 주세요.';
    if (!ac.church) ac.church = it.churchId;
    ac.roles.push({ app: it.app, admin_id: 'r-demo-' + Date.now(), scope: '전체', church_id: it.churchId });
    applies.splice(applies.indexOf(it), 1);
    return '';
  };
  const find = id => applies.find(a => a.id === id && a.status === '대기') || (() => { throw bad('신청을 찾을 수 없어요.'); })();
  // 교회 목록·스위치·운영 기록(이름은 지어낸 것, HTML이 든 이름은 글자로만 보이는지 보려는 것)
  const dayStr = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const mk = (id, name, kind, status, codes, counts, has_admin, invite_pending, plan, plan_until, plan_note) => ({ id, name, kind, status, plan, plan_until: plan_until || null, plan_note: plan_note || null, created_at: '2026-10-01', codes, counts, invite_pending, has_admin });
  const churches = [
    mk('c1', '<b>사랑</b>교회', '교회', '열림', [{ code: 'LOVE1', status: '열림' }, { code: 'LOVE2', status: '멈춤' }], { members: 12, depts: 2, households: 5, linked: 1, admins: 2 }, true, false, '유료', dayStr(20), '입금 확인 2026-11-20 <b>예시</b>'),
    mk('c2', '멈춘교회', '교회', '멈춤', [{ code: 'STOP1', status: '열림' }], { members: 3, depts: 1, households: 1, linked: 0, admins: 1 }, true, false, '시범'),
    mk('c3', '<i>시험</i> 공간', '테스트', '열림', [{ code: 'TEST1', status: '열림' }], { members: 1, depts: 1, households: 0, linked: 0, admins: 1 }, true, false, '시범'),
    mk('c4', '새싹교회', '교회', '열림', [{ code: 'SPROUT', status: '열림' }], { members: 0, depts: 1, households: 0, linked: 0, admins: 0 }, false, true, '무료', dayStr(-3))
  ];
  const settings = { church_open: 'admins', church_apply: 'on', community_open: 'on', usage_track: 'off', didako_community_open: 'admins' };
  const allowed = { church_open: ['off', 'admins', 'on'], church_apply: ['off', 'admins', 'on'], community_open: ['off', 'admins', 'on'], usage_track: ['on', 'off'], didako_community_open: ['off', 'admins', 'on'] };
  const logs = [{ at: '2026-11-18T09:30:00+09:00', action: 'setting', target: 'church_apply=on' }, { at: '2026-11-17T20:05:00+09:00', action: 'church-create', target: 'c3' },
    { at: '2026-11-16T11:00:00+09:00', action: 'church-plan', target: 'c4=무료' }, { at: '2026-11-15T10:20:00+09:00', action: 'church-state', target: 'c2=멈춤' },
    { at: '2026-11-14T16:45:00+09:00', action: 'invite', target: 'c4' }, { at: '2026-11-12T09:10:00+09:00', action: 'setting', target: 'usage_track=off' }, { at: '2025-12-30T09:00:00+09:00', action: 'church-rename', target: 'c1' }];
  // 운영 기록 쪽 넘기기(056): 지어낸 60여 건. id는 클수록 새것, who는 한 운영자의 이메일 전체('' 이면 알 수 없음). ?demo=empty는 기록 없음
  const WHO = ['admin1@example.com', 'admin2@example.com', ''];
  const pageLogs = mode === 'empty' ? [] : (() => {
    const acts = [['setting', 'church_apply=on'], ['church-create', 'c3'], ['church-plan', 'c4=무료'], ['church-state', 'c2=멈춤'], ['invite', 'c4'], ['code-add', 'c1'], ['code-stop', 'c1'], ['church-rename', 'c1'],
      ['news-save', ''], ['report_done', 'c1'], ['member_remove', 'c1'], ['admin_set', 'koide:c1'], ['account_suspend', 'days=7,reason=report'], ['account_unsuspend', ''], ['usage-collect-log', 'note='],
      ['account_delete', 'provider=kakao'], ['app_admin_add', ''], ['news-delete', ''], ['apply-delete', 'status=거절'], ['setting', 'usage_track=off'], ['church-delete', 'kind=테스트'], ['admin_unset', 'didako:c2']];
    return Array.from({ length: 63 }, (_, i) => { const a = acts[(i * 7) % acts.length]; return { id: 63 - i, at: new Date(Date.now() - (i * 11 + 3) * 36e5 * (1 + i / 9)).toISOString(), action: a[0], target: a[1], who: WHO[i % 3] }; });
  })();
  const putLog = (action, target) => {
    logs.unshift({ at: new Date().toISOString(), action, target });
    pageLogs.unshift({ id: (pageLogs[0] ? pageLogs[0].id : 0) + 1, at: new Date().toISOString(), action, target, who: 'admin1@example.com' });
  };
  // 계정 잠시 막기(056). 지어낸 계정 하나(kihoon)는 처음부터 막혀 있다
  const SUSP_REASONS = ['report', 'abuse', 'spam', 'other'];
  const suspended = mode === 'empty' ? {} : { 'a3000000-0000-4000-8000-000000000003': { until: new Date(Date.now() + 5 * 864e5).toISOString(), reason: 'abuse', at: new Date(Date.now() - 2 * 864e5).toISOString() } };
  // 운영자 2단계 로그인(056): ?demo=mfa 처음 등록하는 화면, ?demo=mfacode 번호만 넣는 화면. 번호는 123456만 맞는다
  let mfaNeed = mode === 'mfa' ? 'enroll' : mode === 'mfacode' ? 'verify' : 'none';
  churches.forEach(c => c.codes.forEach(x => usedCodes.push(x.code)));
  const normCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
  const cList = () => ({ items: JSON.parse(JSON.stringify(churches)).map(c => { if (q.has('no042')) { delete c.plan; delete c.plan_until; delete c.plan_note; } return c; }) });
  const planEnd = (a, b) => churches.filter(c => c.plan_until && c.plan_until >= dayStr(a) && c.plan_until <= dayStr(b)).length;
  const sList = () => ({ items: Object.keys(settings).map(key => ({ key, value: settings[key], allowed: allowed[key] })) });
  const church = id => churches.find(c => c.id === id) || (() => { throw bad('교회를 찾지 못했어요.'); })();
  const addChurch = (name, kind, code) => {
    const c = mk('c-demo-' + (churches.length + 1), name, kind, '열림', [{ code, status: '열림' }], { members: 0, depts: 1, households: 0, linked: 0, admins: 0 }, false, false, '시범');
    churches.push(c); return c;
  };
  // 계정(051·053). 이메일 전체(지어낸 example.com 주소)와 로그인 방법 전부·이메일 확인. 이름·닉네임은 오지 않는다. 교회 id는 위 교회 목록과 같다.
  // 데모의 내 계정은 a1(운영자). ?demo=many는 계정을 70개로 늘려 쪽 넘기기를 본다
  const dayAgo = n => new Date(Date.now() - n * 864e5).toISOString();
  // 나쁜 말 목록과 기능 켜고 끄기(059). 데모 낱말은 지어낸 순한 말이다(실제 목록은 서버에만 있다)
  const words = mode === 'empty' ? [] : [
    { pattern: '멍청이|멍청아', note: '시험용 묶음(데모)', base: true, added_at: null },
    { pattern: '나쁜놈|나쁜 놈', note: '시험용 묶음 둘(데모)', base: true, added_at: null },
    { pattern: '바보탱이', note: '데모로 더한 낱말', base: false, added_at: dayAgo(2) }
  ];
  const wordsGone = mode === 'empty' ? [] : [{ pattern: '못난이', note: '뺀 묶음(데모)', removed_at: dayAgo(1) }];
  const escRe = w => w.replace(/[.^$|()[\]{}*+?\\]/g, '\\$&');
  const unRe = p => p.replace(/\\(.)/g, '$1');
  const wList = () => clone({ items: words.slice().sort((a, b) => (b.added_at || '').localeCompare(a.added_at || '') || a.pattern.localeCompare(b.pattern)).map(w => Object.assign({}, w, { word: w.base ? null : unRe(w.pattern) })), removed: wordsGone });
  const FEAT = ['sync', 'support', 'survey', 'feedback', 'accounts'];
  const featOff = mode === 'empty' ? {} : { 'didako:survey': dayAgo(0) };
  const fList = () => ({ items: ['koide', 'didako'].flatMap(app => FEAT.map(key => ({ app, key, off: !!featOff[app + ':' + key], off_at: featOff[app + ':' + key] || null }))) });
  const am = (uid, email, providers, created, seen, apps, sync, churchId, cm, appAdmin, roles, conf) => ({ uid, email, provider: providers[0], providers, email_confirmed: conf !== false,
    created_at: created, last_sign_in_at: seen, last_seen: seen, apps, sync, church: churchId, community: cm, app_admin: !!appAdmin, roles: roles || [] });
  const accts = mode === 'empty' ? [] : [
    am('a1000000-0000-4000-8000-000000000001', 'hope.admin@example.com', ['kakao'], dayAgo(120), dayAgo(0), ['koide', 'didako'], { koide: true, didako: true }, 'c1', { koide: 1, didako: 1 }, true, [{ app: 'koide', admin_id: 'r1', scope: '전체', church_id: 'c1' }, { app: 'didako', admin_id: 'r2', scope: '전체', church_id: 'c1' }]),
    am('a2000000-0000-4000-8000-000000000002', 'minji.kim@example.com', ['google', 'apple'], dayAgo(40), dayAgo(1), ['didako'], { koide: false, didako: true }, 'c1', { koide: 0, didako: 1 }, false, []),
    am('a3000000-0000-4000-8000-000000000003', 'kihoon.lee@example.com', ['google'], dayAgo(20), dayAgo(9), ['koide'], { koide: true, didako: false }, 'c2', { koide: 1, didako: 0 }, false, [{ app: 'koide', admin_id: 'r3', scope: '부서', church_id: 'c2' }]),
    am('a4000000-0000-4000-8000-000000000004', 'sora.park@example.com', ['kakao'], dayAgo(6), dayAgo(3), ['koide', 'didako'], { koide: false, didako: false }, null, { koide: 0, didako: 0 }, false, [], false),
    am('a5000000-0000-4000-8000-000000000005', 'jaehyun.choi.long.address.for.layout@example.com', ['apple'], dayAgo(2), null, [], { koide: false, didako: false }, null, { koide: 0, didako: 0 }, false, []),
    am('a6000000-0000-4000-8000-000000000006', '<b>tag</b>@example.com', ['email'], dayAgo(1), dayAgo(0), ['koide'], { koide: false, didako: false }, null, { koide: 0, didako: 0 }, false, []),
    am('a7000000-0000-4000-8000-000000000007', '', ['kakao'], dayAgo(0.5), null, [], { koide: false, didako: false }, null, { koide: 0, didako: 0 }, false, [], false)
  ].concat(mode === 'many' ? Array.from({ length: 63 }, (_, i) => am('b' + String(i).padStart(7, '0') + '-0000-4000-8000-000000000000', 'member' + (i + 1) + '@example.com',
    [['kakao', 'google', 'apple', 'email'][i % 4]], dayAgo(3 + i * 2), i % 3 ? dayAgo(i % 40) : null, i % 2 ? ['koide'] : ['didako'], { koide: false, didako: i % 5 === 0 },
    i % 4 ? null : 'c1', { koide: 0, didako: i % 6 ? 0 : 1 }, false, [])) : []);
  const ME = 'a1000000-0000-4000-8000-000000000001';
  const acctOut = a => {
    const o = JSON.parse(JSON.stringify(a));
    const c = churches.find(x => x.id === a.church);
    o.church = c ? { id: c.id, name: c.name, status: c.status } : null;
    const ap = applies.find(x => x.uid === a.uid && (x.status === '대기' || x.status === '만듦'));
    o.apply = ap ? { status: ap.status, name: ap.name, app: ap.app, church_id: ap.churchId, at: ap.at } : null;
    o.roles.forEach(r => { const rc = churches.find(x => x.id === r.church_id); r.church_name = rc ? rc.name : ''; });
    return o;
  };
  const acctSummary = () => {
    const days = n => accts.filter(a => a.last_seen && new Date(a.last_seen) >= new Date(Date.now() - n * 864e5)).length;
    const appN = (k, n) => accts.filter(a => a.apps.includes(k) && (!n || (a.last_seen && new Date(a.last_seen) >= new Date(Date.now() - n * 864e5)))).length;
    const prov = {}; accts.forEach(a => { prov[a.provider] = (prov[a.provider] || 0) + 1; });
    const adm = k => accts.filter(a => a.roles.some(r => r.app === k)).length;
    return { total: accts.length, new_7: accts.filter(a => new Date(a.created_at) >= new Date(Date.now() - 7 * 864e5)).length, new_30: accts.filter(a => new Date(a.created_at) >= new Date(Date.now() - 30 * 864e5)).length,
      active_7: days(7), active_30: days(30),
      apps: { koide: { ever: appN('koide'), active_7: appN('koide', 7), active_30: appN('koide', 30) }, didako: { ever: appN('didako'), active_7: appN('didako', 7), active_30: appN('didako', 30) } },
      both_apps: accts.filter(a => a.apps.length === 2).length, providers: prov, in_church: accts.filter(a => a.church).length,
      church_admins: { koide: adm('koide'), didako: adm('didako') }, app_admins: accts.filter(a => a.app_admin).length,
      sync: { koide: accts.filter(a => a.sync.koide).length, didako: accts.filter(a => a.sync.didako).length },
      community: { koide: accts.filter(a => a.community.koide).length, didako: accts.filter(a => a.community.didako).length } };
  };
  // 의견함(HTML이 든 글은 글자로만 보이는지 보려는 것)
  const fbAll = mode === 'empty' ? [] : [
    { id: 5, app: 'koide', at: '2026-11-19T08:10:00+09:00', kind: '불편해요', text: '글씨가 <b>너무 작아서</b> 읽기 힘들어요.\n두 번째 줄도 줄바꿈이 보여야 해요.', named: true, nick: '<i>예시</i>님', ver: 'v2026-11-18', width: 360, read: false },
    { id: 4, app: 'dokima', at: '2026-11-18T21:40:00+09:00', kind: '이랬으면', text: '이야기를 소리로도 듣고 싶어요.', named: false, nick: '', ver: 'v2026-11-18', width: 390, read: false },
    { id: 6, app: 'telio', at: '2026-11-18T20:10:00+09:00', kind: '이랬으면', text: '목표를 분기마다 다시 보고 싶어요.', named: false, nick: '', ver: 'v2026-11-18', width: 390, read: false },
    { id: 3, at: '2026-11-17T12:00:00+09:00', kind: '고마워요', text: '매일 잘 쓰고 있어요. 고맙습니다.', named: false, nick: '', ver: 'v2026-11-10', width: 1280, read: true },
    { id: 2, at: '2026-11-15T09:00:00+09:00', kind: '불편해요', text: '알림이 늦게 와요.', named: true, nick: '시험', ver: 'v2026-11-10', width: 412, read: true },
    { id: 1, at: '2026-11-12T17:30:00+09:00', kind: '이랬으면', text: '다른 사람 기도제목을 한눈에 보고 싶어요.', named: false, nick: '', ver: 'v2026-11-01', width: 375, read: true }
  ];
  const fbUnread = () => fbAll.filter(f => !f.read).length;
  // 디다코 응원 글(HTML이 든 글은 글자로만 보이는지 보려는 것). ?demo&no037은 서버 SQL 037이 없는 모양
  const cheerAll = mode === 'empty' ? [] : Array.from({ length: 63 }, (_, i) => ({ id: 63 - i, at: new Date(Date.now() - i * 5 * 36e5).toISOString(), ver: 'v2026-12-01',
    text: i === 0 ? '응원합니다.\n<b>디다코</b> 덕분에 말씀 읽는 시간이 생겼어요.' : i === 1 ? '매달 조금씩 보태고 싶어요. 고맙습니다.' : '응원 글 예시 ' + (63 - i) }));
  // 소식 글(045). 쓰기는 메모리에만 반영한다. ?demo&no045는 서버 SQL 045가 없는 모양, ?demo=empty는 글이 없는 모양
  let newsSeq = 6;
  const no046 = q.has('no046');
  const newsAll = mode === 'empty' ? [] : [
    { id: 4, slug: 'post-4', kind: '공지', app: '', title: '<b>예시</b> 가을 업데이트 안내', tag: '업데이트', summary: '', body: '가을 업데이트 소식이에요. **굵게** 쓴 글과 [링크](https://example.com)도 보여요.\n\n### 바뀐 점\n- 하나\n- 둘\n\n> 인용도 보여요.', date: dayStr(-2), status: '올림', source: [], images: [], ord: 0 },
    { id: 3, slug: 'post-3', kind: '공지', app: '', title: '다음 달에 열리는 모임', tag: '안내', summary: '직접 쓴 한 줄 요약', body: '모임 안내 본문이에요.', date: dayStr(20), status: '올림', source: [], images: [], ord: 0 },
    { id: 2, slug: 'post-2', kind: '공지', app: '', title: '쓰다 만 글', tag: '', summary: '', body: '아직 쓰는 중이에요.', date: dayStr(-10), status: '임시', source: [], images: [], ord: 0 },
    { id: 6, slug: 'note-demo-3', kind: '개발 노트', app: '디다코', title: '예시 개발 노트: 질문을 남기는 앱', tag: '', summary: '', body: '질문을 적고 오래 품었다가 발견과 만나는 곳이에요. 둘째 줄도 있어요.', date: dayStr(-30), status: '올림', source: [], images: [], ord: 3 },
    { id: 5, slug: 'note-demo-2', kind: '개발 노트', app: '코이데', title: '예시 개발 노트: 서랍을 덜어 낸 날', tag: '', summary: '기도 노트에서 서랍을 없앤 까닭이에요.', body: '본문이에요.', date: dayStr(-30), status: '올림', source: [], images: [], ord: 2 },
    { id: 1, slug: 'note-demo-1', kind: '개발 노트', app: '코이데', title: '예시 개발 노트: 숫자를 보여 주지 않는 이유', tag: '', summary: '노트는 날짜 없이 앱 이름과 참고 자료를 가져요.', body: '본문이에요.', date: dayStr(-30), status: '올림', source: ['코이데 설계서 제1장', '개발 기록 PR #23'], images: [['/screens/koide/phone-1.jpg', '예시 화면']], ord: 1 }
  ];
  const newsOut = () => Object.assign(no046 ? {} : { v: 2 }, { items: newsAll.slice().sort((a, b) => ((a.kind === '개발 노트') - (b.kind === '개발 노트')) || (a.kind === '공지' ? (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id) : (a.ord - b.ord) || b.id - a.id)).map(p => Object.assign({}, p, { live: p.status === '올림' && p.date <= dayStr(0), created_at: p.date, updated_at: p.date }, no046 ? { kind: undefined, app: undefined, source: undefined, images: undefined, slug: undefined } : {})) });
  // 공동체 점검(신고 글에도 HTML을 넣었다)
  const hAgo = h => new Date(Date.now() - h * 36e5).toISOString();
  const comms = {
    g1: { id: 'g1', app: 'koide', name: '<b>아침</b> 기도 모임', status: '열림', created_at: '2026-10-02', endsOn: '2026-12-02', n: 8, reports: [{ id: 3, at: hAgo(3), reason: '괴롭히거나 불편해요', note: '<b>굵게</b> 적힌 신고 글이에요.\n둘째 줄', status: '새로', member: '<i>나눔이</i>', target: 'm2' }, { id: 2, at: hAgo(26), reason: '기도제목이 맞지 않아요', note: '', status: '새로', member: null, target: null }, { id: 1, at: '2026-11-10T09:00:00+09:00', reason: '그 밖', note: '', status: '처리함', member: null, target: null }] },
    g2: { id: 'g2', app: 'koide', name: '예시 공동체', status: '끝맺음', created_at: '2026-09-20', endsOn: '2026-11-25', n: 5, reports: [{ id: 4, at: hAgo(9), reason: '그 밖', note: '', status: '새로', member: null, target: null }] },
    g3: { id: 'g3', app: 'koide', name: '조용한 방', status: '열림', created_at: '2026-11-01', endsOn: '2026-12-31', n: 3, reports: [] }
  };
  // 디다코 공동체(gbs 042). ?demo&nocm 이면 디다코 공동체 함수가 서버에 아직 없는 모양
  const dcomms = {
    d1: { id: 'd1', app: 'didako', name: '수요 성경공부', status: '열림', created_at: '2026-11-03', endsOn: '2027-01-31', n: 6, reports: [{ id: 8, at: hAgo(21), reason: '괴롭히거나 불편해요', note: '', status: '새로', member: '소리', target: 'dm3' }] }
  };
  // 목록(062)에만 쓰는 칸: 모임장 이메일, 기다리는 사람, 기간. 목록만 채우는 공동체도 몇 곳 더 둔다(쪽 넘기기는 ?demo&cmmany)
  Object.assign(comms.g1, { lead: 'leader.morning@example.com', wait: 2, months: 3 });
  Object.assign(comms.g2, { lead: 'example.lead@example.com', wait: 0, months: 1 });
  Object.assign(comms.g3, { lead: null, wait: 1, months: 6 });
  Object.assign(dcomms.d1, { lead: 'wed.study@example.com', wait: 0, months: 3 });
  comms.g4 = { id: 'g4', app: 'koide', name: '닫힌 예시방', status: '닫음', created_at: '2026-08-11', endsOn: '2026-11-11', n: 0, reports: [], lead: null, wait: 0, months: 3, closed_at: '2026-12-01T10:00:00+09:00', closed_by: '관리자' };
  dcomms.d2 = { id: 'd2', app: 'didako', name: '청년부 로마서 반', status: '열림', created_at: '2026-12-08', endsOn: dayAfterDemo(9), n: 4, reports: [], lead: 'romans.youth@example.com', wait: 1, months: 1 };
  dcomms.d3 = { id: 'd3', app: 'didako', name: '새가족 성경 첫걸음', status: '끝맺음', created_at: '2026-09-01', endsOn: '2026-12-01', n: 7, reports: [], lead: 'first.step@example.com', wait: 0, months: 3 };
  if (q.has('cmmany')) for (let i = 1; i <= 64; i++) comms['x' + i] = { id: 'x' + i, app: 'koide', name: '예시 공동체 ' + i, status: '열림', created_at: '2026-0' + (1 + i % 9) + '-1' + (i % 10), endsOn: '2027-03-01', n: 2 + i % 7, reports: [], lead: 'ex' + i + '@example.com', wait: 0, months: 6 };
  function dayAfterDemo(n) { return new Date(Date.now() + 9 * 36e5 + n * 864e5).toISOString().slice(0, 10); }
  const commList = a => {
    const all = Object.values(comms).concat(Object.values(dcomms)).map(c => ({ app: c.app, id: c.id, name: c.name, status: c.status, months: c.months || null, ends_on: c.endsOn || null,
      created_at: c.created_at, closed_at: c.closed_at || null, closed_by: c.closed_by || null, members: c.n, waiting: c.wait || 0, leader_email: c.lead || null,
      reports: c.reports.length, reports_new: c.reports.filter(r => r.status === '새로').length }));
    const qq = String(a.p_q || '').trim().toLowerCase();
    const f = (mode === 'empty' ? [] : all).filter(c => (!a.p_app || c.app === a.p_app) && (!a.p_status || c.status === a.p_status)
      && (!qq || c.name.toLowerCase().includes(qq) || String(c.leader_email || '').toLowerCase().includes(qq)))
      .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
    const lim = Number(a.p_limit) || 50, off = Number(a.p_offset) || 0;
    const sum = app => { const xs = (mode === 'empty' ? [] : all).filter(c => c.app === app); const today = dayAfterDemo(0), d14 = dayAfterDemo(14);
      return { open: xs.filter(c => c.status === '열림').length, ended: xs.filter(c => c.status === '끝맺음').length, closed: xs.filter(c => c.status === '닫음').length,
        members_open: xs.filter(c => c.status === '열림').reduce((n, c) => n + c.members, 0), new_30d: xs.filter(c => c.created_at >= dayAfterDemo(-30)).length,
        ending_14d: xs.filter(c => c.status === '열림' && c.ends_on && c.ends_on >= today && c.ends_on <= d14).length }; };
    return { items: f.slice(off, off + lim), total: f.length, limit: lim, offset: off, summary: { koide: sum('koide'), didako: sum('didako') } };
  };
  // 도키마의 공동체와 교회(dokima 004). ?demo&nodk 이면 함수가 서버에 아직 없는 모양
  const dks = mode === 'empty' ? [] : [
    { id: 'k1', kind: '교회', name: '샘물교회', status: '열림', ends_on: null, created_at: hAgo(30), depts: 3, members: 41, waiting: 2, leader_email: 'study.demo@example.com', reports: [{ id: 2, at: hAgo(5), reason: '이름이나 글이 맞지 않아요', note: '<b>부서</b> 이름이 이상해요.', status: '새로', where: '청년부' }] },
    { id: 'k2', kind: '공동체', name: '청년 성경공부', status: '열림', ends_on: dayStr(60), created_at: hAgo(80), depts: 0, members: 7, waiting: 0, leader_email: 'leader.demo@example.com', reports: [] },
    { id: 'k3', kind: '공동체', name: '<i>새벽</i> 모임', status: '닫음', ends_on: null, created_at: hAgo(200), depts: 0, members: 3, waiting: 0, leader_email: 'dawn.demo@example.com', reports: [{ id: 1, at: hAgo(190), reason: '그 밖', note: '', status: '처리함', where: '<i>새벽</i> 모임' }] }];
  // 텔리오의 공동체와 교회(prokope 002). ?demo&notl 이면 함수가 서버에 아직 없는 모양
  const tls = mode === 'empty' ? [] : [
    { id: 't1', kind: '교회', name: '샘물교회', status: '열림', created_at: hAgo(20), depts: 4, members: 52, waiting: 3, leader_email: 'telio.demo@example.com', reports: [{ id: 1, at: hAgo(3), reason: '그 밖', note: '보낸 목표가 모임과 맞지 않아요.', status: '새로', where: '청년부' }] },
    { id: 't2', kind: '공동체', name: '목요 아침 모임', status: '열림', created_at: hAgo(60), depts: 0, members: 12, waiting: 1, leader_email: 'morning.demo@example.com', reports: [] }];
  const tokens = { 'demo-token': 'g1' };
  const reportItems = (store, hide) => hide ? [] : Object.values(store).map(c => {
    const nw = c.reports.filter(r => r.status === '새로');
    return nw.length && c.status !== '닫음' ? { community_id: c.id, name: c.name, status: c.status, new_count: nw.length, total_count: c.reports.length,
      last_at: nw[0].at, first_at: nw.map(r => r.at).sort()[0], member_new: nw.filter(r => r.member).length,
      reasons: nw.reduce((m, r) => { m[r.reason] = (m[r.reason] || 0) + 1; return m; }, {}) } : null;
  }).filter(Boolean);
  const commReports = () => ({ items: mode === 'empty' ? [] : reportItems(comms) });
  const dReports = () => ({ items: mode === 'empty' ? [] : reportItems(dcomms) });
  const health = () => mode === 'small'
    ? { by_status: { '열림': { n: null, small: true }, '끝맺음': { n: null, small: true }, '닫음': { n: null, small: true } }, avg_members_open: { v: null, small: true }, ending_14d: { n: null, small: true } }
    : { by_status: { '열림': { n: 12, small: false }, '끝맺음': { n: 6, small: false }, '닫음': { n: 2, small: false } }, avg_members_open: { v: 6.4, small: false }, ending_14d: { n: 5, small: false } };
  const dbPct = Math.min(100, Math.max(0, Number(q.get('db')) || 50));
  const dbSize = () => ({
    bytes: Math.round(524288000 * dbPct / 100), limit_bytes: 524288000, percent: dbPct, usage_events: mode === 'empty' ? 0 : 18342, oldest_event: mode === 'empty' ? null : '2026-04-21T03:00:00+09:00',
    top_tables: [['usage_event', 61865984, 18342], ['church_item', 20971520, 9120], ['church_member', 4194304, 1210], ['church_household', 2097152, 640], ['auth_user', 1048576, 480], ['admin_log', 524288, 120], ['church_dept', 262144, 60], ['church_code', 131072, 30], ['church_link', 65536, 12], ['koide_setting', 32768, 6]].map(t => ({ table: t[0], bytes: t[1], rows: t[2] }))
  });
  // 서버 상태(058). ?demo&srv=warn 한도·잠듦·자동 작업 실패·밀린 알림이 모두 걸린 모양  ?demo=empty 막 만든 서버 모양  ?demo&no058 함수가 없는 모양
  //   (오류 화면의 '서버가 잠들었을 수 있어요' 안내는 ?demo=error&net)
  const srvStatus = () => {
    const warn = q.get('srv') === 'warn', fresh = mode === 'empty';
    return {
      checked_at: new Date().toISOString(),
      db: { bytes: dbSize().bytes, limit: 524288000 },
      files: { ok: true, bytes: warn ? 966367641 : fresh ? 0 : 52428800, count: fresh ? 0 : 340, limit: 1073741824 },
      users: { total: fresh ? 0 : accts.length + 470, active30: warn ? 36500 : fresh ? 0 : 212, limit: 50000 },
      activity: { last_use: fresh ? null : dayAgo(warn ? 6 : 0), last_sign_in: fresh ? null : dayAgo(warn ? 6 : 0), pause_days: 7 },
      connections: { now: warn ? 52 : 9, max: 60 },
      cron: fresh ? { ok: false } : { ok: true,
        jobs: [{ name: 'church_tidy', schedule: '30 17 * * *', active: true, last_at: dayAgo(warn ? 1 : 0), last_status: warn ? 'failed' : 'succeeded', fails7: warn ? 3 : 0 },
               { name: 'usage_cleanup', schedule: '10 18 1 * *', active: !warn, last_at: dayAgo(12), last_status: 'succeeded', fails7: 0 }],
        last_fail: warn ? { name: 'church_tidy', at: dayAgo(1), msg: 'ERROR: canceling statement due to statement timeout <b>굵게</b>' } : null },
      errors: { ok: true, koide: warn ? 48 : fresh ? 0 : 3, didako: warn ? 12 : fresh ? 0 : 1, koide_before: warn ? 9 : fresh ? 0 : 4, didako_before: warn ? 2 : 0, last_at: fresh ? null : dayAgo(1) },
      push: { ok: true, pending: warn ? 7 : 0, oldest_at: warn ? dayAgo(0.1) : null }
    };
  };
  // 백업 표(058). 화면 확인용으로 지어낸 줄 몇 개만 둔다(한 쪽 2줄이라 쪽 넘기기도 본다)
  const bkTables = () => ({
    accounts: accts.map(x => ({ id: x.uid, email: x.email, created_at: x.created_at, last_sign_in_at: x.last_sign_in_at, raw_app_meta_data: { provider: x.provider, providers: x.providers } })),
    app_admin: accts.filter(x => x.app_admin).map(x => ({ user_id: x.uid, added_at: x.created_at })),
    church: churches.map(c => ({ id: c.id, name: c.name, kind: c.kind, status: c.status, plan: c.plan, created_at: c.created_at })),
    feedback: fbAll.map(f => clone(f)),
    news_post: newsAll.map(n => clone(n)),
    koide_setting: Object.keys(settings).map(k => ({ key: k, value: settings[k] }))
  });
  const today = () => ({
    apply: { pending: applies.filter(a => a.status === '대기').length, made: applies.filter(a => a.status === '만듦').length },
    feedback_unread: fbUnread(),
    reports_new: commReports().items.reduce((n, i) => n + i.new_count, 0),   // 디다코 숫자는 사이트가 didako_admin_cm_reports로 따로 더한다
    churches: { total: churches.length, test: churches.filter(c => c.kind === '테스트').length, stopped: churches.filter(c => c.status === '멈춤').length, no_admin: churches.filter(c => !c.has_admin).length },
    ...(q.has('no042') ? {} : { plan_ending: planEnd(0, 30), plan_ended: churches.filter(c => c.plan_until && c.plan_until < dayStr(0)).length }),
    db: { bytes: dbSize().bytes, limit_bytes: 524288000, percent: dbPct },
    switches: Object.assign({}, settings)
  });
  // 이용 통계(모두 지어낸 값). 038부터 서버는 가리지 않는다(small:false). ?demo=small만 옛 서버처럼 {n:null, small:true}를 준다.
  // ?demo&no037  행동 지표(037) 함수가 서버에 아직 없는 모양
  // ?demo 값 있음(가림 없음)  ?demo=small 038 이전 서버 모양(거의 다 가림)  ?demo=empty 기록 없음(가림 없음)  ?demo=error 이용 통계 호출이 계속 실패(첫 호출 뒤)
  const hh = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return ((x >>> 0) % 1000) / 1000; };
  const vis = k => mode === 'empty' ? false : mode === 'small' ? hh(k) < 0.12 : true;
  const sm = mode === 'small';
  const N = (n, k) => mode === 'empty' ? { n: null, small: false } : !sm ? { n: Math.round(n), small: false } : vis(k) && n >= 5 ? { n: Math.round(n), small: false } : { n: null, small: true };
  const Rr = (r, k, base) => mode === 'empty' ? { r: null, small: false } : !sm ? { r: Math.round(r * 1e4) / 1e4, small: false } : vis(k) && (base === undefined || base >= 5) ? { r: Math.round(r * 1e4) / 1e4, small: false } : { r: null, small: true };
  const d2s = d => d.toISOString().slice(0, 10);
  const periods = (from, to, grain) => {
    const out = []; const d = new Date((from || '2026-10-21') + 'T00:00:00Z'), end = new Date((to || '2026-11-19') + 'T00:00:00Z');
    if (grain === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    if (grain === 'month') d.setUTCDate(1);
    while (d <= end && out.length < 400) {
      out.push(d2s(d));
      if (grain === 'day') d.setUTCDate(d.getUTCDate() + 1); else if (grain === 'week') d.setUTCDate(d.getUTCDate() + 7); else d.setUTCMonth(d.getUTCMonth() + 1);
    }
    return out;
  };
  const GR = { day: 1, week: 2.4, month: 5 };
  const EV = [
    ['koide', 'note.open', '노트 열기', 'screen'], ['koide', 'note.item-add', '기도제목 추가', 'action'], ['koide', 'note.pray-start', '기도하기 시작', 'action'],
    ['koide', 'note.prayed', '기도했어요 누름(노트)', 'action'], ['koide', 'note.pray-done', '기도하기 마침', 'action'], ['koide', 'note.share', '나누기 열기', 'action'], ['koide', 'note.settings', '설정 열기', 'screen'], ['koide', 'note.error-save', '저장 오류', 'error'],
    ['koide', 'church.open', '교회 열기', 'screen'], ['koide', 'church.step-login', '교회 로그인 단계', 'screen'], ['koide', 'church.step-consent', '교회 동의 단계', 'screen'], ['koide', 'church.step-app', '교회 앱 안내 단계', 'screen'],
    ['koide', 'church.item-save', '교회 기도제목 저장', 'action'], ['koide', 'church.prayed', '기도했어요 누름(교회)', 'action'], ['koide', 'church.pray-start', '교회 기도하기 시작', 'action'], ['koide', 'church.pray-done', '교회 기도하기 마침', 'action'], ['koide', 'church.meet-done', '모임 모드 마침', 'action'], ['koide', 'church.error-sync', '교회 동기화 오류', 'error'],
    ['koide', 'community.list', '공동체 목록', 'screen'], ['koide', 'community.prayed', '기도했어요 누름(공동체)', 'action'], ['koide', 'community.pray-done', '공동체 기도하기 마침', 'action'], ['koide', 'community.create', '공동체 만들기', 'action'], ['koide', 'community.invite-create', '초대 만들기', 'action'], ['koide', 'community.first-topic', '첫 기도제목 올리기', 'action'], ['koide', 'community.error-join', '공동체 들어가기 오류', 'error'],
    ['didako', 'note.open', '노트 열기', 'screen'], ['didako', 'note.answer', '오늘의 질문에 대답', 'action'], ['didako', 'note.walk-done', '질문으로 묵상하기 마침', 'action'], ['didako', 'note.keep', '남기기', 'action'],
    ['didako', 'cm.first-before', '이번 주의 질문 펴 보기(전)', 'action'], ['didako', 'cm.first-after', '이번 주의 질문 펴 보기(후)', 'action'], ['didako', 'cm.quiz-done', '오늘의 말씀 퀴즈 풀기', 'action'], ['didako', 'cm.share-done', '나눔하기 마침', 'action'],
    ['didako', 'church.first-before', '교회 이번 주의 질문 펴 보기(전)', 'action'], ['didako', 'church.first-after', '교회 이번 주의 질문 펴 보기(후)', 'action'], ['didako', 'church.quiz-done', '교회 말씀 퀴즈 풀기', 'action'], ['didako', 'church.share-done', '교회 나눔하기 마침', 'action'], ['didako', 'cm.open', '공동체 열기', 'screen'], ['didako', 'cm.keep-sentence', '오늘 남길 한 문장', 'action'], ['didako', 'cm.reflect', '돌아보기 남기기', 'action'],
    ['didako', 'church.open', '교회 열기', 'screen'], ['didako', 'church.keep-sentence', '교회 오늘 남길 한 문장', 'action'], ['didako', 'church.reflect', '교회 돌아보기 남기기', 'action'],
    ['didako', 'didako.open', '디다코 열기', 'screen'], ['didako', 'didako.item-add', '기록 추가', 'action'], ['didako', 'didako.error-load', '불러오기 오류', 'error'],
    ['dokima', 'note.open', '노트 열기', 'action'], ['dokima', 'note.diag-done', '실력 진단 마치기', 'action'], ['dokima', 'note.story-done', '오늘의 이야기 마치기', 'action'], ['dokima', 'note.solve-done', '문항 더 풀기 마치기', 'action']
  ];
  // ---- 연구 탭(041). ?demo&no041 이면 함수가 없는 모양. 로그 추가는 메모리에만 반영한다 ----
  const TRIG = { 'note.open': '노트 화면이 열릴 때', 'note.pray-done': '기도하기 끝 화면에서 마침을 누를 때', 'church.open': '교회 화면이 열릴 때', 'cm.keep-sentence': '오늘 남길 한 문장을 저장할 때' };
  const CORE = { 'koide:note.prayed': ['note', 'pray'], 'koide:note.pray-done': ['note', 'finish'], 'koide:community.prayed': ['community', 'pray'], 'koide:community.pray-done': ['community', 'finish'], 'koide:church.prayed': ['church', 'pray'], 'koide:church.pray-done': ['church', 'finish'],
    'didako:note.answer': ['note', 'answer'], 'didako:note.walk-done': ['note', 'meditate'], 'didako:note.keep': ['note', 'keep'],
    'didako:cm.first-before': ['community', 'meditate'], 'didako:cm.first-after': ['community', 'meditate'], 'didako:cm.quiz-done': ['community', 'quiz'], 'didako:cm.share-done': ['community', 'share'],
    'didako:church.first-before': ['church', 'meditate'], 'didako:church.first-after': ['church', 'meditate'], 'didako:church.quiz-done': ['church', 'quiz'], 'didako:church.share-done': ['church', 'share'] };
  const rcol = (key, label, type, def, desc) => ({ key, label, type, def: def || null, desc: desc || null });
  const eLabel = ev => (EV.find(e => e[1] === ev) || [0, ev, ev])[2];
  const collectLog = [
    { id: 3, day: '2026-11-12', app: 'koide', ev: 'church.item-save', kind: 'start', note: '교회 기도제목 저장 사건을 보내기 시작했다(데모 예시).' },
    { id: 2, day: '2026-11-05', app: 'didako', ev: null, kind: 'sender', note: '디다코 노트가 열 때마다 한 번씩만 보내도록 바뀌었다(데모 예시).' },
    { id: 1, day: '2026-10-21', app: null, ev: null, kind: 'note', note: '이용 통계 기록을 처음 켰다(데모 예시).' }
  ];
  const codebookDemo = () => ({
    version: 'm1',
    events: EV.map(e => {
      const k = e[0] + ':' + e[1], c = CORE[k], h = hh('cb' + k), none = mode === 'empty' || h < .06;
      const mon = !none && h > .85;
      return { app: e[0], ev: e[1], kind: e[3], label: e[2], n_unit: e[1] === 'didako.open' ? 'sec' : null, core: c ? { area: c[0], role: c[1] } : null, trigger_note: TRIG[e[1]] || null,
        first_seen: none ? null : mon ? '2026-05-01' : '2026-0' + (6 + Math.floor(h * 4)) + '-' + String(1 + Math.floor(h * 27)).padStart(2, '0'), first_precision: none ? null : mon ? 'month' : 'day',
        last_seen: none ? null : '2026-11-19', last_precision: none ? null : 'day', seen_days: { n: none ? 0 : Math.round(20 + 150 * h) } };
    }),
    core: Object.keys(CORE).map(k => { const [app, ev] = k.split(':'); return { app, area: CORE[k][0], ev, role: CORE[k][1], label: eLabel(ev) }; }),
    metrics: [['activity_active', '활동한 사람', '이 기간에 사건이 한 번이라도 있는 서로 다른 계정 수'], ['new_returning', '새로 온 사람·다시 온 사람', '기간 시작 전에 사건이 없었으면 새로, 있었으면 다시'],
      ['kpi_core', '핵심 행동을 한 사람', '핵심 행동 표의 사건이 하나라도 있는 계정 수'], ['core_table', '핵심 행동 영역·역할별', '영역·역할마다 핵심 행동을 한 계정 수'],
      ['retention_w1_4_12', '1·4·12주째 다시 온 비율', '첫 사건 뒤 7~14일, 28~35일, 84~91일 사이에 사건이 있는 사람 ÷ 대상 사람'], ['retention_week', '주별 다시 온 비율', '처음 온 주마다 이후 주별로 다시 온 사람'],
      ['features', '기능별 쓴 사람', '이름마다 사건이 있는 서로 다른 계정 수'], ['feature_return', '기능과 다시 오기', '쓴 주와 안 쓴 주의 다음 주 다시 온 비율 차이'],
      ['segment_device', '기기별 묶음 비교', '기기 값마다 사람·다시 온 비율·핵심 행동'], ['frequency', '사용 빈도', '최근 N일 동안 온 날 수 구간별 사람'], ['stickiness', '고착도', '하루 평균 활동한 사람 ÷ 한 달 활동한 사람']
    ].map((m, i) => ({ key: m[0], ver: 'm1', name: m[1], def: m[2], since: i < 9 ? '2026-11-19' : '2026-11-20' })),
    log: collectLog.map(l => Object.assign({}, l))
  });
  const researchDemo = a => {
    const t = a.p_table, g = a.p_grain || 'week', to = a.p_to || '2026-11-20', from = a.p_from || '2026-08-23';
    const V = (k, base) => mode === 'empty' ? 0 : sm ? Math.floor(hh(k) * 5) : Math.round(base * (.7 + .6 * hh(k)));
    const R4 = (n, d) => d ? Math.round(n / d * 1e4) / 1e4 : null;
    const grainCols = extra => [rcol('period', g === 'day' ? '날짜' : g === 'week' ? '주(월요일 날짜)' : '달(1일 날짜)', 'date')].concat(extra);
    let cols, rows = [], gr = false, extra = {};
    const P = periods(from, to, g).slice(-120);
    if (t === 'activity') {
      gr = true; cols = grainCols([rcol('active', '활동한 사람', 'people', 'activity_active', '이 기간에 사건이 한 번이라도 있는 서로 다른 계정 수'), rcol('events', '사건 수', 'count', 'activity_active', '이 기간에 받은 사건 수'),
        rcol('new', '새로 온 사람', 'people', 'new_returning', '이 기간 시작 전에 사건이 없던 활동한 사람'), rcol('returning', '다시 온 사람', 'people', 'new_returning', '이 기간 시작 전에도 사건이 있던 활동한 사람')]);
      rows = P.map(p => { const n = V('a' + p, 40 * GR[g]), nw = Math.min(n, V('n' + p, 8 * GR[g])); return [p, n, sm ? n * 3 : V('e' + p, 130 * GR[g]), nw, n - nw]; });
    } else if (t === 'core') {
      gr = true; const ks = ['koide_note', 'koide_community', 'koide_church', 'didako_note', 'didako_community', 'didako_church', 'role_pray', 'role_finish', 'role_answer', 'role_keep', 'role_reflect', 'role_meditate'];
      cols = grainCols([rcol('core_people', '핵심 행동을 한 사람', 'people', 'kpi_core', '핵심 행동 표의 사건이 하나라도 있는 계정 수')].concat(ks.map(k => rcol(k, k, 'people', 'core_table', k + ' 영역·역할을 한 사람'))));
      rows = P.map(p => [p, V('c' + p, 20 * GR[g])].concat(ks.map(k => V(k + p, 9 * GR[g]))));
    } else if (t === 'retention_month' || t === 'retention_week') {
      const wk = t === 'retention_week', n = wk ? 12 : 6;
      cols = [rcol('cohort', wk ? '처음 온 주(월요일 날짜)' : '처음 온 달(1일 날짜)', 'date'), rcol('size', '처음 온 사람', 'people', 'retention_w1_4_12', '이 달·주에 처음 사건이 생긴 계정 수')];
      [1, 4, 12].forEach(w => cols.push(rcol('w' + w + '_num', w + '주째 다시 옴(사람)', 'people'), rcol('w' + w + '_den', w + '주째 대상(사람)', 'people'), rcol('w' + w + '_rate', w + '주째 다시 온 비율', 'ratio')));
      for (let i = n; i >= 1; i--) {
        const d = new Date(Date.UTC(2026, wk ? 10 : 10 - i, wk ? 16 - 7 * i : 1)), k = 'r' + t + i, sz = V(k, wk ? 10 : 35), r = [d2s(d), sz];
        [1, 4, 12].forEach(w => { const den = i * (wk ? 1 : 4.3) > w ? sz : Math.floor(sz * .5), num = Math.min(den, V(k + w, den * (.7 - w * .03))); r.push(num, den, R4(num, den)); });
        rows.push(r);
      }
    } else if (t === 'features') {
      cols = [rcol('app', '앱', 'text'), rcol('ev', '이름', 'text'), rcol('label', '뜻', 'text'), rcol('kind', '종류', 'text'), rcol('users', '쓴 사람', 'people', 'features'), rcol('active', '활동한 사람', 'people', 'features'), rcol('reach', '쓴 비율', 'ratio', 'features'), rcol('events', '사건 수', 'count', 'features')];
      rows = EV.filter(e => !a.p_app || e[0] === a.p_app).map(e => { const act = V('fa', 90), u = Math.min(act, V('f' + e[1] + e[0], 40)); return [e[0], e[1], e[2], e[3], u, act, R4(u, act), sm ? u * 2 : u * 4]; });
    } else if (t === 'funnel') {
      const st = a.p_steps || []; if (st.length < 2) throw err('P0001', 'bad: 흐름은 단계를 2~8개로 골라 주세요.', 400);
      cols = [rcol('step', '단계', 'number'), rcol('ev', '이름', 'text'), rcol('label', '뜻', 'text'), rcol('users', '이 단계까지 온 사람', 'people'), rcol('prev_users', '앞 단계 사람', 'people'), rcol('from_prev', '앞 단계에서 이어진 비율', 'ratio'), rcol('first_users', '첫 단계 사람', 'people'), rcol('from_first', '첫 단계에서 이어진 비율', 'ratio')];
      let prev = null, first = null; extra = { funnel_days: 30 };
      rows = st.map((ev, i) => { const u = sm ? Math.max(0, 4 - i) : mode === 'empty' ? 0 : Math.round(100 * Math.pow(.7, i)); if (i === 0) first = u; const r = [i + 1, ev, eLabel(ev), u, i ? prev : null, i ? R4(u, prev) : null, first, i ? R4(u, first) : null]; prev = u; return r; });
    } else if (t === 'feature_return') {
      cols = [rcol('app', '앱', 'text'), rcol('ev', '이름', 'text'), rcol('label', '뜻', 'text'), rcol('area', '영역', 'text'), rcol('role', '역할', 'text'), rcol('pw_with', '쓴 사람-주', 'count'), rcol('people_with', '쓴 서로 다른 사람', 'people'), rcol('ret_with', '쓴 주 뒤 다시 옴', 'count'), rcol('rate_with', '쓴 주의 다시 온 비율', 'ratio'),
        rcol('pw_without', '안 쓴 사람-주', 'count'), rcol('ret_without', '안 쓴 주 뒤 다시 옴', 'count'), rcol('rate_without', '안 쓴 주의 다시 온 비율', 'ratio'), rcol('lift', '차이', 'number'), rcol('adj_lift', '보정한 차이', 'number'), rcol('thin', '표본 적음', 'bool')];
      rows = EV.filter(e => e[3] === 'action' && (!a.p_app || e[0] === a.p_app)).map(e => {
        const c = CORE[e[0] + ':' + e[1]] || [], pw = V('pw' + e[1], 80), rw = Math.min(pw, V('rw' + e[1], 50)), po = V('po' + e[1], 300), ro = Math.min(po, V('ro' + e[1], 150)), a1 = R4(rw, pw), a2 = R4(ro, po);
        return [e[0], e[1], e[2], c[0] || '', c[1] || '', pw, Math.min(pw, V('pp' + e[1], 20)), rw, a1, po, ro, a2, a1 == null || a2 == null ? null : Math.round((a1 - a2) * 1e4) / 1e4, a1 == null || a2 == null ? null : Math.round((a1 - a2) * 8e3) / 1e4, pw < 30]; });
    } else if (/^segments_/.test(t)) {
      const ks = t === 'segments_device' ? ['(전체)', 'phone', 'pc', 'tablet'] : t === 'segments_standalone' ? ['(전체)', 'true', 'false'] : ['(전체)', 'v41', 'v40', 'v39'];
      cols = [rcol('k', t === 'segments_device' ? '기기' : t === 'segments_standalone' ? '홈 화면 앱으로 열었나' : '앱 판', 'text'), rcol('people', '사람', 'people'), rcol('ret_num', '다음 주에 다시 옴(사람-주)', 'count'), rcol('ret_den', '센 사람-주', 'count'), rcol('ret_rate', '다시 온 비율', 'ratio'),
        rcol('core_num', '핵심 행동한 사람', 'people'), rcol('core_den', '묶음 사람', 'people'), rcol('days_pw', '그 주에 온 날 수 평균', 'number'), rcol('thin', '표본 적음', 'bool')];
      rows = ks.map((k, i) => { const p = V('sg' + t + k, 120 / (i + 1)), den = V('sd' + k, p * 5), num = Math.min(den, V('sn' + k, den * .5)), cn = Math.min(p, V('sc' + k, p * .6)); return [k, p, num, den, R4(num, den), cn, p, p ? Math.round((1.5 + hh(k)) * 100) / 100 : null, den < 30]; });
    } else if (t === 'frequency') {
      cols = [rcol('days_from', '온 날 수(부터)', 'number'), rcol('days_to', '온 날 수(까지, 비면 그 이상)', 'number'), rcol('users', '사람', 'people'), rcol('active', '활동한 사람', 'people')];
      const bs = [[1, 1], [2, 3], [4, 7], [8, 14], [15, null]], us = bs.map((b, i) => V('fq' + i, 60 / (i + 1))), tot = us.reduce((x, y) => x + y, 0);
      rows = bs.map((b, i) => [b[0], b[1], us[i], tot]);
    } else if (t === 'stickiness') {
      cols = [rcol('month', '달(1일 날짜)', 'date'), rcol('partial', '진행 중인 달', 'bool'), rcol('mau', '한 달 활동한 사람', 'people'), rcol('dau_avg', '하루 평균 활동한 사람', 'number'), rcol('ratio', '고착도', 'ratio')];
      rows = [5, 4, 3, 2, 1, 0].map(i => { const d = new Date(Date.UTC(2026, 10 - i, 1)), mau = V('st' + i, 90), av = mau ? Math.round(mau * (.12 + .1 * hh('av' + i)) * 100) / 100 : null; return [d2s(d), i === 0, mau, av, mau ? Math.round(av / mau * 1e4) / 1e4 : null]; });
    } else throw err('P0001', 'bad: 알 수 없는 표예요.', 400);
    if (mode === 'empty') rows = [];
    return { meta: Object.assign({ version: 'm1', table: t, app: a.p_app || null, from, to, grain: gr ? g : null, exported_on: '2026-11-20', note: '앱 전체 합계. 사람·교회·원본 단위 값 없음. 작은 숫자(0~4)도 그대로 들어 있어요' }, extra), columns: cols, rows };
  };
  const demo41 = (name, a) => {
    if (q.has('no041')) throw err('PGRST202', 'not found', 404);
    if (name === 'admin_usage_codebook') return codebookDemo();
    if (name === 'admin_usage_research') return researchDemo(a);
    const day = String(a.p_day || ''), note = String(a.p_note || '').trim(), ev = a.p_ev || null, ap = a.p_app || null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > '2026-11-20') throw err('P0001', 'bad: 날짜는 오늘까지 고를 수 있어요.', 400);
    if (!['start', 'stop', 'rename', 'unit', 'sender', 'metric', 'note'].includes(a.p_kind)) throw err('P0001', 'bad: 종류를 다시 골라 주세요.', 400);
    if (note.length < 1 || note.length > 200) throw err('P0001', 'bad: 내용은 1~200자로 적어 주세요.', 400);
    if (ev && !EV.some(e => e[1] === ev && (!ap || e[0] === ap))) throw err('P0001', 'bad: 알 수 없는 이름이에요.', 400);
    collectLog.unshift({ id: collectLog.length + 1, day, app: ap, ev, kind: a.p_kind, note });
    collectLog.sort((x, y) => (y.day > x.day ? 1 : y.day < x.day ? -1 : y.id - x.id));
    return collectLog.map(l => Object.assign({}, l));
  };
  const usageDemo = (name, a) => {
    if (/^admin_usage_(codebook|collect_log_add|research)$/.test(name)) return demo41(name, a);
    if (name === 'admin_usage_active') {
      const g = a.p_grain || 'day';
      return { app: a.p_app, grain: g, from: a.p_from, to: a.p_to, series: periods(a.p_from, a.p_to, g).map(p => { const n = (30 + 45 * hh('a' + p)) * GR[g], k = 'a' + p; return { period: p, active: N(n, k), events: N(n * (3 + 2 * hh('e' + p)), k) }; }) };
    }
    if (name === 'admin_usage_signups') {
      const g = a.p_grain || 'month'; let cum = 0;
      const series = periods(a.p_from, a.p_to, g).map(p => {
        const n = (6 + 10 * hh('s' + p)) * GR[g]; cum += Math.round(n); const k = 's' + p;
        // 006 규칙: 로그인 방법 칸 중 1~4명(가림)이 하나라도 있으면 그 기간 합계도 가린다. 0명은 가리지 않는다
        const pr = (x, w) => (mode !== 'empty' && Math.round(n * w) === 0 ? { n: 0, small: false } : N(n * w, k + w));
        const providers = { kakao: pr(n, .55), google: pr(n, .28), apple: pr(n, .17), other: pr(n, 0) };
        const anyMask = Object.keys(providers).some(x => providers[x].small);
        return { period: p, new: anyMask ? { n: null, small: true } : N(n, k), cumulative: N(cum + 90, k), providers };
      });
      return { grain: g, from: a.p_from, to: a.p_to, cumulative_total: N(cum + 90, 'cum'), series };
    }
    if (name === 'admin_usage_retention') {
      const m = Math.min(12, Math.max(1, a.p_months || 6)), out = [];
      for (let i = m - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(2026, 10 - i, 1)), k = 'c' + i, size = 25 + 40 * hh(k);
        out.push({ cohort: d2s(d), size: N(size, k), w1: Rr(.55 + .15 * hh(k + 1), k, size), w4: i < 1 ? { r: null, small: sm } : Rr(.35 + .15 * hh(k + 4), k, size), w12: i < 3 ? { r: null, small: sm } : Rr(.18 + .12 * hh(k + 12), k, size) });
      }
      return { app: a.p_app, cohorts: mode === 'empty' ? [] : out };
    }
    if (name === 'admin_usage_features') {
      const total = 120, items = EV.filter(e => !a.p_app || e[0] === a.p_app).map(e => {
        const u = hh(e[1]) < .1 || mode === 'empty' ? 0 : e[3] === 'error' ? 2 + 14 * hh(e[1]) : 8 + 100 * hh(e[1]), k = 'f' + e[1];
        return { app: e[0], ev: e[1], label: e[2], kind: e[3], events: N(u * 4, k), users: N(u, k), reach: Rr(u / total, k, u), unused: u === 0 || (mode === 'small' && hh(e[1]) < .1) };
      });
      return { app: a.p_app, from: a.p_from, to: a.p_to, active: N(total, 'tot'), items };
    }
    if (name === 'admin_usage_funnel') {
      const st = a.p_steps || [], out = []; let base = 90, first = null, prev = null;
      st.forEach((ev, i) => {
        const it = EV.find(e => e[1] === ev && (!a.p_app || e[0] === a.p_app)) || EV.find(e => e[1] === ev); if (!it) throw bad('허용 목록에 없는 이름이에요: ' + ev);
        const n = mode === 'small' ? 3 : base * Math.pow(.68, i), k = 'fu' + ev, u = N(n, k);
        if (i === 0) first = u.n;
        out.push({ step: i + 1, ev, label: it[2], users: u, from_prev: i ? Rr(n / (base * Math.pow(.68, i - 1)), k, n) : null, from_first: i ? Rr(Math.pow(.68, i), k, n) : null });
      });
      return { app: a.p_app, days: a.p_days, steps: out };
    }
    if (/^admin_usage_(kpi|alerts|feature_return|segments|releases)$/.test(name) && q.has('no040')) throw err('PGRST202', 'not found', 404);
    if (name === 'admin_usage_kpi') {
      const app = a.p_app || '', days = Math.min(180, Math.max(7, a.p_days || 7)), bk = days <= 14 ? 1 : 7, np = Math.min(Math.ceil(2 * days / bk), 26);
      const sc = { '': 1, koide: .62, didako: .38, dokima: .12, telio: .08 }[app] || 1, last = new Date('2026-11-19T00:00:00Z'), day = x => d2s(new Date(last.getTime() - x * 864e5));
      const cnt = (key, base) => mode === 'empty' ? 0 : sm ? Math.floor(hh(key) * 5) : Math.round(base * sc * (0.85 + 0.3 * hh(key)));
      const A = [cnt('ac' + app + days, 38 * Math.sqrt(days)), cnt('ap' + app + days, 34 * Math.sqrt(days))];
      const part = (f, key) => [Math.round(A[0] * f * (.9 + .2 * hh(key + 'c'))), Math.round(A[1] * f * (.9 + .2 * hh(key + 'p')))];
      const mk2 = (v) => ({ n: v, small: false });
      const series = (f, key) => Array.from({ length: np }, (_, i) => ({ p: day((np - 1 - i) * bk), n: mode === 'empty' ? 0 : sm ? (hh(key + i) < .25 ? Math.floor(hh(key + 'v' + i) * 4) : 0) : Math.round(A[0] * f / Math.sqrt(days) * 3 * (.7 + .6 * hh(key + i))) }));
      const rate = (num, den) => ({ r: den > 0 ? Math.round(num / den * 1e4) / 1e4 : null, small: false, num: mk2(num), den: mk2(den) });
      const AREAS = [['koide', 'note', .5], ['koide', 'community', .22], ['koide', 'church', .3], ['didako', 'note', .35], ['didako', 'community', .2], ['didako', 'church', .1], ['dokima', 'note', .6]].filter(x => !app || x[0] === app);
      const coreN = part(.55, 'core'), tel = app === 'telio';
      const prayD = part(.7, 'pd'), prayN = [Math.round(prayD[0] * .46), Math.round(prayD[1] * .41)];
      const retD = [sm ? 3 : Math.round(A[0] * .3), sm ? 4 : Math.round(A[1] * .3)], retN = [Math.round(retD[0] * .31), Math.round(retD[1] * .27)];
      const fl = q.has('floor');
      const ks = [
        { key: 'active', better: 'up', cur: mk2(A[0]), prev: mk2(A[1]), spark: series(1, 'sa') },
        { key: 'core', better: 'up', cur: mk2(tel ? 0 : coreN[0]), prev: mk2(tel ? 0 : coreN[1]), spark: series(tel ? 0 : .55, 'sc'),
          areas: tel ? [] : AREAS.map(x => { const v = part(x[2] * .6, x[0] + x[1]); return { app: x[0], area: x[1], cur: mk2(v[0]), prev: mk2(v[1]) }; }),
          roles: (app === 'koide' ? ['pray', 'finish'] : app === 'dokima' ? ['finish', 'answer'] : app === 'didako' || app === 'telio' ? ['answer', 'meditate', 'keep', 'open', 'quiz', 'share'] : ['pray', 'finish', 'answer', 'meditate', 'keep', 'open', 'quiz', 'share']).map((r, i) => { const v = part(.5 - i * .05, 'r' + r); return { role: r, cur: mk2(tel ? 0 : Math.max(0, v[0])), prev: mk2(tel ? 0 : Math.max(0, v[1])) }; }) }
      ];
      if (app === '' || app === 'koide') ks.push({ key: 'pray_rate', better: 'up', cur: rate(prayN[0], prayD[0]), prev: rate(prayN[1], prayD[1]),
        spark: series(1, 'sp').map(x => ({ p: x.p, r: x.n > 0 ? .3 + .3 * hh('pr' + x.p) : null, den: x.n })), den_app: 'koide' });
      ks.push({ key: 'new', better: 'up', cur: fl ? { n: null, small: false } : mk2(Math.round(A[0] * .2)), prev: fl ? { n: null, small: false } : mk2(Math.round(A[1] * .17)), spark: series(.2, 'sn'), limited: fl ? 'floor' : undefined });
      ks.push({ key: 'ret28', better: 'up', cur: fl ? { r: null, small: false, num: null, den: null } : rate(retN[0], retD[0]), prev: fl ? { r: null, small: false, num: null, den: null } : rate(retN[1], retD[1]),
        spark: series(.3, 'sr').map(x => ({ p: x.p, r: x.n > 0 ? .2 + .2 * hh('rr' + x.p) : null, den: x.n })), limited: fl ? 'floor' : undefined });
      ks.push({ key: 'err', better: 'down', cur: mk2(mode === 'empty' ? 0 : sm ? 1 : Math.round(A[0] * .09)), prev: mk2(mode === 'empty' ? 0 : sm ? 0 : Math.round(A[1] * .06)), spark: series(.08, 'se') });
      const core_defs = tel ? [] : [['koide', 'note', 'note.prayed', 'pray', '기도했어요 누름(노트)'], ['koide', 'community', 'community.prayed', 'pray', '기도했어요 누름(공동체)'], ['koide', 'church', 'church.prayed', 'pray', '기도했어요 누름(교회)'], ['didako', 'note', 'note.answer', 'answer', '오늘의 질문에 대답 남김'], ['dokima', 'note', 'note.story-done', 'finish', '이야기 마치기'], ['dokima', 'note', 'note.solve-done', 'answer', '문항 더 풀기']].filter(x => !app || x[0] === app).map(x => ({ app: x[0], area: x[1], ev: x[2], role: x[3], label: x[4] }));
      return { app: a.p_app || null, days, version: 'm1', as_of: '2026-11-19', cur: { from: day(days - 1), to: day(0) }, prev: { from: day(2 * days - 1), to: day(days) }, core_defs, kpis: ks };
    }
    if (name === 'admin_usage_alerts') {
      const al = q.get('alert'), ap = (k, st, ld, sd) => ({ app: k, last_day: ld, silent_days: sd, recent_med: 12, base_med: 14, status: st });
      if (al === 'off') return { as_of: '2026-11-19', version: 'm1', track: 'off', apps: [], items: [{ code: 'track_off', level: 'info', app: null, value: { track: 'off' }, base: { want: 'on' }, tab: 'glance' }] };
      if (mode === 'empty') return { as_of: '2026-11-19', version: 'm1', track: 'on', apps: ['koide', 'didako', 'dokima', 'telio'].map(k => ap(k, 'never', null, null)), items: [] };
      if (al === 'none' || al === 'quiet') return { as_of: '2026-11-19', version: 'm1', track: 'on', apps: [ap('koide', 'ok', '2026-11-19', 0), ap('didako', al === 'quiet' ? 'quiet' : 'ok', '2026-11-19', 0), ap('dokima', 'never', null, null), ap('telio', 'never', null, null)], items: [] };
      return { as_of: '2026-11-19', version: 'm1', track: 'on', apps: [ap('koide', 'ok', '2026-11-19', 0), ap('didako', 'silent', '2026-11-15', 4), ap('dokima', 'never', null, null), ap('telio', 'never', null, null)],
        items: [{ code: 'silent', level: 'warn', app: 'didako', value: { silent_days: 4, last_day: '2026-11-15' }, base: { threshold_days: 3 }, tab: 'time' },
          { code: 'errors', level: 'warn', app: 'koide', value: { last3: 9 }, base: { base3: 1.5 }, tab: 'feature' },
          { code: 'drop', level: 'warn', app: 'koide', value: { recent_med: 3 }, base: { base_med: 9 }, tab: 'glance' }] };
    }
    if (name === 'admin_usage_feature_return') {
      const app = a.p_app || '', clampR = x => Math.min(.97, Math.max(.03, x));
      const rt = (r, n, k) => Object.assign(Rr(r, k, n), { num: N(r * n, k + 'n'), den: N(n, k + 'd') });
      const fr = (ap, ev, label, kind, area, role, key) => {
        const h = x => hh(key + x), thin = sm ? true : h('t') < .18 || /meet-done|invite-create/.test(ev);
        const wpw = sm ? 2 + Math.floor(h('w') * 18) : thin ? 14 + Math.floor(h('w') * 12) : 45 + Math.round(h('w') * 260), opw = sm ? 20 : 380 - Math.round(h('o') * 60);
        const ppl = Math.max(1, Math.round(wpw * (thin ? .6 : .45))), orr = .3 + .12 * h('r'), wrr = clampR(orr + (h('l') - .3) * .5), lift = Math.round((wrr - orr) * 1e4) / 1e4;
        return { app: ap, ev, label, kind, area, role,
          with: { pw: N(wpw, key + 'w'), people: N(ppl, key + 'p'), ret: rt(wrr, wpw, key + 'wr') }, without: { pw: N(opw, key + 'o'), ret: rt(orr, opw, key + 'or') },
          lift: sm ? { v: null, small: true } : { v: lift, small: false }, adj_lift: sm ? { v: null, small: false, strata: 0 } : { v: Math.round(lift * (.3 + .7 * h('a')) * 1e4) / 1e4, small: false, strata: 2 }, thin };
      };
      const items = [];
      if (mode !== 'empty') {
        const cores = [['_core', '', '핵심 행동', null], ['_core:koide:note', 'koide', '핵심 행동, 코이데 노트', 'note'], ['_core:koide:church', 'koide', '핵심 행동, 코이데 교회', 'church'], ['_core:koide:community', 'koide', '핵심 행동, 코이데 공동체', 'community'], ['_core:didako:note', 'didako', '핵심 행동, 디다코 노트', 'note']];
        cores.filter(c => c[0] === '_core' || !app || c[1] === app).forEach(c => items.push(fr(c[1] || (app || null), c[0], c[2], 'core', c[3], null, 'fc' + c[0])));
        EV.filter(e => e[3] !== 'error' && (!app || e[0] === app)).forEach(e => items.push(fr(e[0], e[1], e[2], e[3], e[1].split('.')[0], null, 'fr' + e[0] + e[1])));
        // 화면 글자 확인용: HTML이 든 이름과 =로 시작하는 이름(글자로만 보여야 하고 CSV에는 '가 붙어야 한다)
        items.push(fr(app || 'koide', 'demo.html', '<b>굵게</b> <img src=x> 시험', 'action', 'demo', null, 'fh1'), fr(app || 'koide', 'demo.eq', '=1+1 시험', 'action', 'demo', null, 'fh2'));
      }
      const ovn = sm ? 3 : 2400;
      return { app: a.p_app, from: '2026-08-20', to: '2026-11-19', weeks: 11, min: { pw: 30, people: 10 }, overall: { pw: N(ovn, 'frov'), ret: rt(.41, ovn, 'frov') }, items };
    }
    if (name === 'admin_usage_segments') {
      const by = a.p_by || 'device', app = a.p_app || '';
      if (!['device', 'standalone', 'ver'].includes(by)) throw bad('묶음은 device, standalone, ver 중 하나예요.');
      const vers = app === 'koide' ? ['v208', 'v207', 'v206', ''] : app === 'didako' ? ['cm-v64', 'cm-v63', 'cm-v62', ''] : ['v208', 'cm-v64', 'v207', 'cm-v63', 'v206', 'cm-v62', ''];
      const ks = by === 'device' ? ['phone', 'tablet', 'pc', ''] : by === 'standalone' ? [true, false] : vers;
      const rt = (r, n, k) => Object.assign(Rr(r, k, n), { num: N(r * n, k + 'n'), den: N(n, k + 'd') });
      const items = mode === 'empty' ? [] : ks.map((k, i) => {
        const key = 'sg' + by + String(k), h = x => hh(key + x), thin = sm ? true : (by === 'device' ? i >= 3 : by === 'ver' ? i >= ks.length - 2 : false);
        const pw = sm ? 2 + Math.floor(h('p') * 15) : thin ? 12 + Math.floor(h('p') * 15) : 160 - i * 12 + Math.round(h('p') * 120), ppl = Math.max(1, Math.round(pw * .5));
        return { k, people: N(ppl, key + 'p'), ret: rt(.34 + .2 * h('r'), pw, key + 'r'), days_pw: sm ? { v: null, small: true } : { v: Math.round((1.5 + 1.6 * h('d')) * 100) / 100, small: false }, core: rt(.25 + .3 * h('c'), ppl, key + 'c'), thin };
      });
      const series = [];
      if (mode !== 'empty') for (let w = 0; w < 12; w++) { const d = new Date(Date.UTC(2026, 8, 7 + w * 7)); items.forEach(it => series.push({ period: d2s(d), k: it.k, users: N(Math.max(1, (it.thin ? 4 : 30 + 20 * hh('s' + String(it.k) + w)) * (.8 + .4 * hh('w' + w))), 'se' + by + String(it.k) + w) })); }
      return { by, from: '2026-08-20', to: '2026-11-19', min: { pw: 30 },
        all: mode === 'empty' ? { people: N(0, 'x'), ret: rt(0, 0, 'ar'), days_pw: { v: null, small: false }, core: rt(0, 0, 'ac') } : { people: N(sm ? 4 : 130, 'allp'), ret: rt(.41, sm ? 9 : 900, 'allr'), days_pw: sm ? { v: null, small: true } : { v: 2.4, small: false }, core: rt(.37, sm ? 9 : 130, 'allc') },
        items, series };
    }
    if (name === 'admin_usage_releases') {
      const all = [['didako', 'cm-v62', '2026-10-23', 44], ['didako', 'cm-v63', '2026-11-05', 31], ['didako', 'cm-v64', '2026-11-18', 1]];
      const items = mode === 'empty' ? [] : all.filter(x => (!a.p_app || x[0] === a.p_app) && (!a.p_from || x[2] >= a.p_from) && (!a.p_to || x[2] <= a.p_to))
        .map(x => ({ app: x[0], ver: x[1], first_day: x[2], last_day: '2026-11-19', people: N(x[3], 'rl' + x[1]) }));
      return { from: a.p_from, to: a.p_to, items };
    }
    if (/^admin_usage_(stickiness|frequency|duration|new_returning)$/.test(name)) {
      if (q.has('no037')) throw err('PGRST202', 'not found', 404);
    }
    if (name === 'admin_usage_stickiness') {
      const m = Math.min(13, Math.max(1, a.p_months || 6)), out = [];
      for (let i = m - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(2026, 10 - i, 1)), k = 'sk' + i, mau = 80 + 40 * hh(k), r = (i === 0 ? .16 : .2) + .1 * hh(k + 'r'), show = sm ? vis(k) : mode !== 'empty';
        out.push({ month: d2s(d), partial: i === 0, mau: N(mau, k), dau_avg: show ? { v: Math.round(mau * r * 100) / 100, small: false } : { v: null, small: sm }, ratio: Rr(r, k, mau) });
      }
      return { app: a.p_app, months: out };
    }
    if (name === 'admin_usage_frequency') {
      const B = [[1, 1, 38], [2, 3, 30], [4, 7, 24], [8, 15, 14], [16, null, 4]];
      return { app: a.p_app, days: a.p_days, active: N(110, 'fq'), buckets: B.map(b => ({ from: b[0], to: b[1], users: N(b[2], 'fq' + b[0]) })) };
    }
    if (name === 'admin_usage_duration') {
      const D = [['koide', 'note.pray-done', '기도하기 마침', 48, 240], ['koide', 'church.pray-done', '교회 기도하기 마침', 22, 420], ['koide', 'church.meet-done', '모임 모드 마침', 4, 900]];
      // 기록이 없는 항목(늘 n=0): 상자 그림에 '이 기간에는 기록이 없어요'가 보이는 경우
      const none = { app: 'koide', ev: 'group.share-done', label: '공동체 나눔하기 마침', users: { n: 0, small: false }, events: { n: 0, small: false }, median_sec: null, p25_sec: null, p75_sec: null, avg_sec: null, buckets: [] };
      if (mode === 'empty') none.users = none.events = { n: null, small: false };
      return { from: a.p_from, to: a.p_to, items: D.filter(x => !a.p_app || x[0] === a.p_app).map(x => {
        const k = 'du' + x[1], u = N(x[3], k), ok = !u.small;
        return { app: x[0], ev: x[1], label: x[2], users: u, events: N(x[3] * 2.4, k), median_sec: ok ? x[4] : null, p25_sec: ok ? Math.round(x[4] * .5) : null, p75_sec: ok ? Math.round(x[4] * 1.8) : null, avg_sec: ok ? Math.round(x[4] * 1.2) : null,
          buckets: ['1분 미만', '1~3분', '3~5분', '5~10분', '10분 이상'].map((l, j) => ({ label: l, events: N([x[3] * .3, x[3] * .8, x[3] * .7, x[3] * .4, x[3] * .2][j], k + j) })) };
      }).concat(!a.p_app || a.p_app === 'koide' ? [none] : []) };
    }
    if (name === 'admin_usage_new_returning') {
      const g = a.p_grain || 'week';
      return { grain: g, from: a.p_from, to: a.p_to, series: periods(a.p_from, a.p_to, g).map(p => { const f = GR[g], k = 'nr' + p; return { period: p, new: N((4 + 8 * hh(k)) * f, k + 'n'), returning: N((18 + 20 * hh(k + 'r')) * f, k + 'r') }; }) };
    }
    if (name === 'admin_usage_heatmap') {
      const cells = []; if (mode !== 'empty') for (let dow = 0; dow < 7; dow++) for (let h = 0; h < 24; h++) {
        if (h >= 2 && h <= 4) continue;
        const peak = Math.exp(-Math.pow(h - 7, 2) / 8) + 1.3 * Math.exp(-Math.pow(h - 21, 2) / 10), n = h <= 1 || h === 5 ? 3 : 15 + 220 * peak * (dow === 0 ? 1.3 : .8 + .3 * hh('hm' + dow));
        cells.push({ dow, hour: h, events: N(n, 'hm' + dow + '-' + h) });
      }
      return { app: a.p_app, from: a.p_from, to: a.p_to, cells };
    }
    if (name === 'admin_usage_devices') {
      const U = (n, k) => N(n, 'd' + k);
      return { app: a.p_app, from: a.p_from, to: a.p_to, device: [{ k: 'phone', users: U(82, 1) }, { k: 'pc', users: U(31, 2) }, { k: 'tablet', users: U(6, 3) }, { k: '', users: U(3, 4) }],
        standalone: [{ k: true, users: U(44, 5) }, { k: false, users: U(78, 6) }], ver: [{ k: 'v2026-11-18', users: U(70, 7) }, { k: 'v2026-11-10', users: U(40, 8) }, { k: 'v2026-11-01', users: U(4, 9) }] };
    }
    if (name === 'admin_usage_cross_app') {
      const U = (n, k) => N(n, 'x' + k);
      return { month: a.p_month || '2026-11-01', buckets: [{ apps: 1, users: U(88, 1) }, { apps: 2, users: U(23, 2) }, { apps: 3, users: U(3, 3) }], by_app: [{ app: 'koide', users: U(104, 4) }, { app: 'didako', users: U(31, 5) }] };
    }
    if (name === 'admin_usage_dormant') {
      return { app: a.p_app, as_of: '2026-11-19', days: 30, active: N(85, 'dm1'), dormant: N(35, 'dm2'), dormant_rate: Rr(35 / 120, 'dm3', 35) };
    }
  };
  // 디다코 교재(지어낸 교재 넷): 공개·숨김·예전 고친 판·책 줄 없이 본문만 있는 교재를 한 번씩 보인다. 서버 함수는 gbs 005·007·034
  const bkMkGuide = (id, no) => ({
    guide: '이 과는 천천히 읽어요. 먼저 한 사람씩 짧게 말하게 해 주세요.',
    stages: [
      { name: '마음 열기', qs: [{ id: id + '-q' + no + 'a', t: '이번 주에 가장 기억에 남는 일은 무엇인가요? <b>태그</b>처럼 보이는 글자도 그대로 보여야 해요.', sub: '짧게 말해도 좋아요.', vs: [], lead: '말하고 싶은 사람부터 시작해요.' }] },
      { name: '들어가며', qs: [{ id: id + '-r' + no, kind: 'read', h: '예시 읽을 글', t: '이것은 화면을 확인하려고 지어낸 읽을 글이에요.\n\n둘째 문단도 있어요. 사람 이름이나 실제 내용은 들어 있지 않아요.', imgs: [{ src: 'demo.jpg', w: 1600, h: 900, alt: '예시 그림', cap: '예시', after: 0 }] },
        { id: id + '-q' + no + 'b', t: '읽은 글에서 마음에 남은 말은 무엇인가요?', sub: '', vs: ['예시서 1:1~3', '예시서 2:4'], lead: '' }] }
    ],
    triple: [{ id: id + '-t' + no + 'a', who: '아버지', t: '이 본문에서 알 수 있는 하나님은 어떤 분이신가요?' }, { id: id + '-t' + no + 'b', who: '아들', t: '이 본문은 예수님을 어떻게 가리키나요?' }]
  });
  const bkMeta = (id, title, n, extra) => Object.assign({ title, coverName: title, period: '', closed: false, kind: '자유 모임', level: '3', levelNote: '처음 읽어도 괜찮아요.', cover: { motif: 'cord', color: 'sky' }, range: '예시서 1~' + n + '장', source: '지어낸 예시',
    lessons: Array.from({ length: n }, (_, i) => ({ no: i + 1, name: '예시 ' + (i + 1) + '과', ref: '예시서 ' + (i + 1) + ':1~10', intro: '화면 확인용으로 지어낸 소개예요.', body: '이번 과에서 읽는 내용이에요.', wrap: '다음 모임 전까지 한 번 더 읽어 보아요.', date: '', state: 'upcoming' })) }, extra || {});
  const bkGuides = (id, n) => { const g = {}; for (let i = 1; i <= n; i++) g[String(i)] = bkMkGuide(id, i); return g; };
  const bkNow = () => new Date().toISOString();
  const bkRows = mode === 'empty' ? [] : [
    { id: 'demo-walk', data: bkMeta('demo-walk', '예시 교재 하나', 3), hidden: false, removed: false, updatedAt: bkNow() },
    { id: 'demo-path', data: bkMeta('demo-path', '예시 교재 둘', 4), hidden: true, removed: false, updatedAt: bkNow() },
    { id: 'demo-old', data: Object.assign(bkMeta('demo-old', '예시 교재 셋(예전 고친 판)', 2), { guides: bkGuides('demo-old', 2), edited: true }), hidden: false, removed: false, updatedAt: bkNow() }
  ];
  const bkTable = mode === 'empty' ? {} : { 'demo-walk': { guides: bkGuides('demo-walk', 3), updatedAt: bkNow() }, 'demo-path': { guides: bkGuides('demo-path', 4), updatedAt: bkNow() }, 'demo-old': { guides: bkGuides('demo-old', 2), updatedAt: bkNow() }, 'demo-file': { guides: bkGuides('demo-file', 2), updatedAt: bkNow() } };
  const bkChars = v => typeof v === 'string' ? v.length : Array.isArray(v) ? v.reduce((n, x) => n + bkChars(x), 0) : v && typeof v === 'object' ? Object.values(v).reduce((n, x) => n + bkChars(x), 0) : 0;
  const bkPrint = {};
  const bkOk = id => /^[a-z0-9][a-z0-9-]{0,63}$/.test(String(id || ''));
  const bkBook = a => {
    if (q.has('no034')) throw err('PGRST202', 'function not found', 404);
    if (!bkOk(a.p_book)) throw bad('올바르지 않은 요청이에요.');
  };
  const clone = v => JSON.parse(JSON.stringify(v));
  const MFA_QR = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21" shape-rendering="crispEdges"><rect width="21" height="21" fill="#fff"/><path fill="#000" d="M1 1h7v7H1zM13 1h7v7h-7zM1 13h7v7H1zM3 3v3h3V3zM15 3v3h3V3zM3 15v3h3v-3zM10 1h2v2h-2zM10 5h2v3h-2zM9 10h3v2H9zM13 10h2v3h-2zM16 12h4v2h-4zM10 14h3v2h-3zM14 16h2v4h-2zM18 17h2v3h-2zM10 18h2v2h-2z"/></svg>');
  // 공지·문의·앱 버전 기준(pray-for 057). ?demo&no057 서버 SQL이 없는 모양, ?demo=empty 공지·문의 없음. 쓰기는 메모리에만 반영
  const nqDay = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  const nqKst = (s, end) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + (end ? 1 : 0), -9)); return d; };
  const notices = mode === 'empty' ? [] : [
    { id: 'n1', app: 'all', tone: 'warn', title: '12월 20일 밤 11시에 점검해요', body: '30분쯤 앱이 열리지 않을 수 있어요.', starts_at: nqDay(-1).toISOString(), ends_at: nqDay(7).toISOString(), created_at: nqDay(-1).toISOString() },
    { id: 'n2', app: 'koide', tone: 'info', title: '기도 노트에 <b>예시</b> 기록이 생겼어요', body: '', starts_at: nqDay(2).toISOString(), ends_at: nqDay(9).toISOString(), created_at: nqDay(-2).toISOString() },
    { id: 'n3', app: 'didako', tone: 'info', title: '새 교재가 나왔어요', body: '교재 탭에서 볼 수 있어요.', starts_at: nqDay(-20).toISOString(), ends_at: nqDay(-5).toISOString(), created_at: nqDay(-20).toISOString() }
  ];
  const noticeOut = () => ({ items: clone(notices.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map(n => Object.assign({}, n, { state: new Date(n.starts_at) > new Date() ? 'soon' : new Date(n.ends_at) > new Date() ? 'on' : 'off' }))) });
  const inqs = mode === 'empty' ? [] : [
    { id: 'q1', app: 'koide', place: 'note', at: nqDay(-3).toISOString(), body: '기도 시간 알림이 가끔 늦게 와요. 아이폰이에요.', ver: '1.0', email: 'yesi.kim@example.com', provider: 'kakao', reply: null, replied_at: null, seen: false, closed: false },
    { id: 'q2', app: 'didako', place: 'community', at: nqDay(-1).toISOString(), body: '<i>모임장</i>을 다른 분께 넘기고 싶어요. 어디서 하나요?', ver: '', email: 'leader.demo@example.com', provider: 'google', reply: null, replied_at: null, seen: false, closed: false },
    { id: 'q3', app: 'koide', place: 'church', at: nqDay(-6).toISOString(), body: '교회 코드를 잃어버렸어요.', ver: '', email: 'park.demo@example.com', provider: 'apple', reply: '교회 관리자께 여쭤 보시면 더보기에서 코드를 다시 볼 수 있어요.', replied_at: nqDay(-5).toISOString(), seen: true, closed: false },
    { id: 'q4', app: 'didako', place: 'note', at: nqDay(-12).toISOString(), body: '고마워요!', ver: '', email: '', provider: 'kakao', reply: null, replied_at: null, seen: false, closed: true },
    { id: 'q5', app: 'dokima', place: '', at: nqDay(-2).toISOString(), body: '모의고사를 다시 볼 수 있나요?', ver: '', email: 'study.demo@example.com', provider: 'google', reply: null, replied_at: null, seen: false, closed: false },
    { id: 'q6', app: 'telio', place: '', at: nqDay(-1).toISOString(), body: '지난해 목표도 다시 볼 수 있나요?', ver: '', email: 'year.demo@example.com', provider: 'kakao', reply: null, replied_at: null, seen: false, closed: false }
  ];
  const vers = [{ app: 'koide', platform: 'ios', min_ver: '', latest_ver: '1.1', store_url: '', updated_at: null }, { app: 'didako', platform: 'ios', min_ver: '', latest_ver: '', store_url: '', updated_at: null }];
  const inqState = x => x.closed ? 'closed' : x.reply ? 'answered' : 'open';
  function nqDemo(name, a) {
    if (!/^admin_(notice|inquiry|version)_/.test(name)) return undefined;
    if (q.has('no057')) throw err('PGRST202', 'function not found', 404);
    if (name === 'admin_notice_list') return noticeOut();
    if (name === 'admin_notice_save') {
      const t = String(a.p_title || '').trim(), b = String(a.p_body || '').trim();
      if (!t) throw bad('제목을 적어 주세요.');
      if (!a.p_to) throw bad('끝 날짜를 골라 주세요.');
      if (a.p_from && a.p_to < a.p_from) throw bad('끝 날짜가 시작일보다 빨라요.');
      const from = a.p_from ? nqKst(a.p_from) : new Date(), s0 = from > new Date() ? from : new Date();
      let n = notices.find(x => x.id === a.p_id);
      if (!n) { n = { id: 'n' + Date.now(), created_at: new Date().toISOString(), starts_at: s0.toISOString() }; notices.push(n); }
      else if (new Date(n.starts_at) > new Date() || a.p_from) n.starts_at = s0.toISOString();
      Object.assign(n, { app: a.p_app, tone: a.p_tone === 'warn' ? 'warn' : 'info', title: t, body: b, ends_at: nqKst(a.p_to, true).toISOString() });
      return noticeOut();
    }
    if (name === 'admin_notice_end') { const n = notices.find(x => x.id === a.p_id); if (!n) throw bad('그 공지를 찾지 못했어요.'); n.ends_at = new Date().toISOString(); return noticeOut(); }
    if (name === 'admin_notice_delete') { const i = notices.findIndex(x => x.id === a.p_id); if (i < 0) throw bad('그 공지를 찾지 못했어요.'); notices.splice(i, 1); return noticeOut(); }
    if (name === 'admin_inquiry_count') return { open: inqs.filter(x => inqState(x) === 'open').length };
    if (name === 'admin_inquiry_list') {
      const pool = inqs.filter(x => !a.p_app || x.app === a.p_app);
      const counts = { open: 0, answered: 0, closed: 0 }; pool.forEach(x => { counts[inqState(x)]++; });
      const items = pool.filter(x => !a.p_status || inqState(x) === a.p_status)
        .sort((x, y) => a.p_status === 'open' ? String(x.at).localeCompare(String(y.at)) : String(y.at).localeCompare(String(x.at)));
      return { counts, items: clone(items.slice(0, Number(a.p_limit) || 50)) };
    }
    if (name === 'admin_inquiry_reply') {
      const x = inqs.find(i => i.id === a.p_id); if (!x) throw bad('그 문의를 찾지 못했어요. 보낸 분이 탈퇴했을 수 있어요.');
      const t = String(a.p_reply || '').trim(); if (!t) throw bad('답을 적어 주세요.');
      Object.assign(x, { reply: t, replied_at: new Date().toISOString(), seen: false }); return { ok: true };
    }
    if (name === 'admin_inquiry_close') { const x = inqs.find(i => i.id === a.p_id); if (!x) throw bad('그 문의를 찾지 못했어요.'); x.closed = a.p_closed !== false; return { ok: true }; }
    if (name === 'admin_version_list') return { items: clone(vers) };
    if (name === 'admin_version_set') {
      const re = /^\d{1,4}(\.\d{1,4}){0,2}$/, mn = String(a.p_min || '').trim(), lt = String(a.p_latest || '').trim(), u = String(a.p_url || '').trim();
      if ((mn && !re.test(mn)) || (lt && !re.test(lt))) throw bad('버전은 1.2.0처럼 숫자와 점으로 적어 주세요.');
      if (u && !/^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(u)) throw bad('앱스토어 주소(https://apps.apple.com/…)를 넣어 주세요.');
      Object.assign(vers.find(v => v.app === a.p_app), { min_ver: mn, latest_ver: lt, store_url: u, updated_at: new Date().toISOString() });
      return { items: clone(vers) };
    }
    return undefined;
  }
  window.AdminDemo = {
    mode,
    mfaState: () => Promise.resolve({ need: mfaNeed, factorId: 'demo-factor' }),
    mfaEnroll: () => Promise.resolve({ factorId: 'demo-factor', qr: MFA_QR, secret: 'DEMOSECRETEXAMPLE234567ABCD' }),
    mfaVerify: code => (String(code) === '123456' ? (mfaNeed = 'none', Promise.resolve(true)) : Promise.reject({ code: 'bad', message: '번호가 맞지 않아요. 인증 앱의 새 번호를 넣어 주세요.' })),
    rpc: (name, a) => new Promise((ok, no) => setTimeout(() => {
      if (mode === 'out') return no(err('28000', 'login', 401));
      if (mode === 'error' && !failed) { failed = true; return no(q.has('net') ? err('', 'Failed to fetch', 0) : err('XX000', 'internal', 500)); }
      if (name === 'admin_me') return ok({ admin: mode !== 'notadmin' });
      if (mode === 'notadmin') return no(err('P0001', 'bad: 앱 관리자만 할 수 있어요.', 400));
      if (name === 'admin_today') return ok(today());
      try {
        if (/^admin_usage_/.test(name)) {
          if (mode === 'error') throw name === 'admin_usage_heatmap' ? err('57014', 'canceling statement due to statement timeout', 500) : err('XX000', 'internal', 500);
          const u = usageDemo(name, a);
          if (u !== undefined) return ok(JSON.parse(JSON.stringify(u)));
        }
        if (name === 'church_apply_admin_list') return ok(applyList());
        if (name === 'church_apply_make') {
          const it = find(a.p_id), n = String(a.p_name || '').trim(), c = String(a.p_code || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, ''), d = String(a.p_dept || '').trim();
          if (n.length < 1 || n.length > 40) throw bad('교회 이름은 1~40자로 적어 주세요.');
          if (c.length < 3 || c.length > 30) throw bad('코드는 3~30자로 적어 주세요.');
          if (d.length < 1 || d.length > 12) throw bad('부서 이름은 1~12자로 적어 주세요.');
          if (usedCodes.includes(c)) throw bad('이미 쓰는 코드예요.');
          usedCodes.push(c); it.status = '만듦'; it.churchId = addChurch(n, '교회', c).id;
          const g = demoGive(it);
          return ok(Object.assign(applyList(), { made: { churchId: it.churchId, code: c, admin: g === '', adminMsg: g, app: it.app } }));
        }
        if (name === 'church_apply_give_admin') {
          const it = applies.find(x => x.id === a.p_id && x.status === '만듦');
          if (!it) throw bad('만들어진 신청을 찾지 못했어요.');
          const g = demoGive(it);
          if (g) throw bad(g);
          return ok(applyList());
        }
        if (name === 'church_apply_admin_delete') {
          const it = applies.find(x => x.id === a.p_id);
          if (!it) throw bad('신청을 찾지 못했어요. 이미 지워졌을 수 있어요.');
          applies.splice(applies.indexOf(it), 1); putLog('apply-delete', 'status=' + it.status); return ok(applyList());
        }
        if (name === 'church_apply_reject') {
          const it = find(a.p_id), r = String(a.p_reason || '');
          if (r.length > 60) throw bad('사유는 60자 이하로 적어 주세요.');
          it.status = '거절'; it.reason = r; return ok(applyList());
        }
        if (name === 'admin_feedback_list') {
          const lim = Math.min(200, Math.max(1, Number(a.p_limit) || 50));
          const items = fbAll.filter(f => !a.p_unread_only || !f.read).slice(0, lim);
          return ok({ unread: fbUnread(), items: JSON.parse(JSON.stringify(items)) });
        }
        if (name === 'didako_support_cheer_list') {
          if (q.has('no037')) throw err('PGRST202', 'function not found', 404);
          const before = a.p_before == null ? Infinity : Number(a.p_before), lim = Math.min(100, Math.max(1, Number(a.p_limit) || 50));
          return ok({ total: cheerAll.length, items: JSON.parse(JSON.stringify(cheerAll.filter(c => c.id < before).slice(0, lim))) });
        }
        if (name === 'admin_feedback_mark_read') {
          const f = fbAll.find(x => x.id === a.p_id);
          if (!f) throw bad('그 의견을 찾을 수 없어요.');
          f.read = true; return ok({ ok: true });
        }
        if (name === 'admin_community_health') return ok(health());
        if (name === 'admin_community_reports') return ok(commReports());
        if (name === 'admin_community_list') {
          if (q.has('no062')) throw err('PGRST202', 'function not found', 404);
          return ok(commList(a));
        }
        if (q.has('nocm') && /^didako_admin_cm_/.test(name)) throw err('PGRST202', 'function not found', 404);
        if (name === 'didako_admin_cm_reports') return ok(dReports());
        if (/^dokima_admin_group_/.test(name) && q.has('nodk')) throw err('PGRST202', 'function not found', 404);
        if (name === 'dokima_admin_group_list') return ok({ items: JSON.parse(JSON.stringify(dks.filter(c => !a.p_q || c.name.includes(a.p_q)))), reports_new: dks.reduce((n, c) => n + c.reports.filter(r => r.status === '새로').length, 0) });
        if (name === 'dokima_admin_group_set') {
          const c = dks.find(x => x.id === a.p_id);
          if (!c) throw bad('찾을 수 없어요.');
          if (a.p_what !== '처리함') c.status = a.p_what;
          if (a.p_what !== '열림') c.reports.forEach(r => { r.status = '처리함'; });
          return ok({ ok: true });
        }
        if (/^telio_admin_group_/.test(name) && q.has('notl')) throw err('PGRST202', 'function not found', 404);
        if (name === 'telio_admin_group_list') return ok({ items: JSON.parse(JSON.stringify(tls.filter(c => !a.p_q || c.name.includes(a.p_q)))), reports_new: tls.reduce((n, c) => n + c.reports.filter(r => r.status === '새로').length, 0) });
        if (name === 'telio_admin_group_set') {
          const c = tls.find(x => x.id === a.p_id);
          if (!c) throw bad('찾을 수 없어요.');
          if (a.p_what !== '처리함') c.status = a.p_what;
          if (a.p_what !== '열림') c.reports.forEach(r => { r.status = '처리함'; });
          return ok({ ok: true });
        }
        if (name === 'admin_community_lookup' || name === 'didako_admin_cm_lookup') {
          const store = name === 'admin_community_lookup' ? comms : dcomms;
          const c = store[String(a.p_key || '').trim()] || (store === comms ? comms[tokens[String(a.p_key || '').trim()]] : null);
          if (!c) throw bad('공동체를 찾을 수 없어요.');
          return ok(JSON.parse(JSON.stringify(c)));
        }
        if (name === 'admin_community_close' || name === 'didako_admin_cm_close') {
          const c = (name === 'admin_community_close' ? comms : dcomms)[a.p_id];
          if (!c) throw bad('공동체를 찾을 수 없어요.');
          c.status = '닫음'; c.reports.forEach(r => { if (r.status === '새로') r.status = '처리함'; });
          return ok({ ok: true });
        }
        if (name === 'admin_community_report_done' || name === 'didako_admin_cm_report_done') {
          const c = (name === 'admin_community_report_done' ? comms : dcomms)[a.p_id];
          if (!c) throw bad('공동체를 찾을 수 없어요.');
          let n = 0; c.reports.forEach(r => { if (r.status === '새로') { r.status = '처리함'; n++; } });
          return ok({ ok: true, n });
        }
        if (name === 'admin_community_member_remove' || name === 'didako_admin_cm_member_remove') {
          const c = (name === 'admin_community_member_remove' ? comms : dcomms)[a.p_id];
          if (!c || !c.reports.some(r => r.target === a.p_member)) throw bad('이 지체를 찾을 수 없어요.');
          c.reports.forEach(r => { if (r.target === a.p_member) { r.status = '처리함'; r.target = null; } });
          c.n = Math.max(0, c.n - 1);
          return ok({ ok: true });
        }
        if (/^admin_(church_usage|support_sums|leave_reasons)$/.test(name)) {
          if (q.has('no060')) throw err('PGRST202', 'function not found', 404);
          const hide = n => (n >= 1 && n <= 4 ? { n: null, small: true } : { n, small: false });
          const mon = new Date(); mon.setDate(1);
          const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          if (name === 'admin_church_usage') {
            const wk = new Date(); wk.setDate(wk.getDate() - wk.getDay());
            const items = churches.map((c, i) => {
              const k = mode === 'empty' ? 0 : [18, 3, 0, 6][i % 4], kw = mode === 'empty' ? 0 : Math.round(k * [0.7, 0.4, 0.9, 0][i % 4]);
              const dl = mode === 'empty' ? 0 : [12, 3, 0, 7][i % 4], dw = mode === 'empty' ? 0 : [9, 2, 0, 0][i % 4];
              return { id: c.id, koide: { linked: k, week: hide(kw) }, didako: { linked: dl, week: hide(dw) } };
            });
            const sum = (a, f) => items.reduce((s, x) => s + f(x[a]), 0);
            const raw = (a, i) => { const x = items[i][a].week; return x.small ? 2 : x.n; };
            return ok({ week_start: iso(wk), items, total: { churches: items.length,
              koide: { linked: sum('koide', x => x.linked), week: items.reduce((s, _, i) => s + raw('koide', i), 0), churches: items.filter(x => x.koide.linked > 0).length },
              didako: { linked: sum('didako', x => x.linked), week: items.reduce((s, _, i) => s + raw('didako', i), 0), churches: items.filter(x => x.didako.linked > 0).length } } });
          }
          if (name === 'admin_support_sums') {
            const e = mode === 'empty';
            return ok({ join: { koide: { total: e ? 0 : 3, month: e ? 0 : 1 }, didako: { total: e ? 0 : 14, month: e ? 0 : 4 } }, cheers: { total: cheerAll.length, month: e ? 0 : 9 },
              monthly: q.has('no047') ? null : { active: e ? 0 : 6, amount: e ? 0 : 85000, paid: e ? 0 : 23 }, month_start: iso(mon) });
          }
          const m = Math.min(13, Math.max(1, Number(a.p_months) || 12)), f = mode === 'empty' ? 0 : m === 1 ? 0.3 : m === 3 ? 0.6 : 1;
          const base = { rarely: [11, 6, 5, 2], hard: [4, 7, 8, 1], other: [2, 1, 0, 0], privacy: [6, 0, 1, 0], moved: [3, 5, 0, 0], restart: [1, 0, 6, 1], etc: [0, 2, 0, 0], none: [9, 8, 7, 3] };
          const items = Object.keys(base).map(r => { const k = Math.round(base[r][0] * f), d = Math.round(base[r][1] * f), o = Math.round(base[r][2] * f), l = Math.round(base[r][3] * f); return { reason: r, koide: hide(k), didako: hide(d), dokima: hide(o), telio: hide(l), all: hide(k + d + o + l) }; });
          const tk = Object.keys(base).reduce((s, r) => s + Math.round(base[r][0] * f), 0), td = Object.keys(base).reduce((s, r) => s + Math.round(base[r][1] * f), 0), to = Object.keys(base).reduce((s, r) => s + Math.round(base[r][2] * f), 0), tl = Object.keys(base).reduce((s, r) => s + Math.round(base[r][3] * f), 0);
          const from = new Date(mon); from.setMonth(from.getMonth() - (m - 1));
          return ok({ from: iso(from), to: iso(mon), months: m, items, total: { koide: tk, didako: td, dokima: to, telio: tl, all: tk + td + to + tl } });
        }
        { const nq = nqDemo(name, a); if (nq !== undefined) return ok(nq); }
        if (name === 'admin_db_size') return ok(dbSize());
        if (name === 'admin_server_status' || /^admin_backup_/.test(name)) {
          if (q.has('no058')) throw err('PGRST202', 'not found', 404);
          if (name === 'admin_server_status') return ok(srvStatus());
          if (name === 'admin_backup_list') return ok({ v: 1, at: new Date().toISOString(), items: Object.keys(bkTables()).map(k => ({ key: k, rows: bkTables()[k].length, page: 2 })) });
          const t = bkTables()[a.p_key];
          if (!t) throw bad('백업할 수 없는 표예요.');
          const off = Number(a.p_offset) || 0, rows = t.slice(off, off + 2);
          return ok({ key: a.p_key, rows: clone(rows), next: rows.length < 2 ? null : off + 2 });
        }
        if (/^admin_news_/.test(name)) {
          if (q.has('no045')) throw err('PGRST202', 'not found', 404);
          if (name === 'admin_news_list') return ok(newsOut());
          if (name === 'admin_news_save') {
            const t = String(a.p_title || '').trim(), g = String(a.p_tag || '').trim(), s = String(a.p_summary || '').trim(), b = String(a.p_body || '').replace(/\r\n?/g, '\n').trim();
            if (!['임시', '올림'].includes(a.p_status)) throw bad('상태는 임시 또는 올림이에요.');
            if (t.length < 1 || t.length > 100) throw bad('제목은 1~100글자로 써 주세요.');
            if (g.length > 20) throw bad('꼬리표는 20글자 이하로 써 주세요.');
            if (s.length > 200) throw bad('요약은 200글자 이하로 써 주세요.');
            if (b.length < 1 || b.length > 20000) throw bad('본문은 1~20000글자로 써 주세요.');
            const kd = a.p_kind || '공지', ap = String(a.p_app || '').trim();
            if (!['공지', '개발 노트'].includes(kd)) throw bad('종류는 공지 또는 개발 노트예요.');
            if (ap.length > 12) throw bad('앱 이름은 12글자 이하로 써 주세요.');
            const src = String(a.p_source || '').split('\n').map(x => x.trim()).filter(Boolean);
            if (src.length > 8 || src.some(x => x.length > 200)) throw bad('참고 자료는 8줄 이하, 줄마다 200글자 이하로 써 주세요.');
            const row = { title: t, tag: g, summary: s, body: b, date: a.p_date || dayStr(0), status: a.p_status };
            if (!no046) Object.assign(row, { kind: kd, app: kd === '공지' ? '' : ap, source: src });
            let id = a.p_id;
            if (id == null) { id = ++newsSeq; newsAll.push(Object.assign({ id, slug: 'post-' + id, kind: '공지', app: '', source: [], images: [], ord: 0 }, row)); }
            else { const p = newsAll.find(x => x.id === id); if (!p) throw bad('글을 찾지 못했어요.'); Object.assign(p, row); }
            putLog('news-save', id + '=' + a.p_status);
            return ok(Object.assign(newsOut(), { saved: id }));
          }
          if (name === 'admin_news_delete') {
            const k = newsAll.findIndex(x => x.id === a.p_id);
            if (k < 0) throw bad('글을 찾지 못했어요.');
            newsAll.splice(k, 1); putLog('news-delete', String(a.p_id)); return ok(newsOut());
          }
        }
        if (name === 'didako_base_print_list') { bkBook({ p_book: 'x' }); return ok(clone(bkPrint)); }
        if (name === 'didako_base_print_save') {
          bkBook(a);
          if (!a.p_info || typeof a.p_info !== 'object' || Array.isArray(a.p_info)) throw bad('올바르지 않은 요청이에요.');
          bkPrint[a.p_book] = clone(a.p_info); putLog('print-save', a.p_book);
          return ok({ ok: true, info: clone(bkPrint[a.p_book]) });
        }
        if (name === 'didako_base_list') { bkBook({ p_book: 'x' }); return ok(clone(bkRows)); }
        if (name === 'didako_base_guides_status') {
          bkBook({ p_book: 'x' });
          const o = {}; Object.keys(bkTable).forEach(k => { o[k] = { lessons: Object.keys(bkTable[k].guides).length, chars: bkChars(bkTable[k].guides), updatedAt: bkTable[k].updatedAt }; });
          return ok(o);
        }
        if (name === 'didako_base_guides') {
          bkBook(a);
          const r = bkRows.find(x => x.id === a.p_book);
          if (r && r.data && r.data.guides) return ok({ guides: clone(r.data.guides), updatedAt: r.updatedAt });
          const t = bkTable[a.p_book];
          if (!t) throw bad('아직 서버에 올리지 않은 교재예요.');
          return ok({ guides: clone(t.guides), updatedAt: t.updatedAt });
        }
        if (name === 'didako_base_guides_seed') {
          bkBook(a);
          const g = a.p_guides;
          if (/^db/.test(a.p_book) || !g || typeof g !== 'object' || Array.isArray(g) || !Object.keys(g).length || Object.keys(g).some(k => !/^[1-9][0-9]{0,2}$/.test(k))) throw bad('과 번호와 질문 자료의 모양이 맞지 않아요.');
          if (JSON.stringify(g).length > 524288) throw bad('본문이 너무 길어요.');
          bkTable[a.p_book] = { guides: clone(g), updatedAt: bkNow() };
          return ok({ ok: true, lessons: Object.keys(g).length, chars: bkChars(g) });
        }
        if (name === 'didako_base_save') {
          bkBook(a);
          if (!a.p_data || typeof a.p_data !== 'object' || Array.isArray(a.p_data)) throw bad('올바르지 않은 요청이에요.');
          const r = bkRows.find(x => x.id === a.p_book);
          if (r) { r.data = clone(a.p_data); r.updatedAt = bkNow(); }
          else bkRows.push({ id: a.p_book, data: clone(a.p_data), hidden: /^db/.test(a.p_book), removed: false, updatedAt: bkNow() });
          putLog('base-save', a.p_book);
          return ok({ ok: true, updatedAt: bkNow() });
        }
        if (name === 'didako_base_hide') {
          bkBook(a);
          const r = bkRows.find(x => x.id === a.p_book);
          if (r) { r.hidden = a.p_on === true; r.updatedAt = bkNow(); }
          else bkRows.push({ id: a.p_book, data: null, hidden: a.p_on === true, removed: false, updatedAt: bkNow() });
          return ok({ ok: true, hidden: a.p_on === true });
        }
        if (name === 'didako_base_delete') {
          bkBook(a);
          if (q.has('bkinuse')) throw bad('읽고 있는 공동체가 있어 지울 수 없어요. 숨겨 주세요.');
          const k = bkRows.findIndex(x => x.id === a.p_book);
          if (/^db/.test(a.p_book)) { if (k >= 0) bkRows.splice(k, 1); }
          else if (k >= 0) Object.assign(bkRows[k], { data: null, hidden: false, removed: true, updatedAt: bkNow() });
          else bkRows.push({ id: a.p_book, data: null, hidden: false, removed: true, updatedAt: bkNow() });
          putLog('base-delete', a.p_book);
          return ok({ ok: true });
        }
        if (/^admin_account_|^admin_church_admin_/.test(name) && q.has('no051')) throw err('PGRST202', 'function not found', 404);
        if (name === 'admin_account_summary') return ok(acctSummary());
        if (name === 'admin_account_list') {
          const t = String(a.p_q || '').trim().toLowerCase();
          if (t && t.length < 2) throw bad('두 글자 이상 써 주세요.');
          const srt = a.p_sort || 'new';
          if (!['new', 'old', 'seen', 'email'].includes(srt)) throw bad('정렬 값이 올바르지 않아요.');
          const isAdm = x => x.roles.some(r => r.scope === '전체');
          const hit = x => (!t || x.email.toLowerCase().includes(t) || x.uid === t || (acctOut(x).church && String(acctOut(x).church.name).toLowerCase().includes(t)) || (acctOut(x).apply && String(acctOut(x).apply.name).toLowerCase().includes(t)))
            && (!a.p_app || x.apps.includes(a.p_app)) && (!a.p_provider || x.providers.includes(a.p_provider))
            && (!a.p_church || (a.p_church === 'in') === !!x.church)
            && (!a.p_role || (a.p_role === 'app_admin' ? x.app_admin : a.p_role === 'church_admin' ? isAdm(x) : !x.app_admin && !isAdm(x)));
          const tm = v => (v ? new Date(v).getTime() : -Infinity);
          const cmp = { new: (x, y) => tm(y.created_at) - tm(x.created_at), old: (x, y) => tm(x.created_at) - tm(y.created_at),
            seen: (x, y) => tm(y.last_seen) - tm(x.last_seen) || 0, email: (x, y) => x.email.toLowerCase().localeCompare(y.email.toLowerCase()) };
          const all = accts.filter(hit).sort((x, y) => cmp[srt](x, y) || x.uid.localeCompare(y.uid));
          const lim = Math.min(100, Math.max(1, Number(a.p_limit) || 30)), off = Math.max(0, Number(a.p_offset) || 0);
          return ok({ total: all.length, items: all.slice(off, off + lim).map(acctOut) });
        }
        if (name === 'admin_app_admin_set' || name === 'admin_app_admin_unset') {
          const ac = accts.find(x => x.uid === a.p_uid);
          if (!ac) throw bad('계정을 찾지 못했어요.');
          const conf = String(a.p_confirm || '').trim().toLowerCase();
          if (name === 'admin_app_admin_set') {
            if (!ac.email) throw bad('이메일이 없는 계정은 운영자로 정할 수 없어요.');
            if (ac.app_admin) throw bad('이미 운영자예요.');
            if (conf !== ac.email.trim().toLowerCase()) throw bad('확인 글이 맞지 않아요.');
            ac.app_admin = true; putLog('app_admin_add', ''); return ok({ ok: true });
          }
          if (!ac.app_admin) throw bad('운영자가 아니에요.');
          if (ac.uid === ME) throw bad('내 계정은 여기서 뺄 수 없어요. 다른 운영자에게 부탁해 주세요.');
          if (accts.filter(x => x.app_admin).length <= 1) throw bad('운영자가 한 명은 있어야 해요.');
          if (conf !== (ac.email ? ac.email.trim().toLowerCase() : '해제')) throw bad('확인 글이 맞지 않아요.');
          ac.app_admin = false; putLog('app_admin_remove', ''); return ok({ ok: true });
        }
        if (name === 'admin_account_delete_check' || name === 'admin_account_delete') {
          const ac = accts.find(x => x.uid === a.p_uid);
          if (!ac) throw bad('계정을 찾지 못했어요.');
          const msg = ac.uid === ME ? '내 계정은 여기서 지울 수 없어요.' : ac.app_admin ? '운영자 계정은 지울 수 없어요.'
            : ac.roles.some(r => r.app === 'koide') ? '코이데 교회 관리자예요. 먼저 관리자에서 해제한 뒤 지워 주세요.' : '';
          if (name === 'admin_account_delete_check') {
            if (msg) return ok({ ok: false, msg });
            const c = churches.find(x => x.id === ac.church);
            return ok({ ok: true, email: ac.email, will: { communities: ac.community.koide + ac.community.didako, leaderOf: ac.community.didako ? 1 : 0, church: c ? c.name : null,
              noteVault: ac.sync.koide, didakoVault: ac.sync.didako, didakoAdmin: ac.roles.some(r => r.app === 'didako') } });
          }
          const want = ac.email ? ac.email.trim().toLowerCase() : '삭제';
          if (String(a.p_confirm || '').trim().toLowerCase() !== want) throw bad('확인 글이 맞지 않아요.');
          if (msg) throw bad(msg);
          accts.splice(accts.indexOf(ac), 1);
          putLog('account_delete', 'provider=' + ac.provider); return ok({ ok: true });
        }
        if (name === 'admin_church_admin_set') {
          if (!['koide', 'didako'].includes(a.p_app)) throw bad('코이데나 디다코 중에서 골라 주세요.');
          const ch = church(a.p_church), ac = accts.find(x => x.uid === a.p_user);
          if (ch.status !== '열림') throw bad('이 교회는 멈춰 있어요. 먼저 멈춤을 풀어 주세요.');
          if (!ac) throw bad('계정을 찾지 못했어요.');
          if (ac.church && ac.church !== ch.id) throw bad('이 계정은 다른 교회에 들어가 있어요. 그 교회에서 나온 뒤에 지정해 주세요.');
          const had = ac.roles.find(r => r.app === a.p_app && r.church_id === ch.id);
          if (had) throw bad(had.scope === '전체' ? '이미 이 교회의 관리자예요.' : '이 계정은 부서 관리자로 있어요. 먼저 해제한 뒤 다시 지정해 주세요.');
          if (!ac.church) ac.church = ch.id;
          ac.roles.push({ app: a.p_app, admin_id: 'r-demo-' + Date.now(), scope: '전체', church_id: ch.id });
          putLog('admin_set', a.p_app + ':' + ch.id); return ok({ ok: true });
        }
        if (name === 'admin_church_admin_unset') {
          if (!['koide', 'didako'].includes(a.p_app)) throw bad('코이데나 디다코 중에서 골라 주세요.');
          const ac = accts.find(x => x.roles.some(r => r.admin_id === a.p_admin && r.app === a.p_app));
          if (!ac) throw bad('해제할 관리자를 찾지 못했어요.');
          const k = ac.roles.findIndex(r => r.admin_id === a.p_admin);
          putLog('admin_unset', a.p_app + ':' + ac.roles[k].church_id); ac.roles.splice(k, 1); return ok({ ok: true });
        }
        if (name === 'admin_word_list') return ok(wList());
        if (name === 'admin_word_add') {
          const w = String(a.p_word || '').trim().toLowerCase().replace(/\s+/g, ' ');
          if (w.length < 2) throw bad('두 글자 이상 적어 주세요. 한 글자는 평범한 글까지 너무 많이 걸려요.');
          if (w.length > 40) throw bad('40자까지 적을 수 있어요.');
          const pt = escRe(w);
          if (words.some(x => x.pattern === pt)) throw bad('이미 목록에 있어요.');
          words.push({ pattern: pt, note: String(a.p_note || '').trim().slice(0, 60), base: false, added_at: new Date().toISOString() });
          putLog('word-add', w); return ok(wList());
        }
        if (name === 'admin_word_remove') {
          const k = words.findIndex(x => x.pattern === a.p_pattern);
          if (k < 0) throw bad('목록에 없는 낱말이에요. 화면을 새로 불러와 주세요.');
          const [x] = words.splice(k, 1);
          if (x.base) wordsGone.unshift({ pattern: x.pattern, note: x.note, removed_at: new Date().toISOString() });
          putLog('word-remove', unRe(x.pattern)); return ok(wList());
        }
        if (name === 'admin_word_restore') {
          const k = wordsGone.findIndex(x => x.pattern === a.p_pattern);
          if (k < 0) throw bad('뺀 목록에 없는 낱말이에요. 화면을 새로 불러와 주세요.');
          const [x] = wordsGone.splice(k, 1); words.push({ pattern: x.pattern, note: x.note, base: true, added_at: null });
          putLog('word-restore', x.pattern); return ok(wList());
        }
        if (name === 'admin_word_test') {
          const t = String(a.p_text || '').slice(0, 500).toLowerCase();
          if (!t.trim()) throw bad('시험할 글을 적어 주세요.');
          const hits = words.filter(x => new RegExp(x.pattern, 'i').test(t)).map(x => ({ pattern: x.pattern, note: x.note, base: x.base, word: x.base ? null : unRe(x.pattern) }));
          return ok({ blocked: hits.length > 0, hits });
        }
        if (name === 'admin_feature_list') return ok(fList());
        if (name === 'admin_feature_set') {
          if (!['koide', 'didako'].includes(a.p_app)) throw bad('앱은 koide 또는 didako예요.');
          if (!FEAT.includes(a.p_key)) throw bad('끌 수 없는 기능이에요.');
          const id = a.p_app + ':' + a.p_key;
          if (a.p_off) { if (!featOff[id]) featOff[id] = new Date().toISOString(); } else delete featOff[id];
          putLog('feature', id + '=' + (a.p_off ? 'off' : 'on')); return ok(fList());
        }
        if (name === 'admin_church_list') return ok(cList());
        if (name === 'admin_setting_list') return ok(sList());
        if (name === 'admin_log_page') {
          if (q.has('no056')) throw err('PGRST202', 'not found', 404);
          const lim = Math.min(200, Number(a.p_limit) || 50), acts = a.p_actions || [];
          const rows = pageLogs.filter(x => (a.p_before == null || x.id < Number(a.p_before)) && (!acts.length || acts.includes(x.action)));
          return ok({ items: clone(rows.slice(0, lim)), more: rows.length > lim });
        }
        if (/^admin_account_(suspend|unsuspend|suspended)$/.test(name)) {
          if (q.has('no056')) throw err('PGRST202', 'not found', 404);
          if (name === 'admin_account_suspended') return ok({ items: Object.keys(suspended).map(uid => Object.assign({ uid }, suspended[uid])) });
          const ac = accts.find(x => x.uid === a.p_uid);
          if (!ac) throw bad('계정을 찾지 못했어요.');
          if (name === 'admin_account_unsuspend') {
            if (!suspended[ac.uid]) throw bad('막혀 있지 않은 계정이에요.');
            delete suspended[ac.uid]; putLog('account_unsuspend', ''); return ok({ ok: true });
          }
          if (ac.uid === ME || ac.app_admin) throw bad('운영자 계정은 막을 수 없어요.');
          const days = Number(a.p_days);
          if (!(days >= 1 && days <= 365)) throw bad('기간은 1~365일이에요.');
          if (!SUSP_REASONS.includes(a.p_reason)) throw bad('이유를 골라 주세요.');
          const until = new Date(Date.now() + days * 864e5).toISOString();
          suspended[ac.uid] = { until, reason: a.p_reason, at: new Date().toISOString() }; putLog('account_suspend', 'days=' + days + ',reason=' + a.p_reason);
          return ok({ ok: true, until });
        }
        if (name === 'admin_log_list') return ok({ items: JSON.parse(JSON.stringify(logs.slice(0, Math.min(200, Number(a.p_limit) || 50)))) });
        if (name === 'admin_setting_set') {
          if (!allowed[a.p_key]) throw bad('바꿀 수 없는 스위치예요.');
          if (!allowed[a.p_key].includes(a.p_value)) throw bad('값은 ' + allowed[a.p_key].join(', ') + ' 중 하나예요.');
          settings[a.p_key] = a.p_value; putLog('setting', a.p_key + '=' + a.p_value); return ok(sList());
        }
        if (name === 'admin_church_create') {
          const n = String(a.p_name || '').trim(), c = normCode(a.p_code), d = String(a.p_dept || '').trim();
          if (n.length < 1 || n.length > 40) throw bad('교회 이름은 1~40자로 적어 주세요.');
          if (c.length < 3 || c.length > 30) throw bad('코드는 3~30자로 적어 주세요.');
          if (d.length < 1 || d.length > 12) throw bad('부서 이름은 1~12자로 적어 주세요.');
          if (usedCodes.includes(c)) throw bad('이미 쓰는 코드예요.');
          usedCodes.push(c);
          const ch = addChurch(n, a.p_kind === '테스트' ? '테스트' : '교회', c); ch.invite_pending = true; putLog('church-create', ch.id);
          return ok(Object.assign(cList(), { made: { churchId: ch.id, name: n, code: c, token: 'demo-token-' + ch.id, expires: new Date(Date.now() + 7 * 864e5).toISOString() } }));
        }
        if (name === 'admin_church_plan') {
          if (q.has('no042')) throw err('PGRST202', 'not found', 404);
          const ch = church(a.p_id);
          if (!['시범', '무료', '유료'].includes(a.p_plan)) throw bad('이용 단계는 시범·무료·유료 중 하나예요.');
          if (a.p_note && String(a.p_note).length > 200) throw bad('메모는 200자까지예요.');
          ch.plan = a.p_plan; ch.plan_until = a.p_until || null; ch.plan_note = a.p_note || null; putLog('church-plan', ch.id + '=' + a.p_plan); return ok(cList());
        }
        if (name === 'admin_church_rename') {
          const ch = church(a.p_id), n = String(a.p_name || '').trim();
          if (n.length < 1 || n.length > 40) throw bad('교회 이름은 1~40자로 적어 주세요.');
          ch.name = n; putLog('church-rename', ch.id); return ok(cList());
        }
        if (name === 'admin_church_state') {
          const ch = church(a.p_id);
          if (a.p_status !== '열림' && a.p_status !== '멈춤') throw bad('상태는 열림 또는 멈춤이에요.');
          ch.status = a.p_status; putLog('church-state', ch.id + '=' + a.p_status); return ok(cList());
        }
        if (name === 'admin_church_code') {
          const ch = church(a.p_id), op = a.p_op || 'add';
          if (op === 'add') {
            const c = normCode(a.p_code);
            if (c.length < 3 || c.length > 30) throw bad('코드는 3~30자로 적어 주세요.');
            if (usedCodes.includes(c)) throw bad('이미 쓰는 코드예요.');
            usedCodes.push(c); ch.codes.push({ code: c, status: '열림' }); putLog('code-add', ch.id);
          } else {
            const x = ch.codes.find(k => k.code === normCode(a.p_code));
            if (!x) throw bad('그 코드를 찾지 못했어요.');
            x.status = op === 'stop' ? '멈춤' : '열림'; putLog('code-' + op, ch.id);
          }
          return ok(cList());
        }
        if (name === 'admin_church_delete_check' || name === 'admin_church_delete') {
          const ch = churches.find(c => c.id === a.p_id);
          if (!ch) throw bad('교회를 찾지 못했어요. 이미 지워졌을 수 있어요.');
          if (name === 'admin_church_delete_check') {
            return ok({ ok: true, name: ch.name, kind: ch.kind, status: ch.status, will: { members: ch.counts.members, admins: ch.counts.admins,
              households: ch.counts.households, didakoHouseholds: 0, communities: ch.id === 'c1' ? 1 : 0, applies: applies.filter(x => x.churchId === ch.id).length } });
          }
          if (String(a.p_confirm || '').trim() !== ch.name.trim()) throw bad('확인 글이 교회 이름과 맞지 않아요.');
          for (let i = applies.length - 1; i >= 0; i--) if (applies[i].churchId === ch.id) applies.splice(i, 1);
          accts.forEach(x => { if (x.church === ch.id) x.church = null; x.roles = x.roles.filter(r => r.church_id !== ch.id); });
          churches.splice(churches.indexOf(ch), 1); putLog('church-delete', 'kind=' + ch.kind); return ok(cList());
        }
        if (name === 'admin_church_invite') {
          const ch = church(a.p_id);
          if (ch.status === '멈춤') throw bad('이 교회는 멈춰 있어요. 먼저 멈춤을 풀어 주세요.');
          ch.invite_pending = true; putLog('invite', ch.id);
          return ok({ token: 'demo-token-' + ch.id, expires: new Date(Date.now() + 7 * 864e5).toISOString() });
        }
      } catch (e) { return no(e); }
      no(err('PGRST202', 'not found', 404));
    }, 150))
  };
})();
