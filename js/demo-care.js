/* ?demo 가짜 서버에 개인정보 요청함·약관 동의·앱 오류(pray-for 061) 답을 더한다. 이름·이메일·글은 모두 지어낸 것이다.
   demo.js의 AdminDemo.rpc를 감싸서, 이 파일이 아는 함수만 대신 답하고 나머지는 그대로 넘긴다(?demo가 아니면 아무것도 하지 않는다). */
(function () {
  const D = window.AdminDemo;
  if (!D) return;
  const q = new URLSearchParams(location.search), mode = D.mode, empty = mode === 'empty';
  const NAMES = ['admin_care_counts', 'admin_privacy_list', 'admin_privacy_add', 'admin_privacy_update', 'admin_terms_overview', 'admin_terms_version_add', 'admin_terms_lookup', 'admin_error_list', 'admin_error_resolve'];
  const bad = m => Object.assign(new Error('bad: ' + m), { message: 'bad: ' + m, code: 'P0001', status: 400 });
  const iso = (dayAgo, h) => new Date(Date.now() - dayAgo * 864e5 - (h || 0) * 36e5).toISOString();
  const kday = (plus) => new Date(Date.now() + 9 * 36e5 + (plus || 0) * 864e5).toISOString().slice(0, 10);
  let seq = 10;
  const req = empty ? [] : [
    { id: 1, at: iso(9), app: 'didako', kind: '삭제', text: '공동체에 남은 제 이름을 지워 주세요.', contact: '', due_on: kday(1), status: '처리 중', answer: '', memo: '공동체 모임장에게 확인 중', done_at: null, uid: '3f2a9c10-0000-0000-0000-000000000001', email: 'jiwoo.demo@example.com', provider: 'google', gone: false },
    { id: 2, at: iso(2), app: 'koide', kind: '열람', text: '', contact: '', due_on: kday(8), status: '새로', answer: '', memo: '', done_at: null, uid: '8b11d2e0-0000-0000-0000-000000000002', email: null, provider: 'kakao', gone: false },
    { id: 3, at: iso(12), app: 'email', kind: '처리 정지', text: '이용 통계에 제 기록을 쓰지 말아 주세요.', contact: 'minseo.demo@example.com', due_on: kday(-2), status: '새로', answer: '', memo: '', done_at: null, uid: null, email: null, provider: '', gone: false },
    { id: 4, at: iso(20), app: 'koide', kind: '정정', text: '가정 이름이 틀렸어요.', contact: '', due_on: kday(-10), status: '끝남', answer: '교회 관리자에게 알려 고쳤어요.', memo: '', done_at: iso(15), uid: null, email: null, provider: '', gone: true },
    { id: 5, at: iso(1), app: 'dokima', kind: '열람', text: '', contact: '', due_on: kday(9), status: '새로', answer: '', memo: '', done_at: null, uid: '9c22e3f0-0000-0000-0000-000000000005', email: null, provider: 'google', gone: false }];
  const vers = [{ ver: '2026-12-13', at: iso(0), note: '앱 오류 기록과 개인정보 요청함, 약관 동의 기록을 처리방침에 더했어요.', agreed: empty ? 0 : 240, koide: empty ? 0 : 131, didako: empty ? 0 : 83, dokima: empty ? 0 : 20, telio: empty ? 0 : 6 }];
  const errs = empty ? [] : [
    { id: 1, app: 'didako', place: 'note', msg: "TypeError: Cannot read properties of undefined (reading 'length')", src: 'note/index.html:4821:33', ver: 'note-v318', platform: 'ios-app', device: 'phone', browser: 'webview', first_at: iso(3), last_at: iso(0, 1), n: 17, in_days: 12, resolved_at: null },
    { id: 2, app: 'koide', place: 'app', msg: 'ReferenceError: <글> is not defined', src: 'app/koinonia-api.js:212:9', ver: 'v335', platform: 'web', device: 'pc', browser: 'chrome', first_at: iso(6), last_at: iso(1), n: 4, in_days: 4, resolved_at: null },
    { id: 3, app: 'didako', place: 'church', msg: 'TypeError: x is null for <메일> <숫자>', src: 'app/index.html:1904:12', ver: 'v320', platform: 'home', device: 'tablet', browser: 'safari', first_at: iso(10), last_at: iso(5), n: 2, in_days: 1, resolved_at: iso(4) },
    { id: 4, app: 'telio', place: '', msg: 'TypeError: undefined is not an object', src: 'care.js:88:12', ver: 'v21', platform: 'home', device: 'phone', browser: 'safari', first_at: iso(2), last_at: iso(1), n: 3, in_days: 3, resolved_at: null }];
  const list = () => ({ items: req.filter(r => r.status !== '끝남').sort((a, b) => a.due_on.localeCompare(b.due_on)).concat(req.filter(r => r.status === '끝남')).map(r => Object.assign({}, r)), today: kday(0) });
  const terms = () => {
    const today = kday(0), cur = vers.filter(v => v.ver <= today).sort((a, b) => b.ver.localeCompare(a.ver))[0];
    return { current: cur ? cur.ver : null, today, accounts: empty ? 0 : 480, items: vers.slice().sort((a, b) => b.ver.localeCompare(a.ver)).map(v => Object.assign({}, v)) };
  };
  function answer(name, a) {
    if (q.has('no061')) throw Object.assign(new Error('not found'), { message: 'not found', code: 'PGRST202', status: 404 });
    if (name === 'admin_care_counts') return { privacy_open: req.filter(r => r.status !== '끝남').length, privacy_late: req.filter(r => r.status !== '끝남' && r.due_on < kday(0)).length, privacy_soon: 0, errors_new: errs.filter(e => !e.resolved_at && Date.now() - new Date(e.last_at) < 864e5).length };
    if (name === 'admin_privacy_list') return list();
    if (name === 'admin_privacy_add') {
      if (!String(a.p_contact || '').trim()) throw bad('요청한 분의 연락처(이메일)를 적어 주세요.');
      const d = a.p_received || kday(0), due = new Date(Date.parse(d) + 10 * 864e5).toISOString().slice(0, 10);
      req.push({ id: ++seq, at: new Date(d).toISOString(), app: 'email', kind: a.p_kind, text: a.p_text || '', contact: a.p_contact, due_on: due, status: '새로', answer: '', memo: '', done_at: null, uid: null, email: null, provider: '', gone: false });
      return list();
    }
    if (name === 'admin_privacy_update') {
      const r = req.find(x => x.id === a.p_id);
      if (!r) throw bad('요청을 찾지 못했어요.');
      if (a.p_status === '끝남' && !a.p_answer && r.app !== 'email') throw bad('끝내기 전에 요청한 분께 보일 답을 적어 주세요.');
      r.done_at = a.p_status === '끝남' ? (r.status === '끝남' ? r.done_at : new Date().toISOString()) : null;
      r.status = a.p_status; r.answer = a.p_answer; r.memo = a.p_memo;
      return list();
    }
    if (name === 'admin_terms_overview') return terms();
    if (name === 'admin_terms_version_add') {
      if (!a.p_ver || a.p_ver < kday(0)) throw bad('시행일은 오늘이나 그 뒤로 골라 주세요.');
      if (vers.some(v => v.ver >= a.p_ver)) throw bad('이미 그날이나 그 뒤의 판이 있어요.');
      vers.push({ ver: a.p_ver, at: new Date().toISOString(), note: a.p_note, agreed: 0, koide: 0, didako: 0, dokima: 0, telio: 0 });
      return terms();
    }
    if (name === 'admin_terms_lookup') {
      const s = String(a.p_q || '').toLowerCase();
      if (s.length < 3) throw bad('이메일이나 계정 번호를 3자 이상 적어 주세요.');
      const pool = [{ uid: '3f2a9c10-0000-0000-0000-000000000001', email: 'jiwoo.demo@example.com', created_at: iso(40), consents: [{ ver: '2026-12-13', app: 'didako', at: iso(0, 3) }] },
        { uid: '8b11d2e0-0000-0000-0000-000000000002', email: 'doyoon.demo@example.com', created_at: iso(70), consents: [] }];
      return { items: pool.filter(p => p.email.includes(s) || p.uid.startsWith(s)) };
    }
    if (name === 'admin_error_list') {
      const days = a.p_days || 7;
      return { items: errs.filter(e => (!a.p_app || e.app === a.p_app) && Date.now() - new Date(e.last_at) < days * 864e5).map(e => Object.assign({}, e)).sort((x, y) => (!!x.resolved_at - !!y.resolved_at) || y.last_at.localeCompare(x.last_at)), days, today: kday(0) };
    }
    if (name === 'admin_error_resolve') {
      const e = errs.find(x => x.id === a.p_id); if (!e) throw bad('오류를 찾지 못했어요.');
      e.resolved_at = a.p_on ? new Date().toISOString() : null; return { ok: true };
    }
  }
  const orig = D.rpc;
  D.rpc = (name, a) => {
    if (!NAMES.includes(name) || mode === 'out' || mode === 'notadmin' || mode === 'error') return orig(name, a);
    return new Promise((ok, no) => setTimeout(() => { try { ok(JSON.parse(JSON.stringify(answer(name, a || {})))); } catch (e) { no(e); } }, 120));
  };
})();
