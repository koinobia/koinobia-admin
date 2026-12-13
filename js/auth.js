/* 로그인 전 화면과 앱 관리자 아님 화면. 서버와 이야기하는 것은 api.js가 한다. */
(function () {
  const { el, toast } = UI;
  const NAMES = { kakao: '카카오', google: '구글', apple: '애플' };

  // 로그인 전: 가능한 방법마다 버튼 하나
  function loginView(providers, msg, onPick) {
    return el('div', { class: 'gate' },
      el('h1', null, '코이노비아 앱 관리'),
      el('div', { class: 'card' },
        el('p', { class: 'msg' }, '앱 관리자만 들어올 수 있어요. 코이데에서 쓰던 방법으로 로그인해 주세요.'),
        msg ? el('p', { class: 'err' }, msg) : null,
        ...providers.map(p => el('button', { class: 'btn wide', type: 'button', onclick: () => onPick(p) }, NAMES[p] + '로 로그인')),
        el('p', { class: 'hint' }, '이 기기에 로그인이 유지돼요. 공용 컴퓨터에서는 다 쓰고 꼭 로그아웃해 주세요.')));
  }

  // 앱 관리자 아님: 본인 계정 번호(복사 버튼)와 로그인 방법을 보여 준다. 번호는 화면에만 둔다
  function notAdminView(sess, onLogout) {
    const uid = sess && sess.uid || '', prov = sess && sess.provider || '';
    return el('div', { class: 'gate' },
      el('h1', null, '코이노비아 앱 관리'),
      el('div', { class: 'card' },
        el('p', { class: 'msg' }, '이 계정은 앱 관리자가 아니에요.'),
        el('p', { class: 'msg' }, '코이데에서 쓰던 로그인 방법과 같은 방법으로 로그인했는지 확인해 주세요.'),
        el('p', { class: 'label' }, '로그인 방법'),
        el('p', { class: 'msg' }, NAMES[prov] || prov || '알 수 없음'),
        el('p', { class: 'label' }, '내 계정 번호'),
        el('p', { class: 'aa-code' }, uid || '알 수 없음'),
        uid ? el('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
          try { await navigator.clipboard.writeText(uid); toast('번호를 복사했어요.'); }
          catch (e) { toast('복사하지 못했어요. 번호를 길게 눌러 복사해 주세요.'); }
        } }, '번호 복사') : null,
        el('p', { class: 'hint' }, '이 번호를 채팅이나 GitHub에 올리지 마세요. 앱 관리자로 넣어 줄 사람에게만 직접 알려 주세요.'),
        el('button', { class: 'btn ghost wide', type: 'button', onclick: onLogout }, '로그아웃')));
  }

  // 2단계 로그인 번호 칸과 [완료]: 여섯 자리가 될 때만 켜지고, 누르는 동안 막고, 틀리면 카드 안에 오류 글을 보인다
  function codeParts(onVerify) {
    const err = el('p', { class: 'err', role: 'alert', hidden: true });
    const inp = el('input', { class: 'field mfa-code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', placeholder: '여섯 자리 번호', 'aria-label': '인증 앱의 여섯 자리 번호' });
    const go = el('button', { class: 'btn wide', type: 'button', disabled: true }, '완료');
    let busy = false;
    const ready = () => /^\d{6}$/.test(inp.value);
    async function run() {
      if (busy || !ready()) return;
      busy = true; go.disabled = true; inp.disabled = true; err.hidden = true;
      try { await onVerify(inp.value); }
      catch (e) {
        busy = false; inp.disabled = false; go.disabled = !ready();
        err.textContent = (e && e.message) || '확인하지 못했어요. 잠시 뒤 다시 해 주세요.'; err.hidden = false; inp.select();
      }
    }
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); go.disabled = busy || !ready(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    go.addEventListener('click', run);
    return { inp, go, err };
  }

  // 2단계 로그인 처음 켜기: QR(또는 글자)로 인증 앱에 등록한 뒤 앱에 뜬 여섯 자리 번호를 넣는다
  function mfaEnrollView(info, onVerify, onLogout) {
    const { inp, go, err } = codeParts(onVerify);
    const secret = String(info && info.secret || '');
    return el('div', { class: 'gate' },
      el('h1', null, '코이노비아 앱 관리'),
      el('div', { class: 'card' },
        UI.withInfo(el('p', { class: 'msg' }, el('b', null, '2단계 로그인 켜기')),
          '운영자 사이트는 회원 삭제가 되는 곳이라 로그인한 뒤 휴대폰 인증 앱의 번호를 한 번 더 확인해요. Google Authenticator, Microsoft Authenticator 같은 인증 앱에서 그림(QR)을 찍어 주세요. 찍을 수 없으면 아래 글자를 직접 넣어요. 휴대폰을 잃어버리면 Claude에게 2단계 로그인을 다시 등록하게 해 달라고 하세요.',
          { label: '2단계 로그인 도움말' }),
        el('img', { class: 'mfa-qr', src: String(info && info.qr || ''), alt: '인증 앱에 등록할 그림', width: '200', height: '200' }),
        el('p', { class: 'aa-code mfa-secret' }, secret),
        el('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
          try { await navigator.clipboard.writeText(secret); toast('글자를 복사했어요.'); }
          catch (e) { toast('복사하지 못했어요. 글자를 길게 눌러 복사해 주세요.'); }
        } }, '복사'),
        inp, err, go,
        el('button', { class: 'btn ghost wide', type: 'button', onclick: onLogout }, '로그아웃')));
  }

  // 2단계 로그인 번호 확인: 이미 켜 둔 운영자가 인증 앱의 번호만 넣는다
  function mfaCodeView(onVerify, onLogout) {
    const { inp, go, err } = codeParts(onVerify);
    const view = el('div', { class: 'gate' },
      el('h1', null, '코이노비아 앱 관리'),
      el('div', { class: 'card' },
        UI.withInfo(el('p', { class: 'msg' }, el('b', null, '2단계 확인')),
          '인증 앱에 보이는 여섯 자리 번호를 넣어 주세요. 휴대폰을 잃어버리면 Claude에게 2단계 로그인을 다시 등록하게 해 달라고 하세요.',
          { label: '2단계 확인 도움말' }),
        inp, err, go,
        el('button', { class: 'btn ghost wide', type: 'button', onclick: onLogout }, '로그아웃')));
    setTimeout(() => inp.focus(), 0);
    return view;
  }

  window.Auth = { loginView, notAdminView, mfaEnrollView, mfaCodeView };
})();
