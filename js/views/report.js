/* 리포트: 교회가 의뢰한 이름 없는 설문(코이노비아 리포트)과 교육(교사 세미나 T, 리더 세미나 L, 부모 세미나 P)을 다룬다. 수락하고, 입금을 확인하고, 초안을 읽고 고쳐 보낸다. 보낸 뒤에는 해설 강의 자료를 만든다.
   담당자 연락처, 의뢰 메모, 이름 없는 응답은 화면 메모리에서만 쓴다(저장소에 적지 않는다). 글은 모두 textContent로만 넣는다(UI.el).
   교회끼리 순위나 비교는 없다. 목록은 서버가 준 순서(새 것이 위) 그대로다. */
(function () {
  const { el, toast } = UI;
  const SITE = 'https://koinobia.com/report';
  const STATE = { new: '새 의뢰', accepted: '확인 기다림', open: '응답 받는 중', few: '응답 부족', closed: '만드는 중', draft: '읽고 보내기', sent: '보냄', rejected: '거절', cancelled: '취소' };
  const PRODUCT = { A: '교인 전체', B: '섬기는 사람', C: '새가족', all: '교회 종합', T: '교사 세미나', L: '리더 세미나', P: '부모 세미나' };
  // 세미나마다 다른 것. noTime은 설문에서 시간을 묻지 않는 세미나가 시간을 비웠을 때의 말이다. 주제는 koinobia-report의 report/topics, 설정 이름은 서버의 report_setting과 같다
  const SEM = {
    T: { name: '교사 세미나', field: '교사', who: '선생님', key: 't', url: 'teacher-seminar', noTime: '정하지 않음 (60분)', topic: { recall: '아이들이 기억하는 공과', wait: '묻고 기다리는 공과', plan: '공과 30분 다시 짜기', focus: '떠드는 반 이끌기',
      live: '주일에서 평일로 이어지는 공과', level: '수준이 다른 아이들과 함께 배우기', unsure: '모르는 질문을 받았을 때', stay: '새 친구가 머무는 반', absent: '오지 않는 아이에게 다가가기', parent: '부모와 함께 가르치기', begin: '처음 맡은 교사의 첫 달', last: '오래 섬기는 교사 모임' } },
    L: { name: '리더 세미나', field: '리더', who: '리더', key: 'l', url: 'leader-seminar', noTime: '정하지 않음 (60분)', topic: { open: '말문이 열리는 모임', share: '함께 말하는 모임', seek: '함께 답을 찾는 모임', life: '생활로 이어지는 나눔', back: '본문으로 돌아오는 모임', join: '새 사람이 머무는 모임', first: '처음 맡은 리더의 첫 달', care: '힘든 이야기를 듣는 모임' } },
    P: { name: '부모 세미나', field: '부모', who: '부모님', key: 'p', url: 'parent-seminar', noTime: '정하지 않음 (60분)', topic: { talk: '아이의 말이 길어지는 대화', calm: '화가 날 때 멈추는 연습', phone: '함께 정하는 휴대폰 약속', altar: '10분 가정예배' } }
  };
  const sem = o => SEM[o.product] || null;
  const isPack = o => !!(o.kit && o.kit.pack);   // 한 해 세미나
  const JOB = { mail_new: '새 의뢰 알림 메일', mail_accept: '수락 안내 메일', mail_note: '고칠 것 알림 메일', mail_open: '설문 링크 메일', mail_few: '응답 부족 알림 메일',
    analyze: '계산과 해설 초안', render: 'PDF 다시 만들기', mail_draft: '초안 완성 알림 메일', mail_send: '보고서 메일', mail_reject: '거절 메일', lecture: '강의 글 쓰기', mail_lecture: '강의 자료 메일',
    mail_after: '한 달 뒤 설문 메일', mail_after_done: '한 달 뒤 설문의 답 메일', mail_say: '후기 알림 메일' };
  const GROUPS = [['card', '요약'], ['rec', '제안'], ['text', '해설'], ['cross', '함께 본 결과'], ['plan', '할 일'], ['etc', '기타']];
  const EMAIL = /^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/;
  const CONFLICT = '다른 곳에서 먼저 고쳤어요';
  // 거절 까닭 고르기: [단추에 보이는 말, 거절 메일에 들어가는 글]
  const REJECT_WHY = [
    ['세 곳이 다 찼어요', '시범 기간에 맡기로 한 교회 세 곳이 모두 정해졌습니다. 다시 의뢰를 받게 되면 koinobia.com/report 에 안내하겠습니다.'],
    ['교회를 확인하지 못했어요', '적어 주신 내용만으로는 어느 교회의 의뢰인지 확인하지 못했습니다. 교회 이름과 담당자를 답장으로 알려 주시면 다시 살펴보겠습니다.'],
    ['날짜를 맞추기 어려워요', '원하시는 날짜에 맞추어 설문을 준비하기 어렵습니다.']
  ];

  const kept = {};   // 고치는 중인 해설: kept[의뢰] = {rev, texts}. 메뉴를 옮겼다 와도 남는다
  window.addEventListener('beforeunload', e => { if (Object.keys(kept).length) { e.preventDefault(); e.returnValue = ''; } });

  // ---- 도우미 ----
  const kst = ms => new Date(ms + 9 * 36e5);
  const today = plus => kst(Date.now() + (plus || 0) * 864e5).toISOString().slice(0, 10);
  function md(v) {
    const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(v || '');
    if (m) return (+m[1]) + '월 ' + (+m[2]) + '일';
    const t = Date.parse(v || '');
    if (isNaN(t)) return '';
    const d = kst(t);
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  }
  const won = n => (Number(n) || 0).toLocaleString('ko-KR') + '원';
  const product = o => (o.product === 'dept' ? '부서 리포트 (' + (o.dept || '부서') + ')' : PRODUCT[o.product] || o.product);
  const kindName = (o, k) => (SEM[k] ? SEM[k].who : k === 'dept' ? o.dept || '부서' : PRODUCT[k] || k);
  // 수락할 때 고르는 교회 번호
  function churchLabel(c) {
    const t = Date.parse(c.last || ''), d = isNaN(t) ? null : kst(t);
    return c.code + ' ' + c.name + (c.dept ? ' ' + c.dept : '') + (d ? ', ' + d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월에 의뢰' : '') + (c.same ? ' (이름이나 이메일이 같음)' : '');
  }
  const ro = n => (/[036]$/.test(String(n)) ? '으로' : '로');   // 번호 뒤 조사
  const ended = o => ['sent', 'rejected', 'cancelled'].includes(o.status) && !((o.status === 'sent' || o.status === 'rejected') && o.job);
  const pending = (o, kind) => !!o.job && o.job.kind === kind && o.job.state !== 'fail';
  const failed = o => !!o.job && o.job.state === 'fail' && o.status !== 'cancelled';
  const lectureJob = o => !!o.job && (o.job.kind === 'lecture' || o.job.kind === 'mail_lecture');   // 보낸 뒤의 강의 자료 일. 교회에 보내는 일이 아니다
  const sumN = o => (o.surveys || []).reduce((s, x) => s + (Number(x.n) || 0), 0);
  const noteOpen = o => !!o.church_note && !o.church_ok;

  function next(o) {
    if (failed(o)) return lectureJob(o) ? '강의 자료 실패, 다시 하기' : '실패한 일 다시 하기';
    switch (o.status) {
      case 'new': return '수락하거나 거절하기';
      case 'accepted':
        if (noteOpen(o)) return '고칠 곳이 있어요. 고친 뒤 다시 확인받기';
        if (!o.paid) return o.church_ok ? '입금 확인하기' : '입금 확인하기 (교회 확인도 기다려요)';
        return o.church_ok ? '설문 여는 중' : '교회 확인 기다리기';
      case 'open': return sumN(o) + '명 답함, ' + md(o.close_on) + '까지';
      case 'few': return sem(o) ? '기간을 늘리거나 주제 고르기' : '기간을 늘릴지 정하기';
      case 'closed': return sem(o) ? '자료 만드는 중' : '보고서 만드는 중';
      case 'draft': return pending(o, 'mail_send') ? '보내는 중' : '읽고 보내기';
      case 'sent': return pending(o, 'mail_send') ? '다시 보내는 중' : lectureJob(o) ? '강의 자료 만드는 중' : md(o.sent) + '에 보냄';
      case 'rejected': return pending(o, 'mail_reject') ? '거절 메일 보내는 중' : '할 일 없음';
      default: return '할 일 없음';
    }
  }
  function pill(o) {
    const todo = o.status === 'new' || o.status === 'few' || (o.status === 'draft' && !pending(o, 'mail_send'))
      || (o.status === 'accepted' && (!o.paid || noteOpen(o))) || failed(o);
    return el('span', { class: todo ? 'ch-todo' : 'ch-todo warn' }, STATE[o.status] || o.status);
  }

  const card = (...kids) => el('div', { class: 'card' }, ...kids);
  const form = (...kids) => el('div', { class: 'card aa-form' }, ...kids);
  const msg = t => el('p', { class: 'msg' }, t);
  const hint = t => el('p', { class: 'hint' }, t);
  const h2 = t => el('h2', null, t);
  const lab = t => el('p', { class: 'label' }, t);
  const actions = (...kids) => el('div', { class: 'actions' }, ...kids);

  function linkBox(name, url) {
    return el('div', { class: 'aa-link' }, lab(name), el('code', null, url),
      actions(el('button', { class: 'btn small', type: 'button', onclick: async () => {
        try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요.'); } catch (e) { toast('복사하지 못했어요. 링크를 길게 눌러 복사해 주세요.'); }
      } }, '링크 복사')));
  }

  // edu면 [교육] 메뉴다. 서버와 진행 순서는 리포트와 같고 보이는 의뢰만 나눈다. 분야(교사, 리더)는 목록에서 거르고, pick은 처음에 고를 분야다
  function render(d, edu, pick) {
    const NAME = edu ? '교육' : '리포트';
    const sec = el('section', { class: 'rp-sec' });
    if (d && d.error) {
      sec.replaceChildren(el('h1', null, NAME), card(msg(d.error)));
      return sec;
    }
    const st = { list: d.list, filter: 'live', field: SEM[pick] ? pick : '', view: 'list', cur: null, busy: false, err: '', confirm: null, form: {}, open: new Set(), rows: null, setting: null };
    let live = null;   // 글을 치는 동안 다시 그리지 않고 저장 막대와 보내기 칸만 바꾼다
    const redraw = () => { live = null; sec.replaceChildren(...build()); };

    // 서버를 부르는 동안 겹쳐 누르지 못하게 하고, 실패하면 입력값은 그대로 두고 알린다
    async function run(fn) {
      if (st.busy) return;
      st.busy = true; st.err = ''; redraw();
      try { await fn(); }
      catch (e) { st.err = e.message || '하지 못했어요.'; toast(st.err); }
      st.busy = false; redraw();
    }
    function act(fn, done) {
      return run(async () => {
        const r = await fn();
        st.confirm = null;
        if (r && 'result' in r) st.cur = r;
        else {
          try { st.cur = await api.reportGet(st.cur.id); }
          catch (e) { st.err = '바뀐 내용을 다시 받지 못했어요. 새로 고침을 눌러 주세요.'; }
        }
        if (done) toast(done);
      });
    }
    const reloadList = () => run(async () => { st.list = await api.reportList(); });
    function fresh() { st.form = {}; st.rows = null; st.confirm = null; st.open = new Set(); st.err = ''; }
    function toList(reload) {
      st.view = 'list'; st.cur = null; fresh(); redraw(); window.scrollTo(0, 0);
      if (reload) reloadList();
    }
    const openOrder = id => run(async () => {
      const o = await api.reportGet(id);
      fresh(); st.cur = o; st.view = 'detail'; window.scrollTo(0, 0);
    });

    // ---- 확인 단계 ----
    const btn = (label, onclick, o) => el('button', { class: 'btn small' + (o && o.cls ? ' ' + o.cls : ''), type: 'button', disabled: st.busy || !!(o && o.off), onclick }, label);
    const ask = name => () => { st.confirm = name; st.err = ''; redraw(); };
    const back = () => btn('돌아가기', () => { st.confirm = null; st.err = ''; redraw(); }, { cls: 'ghost' });
    const sure = (text, ok, fn) => el('div', { class: 'aa-link' }, msg(text), actions(btn(ok, fn), back()));

    function field(label, key, attrs, init) {
      const id = 'rp-f-' + key;
      if (st.form[key] === undefined) st.form[key] = init == null ? '' : String(init);
      const inp = el(attrs.rows ? 'textarea' : 'input', Object.assign({ class: 'field' + (attrs.rows ? ' pv-text' : ''), id }, attrs));
      inp.value = st.form[key];
      inp.addEventListener('input', () => { st.form[key] = inp.value; });
      return [el('label', { class: 'f', for: id }, label), inp];
    }

    // ---- 목록 ----
    function listView() {
      const items = ((st.list && st.list.items) || []).filter(o => (edu ? sem(o) && (!st.field || o.product === st.field) : !sem(o)));
      const liveOnes = items.filter(o => !ended(o)), doneOnes = items.filter(ended);
      const shown = st.filter === 'live' ? liveOnes : doneOnes;
      const out = [UI.withInfo(el('h1', null, NAME), [edu ? '교회가 koinobia.com에서 보낸 세미나 의뢰를 다뤄요. 수락하고, 만들어진 자료를 읽어 본 뒤 보내요.' : '교회가 koinobia.com에서 보낸 설문 의뢰를 다뤄요. 수락하고, 입금을 확인하고, 초안을 읽고 고쳐서 보내요.',
        edu ? '설문, 자료 만들기, 메일은 일꾼이 아침 8시부터 밤 11시까지 10분마다 확인해서 해요.' : '계산, 해설 초안, PDF, 메일은 일꾼이 아침 8시부터 밤 11시까지 10분마다 확인해서 해요.'], { label: NAME + ' 도움말' }),
      el('p', { class: 'aa-sum' }, '진행 중 ' + liveOnes.length + '건')];
      const hour = kst(Date.now()).getUTCHours(), seen = Date.parse(st.list.worker_seen || '');
      if (!st.list.worker_key) out.push(el('div', { class: 'card st-note bad' }, msg('일꾼 열쇠가 아직 없어요. 메일과 보고서가 만들어지지 않아요. docs/setup.md의 리포트 순서를 확인해 주세요.')));
      else if (hour >= 9 && hour < 23 && (isNaN(seen) || Date.now() - seen > 36e5)) {
        const t = isNaN(seen) ? '' : ' 마지막 확인: ' + md(st.list.worker_seen) + ' ' + kst(seen).toISOString().slice(11, 16);
        out.push(el('div', { class: 'card st-note bad' }, msg('일꾼이 한 시간 넘게 확인하러 오지 않았어요. 구글 클라우드의 koinobia-report에서 Cloud Run 작업 report-worker를 확인해 주세요.' + t)));
      }
      const shut = edu ? Object.entries(SEM).filter(([k, x]) => !(st.list.fields ? st.list.fields[k] : st.list[x.key + '_accepting'])).map(([, x]) => x) : [];   // 서버는 분야마다 받는지를 fields에 담아 준다
      if (edu ? shut.length : !st.list.accepting) out.push(hint('지금은 ' + (edu && shut.length < Object.keys(SEM).length ? shut.map(x => x.field).join(', ') + ' 분야의 ' : '') + '새 의뢰를 받지 않아요. 설정에서 바꿀 수 있어요.'));
      const tab = (k, label, key) => el('button', { class: 'btn small ghost', type: 'button', 'aria-pressed': String(st[key || 'filter'] === k), onclick: () => { st[key || 'filter'] = k; redraw(); } }, label);
      if (edu) out.push(el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '분야' }, tab('', '모든 분야', 'field'), ...Object.entries(SEM).map(([k, x]) => tab(k, x.field, 'field'))));
      out.push(el('div', { class: 'aa-acts fb-bar', role: 'group', 'aria-label': '거르기' }, tab('live', '진행 중 ' + liveOnes.length), tab('done', '끝난 것 ' + doneOnes.length)));
      out.push(actions(
        btn('의뢰 직접 넣기', () => { fresh(); st.view = 'add'; redraw(); window.scrollTo(0, 0); }),
        btn('설정', () => run(async () => { const s = await api.reportSettingGet(); fresh(); st.setting = s; st.view = 'setting'; window.scrollTo(0, 0); }), { cls: 'ghost' }),
        btn('새로 고침', reloadList, { cls: 'ghost' })));
      if (st.err) out.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      if (!shown.length) out.push(card(el('p', { class: 'msg us-empty' }, st.filter === 'live' ? '진행 중인 의뢰가 없어요.' : '끝난 의뢰가 없어요.')));
      else out.push(el('div', { class: 'nw-cards' }, ...shown.map(o => el('article', { class: 'nw-card' },
        el('button', { class: 'nw-card-main', type: 'button', onclick: () => openOrder(o.id) },
          el('span', { class: 'nw-card-title' }, o.church), el('span', { class: 'nw-card-sum' }, edu ? sem(o).field + ' ' + ((o.expected || {})[o.product] || 0) + '명' + (isPack(o) ? ', 한 해 세미나' : '') : product(o))),
        el('div', { class: 'nw-card-foot' }, pill(o), el('span', { class: 'nw-card-meta' }, next(o)))))));
      return out;
    }

    // ---- 상세 ----
    function jobBox(o) {
      const j = o.job;
      if (!j || o.status === 'cancelled') return null;
      const name = JOB[j.kind] || j.kind;
      if (j.state === 'fail') {
        return el('div', { class: 'card st-note bad' }, msg(name + ': 실패했어요.'), j.note ? msg(j.note) : null,
          actions(btn('다시 하기', () => act(() => api.reportRetry(o.id), '다시 하도록 줄에 세웠어요.'))));
      }
      return el('div', { class: 'card st-note' }, msg(name + ': 기다리는 중이에요. 일꾼이 10분마다 확인해요.'), j.note ? hint('지난번 까닭: ' + j.note) : null);
    }

    function info(o) {
      const rows = [];
      const add = (k, v, cls) => rows.push(el('dt', null, k), el('dd', cls ? { class: cls } : null, v || '-'));
      const ex = o.expected || {};
      add('담당자', o.name);
      add('이메일', o.email ? el('a', { class: 'aa-a', href: 'mailto:' + encodeURIComponent(o.email).replace(/%40/g, '@') }, o.email) : '');
      add('전화', o.phone ? el('a', { class: 'aa-a', href: 'tel:' + o.phone.replace(/[^\d+]/g, '') }, o.phone) : '');
      add('대상 인원', ['dept', 'A', 'B', 'C', ...Object.keys(SEM)].filter(k => ex[k] != null).map(k => kindName(o, k) + ' ' + ex[k] + '명').join(', '));
      add('원하는 날', md(o.want));
      if (sem(o)) {
        const k = o.kit || {}, by = sem(o).who + '들 답으로 정하기';
        if (k.pack) add('상품', '한 해 세미나 (네 주제와 한 해 계획표)');
        add(k.pack ? '첫 주제' : '주제', sem(o).topic[k.topic] || by);
        add('시간', k.minutes ? k.minutes + '분' : by);
      } else add('해설 강의', o.lecture ? '원해요' : '원하지 않아요');
      add('메모', o.memo, 'fb-text');
      if (o.status === 'rejected' && o.reject_note) add('거절 까닭', o.reject_note, 'fb-text');
      add('금액', o.price == null ? '' : won(o.price));
      add('응답 기간', o.days ? o.days + '일' : '');
      return card(el('dl', { class: 'ap-info' }, ...rows));
    }

    // 거절 확인 칸: 치던 글과 체크는 st.form에 두어 다시 그려도 남는다
    function rejectBox(o) {
      const note = field('거절 까닭 (선택)', 'note', { rows: '4', maxlength: '300' });
      const chips = el('div', { class: 'ch-todos' }, ...REJECT_WHY.map(([name, text]) => btn(name, () => {
        st.form.note = note[1].value = text;
        note[1].focus();
      }, { cls: 'ghost' })));
      const mail = el('input', { type: 'checkbox', disabled: !o.email });
      mail.checked = !!o.email && st.form.mail !== false;
      mail.addEventListener('change', () => { st.form.mail = mail.checked; });
      return el('div', { class: 'aa-link aa-form' }, msg('거절하면 이 의뢰는 끝나요.'), chips, ...note,
        hint('적은 글은 메일에 그대로 들어가요. 교회에 보내는 글이라 ~습니다로 적어 주세요.'),
        el('label', { class: 'check' }, mail, '담당자에게 거절 메일 보내기'),
        hint(o.email ? '장난이나 시험 의뢰면 꺼 주세요.' : '담당자 이메일이 없어 메일을 보낼 수 없어요.'),
        hint('메일은 08시부터 23시 사이에 10분마다 보내요.'),
        actions(btn('거절하기', () => {
          const send = mail.checked, text = String(st.form.note || '').trim();
          act(() => api.reportReject(o.id, send, text), send ? '거절했어요. 메일을 보낼 줄에 세웠어요.' : '거절했어요.');
        }), back()));
    }

    function newPart(o) {
      const price = field('금액(원)', 'price', { type: 'number', min: '0', max: '10000000', step: '100' }, o.price);
      const days = field('응답 기간(일)', 'days', { type: 'number', min: '3', max: '60' }, 14);
      const vals = () => {
        const p = Number(st.form.price), n = Number(st.form.days);
        return String(st.form.price).trim() !== '' && Number.isInteger(p) && p >= 0 && p <= 10000000 && Number.isInteger(n) && n >= 3 && n <= 60 ? { p, n } : null;
      };
      const v = vals();
      // 예전 서버는 churches를 주지 않는다. 그때는 칸을 그리지 않고 교회를 보내지 않는다
      const churches = Array.isArray(o.churches) ? o.churches : null;
      let pickBox = [], pick = null;
      if (churches && churches.length) {
        const same = churches.some(c => c.same);
        const opts = [...(same ? [['', '골라 주세요']] : []), ['new', '새 교회'], ...churches.map(c => [c.id, churchLabel(c)])];
        if (!opts.some(x => x[0] === st.form.churchNo)) st.form.churchNo = opts[0][0];
        pick = el('select', { class: 'field', id: 'rp-f-churchNo' }, ...opts.map(([val, t]) => el('option', { value: val }, t)));
        pick.value = st.form.churchNo;
        pick.addEventListener('change', () => { st.form.churchNo = pick.value; });
        pickBox = [el('label', { class: 'f', for: 'rp-f-churchNo' }, '교회 번호'), pick, hint('전에 의뢰한 교회면 골라 주세요. 이름이 같아도 다른 교회일 수 있어요.')];
      }
      const chosen = () => (!churches ? undefined : !pick || st.form.churchNo === 'new' ? null : st.form.churchNo);
      const numberText = () => {
        const id = chosen();
        if (id === undefined) return '';
        if (id === null) return '새 교회 번호를 만들고, ';
        const c = churches.find(x => x.id === id);
        return c.code + '-' + c.next + ro(c.next) + ' 번호를 붙이고, ';
      };
      const choose = () => actions(btn('수락', () => {
        if (!vals()) { st.err = '금액과 응답 기간을 다시 확인해 주세요.'; toast(st.err); return redraw(); }
        if (chosen() === '') { st.err = '교회 번호를 골라 주세요.'; toast(st.err); return redraw(); }
        st.err = '';
        ask('accept')();
      }), btn('거절', ask('reject'), { cls: 'ghost warn' }));
      let foot;
      if (st.confirm === 'accept' && v && chosen() !== '') {
        const church = chosen();
        foot = sure(won(v.p) + ', ' + v.n + '일로 수락해요. ' + numberText() + (sem(o) && (o.expected || {})[o.product] < 10 ? '담당자에게 안내 메일을 보내고, ' + (v.p ? '입금을 확인하면 ' : '바로 ') + '자료를 만들어요.' : '기본 문항을 만들어 담당자에게 안내 메일을 보내요.'), '수락하기', () => act(() => api.reportAccept(o.id, v.p, v.n, church), '수락했어요.'));
        // 값을 다시 고치면 확인 상자를 거둔다(치던 칸은 그대로 두려고 다시 그리지 않는다)
        const drop = () => { st.confirm = null; if (foot.isConnected) foot.replaceWith(foot = choose()); };
        [price[1], days[1]].forEach(i => i.addEventListener('input', drop));
        if (pick) pick.addEventListener('change', drop);
      } else if (st.confirm === 'reject') {
        foot = rejectBox(o);
      } else foot = choose();
      return [form(h2('수락 또는 거절'), ...price, ...days, ...pickBox, hint('시범이면 금액을 0으로 적어 주세요. 0원이면 입금 확인 없이 진행해요.'), foot)];
    }

    function questionPart(o, s) {
      const qs = o.questions && o.questions[s.kind];
      if (!qs) return null;
      const key = 'q:' + s.id;
      if (!st.form[key]) st.form[key] = JSON.parse(JSON.stringify(qs));
      const draft = st.form[key];
      const bind = (inp, obj, k) => { inp.value = obj[k]; inp.addEventListener('input', () => { obj[k] = inp.value; }); return inp; };
      const body = [];
      draft.forEach((q, i) => {
        const id = 'rp-q-' + s.id + '-' + i;
        body.push(el('label', { class: 'f', for: id }, (i + 1) + '번 문항'), bind(el('textarea', { class: 'field pv-text', id, maxlength: '120', rows: '2' }), q, 'title'));
        [['opts', '보기'], ['rows', '항목'], ['ends', '양 끝 말']].forEach(([k, name]) => {
          if (!q[k]) return;
          body.push(lab(name), ...q[k].map((x, j) => bind(el('input', { class: 'field', type: 'text', maxlength: '120', 'aria-label': (i + 1) + '번 문항 ' + name + ' ' + (j + 1) }), q[k], j)));
        });
      });
      body.push(actions(btn(kindName(o, s.kind) + ' 문항 저장', () => {
        const out = JSON.parse(JSON.stringify(qs));
        let blank = false;
        out.forEach((q, i) => {
          if (q.title !== undefined) { q.title = String(draft[i].title).trim(); if (!q.title) blank = true; }
          ['opts', 'rows', 'ends'].forEach(k => { if (q[k]) q[k] = draft[i][k].map(x => { const t = String(x).trim(); if (!t) blank = true; return t; }); });
        });
        if (blank) { st.err = '빈 칸이 있어요.'; toast(st.err); return redraw(); }
        act(async () => { const r = await api.reportQuestions(s.id, out); delete st.form[key]; return r; }, '문항을 저장했어요.');
      })));
      const box = el('details', { class: 'aa-log', open: st.open.has(s.kind) }, el('summary', null, kindName(o, s.kind) + ' 문항 ' + qs.length + '개' + (s.ver != null ? ', ' + s.ver + '판' + (s.edited ? '(글 고침)' : '') : '')), el('div', { class: 'aa-form' }, ...body));
      box.addEventListener('toggle', () => { if (box.open) st.open.add(s.kind); else st.open.delete(s.kind); });
      return box;
    }

    function acceptedPart(o) {
      const money = [h2('입금')];
      if (!Number(o.price)) money.push(msg('비용이 0원이라 입금 확인이 필요 없어요.'));
      else if (!o.paid) {
        money.push(msg(won(o.price) + ', 아직 확인 전이에요.'));
        money.push(st.confirm === 'paid'
          ? sure(!(o.surveys || []).length ? '입금을 확인하면 바로 자료를 만들기 시작해요.' : o.church_ok ? '입금을 확인하면 바로 설문이 열리고 담당자에게 링크를 메일로 보내요.' : '입금을 확인한 것으로 적어요. 교회가 문항을 확인하면 설문이 열려요.', '확인했어요', () => act(() => api.reportPaid(o.id, true), '입금을 확인했어요.'))
          : actions(btn('입금 확인', ask('paid'))));
      } else money.push(msg(md(o.paid) + '에 입금을 확인했어요.'), actions(btn('입금 확인 취소', () => act(() => api.reportPaid(o.id, false), '입금 확인을 취소했어요.'), { cls: 'ghost' })));
      if (!(o.surveys || []).length) return [form(...money, hint('10명보다 적어 설문을 하지 않아요. 입금을 확인하면 바로 자료를 만들어요.'))];
      const church = [h2('교회 확인'), msg(o.church_ok ? md(o.church_ok) + '에 교회가 문항을 확인했어요.' : '교회가 아직 확인하지 않았어요.'),
        msg(o.slip ? '응답은 QR 쪽지로 받아요. 한 사람에 한 장씩 나눠 줘요.' : '응답은 링크 하나로 받아요.')];
      if (o.church_note) church.push(lab(o.church_ok ? '전에 적은 고칠 곳' : '교회가 적은 고칠 곳'), el('p', { class: 'fb-text' }, o.church_note));
      church.push(linkBox('교회 화면', SITE + '/c/#' + o.token));
      const qs = form(h2('문항 글'), hint('글만 고칠 수 있어요. 문항 수, 보기 수, 차례는 바꿀 수 없어요. 저장하면 교회 확인이 풀리고, 다시 확인해 달라는 메일이 가요.'),
        ...(o.surveys || []).map(s => questionPart(o, s)));
      return [form(...money), form(...church), qs];
    }

    function countTable(o) {
      const th = t => el('th', { scope: 'col' }, t);
      return [el('div', { class: 'card st-tbl-wrap' }, el('table', { class: 'st-tbl' },
        el('thead', null, el('tr', null, th('설문'), th('답함'), th('대상'))),
        el('tbody', null, ...(o.surveys || []).map(s => el('tr', null, el('td', null, kindName(o, s.kind)), el('td', null, s.n + '명'), el('td', null, ((o.expected || {})[s.kind] || 0) + '명')))))),
      hint(sem(o) ? '10명 이상 답해야 그 답으로 ' + (isPack(o) ? '차례를' : '주제를') + ' 정할 수 있어요.' : '설문마다 10명 이상 답해야 보고서를 만들 수 있어요.')];
    }

    function dateCard(o, title, init, note, label, done) {
      const date = field('마감일', 'date', { type: 'date', min: today(), max: today(90) }, init);
      return form(title ? h2(title) : null, ...date, hint(note), actions(btn(label, () => {
        const v = st.form.date;
        if (!v) { st.err = '마감일을 골라 주세요.'; toast(st.err); return redraw(); }
        act(async () => { const r = await api.reportExtend(o.id, v); delete st.form.date; return r; }, done);
      })));
    }

    function openPart(o) {
      return [...countTable(o),
        form(...(o.slip ? [msg('QR 쪽지로 받는 설문이에요. 담당자가 교회 화면에서 쪽지를 인쇄해 한 사람에 한 장씩 나눠 줘요.')]
          : (o.surveys || []).map(s => (o.links && o.links[s.kind] ? linkBox(kindName(o, s.kind) + ' 설문', SITE + '/s/#' + o.links[s.kind]) : null))), linkBox('교회 화면', SITE + '/c/#' + o.token)),
        dateCard(o, null, o.close_on, '고른 날 밤 12시에 닫혀요.', '마감일 바꾸기', '마감일을 바꿨어요. 담당자에게 메일로 알려요.'),
        card(st.confirm === 'close'
          ? sure('지금 닫으면 더 답할 수 없어요. 10명보다 적게 답한 설문이 있으면 응답 부족으로 멈춰요.', '닫기 확정', () => act(() => api.reportClose(o.id), '설문을 닫았어요.'))
          : actions(btn('지금 닫기', ask('close'), { cls: 'ghost' })))];
    }

    // 세미나: 주제와 시간을 고르고 자료를 만든다. 10명 이상 답했으면 비워 두어 답으로 정하게 할 수 있다
    function topicPart(o) {
      const enough = (o.surveys || []).some(s => s.n >= 10), k = o.kit || {}, f = st.form, pack = isPack(o), S = sem(o);
      if (f.topic === undefined) { f.topic = k.topic || ''; f.minutes = k.minutes ? String(k.minutes) : ''; }
      const pick = (label, key, opts, none) => {
        const id = 'rp-f-' + key;
        const s = el('select', { class: 'field', id }, el('option', { value: '' }, enough ? (key === 'minutes' && S.noTime) || S.who + '들 답으로 정하기' : none || '골라 주세요'), ...opts.map(([v, t]) => el('option', { value: v }, t)));
        s.value = f[key];
        s.addEventListener('change', () => { f[key] = s.value; });
        return [el('label', { class: 'f', for: id }, label), s];
      };
      return form(h2(o.status === 'few' ? (pack ? '시간을 골라 만들기' : '주제를 골라 만들기') : (pack ? '첫 주제나 시간 바꾸기' : '주제나 시간 바꾸기')), ...pick(pack ? '첫 주제' : '주제', 'topic', Object.entries(S.topic), pack ? '정해 둔 차례로 하기' : ''), ...pick('시간', 'minutes', [['30', '30분'], ['60', '60분']]),
        hint(enough ? '바꾸면 자료를 처음부터 다시 만들어요.' : '답이 10명보다 적어 그래프 없이 만들어요. 교회에 물어보고 골라 주세요.'),
        actions(btn('이대로 만들기', () => {
          if (!enough && ((!f.topic && !pack) || !f.minutes)) { st.err = pack ? '시간을 골라 주세요.' : '주제와 시간을 골라 주세요.'; toast(st.err); return redraw(); }
          act(async () => { const r = await api.reportTopic(o.id, f.topic, f.minutes ? Number(f.minutes) : null); delete f.topic; delete f.minutes; f.read = false; return r; }, '자료를 만들 줄에 세웠어요.');
        }, { cls: 'ghost' })));
    }

    // 세미나의 자료: 읽고 보낸다. 글을 고치는 칸은 없다
    function kitPart(o) {
      const r = o.result, t = (r && r.stats && r.stats.T) || null;
      if (!t) return [card(msg('자료가 아직 없어요.'))];
      const sending = pending(o, 'mail_send'), flags = r.flags || [], S = sem(o), pack = t.pack || null;
      const list = (name, a) => (a && a.length ? [lab(name), msg(a.map(x => x[0] + ' ' + x[1] + '명').join(', '))] : []);
      const out = [form(h2(pack ? '한 해 세미나' : S.topic[t.topic] || t.topic),
        pack ? el('ol', { class: 'rp-pack' }, ...pack.map(x => el('li', null, S.topic[x] || x))) : null,
        msg((pack ? '한 번에 ' : '') + t.minutes + '분. ' + (t.why === 'answers' ? S.who + ' ' + t.n + '명의 답으로 ' + (pack ? '차례를 ' : '') + '정했어요.' : t.why === 'default' ? (pack ? '정해 둔 차례로 만들었어요.' : '답으로 정하지 못해 기본 주제로 만들었어요.') : pack ? '고른 주제를 첫 번으로 놓았어요.' : '고른 주제로 만들었어요.')),
        ...list('어려운 것', t.hard), ...list('있었으면 하는 것', t.want), ...list('잘되고 있는 것', t.good), ...list('낼 수 있는 시간', t.time),
        t.n ? hint('3명보다 적게 고른 답은 나오지 않아요.') : null,
        actions(btn(pack ? '계획표, 대본, 활동지 받기' : '대본과 활동지 받기', () => download(o))), hint('PDF ' + (r.pages || 0) + '쪽이에요. 발표 자료(파워포인트)와 발표 화면까지 모두 자료 완성 메일에 붙여 코이노비아 메일함으로 보내 두었어요.' + (pack ? ' 네 주제의 파일은 압축 파일 하나로 묶어 보내요.' : '')))];
      if (flags.length) out.push(el('div', { class: 'card st-note bad' }, ...flags.map(f => msg(f.kind + ': ' + f.note))));
      if (o.status === 'draft' && !sending) out.push(topicPart(o));
      const check = el('input', { type: 'checkbox' });
      check.checked = !!st.form.read;
      const why = el('p', { class: 'hint' }), label = o.status === 'sent' ? '다시 보내기' : '보내기';
      const reason = () => (sending ? '보낼 준비를 했어요. 일꾼이 메일을 보내요.' : !o.email ? '담당자 이메일이 없어요.' : !st.form.read ? '끝까지 읽었다고 체크해 주세요.' : '');
      const send = btn(label, ask('send'));
      const paint = () => { const t2 = reason(); send.disabled = !!t2 || st.busy; why.textContent = t2; why.hidden = !t2; };
      check.addEventListener('change', () => { st.form.read = check.checked; st.confirm = null; redraw(); });
      paint();
      out.push(form(h2(label), o.status === 'sent' ? msg(md(o.sent) + '에 보냈어요.') : null, el('label', { class: 'check' }, check, '끝까지 읽었습니다'),
        st.confirm === 'send' && !reason() ? sure(o.email + (pack ? '로 한 해 계획표와 압축 파일을 메일로 보내요.' : '로 파일 네 개를 메일로 보내요.'), '메일 보내기', () => act(async () => { const x = await api.reportSend(o.id, true); st.form.read = false; return x; }, '보낼 준비를 했어요. 일꾼이 메일을 보내요.')) : actions(send), why));
      return out;
    }

    // 세미나 한 달 뒤의 짧은 설문과 교회 담당자의 후기. 옛 서버는 after를 주지 않아 칸을 그리지 않는다
    function afterPart(o) {
      const a = o.after;
      if (o.status !== 'sent' || a === undefined) return null;
      const out = [h2('한 달 뒤 설문')];
      if (a && a.state === 'open') out.push(msg(md(a.close_on) + '까지 받아요. 지금 ' + a.n + '명이 답했어요.'));
      else if (a && a.state === 'closed') {
        if (a.sums) a.sums.forEach(q => out.push(lab(q.title), msg(q.rows.filter(x => x[1] != null).map(x => x[0] + ' ' + x[1] + '명').join(', ') || '3명 이상 고른 답이 없어요.')));
        else out.push(msg(a.asked ? a.n + '명이 답했어요. 10명보다 적어 세지 않았어요.' : '사람이 10명보다 적은 교회라 설문 없이 나눌 말과 후기 부탁만 보냈어요.'));
      } else {
        out.push(msg(!a ? '보낼 날을 아직 정하지 않았어요.' : a.state === 'off' ? '보내지 않기로 한 의뢰예요.' : md(a.due) + '에 담당자에게 메일이 가요.'),
          ...field('보낼 날', 'after', { type: 'date', min: today(), max: today(365) }, a && a.state === 'wait' ? a.due : today(28)),
          hint('세미나를 한 날에서 4주 뒤가 알맞아요. 오늘을 고르면 바로 보내요.'),
          actions(btn('이 날 보내기', () => {
            const v = st.form.after;
            if (!v) { st.err = '보낼 날을 골라 주세요.'; toast(st.err); return redraw(); }
            act(async () => { const r = await api.reportAfter(o.id, v); delete st.form.after; return r; }, '보낼 날을 정했어요.');
          }), a && a.state === 'wait' ? btn('보내지 않기', () => act(async () => { const r = await api.reportAfter(o.id, null); delete st.form.after; return r; }, '보내지 않기로 했어요.'), { cls: 'ghost' }) : null));
      }
      if (a && a.say) out.push(lab('후기'), msg(a.say), hint(a.say_ok ? '사이트에 실어도 된다고 했어요. 교회 이름은 ' + (a.say_named ? '함께 적어도 돼요.' : '적지 말아 주세요.') : '사이트에 싣는 것은 허락하지 않았어요.'));
      return form(...out);
    }

    function fewPart(o) {
      const ok = (o.surveys || []).filter(s => s.n >= 10), short = (o.surveys || []).filter(s => !(s.n >= 10));
      let go = null;
      if (sem(o)) go = topicPart(o);
      else if (!ok.length) go = card(msg('10명 이상 답한 설문이 없어요. 기간을 늘리거나 의뢰를 취소해 주세요.'));
      else if (short.length) {
        go = card(st.confirm === 'go'
          ? sure(short.map(s => kindName(o, s.kind)).join(', ') + ' 설문은 빼고 보고서를 만들어요.', '만들기', () => act(() => api.reportGo(o.id), '보고서를 만들기 시작해요.'))
          : actions(btn('10명 이상 답한 설문으로 만들기', ask('go'), { cls: 'ghost' })));
      }
      return [...countTable(o), dateCard(o, '기간 늘리기', today(7), '설문이 다시 열리고, 새 마감일과 링크가 메일로 가요.', '기간 늘리기', '설문을 다시 열었어요.'),
        go, form(linkBox('교회 화면', SITE + '/c/#' + o.token))];
    }

    function redoPart(o) {
      return card(st.confirm === 'redo'
        ? sure('고친 글이 모두 없어지고, 계산과 해설 초안을 처음부터 다시 만들어요.', '다시 만들기', () => act(async () => { const r = await api.reportRedo(o.id); delete kept[o.id]; return r; }, '다시 만들기를 시작해요.'))
        : actions(btn('다시 만들기', ask('redo'), { cls: 'ghost' })));
    }

    function download(o) {
      run(async () => {
        const p = await api.reportPdf(o.id);
        const raw = atob(p.pdf), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const a = el('a', { href: url, download: Csv.safe((sem(o) ? sem(o).name + '-' : '리포트-') + o.church) + '.pdf', hidden: true });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        if (p.fresh === false) toast('고치기 전 글로 만든 PDF예요.');
      });
    }

    function editField(o, f, flags) {
      const [id, name, max] = f, r = o.result;
      const fid = 'rp-' + id.replace(/\./g, '-');
      const server = String(r.texts[id] || '');
      const k = kept[o.id];
      const inp = el(max <= 30 ? 'input' : 'textarea', Object.assign({ class: 'field' + (max <= 30 ? '' : ' pv-text'), id: fid, disabled: pending(o, 'mail_send') }, max <= 30 ? { type: 'text' } : { rows: '3' }));
      inp.value = k && id in k.texts ? k.texts[id] : server;
      const count = el('p', null);
      const paint = () => { const n = inp.value.length; count.className = n > max ? 'aa-err' : 'hint'; count.textContent = n + ' / ' + max + '자'; };
      paint();
      inp.addEventListener('input', () => {
        const cur = kept[o.id] || (kept[o.id] = { rev: r.rev, texts: {} });
        if (inp.value === server) delete cur.texts[id]; else cur.texts[id] = inp.value;
        if (!Object.keys(cur.texts).length) delete kept[o.id];
        paint();
        if (live) live();
      });
      return [el('label', { class: 'f', for: fid }, name), inp, count, ...flags.filter(x => x.id === id).map(x => el('p', { class: 'aa-err' }, x.kind + ': ' + x.note))];
    }

    // 해설 강의 자료: 보낸 뒤에만. 화면 PDF와 대본 PDF, 수정용 파워포인트는 운영자의 지메일로만 가고 교회에는 가지 않는다.
    // 옛 서버는 lecture_ok를 주지 않아 칸을 그리지 않는다. sync는 글을 치는 동안(live) 단추를 잠그고 푼다
    function lecturePart(o) {
      const r = o.result;
      if (o.status !== 'sent' || r.lecture_ok === undefined) return null;
      const head = [h2('해설 강의 자료'), hint('90분 강의의 화면 PDF와 대본 PDF를 만들어 코이노비아 지메일로 보내요. 고칠 때 쓰는 파워포인트도 함께 붙여요. 교회에는 가지 않아요.')];
      if (!r.lecture_ok) return { box: form(...head, msg('응답이 적거나 예전에 만든 보고서라 강의에서 이야기할 결과가 없어요.')), sync: () => {} };
      const made = r.lecture;
      const reason = () => pending(o, 'lecture') || pending(o, 'mail_lecture') ? '만들고 있어요. 다 되면 메일이 와요.' : kept[o.id] ? '고친 글을 먼저 저장해 주세요.' : '';
      const call = (anew, done) => () => {
        if (reason()) { st.confirm = null; return redraw(); }
        act(() => api.reportLecture(o.id, anew), done);
      };
      const main = made ? btn('메일로 다시 받기', call(false, '메일로 보낼 줄에 세웠어요.')) : btn('강의 자료 만들기', ask('lecture'));
      const again = made ? btn('글을 새로 쓰기', ask('lectureNew'), { cls: 'ghost' }) : null;
      const row = actions(main, again);
      let check = null;
      if (!reason() && !made && st.confirm === 'lecture') {
        check = sure('AI 비용이 1달러쯤 들어요. 보통 몇 시간 안에 메일이 오고, 늦으면 하루까지 걸려요.', '만들기', call(false, '강의 자료를 만들 줄에 세웠어요.'));
      } else if (!reason() && made && st.confirm === 'lectureNew') {
        check = sure('강의 글을 처음부터 새로 써요. AI 비용이 1달러쯤 들어요. 보통 몇 시간 안에 메일이 오고, 늦으면 하루까지 걸려요.', '새로 쓰기', call(true, '강의 글을 새로 쓸 줄에 세웠어요.'));
      }
      const why = el('p', { class: 'hint' });
      const sync = () => {
        const t = reason();
        main.disabled = !!t || st.busy;
        if (again) again.disabled = !!t || st.busy;
        why.textContent = t; why.hidden = !t;
        if (t && check && check.isConnected) { st.confirm = null; check.replaceWith(row); }
      };
      return {
        box: form(...head, made ? msg(md(made.at) + '에 만들었어요.') : null,
          made && made.rev !== r.rev ? hint('강의 자료를 만든 뒤에 보고서 글을 고쳤어요.') : null, check || row, why),
        sync
      };
    }

    function resultPart(o) {
      const r = o.result;
      if (!r) return [card(msg('해설이 아직 없어요.'))];
      const sending = pending(o, 'mail_send'), current = r.pdf_rev === r.rev;
      const fields = (r.stats && r.stats.fields) || [], flags = r.flags || [];
      const out = [form(h2('PDF'), msg((r.pages || 0) + '쪽. ' + (current ? '지금 저장된 글로 만들었어요.' : '고친 글로 다시 만드는 중이에요. 잠시 뒤 새로 고침을 눌러 주세요.')),
        actions(btn('PDF 받기', () => download(o))))];

      const ids = new Set(fields.map(f => f[0])), top = flags.filter(f => !f.id || !ids.has(f.id));
      out.push(flags.length ? el('p', { class: 'aa-sum' }, '자동 검사에서 확인할 것 ' + flags.length + '개') : hint('자동 검사에 걸린 것이 없어요.'));
      if (top.length) out.push(el('div', { class: 'card st-note bad' }, ...top.map(f => msg(f.kind + ': ' + f.note))));

      out.push(hint('칸을 비우면 보고서에서 그 줄이 빠져요. 검사 결과는 마지막으로 저장한 글 기준이에요.'));
      const groupOf = f => { const g = f[0].split('.')[0]; return GROUPS.some(x => x[0] === g) ? g : 'etc'; };
      GROUPS.forEach(([g, name]) => {
        const list = fields.filter(f => groupOf(f) === g);
        if (list.length) out.push(form(h2(name), ...list.flatMap(f => editField(o, f, flags))));
      });

      const k = kept[o.id];
      if ((k && k.rev !== r.rev) || st.err.includes(CONFLICT)) {
        out.push(el('p', { class: 'aa-err', role: 'alert' }, CONFLICT + '. 내가 고친 글을 따로 적어 두고 서버 글을 다시 받아 주세요.'),
          actions(btn('고친 글 버리고 다시 받기', () => { delete kept[o.id]; act(() => api.reportGet(o.id)); }, { cls: 'ghost' })));
      }

      const note = el('p', { class: 'bk-save-note', role: 'status' });
      const save = btn('저장', () => {
        const cur = kept[o.id];
        if (!cur) return;
        const texts = Object.assign({}, r.texts);
        Object.keys(cur.texts).forEach(id => { texts[id] = cur.texts[id].trim(); });
        act(async () => { const x = await api.reportTexts(o.id, cur.rev, texts); delete kept[o.id]; return x; }, '저장했어요. PDF는 일꾼이 다시 만들어요.');
      });
      save.classList.remove('small');
      out.push(el('div', { class: 'bk-dock' }, el('div', { class: 'bk-savebar' }, note, save)));
      if (o.status === 'draft' && !o.purged && !sending) out.push(redoPart(o));

      // 보내기
      const label = o.status === 'sent' ? '다시 보내기' : '보내기';
      const check = el('input', { type: 'checkbox' });
      check.checked = !!st.form.read;
      const why = el('p', { class: 'hint' });
      const reason = () => sending ? '보낼 준비를 했어요. 일꾼이 메일을 보내요.' : !o.email ? '담당자 이메일이 없어요.' : kept[o.id] ? '고친 글을 먼저 저장해 주세요.'
        : !current ? 'PDF가 다 만들어진 뒤에 보낼 수 있어요.' : !st.form.read ? '끝까지 읽었다고 체크해 주세요.' : '';
      const send = btn(label, ask('send'));
      const box = st.confirm === 'send' && !reason()
        ? sure(o.email + '로 PDF를 메일로 보내요.', '메일 보내기', () => {
          if (reason()) { st.confirm = null; return redraw(); }
          act(async () => { const x = await api.reportSend(o.id, true); st.form.read = false; return x; }, '보낼 준비를 했어요. 일꾼이 메일을 보내요.');
        })
        : null;
      const foot = box || actions(send);
      check.addEventListener('change', () => { st.form.read = check.checked; live(); });
      const lecture = lecturePart(o);
      live = () => {
        const dirty = !!kept[o.id];
        note.classList.toggle('warn', dirty);
        note.textContent = dirty ? '저장하지 않은 글이 있어요.' : sending ? '보내는 중이라 고칠 수 없어요.' : '저장하면 일꾼이 PDF를 다시 만들어요.';
        save.disabled = !dirty || sending || st.busy;
        const t = reason();
        send.disabled = !!t || st.busy;
        why.textContent = t; why.hidden = !t;
        if (t && box && box.isConnected) { st.confirm = null; box.replaceWith(actions(send)); }
        if (lecture) lecture.sync();
      };
      live();
      const sendCard = form(h2(label), o.status === 'sent' ? msg(md(o.sent) + '에 보냈어요.') : null,
        el('label', { class: 'check' }, check, '끝까지 읽었습니다'), foot, why);
      return { edit: out, send: sendCard, lecture: lecture && lecture.box };
    }

    // ---- 이름 없는 응답 ----
    function answerText(q, v) {
      if (v === undefined || v === null || v === '') return '답하지 않음';
      const opt = i => (q.opts || [])[i];
      if (q.type === 'one') return opt(v);
      if (q.type === 'many') return v.map(opt).join(', ');
      if (q.type === 'scale') return v + '점';
      if (q.type === 'grid') return q.rows.map((r, j) => r + ': ' + (v[j] === 0 && q.na ? q.na : v[j] + '점')).join('\n');
      // 양 끝 말이 4개면 새 문항(지금, 배우고 싶음), 2개면 예전 문항(지금, 필요)
      if (q.type === 'need') {
        const want = (q.ends || []).length > 2 ? '배우고 싶음' : '필요';
        return q.rows.map((r, j) => r + ': 지금 ' + v[j][0] + '점, ' + want + ' ' + v[j][1] + '점').join('\n');
      }
      return String(v);
    }
    function rowsPart(o) {
      if (!o.closed || !(o.surveys || []).length) return null;
      if (o.purged) return hint('응답은 30일이 지나 지웠어요.');
      const out = [h2('응답 한 건씩 보기'), hint('이름이 없는 답이에요. 복사나 저장 기능은 두지 않아요. 볼 때마다 운영 기록에 남아요.'),
        actions(...(o.surveys || []).map(s => {
          const b = btn(kindName(o, s.kind) + ' ' + s.n + '명', () => run(async () => {
            const x = await api.reportRows(s.id);
            st.rows = { id: s.id, questions: x.questions || [], rows: x.rows || [], i: 0 };
          }), { cls: 'ghost' });
          b.setAttribute('aria-pressed', String(!!st.rows && st.rows.id === s.id));
          return b;
        }))];
      const w = st.rows;
      if (w) {
        const close = btn('닫기', () => { st.rows = null; redraw(); }, { cls: 'ghost' });
        if (!w.rows.length) out.push(msg('답이 없어요.'), actions(close));
        else {
          const a = w.rows[w.i];
          out.push(lab((w.i + 1) + ' / ' + w.rows.length + '번째 답'), actions(
            btn('이전', () => { w.i--; redraw(); }, { cls: 'ghost', off: w.i === 0 }),
            btn('다음', () => { w.i++; redraw(); }, { cls: 'ghost', off: w.i === w.rows.length - 1 }), close),
          ...w.questions.map(q => el('div', null, lab(q.title), el('p', { class: 'fb-text' }, answerText(q, a[q.id])))));
        }
      }
      return form(...out);
    }

    function dangerPart(o) {
      const canCancel = !['new', 'rejected', 'cancelled', 'sent'].includes(o.status);
      const canDelete = !['open', 'closed'].includes(o.status);
      const kids = [];
      if (st.confirm === 'cancel') {
        kids.push(sure('취소하면 이 의뢰는 끝나요. 설문과 교회 화면이 닫히고, 메일은 가지 않아요.', '취소하기',
          () => act(async () => { const r = await api.reportCancel(o.id); delete kept[o.id]; return r; }, '취소했어요.')));
      } else if (st.confirm === 'delete') {
        const id = 'rp-del';
        const inp = el('input', { class: 'field', type: 'text', id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
        inp.value = st.form.del || '';
        const same = () => inp.value.trim() === String(o.church).trim();
        const go = btn('삭제', () => {
          if (!same()) return;
          run(async () => {
            await api.reportDelete(o.id, inp.value.trim());
            delete kept[o.id];
            st.view = 'list'; st.cur = null; fresh(); window.scrollTo(0, 0);
            toast('삭제했어요.');
            st.list = Object.assign({}, st.list, { items: st.list.items.filter(x => x.id !== o.id) });
            st.list = await api.reportList();
          });
        }, { cls: 'warn', off: !same() });
        inp.addEventListener('input', () => { st.form.del = inp.value; go.disabled = !same() || st.busy; });
        kids.push(msg('의뢰, 설문, 응답, 보고서가 모두 지워져요. 되돌릴 수 없어요.'), el('label', { class: 'f', for: id }, '지우려면 교회 이름을 그대로 써 주세요'),
          el('p', { class: 'ac-mono' }, o.church), inp, actions(go, back()));
      } else {
        kids.push(actions(canCancel ? btn('의뢰 취소', ask('cancel'), { cls: 'ghost warn' }) : null,
          canDelete ? btn('삭제', () => { delete st.form.del; ask('delete')(); }, { cls: 'ghost warn' }) : null));
        if (!canDelete) kids.push(hint('설문을 하는 동안과 만드는 동안에는 지울 수 없어요. 먼저 취소해 주세요.'));
      }
      return card(el('div', { class: 'ac-danger' }, ...kids));
    }

    function detailView() {
      const o = st.cur;
      const out = [el('button', { class: 'link', type: 'button', onclick: () => toList(true) }, '목록으로'),
        el('div', { class: 'aa-head' }, el('h1', null, o.church), pill(o)),
        el('p', { class: 'aa-sum' }, product(o) + (o.code ? ', 의뢰 번호 ' + o.code : ', 의뢰 ' + o.no + '번') + ', ' + md(o.created) + '에 들어옴'),
        actions(btn('새로 고침', () => act(() => api.reportGet(o.id)), { cls: 'ghost' }))];
      if (st.err) out.push(el('p', { class: 'aa-err', role: 'alert' }, st.err));
      out.push(jobBox(o), info(o));
      if (o.status === 'new') out.push(...newPart(o));
      else if (o.status === 'accepted') out.push(...acceptedPart(o));
      else if (o.status === 'open') out.push(...openPart(o));
      else if (o.status === 'few') out.push(...fewPart(o), rowsPart(o));
      else if (o.status === 'closed') {
        out.push(card(msg(sem(o) ? '만드는 중이에요. 다 되면 자료 완성 메일이 와요.' : '만드는 중이에요. 계산, 해설 초안, PDF가 다 되면 초안 완성 메일이 와요.')), !o.job && !o.purged ? redoPart(o) : null, rowsPart(o));
      } else if (o.trimmed) {
        delete kept[o.id];   // 지워진 글은 저장할 수 없다
        out.push(card(msg('13개월이 지나 보고서를 지웠고 이름 없는 합계표만 남아 있어요. 설문을 닫은 지 3년이 되면 모두 지워요.')));
      } else if (o.status === 'draft' || o.status === 'sent') {
        const r = sem(o) ? kitPart(o) : resultPart(o);
        if (Array.isArray(r)) out.push(...r, sem(o) ? afterPart(o) : null, rowsPart(o));
        else out.push(...r.edit, rowsPart(o), r.send, r.lecture);
      } else out.push(rowsPart(o));
      out.push(dangerPart(o));
      return out.filter(x => x != null);
    }

    // ---- 의뢰 직접 넣기 ----
    function addView() {
      const f = st.form;
      if (!f.product) { f.product = edu ? st.field || 'T' : 'dept'; f.audience = edu ? '' : 'youth'; }
      const select = (label, key, opts) => {
        const id = 'rp-f-' + key;
        const s = el('select', { class: 'field', id }, ...opts.map(([v, t]) => el('option', { value: v }, t)));
        s.value = f[key];
        s.addEventListener('change', () => { f[key] = s.value; if (key === 'product') f.topic = ''; redraw(); });
        return [el('label', { class: 'f', for: id }, label), s];
      };
      const t = SEM[f.product] || null;
      const num = (label, key) => field(label, key, { type: 'number', min: t ? '1' : '10', max: '5000' });
      if (f.topic === undefined) { f.topic = ''; f.minutes = ''; f.pack = ''; }
      const counts = f.product === 'all' ? [['교인 전체 인원', 'A'], ['섬기는 사람 인원', 'B'], ['새가족 인원', 'C']] : [[t ? t.who + ' 수' : '답할 사람 수', f.product]];
      const lecture = el('input', { type: 'checkbox' });
      lecture.checked = !!f.lecture;
      lecture.addEventListener('change', () => { f.lecture = lecture.checked; });
      function submit() {
        const val = k => String(f[k] || '').trim();
        const dept = f.product === 'dept';
        const expected = {};
        let ok = !!val('church') && EMAIL.test(val('email')) && (!dept || !!f.audience) && (!dept || f.audience === 'church' || !!val('dept'));
        counts.forEach(([, k]) => { const n = Number(val('n' + k)); if (!Number.isInteger(n) || n < (t ? 1 : 10) || n > 5000) ok = false; expected[k] = n; });
        const small = t && Number(val('n' + f.product)) < 10;
        if (small && ((!f.topic && !f.pack) || !f.minutes)) { st.err = '10명보다 적으면 ' + (f.pack ? '시간을' : '주제와 시간을') + ' 골라 주세요.'; toast(st.err); return redraw(); }
        if (!ok) { st.err = t ? '교회 이름, 이메일, ' + t.who + ' 수를 확인해 주세요.' : '교회 이름, 이메일, 대상 인원(10명 이상)을 확인해 주세요.'; toast(st.err); return redraw(); }
        const p = { church: val('church'), name: val('name'), email: val('email'), phone: val('phone'), product: f.product, audience: dept ? f.audience : '',
          dept: dept && f.audience !== 'church' ? val('dept') : '', expected, want: val('want'), memo: val('memo'), lecture: !!f.lecture && !t };
        if (t) Object.assign(p, { dept: val('dept'), topic: small && !f.pack ? f.topic : '', minutes: f.minutes || '', pack: !!f.pack });
        run(async () => {
          const o = await api.reportAdd(p);
          fresh(); st.cur = o; st.view = 'detail'; window.scrollTo(0, 0);
          toast('의뢰를 넣었어요.');
          try { st.cur = await api.reportGet(o.id); } catch (e) { st.err = '바뀐 내용을 다시 받지 못했어요. 새로 고침을 눌러 주세요.'; }
        });
      }
      return [el('button', { class: 'link', type: 'button', onclick: () => toList(false) }, '목록으로'), el('h1', null, edu ? '세미나 의뢰 직접 넣기' : '의뢰 직접 넣기'),
        st.err ? el('p', { class: 'aa-err', role: 'alert' }, st.err) : null,
        form(...(edu ? select('분야', 'product', Object.entries(SEM).map(([k, x]) => [k, x.field])) : []),
          ...field('교회 이름', 'church', { type: 'text', maxlength: '40', autocomplete: 'off' }),
          ...field('담당자 이름', 'name', { type: 'text', maxlength: '40', autocomplete: 'off' }),
          ...field('담당자 이메일', 'email', { type: 'email', maxlength: '120', autocomplete: 'off' }),
          ...field('전화번호', 'phone', { type: 'tel', maxlength: '30', autocomplete: 'off' }),
          ...(edu ? [] : select('상품', 'product', [['dept', '부서 리포트'], ['A', '교인 전체'], ['B', '섬기는 사람'], ['C', '새가족'], ['all', '교회 종합']])),
          ...(f.product === 'dept' ? select('어떤 부서', 'audience', [['youth', '청소년부'], ['young', '청년부'], ['adult', '장년부서'], ['church', '작은 교회 전체']]) : []),
          ...(t || (f.product === 'dept' && f.audience !== 'church') ? field(t ? '부서 이름 (선택)' : '부서 이름', 'dept', { type: 'text', maxlength: '30', autocomplete: 'off' }) : []),
          ...counts.flatMap(([label, k]) => num(label, 'n' + k)),
          ...(t && st.list.l_accepting !== undefined ? select('상품', 'pack', [['', '한 번 세미나'], ['1', '한 해 세미나']]) : []),
          ...(t && !f.pack ? select('주제 (' + t.who + (f.product === 'L' ? '가' : '이') + ' 10명보다 적을 때)', 'topic', [['', t.who + '들 답으로 정하기'], ...Object.entries(t.topic)]) : []),
          ...(t ? select('시간', 'minutes', [['', t.noTime || t.who + '들 답으로 정하기'], ['30', '30분'], ['60', '60분']]) : []),
          ...field('원하는 날', 'want', { type: 'date' }),
          ...field('메모', 'memo', { rows: '4', maxlength: '1000' }),
          t ? null : el('label', { class: 'check' }, lecture, '해설 강의를 원해요'),
          hint('금액은 다음 화면에서 수락할 때 정해요. 시범이면 0원으로 적어 주세요.'),
          actions(btn('넣기', submit), btn('그만두기', () => toList(false), { cls: 'ghost' })))].filter(x => x != null);
    }

    // ---- 설정 ----
    // 세미나는 리포트와 따로 열고 닫는다. 옛 서버는 l_accepting을 주지 않아 칸을 그리지 않는다
    function seminarCard(kind, s, set) {
      const seminar = SEM[kind], tag = 't' + kind + ':', key = seminar.key + '_accepting', free = seminar.key + '_pilot', on = s[key] === 'on';
      const opt = (v, t) => el('button', { class: 'sw-opt', type: 'button', disabled: st.busy, 'aria-pressed': String((v === 'on') === on), onclick: () => { st.confirm = (v === 'on') === on ? null : tag + v; redraw(); } }, t);
      const want = st.confirm === tag + 'on' ? 'on' : st.confirm === tag + 'off' ? 'off' : '';
      return form(h2(seminar.field + ' 의뢰 받기'), el('div', { class: 'sw-seg eq', role: 'group', 'aria-label': seminar.field + ' 의뢰 받기' }, opt('off', '받지 않기'), opt('on', '받기')),
        kind === 'L' && !on ? hint('‘힘든 이야기를 듣는 모임’은 목회자나 상담을 공부한 분이 대본을 읽어 본 뒤에 켜 주세요.') : null,
        want ? sure(want === 'on' ? '켜면 koinobia.com에서 누구나 ' + seminar.name + '를 의뢰할 수 있어요.' : '끄면 새 의뢰를 받지 않아요. 진행 중인 의뢰는 그대로예요.', '바꾸기', () => set(key, want)) : null,
        ...field('무료로 맡을 교회 수', free, { type: 'number', min: '0', max: '999' }, s[free]),
        hint('이만큼 수락하면 접수가 저절로 닫혀요. 비우면 한 번 세미나에 19,900원, 한 해 세미나에 49,900원을 받아요.'),
        actions(btn('저장', () => set(free, String(st.form[free]).trim()))));
    }

    function settingView() {
      const s = st.setting || {};
      const set = (key, value, done) => run(async () => {
        st.setting = await api.reportSettingSet(key, value);
        st.confirm = null; delete st.form[key];
        if (/accepting$/.test(key)) st.list = Object.assign({}, st.list, { [key]: st.setting[key] === 'on' }, st.list.fields && key !== 'accepting' ? { fields: Object.assign({}, st.list.fields, { [key[0].toUpperCase()]: st.setting[key] === 'on' }) } : {});
        toast(done || '저장했어요.');
      });
      if (edu) {
        return [el('button', { class: 'link', type: 'button', onclick: () => toList(true) }, '목록으로'), el('h1', null, NAME + ' 설정'),
          st.err ? el('p', { class: 'aa-err', role: 'alert' }, st.err) : null,
          ...Object.entries(SEM).map(([k, x]) => (s[x.key + '_accepting'] === undefined ? card(msg(x.name + ' 서버 SQL이 아직 없어요. docs/setup.md의 리포트 안내대로 SQL을 다시 넣어 주세요.')) : seminarCard(k, s, set))),
          hint('입금 계좌와 답장 받을 주소는 리포트와 함께 써요. [리포트] 메뉴의 설정에서 고쳐요.')].filter(x => x != null);
      }
      const on = s.accepting === 'on';
      const opt = (v, t) => el('button', { class: 'sw-opt', type: 'button', disabled: st.busy, 'aria-pressed': String((v === 'on') === on),
        onclick: () => { st.confirm = (v === 'on') === on ? null : 'accepting:' + v; redraw(); } }, t);
      const want = st.confirm === 'accepting:on' ? 'on' : st.confirm === 'accepting:off' ? 'off' : '';
      return [el('button', { class: 'link', type: 'button', onclick: () => toList(true) }, '목록으로'), el('h1', null, '리포트 설정'),
        st.err ? el('p', { class: 'aa-err', role: 'alert' }, st.err) : null,
        form(h2('의뢰 받기'), el('div', { class: 'sw-seg eq', role: 'group', 'aria-label': '의뢰 받기' }, opt('off', '받지 않기'), opt('on', '받기')),
          want ? sure(want === 'on' ? '켜면 koinobia.com에서 누구나 리포트를 의뢰할 수 있어요.' : '끄면 새 의뢰를 받지 않아요. 진행 중인 의뢰는 그대로예요.', '바꾸기', () => set('accepting', want)) : null),
        form(h2('입금 안내'), ...field('계좌', 'bank', { rows: '3', maxlength: '300', placeholder: '은행 이름, 계좌 번호, 예금주' }, s.bank),
          hint('수락 메일과 교회 화면에 그대로 보여요.'), actions(btn('저장', () => set('bank', st.form.bank.trim())))),
        form(h2('답장 받을 주소'), ...field('이메일', 'reply_to', { type: 'email', maxlength: '120', autocomplete: 'off' }, s.reply_to),
          hint('교회에 가는 메일에 답장하면 이 주소로 와요. 비우면 메일을 보낸 지메일로 와요.'), actions(btn('저장', () => {
            const v = st.form.reply_to.trim();
            if (v && !EMAIL.test(v)) { st.err = '이메일 주소를 다시 확인해 주세요.'; toast(st.err); return redraw(); }
            set('reply_to', v);
          })))].filter(x => x != null);
    }

    function build() {
      if (st.view === 'detail' && st.cur) return detailView();
      if (st.view === 'add') return addView();
      if (st.view === 'setting') return settingView();
      return listView();
    }
    redraw();
    return sec;
  }
  window.Views = Object.assign(window.Views || {}, { report: { render } });
})();
