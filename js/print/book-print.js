// 이 파일은 tools/make-print-engine.js가 만든다. 직접 고치지 말고 그 파일(또는 gbs의 book-print.js)을 고쳐 다시 만든다.
// 제본용 PDF(2026-11-26): 교재 한 권을 B5 책 한 권의 본문과 표지(표1~표4, 책등)로 엮는다.
// 이 파일은 글을 얹을 HTML과 CSS만 만든다. 화면(DOM)은 건드리지 않는다. 앱 관리자 화면(#bind-교재)이 부르고,
// 쪽 나누기와 인쇄는 book-print.html이 한다(vendor/paged.polyfill.min.js, 쪽 나누기 도구). 본문은 시범 PDF와 같은 모양이다.
window.DidakoBookPrint = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cssStr = s => String(s == null ? '' : s).replace(/[\\"\n\r]/g, ' ');
  const COLORS = { green: '#2B6A62', amber: '#A9561B', blue: '#2F5D95', rose: '#A8435C', ink: '#33332F', paper: '#6B4A2E',
    butter: '#9F6B0C', sky: '#1F4C8E', lavender: '#6A3E91', sage: '#2A6A3F' };   // 뒤 네 색은 디다코 기본 교재 전용(2026-11-30). 표지 바탕은 BASIC_BG로 정한다
  const BASIC_BG = { butter: '#F6E7BE', sky: '#C8DAEE', lavender: '#E2D6EE', sage: '#CEE2D0' };
  const BW_CSS = "\n:root { --ac: #1c1c1c; --ink: #101010; --mut: #444444; --line: #8c8c8c; --tint: #e9e9e9; }\n.md em { background: linear-gradient(transparent 60%, #cfcfcf 60%); }\n.md th { background: #dcdcdc; border-bottom: .5mm solid #1c1c1c; }\n.wrap { background: #ececec; border: .3mm solid #1c1c1c; border-left: 1.2mm solid #1c1c1c; }\n.lines { background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #8c8c8c 7.7mm 8mm); }\n.memo .grid { background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #b4b4b4 7.7mm 8mm); }\n.logo, .tp .logo { color: #1c1c1c; }\n.tp .sym { width: auto; height: auto; max-width: 78mm; max-height: 62mm; margin: 14mm auto 0; }\n";
const PAGE = { w: 176, h: 248, bleed: 3 };   // B5
  // 책 정보의 처음 값. 서버에 맡긴 값(info)이 있으면 그것이 우선이다
  // 지은이 소개(표2)와 만든 과정(표3)은 모든 교재에 같은 글로 시작하고, 책 정보 화면에서 교재마다 고친다(2026-11-28, 사용자)
  const AUTHOR_DEFAULT = '이준유 + Claude.ai';
  const BIO_DEFAULT = '이준유\n교육데이터과학전공 석사학위를 마친 뒤 학습과학전공 박사과정 중에 있습니다. 에듀테크 기업에서 학습 경험을 설계하고 교육 데이터를 분석하는 일을 하고 있습니다. 이 책에서는 학습과학의 관점에서 흐름을 짜고, 소그룹이 함께 묻고 답할 수 있도록 교재를 설계했습니다. 서울 동작구에 소재한 대한예수교장로회(합동) 소속 교회에 속해 있으며, 서로를 위해 기도할 수 있도록 돕는 앱인 \'코이데\'와, 성경을 함께 묻고 나눌 수 있도록 돕는 앱인 \'디다코\'를 만들고 있습니다.\nClaude.ai\nAnthropic이 만든 인공지능으로, 이준유와 함께 이 책의 원고를 썼습니다.';
  // 만든 과정은 한 줄이 한 단계다. '제목 | 설명'으로 쓰고, 줄 앞에 +를 붙이면 앞 단계와 나란히 서며, ※로 시작하면 아래 덧붙임 글이다
  const PROCESS_DEFAULT = '기획 | 이준유가 교재의 주제와 신학적 방향, 과 구성, 질문의 틀을 설계합니다.\n원고 | 공신력 있는 학술서와 연구 논문, 신학 도서를 바탕으로 자료를 모으고, Claude.ai 에이전트가 과별 원고를 나누어 맡아 본문 해설과 질문을 초안으로 작성합니다.\n+그림 | 원고의 장면과 개념에 맞춘 삽화와 지도를 별도 작업으로 제작해 각 과에 배치합니다.\n검토 | 작성과 분리된 에이전트가 원고의 사실 관계, 성경 장절 참조, 구성의 일관성을 2~3회 되풀이해 교차 검토합니다.\n수정 및 게재 | 이준유가 전체 원고를 읽고 교정한 뒤 디다코 교재로 확정합니다.';
  // 처음 초안 글 그대로 저장된 것은 고치지 않은 것으로 보고 새 글로 바꿔 보인다(2026-11-29)
  const OLD_BIO = '이준유\n학습과학을 전공하는 박사과정에 있으며, 서울 동작구에 있는 대한예수교장로회(합동) 소속 교회에 속해 있습니다. 교회 소그룹이 성경을 함께 묻고 나눌 수 있도록 돕는 앱 디다코를 만들고 있습니다.\nClaude.ai\nAnthropic이 만든 인공지능입니다. 이 책의 원고를 이준유와 함께 썼습니다.', OLD_PROCESS = '기획 | 이준유가 교재의 주제, 방향, 질문의 틀을 정합니다.\n원고 | Claude.ai 에이전트가 과마다 나눠 초안을 씁니다.\n+그림 | 원고에 맞는 그림을 따로 만들어 붙입니다.\n검토 | 다른 에이전트가 원고와 구성을 따로 살핍니다.\n고치기 | 이준유가 읽고 고칩니다.\n앱에 싣기 | 디다코에 올려 앱 화면에서 확인합니다.\n감수 | 교역자 감수를 받습니다. (아직 받기 전입니다)\n※ 성경 본문은 싣지 않고 장절만 적었습니다. 각자 성경을 펴서 읽어 주세요.';
  const OLD_BIO2 = '이준유\n교육데이터과학전공 석사학위를 마친 뒤 학습과학전공 박사과정 중에 있습니다. 현재 에듀테크 기업에서 근무 중이며, 서울 동작구에 소재한 대한예수교장로회(합동) 소속 교회에 속해 있습니다. 서로를 위해 기도할 수 있도록 돕는 앱인 \'코이데\'와, 성경을 함께 묻고 나눌 수 있도록 돕는 앱인 \'디다코\'를 만들고 있습니다.\nClaude.ai\nAnthropic이 만든 인공지능으로, 이준유와 함께 이 책의 원고를 썼습니다.';
  const OLD_PROCESS2 = '기획 | 이준유가 교재의 주제와 신학적 방향, 과 구성, 질문의 틀을 설계합니다.\n원고 | Claude.ai 에이전트가 과별 원고를 나누어 맡아 본문 해설과 질문을 초안으로 작성합니다.\n+그림 | 원고의 장면과 개념에 맞춘 삽화와 지도를 별도 작업으로 제작해 각 과에 배치합니다.\n검토 | 작성과 분리된 에이전트가 원고의 사실 관계, 성경 장절 참조, 구성의 일관성을 교차 검토합니다.\n고치기 | 이준유가 전체를 읽고 고친 뒤, 앱 화면에서 직접 확인하여 교재로 확정합니다.';
  const INFO_DEFAULT = { publisher: '', madeAt: '', isbn: '', blurb: '', review: false, guide: true, lines: 2, spine: '', author: AUTHOR_DEFAULT, bio: BIO_DEFAULT, process: PROCESS_DEFAULT };
  // 교재마다 처음부터 들어 있는 표4 소개 글. 서버에 맡긴 글이 있으면 그것이 우선이다
  const BLURB = Object.assign({"family":"창세기에서 요한계시록까지 열두 걸음으로 드리는 가정예배 교재\n세상을 지으신 하나님에서 모든 것을 새롭게 하시는 하나님까지, 성경 전체의 이야기를 열두 번의 가정예배로 걷습니다. 부모가 이끌고 아이도 함께 드릴 수 있도록 찬송, 말씀, 이야기, 기도 순서로 짰습니다.","jesus-walk":"누가복음 열두 장면으로 드리는 가정예배 교재\n예수님이 걸으신 길에는 저마다의 사연을 품은 사람들이 있었습니다. 그물을 내려놓은 어부, 용서받은 여인, 길가에 쓰러진 사람, 집으로 돌아오는 아들까지. 이 책은 누가복음의 열두 장면을 따라 예수님이 사람들을 어떻게 만나시고, 사랑하시며, 변화시키시는지 살펴봅니다.","gospel":"새가족과 성경공부가 처음인 분을 위한 9과 교재\n하나님, 사람, 죄, 예수 그리스도, 십자가, 성령, 교회와 나라까지, 복음의 큰 줄기를 아홉 과로 차근차근 읽습니다. 일상의 장면에서 출발해 성경 본문으로 들어가고, 처음 모임을 이끄는 분도 진행할 수 있도록 안내가 붙어 있습니다.","lords-prayer":"예수님이 가르쳐 주신 기도를 한 줄씩 읽는 10과 교재\n예수님 말씀의 자리, 초기 교회가 이 기도를 읽고 가르친 길, 종교개혁과 웨스트민스터 요리문답의 풀이, 그리고 오늘 우리의 기도와 삶까지, 주기도문을 한 줄씩 따라 읽습니다. 기도가 처음이거나 교회에 처음 온 분도 따라올 수 있도록 썼습니다.","creeds":"교회가 함께 고백해 온 네 개의 믿음의 글을 읽는 8과 교재\n사도신경, 니케아-콘스탄티노플 신경, 아타나시우스 신경, 칼케돈 신앙정의를 그 글이 생긴 자리와 지키려던 성경 말씀과 함께 읽습니다. 신경을 외우기만 했거나 처음 들어 보는 분도, 삼위일체 하나님과 그리스도라는 믿음의 뼈대를 한 걸음씩 따라가실 수 있습니다.","trinity":"헤르만 바빙크 『하나님의 큰 일』 10장을 함께 읽는 8과 교재\n우리 하나님은 한 분이시며 아버지와 아들과 성령으로 계십니다. 예수님이 세례받으신 장면에서 시작해 구약과 신약의 본문을 따라가며, 교회가 왜 삼위일체를 고백하는지, 우리는 왜 하나님을 아버지라 부르는지 살펴봅니다.","heresy":"교회가 지켜 온 믿음의 뼈대와, 어긋난 길을 알아보는 12과 교재\n성경, 하나님과 창조, 삼위일체, 그리스도, 성령, 사람과 죄, 구원, 교회, 마지막 날을 조직신학의 순서로 쉬운 말로 풀고, 과마다 그 뼈대에서 어긋난 대표 사례를 만납니다. 이단을 미워하게 하는 책이 아니라, 바른 믿음의 모양을 알아서 어긋난 가르침을 스스로 알아볼 수 있게 돕는 책입니다.","hebrew-eyes":"성경이 처음 들렸던 세계의 눈으로 읽는 16과 교재\n성경이 처음 들렸던 세계의 사람들은 하나님과 세상과 사람을 어떻게 보았을까요? 과마다 생각의 틀 하나를 안경으로 삼아 구약 본문을 다시 읽습니다. 히브리어 낱말은 그 틀을 보여 주는 증거 가운데 하나로만 쓰고, 낱말 풀이가 과의 중심이 되지 않게 했습니다.","second-temple":"구약과 신약 사이 600년을 성경과 함께 읽는 16과 교재\n기원전 538년 고레스 칙령부터 기원후 70년 성전 파괴까지, 구약의 마지막 책과 신약의 첫 장면 사이의 시간을 \"때가 차매\"를 준비하신 시간으로 읽습니다. 이 시대를 알면 복음서에 나오는 바리새인, 회당, 헤롯, 봉헌절이 들립니다.","feasts":"레위기 23장의 절기를 그리스도 안에서 읽는 12과 소그룹 교재\n안식일과 유월절, 오순절, 속죄일, 초막절, 안식년과 희년까지 성경이 말하는 절기를 한 해의 순서대로 읽습니다. 각 절기가 그때 이스라엘에게 무엇이었는지를 본문과 그 시대 자료로 살펴본 뒤, 그리스도 안에서 어떻게 이루어졌는지를 봅니다. 절기를 다시 지키자는 책이 아니라, 그림자 너머의 실체를 배우는 책입니다.","church-path-1":"오순절부터 1054년까지, 동쪽과 서쪽이 한 교회로 걷던 천 년\n박해받던 교회, 황제의 도움을 받게 된 교회, 공의회에 모인 교회의 이야기를 따라, 동쪽과 서쪽 교회가 아직 한 교회로 걷던 천 년을 성경 본문과 함께 읽습니다. 교회 역사를 처음 읽는 분도 따라오실 수 있습니다.","church-path-2":"1054년부터 1517년 직전까지, 동쪽과 서쪽이 다른 길을 걷게 된 이야기\n1054년 여름의 파문장 뒤에도 사절과 편지와 순례가 이어졌습니다. 동쪽 교회와 서쪽 교회가 서로 다른 길을 걷게 된 뒤 천 년 가까운 이야기를 성경 본문과 함께 읽습니다. 앞 권을 읽지 않은 분도 이 권부터 읽으실 수 있습니다.","church-path-3":"1517년부터 1750년 무렵까지, 개혁의 목소리가 여러 갈래로 흐른 이야기\n1517년 가을, 한 수도사가 면죄부 설교를 보고 던진 질문에서 이야기가 시작됩니다. 루터교와 개혁교회, 성공회, 재세례파 교회가 어떻게 자기 길을 열었는지, 같은 시대 가톨릭교회는 어떤 길을 걸었는지 230여 년을 성경 본문과 함께 읽습니다.","church-path-4":"오늘의 교회 가족을 한 집씩 찾아가 그 집의 설명을 듣는 12과 교재\n연대순으로 따라오던 앞 권들과 달리, 이 권은 오늘의 교회 가족을 한 집씩 찾아가 그 집이 자기를 어떻게 설명하는지 듣습니다. 각 교회가 직접 쓴 교리서, 신앙고백, 예배서 같은 공식 문서에 근거합니다.","church-path-5":"1784년 첫 세례부터 오늘까지, 한국 교회가 걸어온 13과\n한국에 믿음이 들어와 자라 온 길을 따라갑니다. 과마다 한 사람이나 한 장면에서 출발하고, 그 시대 사람들이 직접 남긴 선언, 결의, 편지, 서문을 우리 말로 풀어 읽습니다. 세계 교회사를 읽지 않은 분도 이 권부터 읽으실 수 있습니다."}, {
  });
  const infoOf = (bookId, saved) => {
    const i = Object.assign({}, INFO_DEFAULT, saved || {});
    if (!String(i.blurb || '').trim() && BLURB[bookId]) i.blurb = BLURB[bookId];
    if (i.bio === OLD_BIO || i.bio === OLD_BIO2) i.bio = BIO_DEFAULT;
    if (i.process === OLD_PROCESS || i.process === OLD_PROCESS2) i.process = PROCESS_DEFAULT;
    i.lines = [0, 2, 3].includes(Number(i.lines)) ? Number(i.lines) : 2;
    return i;
  };
  const splitTitle = t => { const m = String(t || '').split(/:\s+/); return m.length > 1 ? [m[0], m.slice(1).join(': ')] : [String(t || ''), '']; };
  const splitHead = h => { const m = String(h || '').split(/\s·\s/); return m.length > 1 ? [m[0], m.slice(1).join(' · ')] : ['', h || '']; };
  const todayText = d => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;

  // ── ISBN과 바코드(EAN-13) ──
  const digits = s => String(s || '').replace(/\D/g, '');
  const ean13Ok = d => d.length === 13 && ((10 - d.slice(0, 12).split('').reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10) === Number(d[12]);
  // 입력한 ISBN에서 바코드에 쓸 13자리를 뽑는다. 하이픈·공백·'ISBN' 글자는 무시하고, 10자리 옛 번호는 978을 붙여 13자리로 바꾸며,
  // 13자리 뒤에 부가기호(5자리 등)가 붙어 있으면 앞 13자리만 쓴다. 올바른 번호가 아니면 빈 글자를 돌려준다
  const isbn13 = s => {
    const t = String(s || '').replace(/isbn/gi, '').replace(/[\s-]/g, '');
    if (/^\d{9}[\dXx]$/.test(t)) {
      const sum = t.split('').reduce((a, c, i) => a + (/x/i.test(c) ? 10 : Number(c)) * (10 - i), 0);
      if (sum % 11) return '';
      const b = '978' + t.slice(0, 9);
      return b + ((10 - b.split('').reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10);
    }
    const d = digits(t).slice(0, 13);
    return ean13Ok(d) && /^97[89]/.test(d) ? d : '';
  };
  const isbnOk = s => !!isbn13(s);
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  function barcodeSvg(isbn) {
    const d = isbn13(isbn); if (!d) return '';
    let bits = '101';
    for (let i = 0; i < 6; i++) bits += (PAR[d[0]][i] === 'L' ? L : G)[d[i + 1]];
    bits += '01010';
    for (let i = 0; i < 6; i++) bits += R[d[i + 7]];
    bits += '101';
    const guard = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
    let bars = '';
    for (let i = 0; i < bits.length; i++) if (bits[i] === '1') bars += `<rect x="${i + 11}" y="4" width="1" height="${guard.has(i) ? 58 : 52}"/>`;
    return `<svg viewBox="0 0 117 74" xmlns="http://www.w3.org/2000/svg"><rect width="117" height="74" fill="#fff"/><g fill="#000">${bars}</g>`
      + `<g font-family="IBM Plex Sans KR, sans-serif" font-size="8.4" fill="#000"><text x="2" y="69">${d[0]}</text><text x="${11 + 3}" y="69" textLength="42" lengthAdjust="spacing">${d.slice(1, 7)}</text><text x="${11 + 50}" y="69" textLength="42" lengthAdjust="spacing">${d.slice(7)}</text></g></svg>`;
  }
  // 표지 바탕색(#rrggbb): 표지 CSS의 color-mix(in srgb, 포인트색 16%, #F7F8F6)와 같은 값. 상징 그림을 이 색 위에 눌러 붙일 때 쓴다(투명 그림이 PDF에서 흰 격자선을 만들지 않게)
  const coverBg = book => {
    const key = (book.cover || {}).color;
    if (BASIC_BG[key]) return BASIC_BG[key];
    const A = COLORS[key] || COLORS.amber, F = [0xF7, 0xF8, 0xF6];
    const a = [1, 3, 5].map(i => parseInt(A.slice(i, i + 2), 16));
    return '#' + a.map((v, i) => Math.round(v * .16 + F[i] * .84).toString(16).padStart(2, '0')).join('');
  };
  // 책등 폭(mm): 직접 정한 값이 있으면 그것, 없으면 종이 한 장(2쪽) 0.1mm와 표지 0.4mm로 셈한다(모조지 80g 가정)
  const spineOf = (pages, info) => { const n = Number(info.spine); return n > 0 ? n : Math.max(3, +(pages / 2 * 0.1 + 0.4).toFixed(1)); };

  // ── 본문 ──
  // opts: { book, lessons: [{no,name,ref,intro,wrap,stages,triple}], info, md(text→html), imgBase, today, memo, logoHtml, symbolSrc }
  //  새 앞표지 그림이 있는 기본 교재는 symbolSrc를 비워 보낸다(속표지에 예전 상징 그림을 넣지 않는다, 2026-12-02)
  function body(opts) {
    const { book, lessons, md, imgBase, logoHtml } = opts, info = infoOf(book.id, opts.info), memo = Number(opts.memo) || 0;
    const color = COLORS[(book.cover || {}).color] || COLORS.amber;
    const titleText = cssStr(book.title);
    const lines = info.lines > 0 ? `<div class="lines" style="--n:${info.lines}"></div>` : '';
    const vsHtml = vs => (Array.isArray(vs) && vs.filter(x => String(x || '').trim()).length ? `<p class="vs">${esc(vs.filter(x => String(x || '').trim()).join(', '))}</p>` : '');
    const pieces = q => {
      const paragraphs = String(q.t || '').replace(/\r\n?/g, '\n').split('\n\n'), placed = new Map(), out = [];
      (Array.isArray(q.imgs) ? q.imgs.slice(0, 6) : []).forEach(img => {
        if (!img || !/^[a-z0-9-]{1,60}\.(jpg|png)$/.test(img.src || '') || !(img.w >= 100 && img.h >= 100)) return;
        const pos = Math.min(Math.max(0, Math.trunc(Number(img.after) || 0)), paragraphs.length);
        if (!placed.has(pos)) placed.set(pos, []); placed.get(pos).push(img);
      });
      for (let i = 0; i <= paragraphs.length; i++) {
        if (i) out.push(md(paragraphs[i - 1]));
        (placed.get(i) || []).forEach(img => out.push(`<figure data-fi="${figN++}"${Math.abs(img.w / img.h - 16 / 9) < 0.02 && ["ca01-meal.jpg","ca03-house.jpg","ca07-desert.jpg","cb02-cloister.jpg","cb06-market.jpg","cb12-workshop.jpg","cc02-household.jpg","cc09-assembly.jpg","cc11-fieldpreaching.jpg","cd06-waterside.jpg","cd08-praise.jpg","cd10-circle.jpg","ce01-sarangbang.jpg","ce05-classroom.jpg","ce08-tent.jpg","cr02-baptism.jpg","cr04-nicaea.jpg","cr08-gather.jpg","fe02-eve.jpg","fe04-table.jpg","fe05-sheaf.jpg","fe09-booth.jpg","fe10-light.jpg","gp01-bush.jpg","gp02-garden.jpg","gp03-fall.jpg","gp07-hill.jpg","gp08-tomb.jpg","gp09-bridge.jpg","gp10-new.jpg","gp10-story.jpg","he10-stones.jpg","hr01-berea.jpg","hr03-table.jpg","hr10-field.jpg","hr12-listen.jpg","lp03-home.jpg","lp07-garden.jpg","lp08-manna.jpg","st03-foundation.jpg","st04-gates.jpg","st09-lamps.jpg","st12-caves.jpg","st15-synagogue.jpg","st16-stones.jpg"].includes(img.src) ? ' class="sc"' : ''} style="--r:${(img.w / img.h).toFixed(4)}${(opts.figW || {})[figN - 1] ? ';--w:' + opts.figW[figN - 1] + 'mm' : ''}"><img src="${esc(imgBase + img.src)}" alt="${esc(img.alt || '')}">${img.cap ? `<figcaption>${esc(img.cap)}</figcaption>` : ''}</figure>`));
      }
      return ((h) => (opts.figSwap || []).reduce((s, k) => s.replace(new RegExp('(<figure data-fi="' + k + '"[\\s\\S]*?</figure>)(<p[\\s\\S]*?</p>)'), '$2$1'), h))(out.join(''));
    };
    let anyNotes = false, anyTriple = false, figN = 0;
    const lessonHtml = Ls => {
      const [main, sub] = splitTitle(Ls.name);
      let qn = 0, notes = '';
      const stages = (Ls.stages || []).map(st => {
        const items = (st.qs || []).map(q => {
          if (!String(q.t || '').trim()) return '';
          if (q.kind === 'read') {
            if (q.h === '각주') { notes = md(q.t); anyNotes = true; return ''; }
            const [lab, title] = splitHead(q.h);
            return `<section class="read">${lab ? `<p class="lab">${esc(lab)}</p>` : ''}${title ? `<h3>${esc(title)}</h3>` : ''}<div class="md">${pieces(q)}</div>${vsHtml(q.vs)}</section>`;
          }
          qn += 1;
          return `<div class="q"><span class="n">${qn}</span><div><p class="t">${esc(q.t)}</p>${q.sub ? `<p class="help">${esc(q.sub)}</p>` : ''}${vsHtml(q.vs)}${lines}</div></div>`;
        }).join('');
        return items.trim() ? `<h4 class="stage">${esc(st.name)}</h4>${items}` : '';
      }).join('');
      const tri = (Ls.triple || []).filter(t => String(t.t || '').trim());
      if (tri.length) anyTriple = true;
      const triple = tri.length ? `<h4 class="stage">깊이 묵상하기</h4><p class="deep-lead">오늘 말씀에서 삼위일체 하나님을 묵상해요.</p>${tri.map(t => `<div class="q tri"><span class="who">${esc(t.who)}</span><div><p class="t">${esc(t.t)}</p>${lines}</div></div>`).join('')}` : '';
      const wrap = String(Ls.wrap || '').trim() ? `<div class="wrap"><p class="lab">마무리</p><p>${esc(Ls.wrap)}</p></div>` : '';
      return `<section class="lesson" id="L${Ls.no}">
        <header class="opener"><p class="no">제 ${Ls.no} 과</p><h2>${esc(main)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${String(Ls.ref || '').trim() ? `<p class="ref">${esc(Ls.ref)}</p>` : ''}${String(Ls.intro || '').trim() ? `<p class="intro">${esc(Ls.intro)}</p>` : ''}</header>
        ${stages}${triple}${wrap}${notes ? `<div class="notes"><p class="lab">각주</p>${notes}</div>` : ''}</section>`;
    };
    const lessonsHtml = lessons.map(lessonHtml).join('');
    const toc = `<section class="toc"><h1>차례</h1><ol>${lessons.map(Ls => { const [main, sub] = splitTitle(Ls.name); return `<li><span class="tn">제${Ls.no}과</span><span class="tt">${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ''}${String(Ls.ref || '').trim() ? `<small>${esc(Ls.ref)}</small>` : ''}</span><a class="tp2" href="#L${Ls.no}"></a></li>`; }).join('')}</ol></section>`;
    const stageNames = ((lessons[0] && lessons[0].stages) || []).filter(s => (s.qs || []).some(q => String(q.t || '').trim())).map(s => s.name);
    const guide = info.guide ? `<section class="guide"><h1>이 책을 읽는 법</h1><ol>
      <li><span><b>성경을 곁에 펴 놓고 읽어요.</b> 이 책은 성경 본문을 싣지 않고 장절만 알려 드려요. 과의 제목 밑에 있는 본문을 먼저 직접 읽어요.</span></li>
      ${stageNames.length ? `<li><span><b>한 과는 이렇게 이어져요.</b> ${esc(stageNames.join(', '))} 순서로 읽어 가요.</span></li>` : ''}
      <li><span><b>질문은 먼저 스스로 생각해요.</b> ${info.lines > 0 ? '질문 밑 줄에 떠오른 생각을 적어도 좋고, 모임에서 나누어도 좋아요.' : '떠오른 생각을 모임에서 나누어도 좋아요.'} 맞는 답을 찾는 시험이 아니에요.</span></li>
      ${anyTriple ? '<li><span><b>깊이 묵상하기는 천천히 해요.</b> 과마다 끝에 아버지, 아들, 성령 하나님을 따라 말씀을 묵상하는 세 질문이 있어요.</span></li>' : ''}
      </ol>${anyNotes ? '<p class="small">각주는 과 끝에 모아 두었어요. 더 읽고 싶을 때 책 이름을 찾아보세요.</p>' : ''}</section>` : '';
    const madeAt = String(info.madeAt || '').trim() || todayText(opts.today || new Date());
    const pr = opts.purple || {};
    const rightsLines = [
      `<p><b>${esc(book.title)}</b></p>`, '<div class="sep"></div>',
      '<p>성경 본문은 싣지 않았습니다. 각 과의 본문은 각자 성경에서 펴서 읽습니다.</p>', '<div class="sep"></div>',
      `<p>발행일 ${esc(pr.issued)}</p>`, `<p>지은이 ${esc(pr.author)}</p>`, `<p>디자인 ${esc(pr.design)}</p>`, `<p>편집 ${esc(pr.edit)}</p>`, '<p>발행처 퍼플</p>', '<p>출판등록 제300-2012-167호 (2012년 09월 07일)</p>',
      '<p>주 소 서울시 종로구 종로1가 1번지</p>', '<p>대표전화 1544-1900</p>', '<p>홈페이지 www.kyobobook.co.kr</p>', '<div class="sep"></div>',
      `<p>문의 ${esc(pr.email)}</p>`, `<p>저자 홈페이지 ${esc(pr.home)}</p>`, '<div class="sep"></div>',
      `<p>ⓒ ${esc(pr.copyright)}</p>`, '<p>본 책 내용의 전부 또는 일부를 재사용하려면</p>', '<p>반드시 저작권자의 동의를 받으셔야 합니다.</p>'
    ].join('');
    const front = `
      <section class="front half"><h1>${esc(book.title)}</h1></section>
      <section class="front tpage"><div class="tp"><div class="top"><h1>${esc(book.title)}</h1></div>${opts.symbolSrc ? `<img class="sym" src="${esc(opts.symbolSrc)}" alt="">` : ''}<div class="logo">${logoHtml || ''}</div></div></section>
      <section class="front rights"><div class="rr">${rightsLines}</div></section>`;
    const AXD = {"label":"부록 제작 과정","title":"디다코 교재는 이렇게 만들었습니다","intro":"디다코 교재는 생성형 인공지능 Claude(Anthropic)와 Codex(OpenAI)와 함께 만듭니다. 누구나 따라 해 볼 수 있도록, 어떤 도구가 어느 단계에 어떻게 쓰였고 사람이 어느 부분에서 확인했는지 밝히고자 합니다.","ideas":[["Orchestrator Agent","지휘 역할의 AI가 일을 나누어 여러 AI에게 맡기고, 돌아온 결과를 모아 살핍니다."],["Loop Engineering","쓰고 검토하고 고치는 일을 기준에 이를 때까지 되풀이합니다."],["Human-in-the-Loop","처음 기획과 마지막 확인은 반드시 사람이 맡습니다."]],"before":[[1,"기획","이준유","주제, 신학적 방향, 과 구성, 질문의 틀","사람","top"],[2,"계획과 분배","Claude Opus","일을 나누어 각 AI에게 맡김","Orchestrator","mid"]],"loopLabel":["Loop Engineering","기준에 이를 때까지 되풀이"],"loop":[[3,"출처 수집","Claude Sonnet 1","공신력 있는 공개 문헌과 사이트에서"],[4,"원고 작성","Claude Sonnet 2","해설과 질문의 초안"],[5,"원고 검토","Claude Sonnet 3","사실 관계, 성경 장절, 구성"],[6,"교열·교정","Claude Haiku","맞춤법과 문장"],[7,"검토","Claude Opus","계획에 비춰 보고 미흡하면 되돌림"]],"back":"못 미치면 처음으로","after":[[8,"삽화·디자인","Codex-Sol","그림과 표지를 따로 만들어 각 과에 배치","","pic"],[9,"저장소","GitHub","모든 단계의 원고와 고친 기록을 보관","","repo"],[10,"편집·수정","이준유","전체 원고를 읽고 고쳐서 확정","사람","end"]],"note":"AI는 틀릴 수 있습니다. 그래서 출처와 성경 장절은 검토 단계에서 다시 맞춰 보고, 마지막에는 사람이 읽고 고칩니다. 그래도 잘못이 보이면 알려 주세요. 사용한 모델은 2026년 12월을 기준으로 적었습니다.","closing":"인공지능의 도움으로 하나님 나라가 더 넓게 확장되기를 소망합니다."};
    const appendixHtml = function appendixHtml(esc, D) {
  const row = (r, cls) => `<div class="ax-n ${cls}">${r[0]}</div><div class="ax-b ${cls}"><span class="t">${esc(r[1])}</span><span class="m">${esc(r[2])}</span><span class="d">${esc(r[3])}</span>${r[4] ? `<span class="g">${esc(r[4])}</span>` : ''}</div>`;
  const plain = (list) => list.map((r) => row(r, r[5])).join('');
  return `<section class="appendix"><p class="ax-lab">${esc(D.label)}</p><h1>${esc(D.title)}</h1><p class="ax-intro">${esc(D.intro)}</p>
<div class="ax-ideas">${D.ideas.map((x) => `<div><h2>${esc(x[0])}</h2><p>${esc(x[1])}</p></div>`).join('')}</div>
<div class="ax-flow">${plain(D.before)}
<div class="ax-loop"><p class="ax-ll"><b>${esc(D.loopLabel[0])}</b>${esc(D.loopLabel[1])}</p><div class="ax-rows">${D.loop.map((r) => `<div class="ax-lr"><div class="ax-n loop">${r[0]}</div><div class="ax-b loop"><span class="t">${esc(r[1])}</span><span class="m">${esc(r[2])}</span><span class="d">${esc(r[3])}</span></div></div>`).join('')}<div class="ax-ret"><i></i><span>${esc(D.back)}</span></div></div></div>
${plain(D.after)}</div>
<p class="ax-note">${esc(D.note)}</p><p class="ax-end">${esc(D.closing)}</p></section>`;
};
    const appendix = opts.appendix === false ? '' : appendixHtml(esc, AXD);
    const memoHtml = Array.from({ length: memo }, () => '<section class="memo"><p>메모</p><div class="grid"></div></section>').join('');
    const pageRules = `
@page { size: ${PAGE.w + 6}mm ${PAGE.h + 6}mm; margin: 25mm 19mm 27mm 25mm;
  @top-left { content: ""; font: 400 7.6pt 'IBM Plex Sans KR'; color: #8a8378; vertical-align: bottom; padding-bottom: 6mm; }
  @top-right { content: ""; font: 400 7.6pt 'IBM Plex Sans KR'; color: #8a8378; vertical-align: bottom; padding-bottom: 6mm; }
  @bottom-left { content: ""; font: 500 8.4pt 'IBM Plex Sans KR'; color: #6b6458; vertical-align: top; padding-top: 7mm; }
  @bottom-right { content: ""; font: 500 8.4pt 'IBM Plex Sans KR'; color: #6b6458; vertical-align: top; padding-top: 7mm; } }
@page :left { margin-left: 19mm; margin-right: 25mm; }
@page :right { margin-left: 25mm; margin-right: 19mm; }
@page lesson:left { @top-left { content: "${titleText}"; } @bottom-left { content: counter(page); } }
@page lesson:right { @top-right { content: string(lt); } @bottom-right { content: counter(page); } }
@page lesson:first { @top-left { content: ""; } @top-right { content: ""; } }
@page memo:left { @bottom-left { content: counter(page); } }
@page memo:right { @bottom-right { content: counter(page); } }`;   // 과의 첫 쪽은 늘 오른쪽 쪽이라 :first 하나로 충분하다. 첫 쪽에는 머리말만 빼고 쪽 번호는 넣는다(2026-11-26, 사용자). 메모 쪽도 쪽 번호를 넣는다
    const css = `${pageRules}
:root { --ac: ${color}; --ink: #1d1a16; --mut: #5f594f; --line: #cfc7b8; --tint: color-mix(in srgb, ${color} 9%, #fff); }
* { box-sizing: border-box; }
html { font: 400 10.4pt/1.88 'Gowun Batang', serif; color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; }
p { margin: 0; }
.lab { break-after: avoid; font: 600 7.8pt/1.4 'IBM Plex Sans KR'; letter-spacing: .12em; color: var(--ac); margin: 0 0 1.4mm; }
.front { page: front; break-before: page; }
.half { display: flex; flex-direction: column; justify-content: center; height: 196mm; text-align: center; break-before: auto; }
.half h1 { font: 700 17pt/1.5 'Gowun Batang'; word-break: keep-all; margin: 0; }
.tpage { break-before: page; }
.tp { height: 196mm; display: flex; flex-direction: column; text-align: center; }
.tp .top { margin-top: 48mm; }
.tp h1 { font: 700 26pt/1.4 'Gowun Batang'; margin: 0; word-break: keep-all; text-wrap: balance; }
.tp .sym { width: 34mm; height: 34mm; margin: 14mm auto 0; object-fit: contain; }
.tp .logo { margin-top: auto; color: #33332f; display: flex; justify-content: center; align-items: center; gap: 2.6mm; }
.logo .k { width: 8.5mm; height: 8.5mm; } .logo .wm { height: 3.1mm; width: auto; }
.rights .rr { height: 196mm; display: flex; flex-direction: column; justify-content: flex-end; font: 400 8.4pt/1.85 'IBM Plex Sans KR'; color: var(--mut); }
.rights b { color: var(--ink); font-weight: 600; }
.rights .sep { height: .5mm; width: 12mm; background: var(--ac); margin: 4mm 0; }
.toc { page: front; break-before: page; }
.toc h1, .guide h1 { font: 700 15pt 'Gowun Batang'; margin: 0 0 8mm; }
.toc ol { list-style: none; margin: 0; padding: 0; }
.toc li { display: grid; grid-template-columns: 14mm 1fr auto; column-gap: 2mm; align-items: baseline; padding: 2.1mm 0; border-bottom: .2mm solid var(--line); break-inside: avoid; }
.toc .tn { font: 600 8.4pt 'IBM Plex Sans KR'; color: var(--ac); }
.toc .tt { font: 700 10pt/1.5 'Gowun Batang'; word-break: keep-all; }
.toc .tt small { display: block; font: 400 8.2pt/1.4 'IBM Plex Sans KR'; color: var(--mut); margin-top: .6mm; }
.toc .tp2 { font: 500 8.4pt 'IBM Plex Sans KR'; color: var(--mut); text-decoration: none; }
.toc .tp2::after { content: target-counter(attr(href), page); }
.guide { page: front; break-before: page; }
.guide ol { margin: 0 0 6mm; padding: 0; list-style: none; counter-reset: s; }
.guide li { counter-increment: s; display: grid; grid-template-columns: 8mm 1fr; margin: 0 0 3.4mm; font-size: 10pt; line-height: 1.75; }
.guide li::before { content: counter(s); font: 600 9pt 'IBM Plex Sans KR'; color: var(--ac); }
.guide .small { font: 400 8.8pt/1.8 'IBM Plex Sans KR'; color: var(--mut); border-top: .2mm solid var(--line); padding-top: 4mm; }
.lesson { page: lesson; break-before: page; }
.opener { padding: 12mm 0 6mm; }
.opener .no { font: 600 8.6pt 'IBM Plex Sans KR'; letter-spacing: .32em; color: var(--ac); }
.opener .no::after { content: ''; display: block; width: 12mm; height: .5mm; background: var(--ac); margin-top: 3.4mm; }
.opener h2 { font: 700 21pt/1.4 'Gowun Batang'; margin: 7mm 0 0; word-break: keep-all; text-wrap: balance; string-set: lt content(text); }
.opener .sub { font: 400 13.2pt/1.5 'Gowun Batang'; color: var(--mut); margin-top: 1.6mm; word-break: keep-all; }
.opener .ref { font: 700 10.4pt 'Gowun Batang'; color: var(--ac); margin-top: 5mm; }
.opener .intro { font: 400 9.8pt/1.85 'Gowun Batang'; color: var(--mut); margin-top: 3mm; word-break: keep-all; }
h4.stage { font: 600 8.4pt/1.4 'IBM Plex Sans KR'; letter-spacing: .14em; color: var(--ac); margin: 9mm 0 3.4mm; padding-bottom: 1.6mm; border-bottom: .3mm solid var(--ac); break-after: avoid; }
.q { display: grid; grid-template-columns: 8mm 1fr; margin: 4.6mm 0 0; break-inside: avoid; }
.q .n { font: 700 10.4pt 'Gowun Batang'; color: var(--ac); }
.q .who { font: 600 8.4pt/2 'IBM Plex Sans KR'; color: var(--ac); white-space: nowrap; }
.q.tri { grid-template-columns: 14mm 1fr; }
.q .t { font-weight: 700; word-break: keep-all; line-height: 1.7; }
.q .help { font: 400 8.6pt/1.65 'IBM Plex Sans KR'; color: var(--mut); margin-top: .8mm; word-break: keep-all; }
.vs { font: 500 8.4pt/1.6 'IBM Plex Sans KR'; color: var(--ac); margin-top: .8mm; }
.vs::before { content: '읽을 곳  '; color: var(--mut); font-weight: 400; }
.lines { height: calc(var(--n) * 8mm); margin-top: 1mm; background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #bdb5a6 7.7mm 8mm); }
.deep-lead { font: 400 9.6pt 'Gowun Batang'; color: var(--mut); margin-bottom: 1mm; }
.read { margin: 5.4mm 0 0; }
.read h3 { font: 700 11pt/1.55 'Gowun Batang'; margin: 0 0 1.6mm; break-after: avoid; word-break: keep-all; }
.md p { text-align: justify; word-break: keep-all; orphans: 2; widows: 2; }
.md p { text-indent: 1em; }   /* 소제목·인용·목록·표 다음 문단도, 묶음의 첫 문단도 들여쓴다(2026-11-27, 사용자) */
.md strong { font-weight: 700; }
.md em { font-style: normal; font-weight: 400; background: linear-gradient(transparent 62%, color-mix(in srgb, var(--ac) 18%, transparent) 62%); }
.md blockquote { margin: 2.4mm 0; padding: .6mm 0 .6mm 4mm; border-left: .6mm solid var(--ac); color: #3d382f; }
.md ul, .md ol { margin: 1.6mm 0; padding-left: 5.4mm; } .md li { margin: .6mm 0; }
.md h4 { font: 700 10.4pt 'Gowun Batang'; margin: 3mm 0 1mm; }
.md table { width: 100%; border-collapse: collapse; margin: 3mm 0; font: 400 8.8pt/1.6 'IBM Plex Sans KR'; }
.md th { background: var(--tint); font-weight: 600; text-align: left; }
.md th, .md td { border: .2mm solid var(--line); padding: 1.5mm 2.2mm; vertical-align: top; word-break: keep-all; }
.md tr { break-inside: avoid; }
.md .md-tw { overflow: visible; break-inside: avoid; }   /* 표가 쪽 끝에서 갈라지면 표 전체를 다음 쪽으로 넘긴다(2026-11-27, 사용자) */
.md table { break-inside: avoid; }
figure { margin: 4.4mm auto; text-align: center; break-inside: avoid; }
figure img { display: block; margin: 0 auto; width: min(100%, calc(100mm * var(--r)), var(--w, 138mm)); height: auto; max-height: 104mm; object-fit: contain; }
    figure img[src$="fe01-year.jpg"] { width: min(100%, 138mm); max-height: 126mm; }
figcaption { font: 400 8.2pt/1.6 'IBM Plex Sans KR'; color: var(--mut); margin-top: 1.8mm; }
.wrap { margin: 8mm 0 0; padding: 3.4mm 4.4mm; background: var(--tint); border-left: .8mm solid var(--ac); break-inside: avoid; }
.wrap p:last-child { font: 400 9.6pt/1.8 'Gowun Batang'; word-break: keep-all; }
.notes { break-inside: avoid; margin-top: 4mm; padding-top: 2mm; border-top: .2mm solid var(--line); font: 400 7.9pt/1.7 'IBM Plex Sans KR'; color: var(--mut); }
.notes p { text-align: left; }
.notes ol { margin: 0; padding-left: 4.6mm; } .notes li { margin: 0 0 1mm; text-align: left; }
.notes em { background: none; font-style: italic; }
.memo { page: memo; break-before: page; }
.memo .grid { height: 186mm; background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #d9d2c5 7.7mm 8mm); }
.memo p { font: 600 8.4pt 'IBM Plex Sans KR'; letter-spacing: .14em; color: var(--ac); margin-bottom: 4mm; }
@page appx:left { @bottom-left { content: counter(page); } }
@page appx:right { @bottom-right { content: counter(page); } }
.appendix { --ax-ink: #101010; --ax-mut: #444444; --ax-acc: #1C1C1C; --ax-n: #1C1C1C; --ax-n1: #1C1C1C; --ax-n8: #3C3C3C; --ax-n9: #666666; --ax-rail: #8C8C8C; --ax-hiBg: #1C1C1C; --ax-hiFg: #FFFFFF; --ax-hiSub: #E6E6E6; --ax-midBg: #E4E4E4; --ax-midFg: #101010; --ax-midSub: #444444; --ax-barBg: #FFFFFF; --ax-barLine: #1C1C1C; --ax-loopBg: #FFFFFF; --ax-picBg: #ECECEC; --ax-picLine: #1C1C1C; --ax-picFg: #101010; --ax-repoBg: #F6F6F6; --ax-repoLine: #8C8C8C; --ax-arrow: #1C1C1C; page: appx; break-before: page; break-inside: avoid; color: var(--ax-ink); }
.ax-lab { font: 600 7.8pt/1.4 'IBM Plex Sans KR'; letter-spacing: .14em; color: var(--ax-acc); margin: 0 0 3.4mm; }
.appendix h1 { font: 700 18pt/1.4 'Gowun Batang'; margin: 0 0 3.4mm; word-break: keep-all; color: var(--ax-ink); }
.ax-intro { font: 400 9.4pt/1.8 'Gowun Batang'; color: var(--ax-mut); word-break: keep-all; margin: 0 0 4.4mm; }
.ax-ideas { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 4.6mm; margin: 0 0 5mm; }
.ax-ideas > div { border-top: .35mm solid var(--ax-acc); padding-top: 2mm; }
.ax-ideas h2 { font: 600 8.4pt/1.5 'IBM Plex Sans KR'; margin: 0 0 1.2mm; color: var(--ax-ink); }
.ax-ideas p { font: 400 8.2pt/1.7 'Gowun Batang'; color: var(--ax-mut); word-break: keep-all; }
.ax-flow { --rh: 7.4mm; display: grid; grid-template-columns: 6.4mm 1fr; column-gap: 3.2mm; row-gap: 1.5mm; position: relative; align-items: center; }
.ax-flow::before { content: ''; position: absolute; left: 3.1mm; top: 4mm; bottom: 4mm; width: .7mm; background: var(--ax-rail); }
.ax-n { position: relative; z-index: 1; width: 6.4mm; height: 6.4mm; border-radius: 50%; background: var(--ax-n1); color: #fff; font: 600 7.4pt/6.4mm 'IBM Plex Sans KR'; text-align: center; }
.ax-n.top, .ax-n.end { background: var(--ax-n); } .ax-n.mid { background: var(--ax-n1); } .ax-n.pic { background: var(--ax-n8); } .ax-n.repo { background: var(--ax-n9); }
.ax-b { position: relative; display: flex; align-items: baseline; gap: 2.6mm; height: var(--rh); padding: 0 3.4mm; border-radius: 2.4mm; border: .3mm solid var(--ax-barLine); background: var(--ax-barBg); align-self: center; }
.ax-b .t { font: 700 9pt/var(--rh) 'Gowun Batang'; white-space: nowrap; }
.ax-b .m { font: 400 6.8pt/var(--rh) 'IBM Plex Sans KR'; color: var(--ax-mut); white-space: nowrap; }
.ax-b .d { margin-left: auto; font: 400 7.8pt/var(--rh) 'Gowun Batang'; color: var(--ax-mut); white-space: nowrap; }
.ax-b .g { font: 600 6.8pt/var(--rh) 'IBM Plex Sans KR'; min-width: 15mm; text-align: right; }
.ax-b.top, .ax-b.end { background: var(--ax-hiBg); border-color: var(--ax-hiBg); color: var(--ax-hiFg); } .ax-b.top .m, .ax-b.top .d, .ax-b.end .m, .ax-b.end .d { color: var(--ax-hiSub); }
.ax-b.mid { background: var(--ax-midBg); border-color: var(--ax-midBg); color: var(--ax-midFg); } .ax-b.mid .m, .ax-b.mid .d { color: var(--ax-midSub); }
.ax-b.pic { background: var(--ax-picBg); border-color: var(--ax-picLine); color: var(--ax-picFg); } .ax-b.pic .m, .ax-b.pic .d { color: var(--ax-mut); }
.ax-b.repo { background: var(--ax-repoBg); border-color: var(--ax-repoLine); }
.ax-loop { grid-column: 1 / -1; margin-left: 9.6mm; position: relative; border: .35mm dashed var(--ax-acc); border-radius: 3mm; padding: 2.4mm 3.2mm 3mm 3.2mm; background: var(--ax-loopBg); }
.ax-ll { font: 400 7pt/1.4 'IBM Plex Sans KR'; color: var(--ax-mut); margin: 0 0 2.2mm; } .ax-ll b { font-weight: 600; color: var(--ax-acc); margin-right: 2.4mm; }
.ax-rows { position: relative; }
.ax-lr { margin: 0 12mm 1.5mm 0; position: relative; }
.ax-lr:last-of-type { margin-bottom: 0; }
.ax-lr .ax-n { position: absolute; left: calc(-9.6mm - 3.2mm - 0.35mm + 0mm); top: 50%; margin-top: -3.2mm; background: var(--ax-n1); }
.ax-lr + .ax-lr .ax-b::before { content: ''; position: absolute; left: 50%; top: -1.7mm; border: 1mm solid transparent; border-top: 1.5mm solid var(--ax-arrow); border-bottom: 0; margin-left: -1mm; }
.ax-b.end::before { content: ''; position: absolute; left: 50%; top: -1.7mm; border: 1mm solid transparent; border-top: 1.5mm solid var(--ax-arrow); border-bottom: 0; margin-left: -1mm; }
.ax-ret { position: absolute; right: 0; top: calc(var(--rh) / 2); bottom: calc(var(--rh) / 2); width: 12mm; }
.ax-ret i { position: absolute; left: 0; right: 4.2mm; top: 0; bottom: 0; border: .6mm solid var(--ax-acc); border-left: 0; }
.ax-ret i::before { content: ''; position: absolute; left: -.4mm; top: -1mm; border: 1.3mm solid transparent; border-right: 2mm solid var(--ax-acc); border-left: 0; }
.ax-ret span { position: absolute; right: 0; top: 50%; transform: translateY(-50%); writing-mode: vertical-rl; text-orientation: sideways; font: 400 6.8pt/1.2 'IBM Plex Sans KR'; letter-spacing: .06em; color: var(--ax-ink); white-space: nowrap; }
.ax-note { font: 400 8.2pt/1.8 'Gowun Batang'; color: var(--ax-mut); word-break: keep-all; margin: 3.8mm 0 0; }
.ax-end { font: 700 10pt/1.6 'Gowun Batang'; text-align: center; margin: 4mm 0 0; word-break: keep-all; color: var(--ax-acc); }
`;
    return { css: ((s) => s.replace(/#([0-9a-fA-F]{6})\b/g, (m, h) => { const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), y = Math.round(.299 * v[0] + .587 * v[1] + .114 * v[2]); return '#' + y.toString(16).padStart(2, '0').repeat(3); }))(css) + BW_CSS, html: `${(f => { const p = f.split('<section class="front').slice(1).map(x => '<section class="front' + x); return [p[0], p[2], p[1]].join(''); })(front)}${toc}${guide}${lessonsHtml}${memoHtml}${appendix}`, title: `${book.title} 본문 B5` };
  }

  // ── 표지: 표4, 책등, 표1이 이어진 바깥 펼침면과 표2, 표3이 이어진 안쪽 펼침면 ──
  // opts: { book, info, pages, logoHtml, symbolSrc, faceSrc, guides(보기용 재단선·안내) }
  //  faceSrc: 디다코 기본 교재의 새 앞표지 그림(제목과 로고가 그림 안에 있다, 2026-12-02). 있으면 표1을 그 그림 한 장으로 채우고 제목·상징·권 번호를 따로 얹지 않는다
  function cover(opts) {
    const { book, logoHtml } = opts, info = infoOf(book.id, opts.info), W = PAGE.w, H = PAGE.h, B = PAGE.bleed;
    const ART = {"family":{"color":"butter","pos":"T","ground":"#FAE2AE"},"jesus-walk":{"color":"butter","pos":"T","ground":"#FAE2AE"},"gospel":{"color":"sky","pos":"B","ground":"#C0D4EC"},"lords-prayer":{"color":"sky","pos":"T","ground":"#C0D4EC"},"creeds":{"color":"sky","pos":"B","ground":"#C0D4EC"},"trinity":{"color":"sky","pos":"B","ground":"#C0D4EC"},"heresy":{"color":"sky","pos":"B","ground":"#C0D4EC"},"hebrew-eyes":{"color":"lavender","pos":"B","ground":"#E1D1ED"},"feasts":{"color":"lavender","pos":"B","ground":"#E1D1ED"},"second-temple":{"color":"lavender","pos":"B","ground":"#E1D1ED"},"church-path-1":{"color":"sage","pos":"T","no":1,"ground":"#CEDDC7"},"church-path-2":{"color":"sage","pos":"T","no":2,"ground":"#CEDDC7"},"church-path-3":{"color":"sage","pos":"T","no":3,"ground":"#CEDDC7"},"church-path-4":{"color":"sage","pos":"T","no":4,"ground":"#CEDDC7"},"church-path-5":{"color":"sage","pos":"T","no":5,"ground":"#CEDDC7"},"hebrew-basics":{"color":"lavender","pos":"B","ground":"#E1D1ED"},"greek-basics":{"color":"lavender","pos":"B","ground":"#E1D1ED"}}[book.id] || {};
    const A = COLORS[ART.color || (book.cover || {}).color] || COLORS.amber, GROUND = ART.ground || coverBg(book), POS = ART.pos === 'B' ? 'B' : 'T';
    const spine = spineOf(opts.pages, info), spreadW = +(B + W + spine + W + B).toFixed(1), spreadH = H + 2 * B;
    const [tMain, tSub] = splitTitle(book.title);
    // 표2(지은이)와 표3(만든 과정)의 글: 한 줄이 짧고 문장으로 끝나지 않으면 이름 줄로 보인다
    const lineHtml = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => (x.length <= 20 && !/[.!?]$|[다요]$/.test(x) ? `<p class="nm">${esc(x)}</p>` : `<p>${esc(x)}</p>`)).join('');
    // 만든 과정을 흐름도로 그린다: 단계 상자를 화살표로 잇고, +줄은 앞 단계와 나란히 놓는다
    const flowHtml = t => {
      const rows = [], notes = [];
      String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(line => {
        if (line.startsWith('※')) { notes.push(line.replace(/^※\s*/, '')); return; }
        const par = line.startsWith('+'), body = line.replace(/^\+\s*/, ''), k = body.indexOf('|');
        const node = { t: (k < 0 ? body : body.slice(0, k)).trim(), d: (k < 0 ? '' : body.slice(k + 1)).trim() };
        if (par && rows.length) rows[rows.length - 1].push(node); else rows.push([node]);
      });
      if (!rows.length && !notes.length) return '';
      const flow = rows.map((r, ri) => `<div class="fl-row">${r.map(n => `<div class="fl-node"><span class="n">${String(ri + 1).padStart(2, '0')}</span><b>${esc(n.t)}</b>${n.d ? `<span class="d">${esc(n.d)}</span>` : ''}</div>`).join('')}</div>`).join('<div class="fl-arr"></div>');
      return `<div class="fl">${flow}</div>${notes.map(x => `<p class="fl-note">${esc(x)}</p>`).join('')}`;
    };
    const authorName = String(info.author || '').trim(), bioHtml = lineHtml(info.bio), processHtml = flowHtml(info.process);
    const bar = barcodeSvg(info.isbn), isbnText = String(info.isbn || '').trim().replace(/^isbn[\s:]*/i, '');
    const g = true;   // 보기용 재단선·표 이름·바코드 자리는 화면에만 보이고 인쇄에서는 빠진다
    const st = Math.min(13, Math.max(8, spine * 1.3)).toFixed(1);
    const css = `
@page { size: ${spreadW}mm ${spreadH}mm; margin: 0; }
* { box-sizing: border-box; } html, body { margin: 0; } p { margin: 0; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: 'Gowun Batang', serif; }
.spread { position: relative; width: ${spreadW}mm; height: ${spreadH}mm; break-after: page; overflow: hidden; background: ${GROUND}; }
.spread:last-child { break-after: auto; }
.panel { position: absolute; top: 0; height: ${spreadH}mm; overflow: hidden; }
.pL { left: 0; width: ${B + W}mm; } .pS { left: ${B + W}mm; width: ${spine}mm; } .pR { left: ${(B + W + spine).toFixed(1)}mm; width: ${W + B}mm; }
.f1 .name { position: absolute; left: 10%; right: 8%; z-index: 2; ${POS === 'B' ? `bottom: ${B + 14 + 9 + 9}mm;` : `top: ${B + 20}mm;`} text-align: center; color: #2E261C; }
.f1 h1 { font: 700 34pt/1.38 'Gowun Batang'; margin: 0; word-break: keep-all; text-wrap: balance; color: color-mix(in srgb, ${A} 72%, #1b1b1b); }
.f1 .st { font: 400 13pt/1.6 'Gowun Batang'; margin-top: 7mm; color: #4a4137; }
.f1 img.art { position: absolute; left: 0; top: 0; width: ${W + B}mm; height: ${spreadH}mm; max-width: none; z-index: 0; -webkit-mask-image: linear-gradient(to right, transparent 1.5mm, #000 8mm); mask-image: linear-gradient(to right, transparent 1.5mm, #000 8mm); }
.f1 img.face { left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
.f1 .no { position: absolute; left: 10%; right: 8%; z-index: 2; top: ${B + 86}mm; text-align: center; font: 700 44pt/1 'Gowun Batang'; color: color-mix(in srgb, ${A} 72%, #1b1b1b); }
.f1 .brand { position: absolute; left: 10%; right: 8%; z-index: 2; bottom: ${B + 14}mm; display: flex; justify-content: center; align-items: center; gap: 3mm; color: #33332f; }
.f1 .plogo { position: absolute; right: ${B + 10}mm; bottom: ${B + 10}mm; width: 15mm; height: auto; z-index: 2; }
.k { width: 9mm; height: 9mm; } .wm { height: 3.4mm; width: auto; }
.f4 .blurb { position: absolute; left: ${B + 20}mm; right: 28mm; top: ${B + 56}mm; font: 400 11pt/2 'Gowun Batang'; color: #2E261C; word-break: keep-all; }
.f4 .blurb .q1 { text-wrap: balance; font: 700 15pt/1.7 'Gowun Batang'; color: color-mix(in srgb, ${A} 72%, #1b1b1b); display: block; margin-bottom: 7mm; word-break: keep-all; }
.f4 .brand { position: absolute; left: ${B + 20}mm; bottom: ${B + 14}mm; display: flex; align-items: center; gap: 2.4mm; color: #33332f; }
.f4 .brand .k { width: 7.4mm; height: 7.4mm; } .f4 .brand .wm { height: 2.8mm; }
.f4 .bc { position: absolute; right: 26mm; bottom: ${B + 14}mm; width: 46mm; height: 29mm; }
.f4 .bc svg { display: block; width: 100%; height: 100%; }
.f4 .bt { position: absolute; right: 26mm; bottom: ${B + 14 + 30.5}mm; width: 70mm; text-align: right; font: 500 7.6pt/1.4 'IBM Plex Sans KR'; color: #33332f; letter-spacing: .02em; }
.f4 .bcg { position: absolute; right: 26mm; bottom: ${B + 14}mm; width: 46mm; height: 26mm; border: .3mm dashed #a69c8c; display: grid; place-items: center; font: 400 7pt/1.5 'IBM Plex Sans KR'; color: #a69c8c; text-align: center; }
.pS { background: ${GROUND}; }
.spine-t { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(90deg); white-space: nowrap; font: 700 ${st}pt 'Gowun Batang'; color: #2E1A0C; }
.spine-k { position: absolute; left: 50%; bottom: ${B + 10}mm; transform: translateX(-50%); width: ${Math.min(7, Math.max(2, spine - 2)).toFixed(1)}mm; color: #2E1A0C; }
.spine-k .k { width: 100%; height: auto; } .spine-k .wm { display: none; }
.in { background: color-mix(in srgb, ${A} 7%, #fff); }
.in .brand { position: absolute; left: 0; right: 0; bottom: ${B + 14}mm; display: flex; justify-content: center; align-items: center; gap: 2.4mm; color: #8a8378; }
.in .brand .k { width: 7mm; height: 7mm; } .in .brand .wm { height: 2.6mm; }
.in .tx { position: absolute; top: ${B + 40}mm; font: 400 10.4pt/1.95 'Gowun Batang'; color: #2E261C; word-break: keep-all; }
.in .tx .lab2 { font: 600 7.6pt/1.4 'IBM Plex Sans KR'; letter-spacing: .3em; color: ${A}; margin-bottom: 4mm; }
.in .tx .ttl { font: 700 15pt/1.6 'Gowun Batang'; color: color-mix(in srgb, ${A} 72%, #1b1b1b); margin-bottom: 7mm; }
.in .tx p + p { margin-top: 2.6mm; } .in .tx p.nm { font-weight: 700; margin-top: 6mm; color: color-mix(in srgb, ${A} 72%, #1b1b1b); } .in .tx .lab2 + .ttl + p.nm { margin-top: 0; }
.in .fl { margin-top: 5mm; } .in .fl-row { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3mm; }
.in .fl-node { background: #fff; border: .3mm solid color-mix(in srgb, ${A} 35%, #fff); border-left: 1.2mm solid ${A}; border-radius: 1.6mm; padding: 3.4mm 4mm 3.6mm; break-inside: avoid; }
.in .fl-node .n { display: block; font: 600 6.4pt/1.2 'IBM Plex Sans KR'; letter-spacing: .22em; color: ${A}; margin-bottom: .6mm; }
.in .fl-node b { display: block; font: 700 11pt/1.5 'Gowun Batang'; color: #2E261C; }
.in .fl-node .d { display: block; font: 400 9.2pt/1.65 'Gowun Batang'; color: #4a4137; margin-top: 1mm; }
.in .fl-arr { height: 6mm; position: relative; }
.in .fl-arr::before { content: ""; position: absolute; left: 50%; top: 0; width: .3mm; height: 4mm; margin-left: -.15mm; background: ${A}; }
.in .fl-arr::after { content: ""; position: absolute; left: 50%; top: 3.6mm; margin-left: -1.1mm; border: 1.1mm solid transparent; border-top: 1.5mm solid ${A}; border-bottom: 0; }
.in .fl-note { margin-top: 5mm; font: 400 8.6pt/1.7 'Gowun Batang'; color: #6b6458; }
.in .t2 { left: ${B + 20}mm; right: 20mm; } .in .t3 { left: 20mm; right: ${B + 20}mm; }
.in .tag { position: absolute; left: 0; right: 0; top: ${B + 14}mm; text-align: center; font: 600 7.6pt 'IBM Plex Sans KR'; letter-spacing: .3em; color: ${A}; }
.g { position: absolute; pointer-events: none; }
@media print { .g, .tag, .bcg { display: none !important; } }`;
    const guideHtml = `<div class="g" style="left:${B}mm;top:${B}mm;width:${spreadW - 2 * B}mm;height:${H}mm;outline:.25mm dashed #e11"></div><div class="g" style="left:${B + W}mm;top:0;width:0;height:100%;border-left:.25mm dashed #36c"></div><div class="g" style="left:${(B + W + spine).toFixed(1)}mm;top:0;width:0;height:100%;border-left:.25mm dashed #36c"></div>`;
    const blurb = String(info.blurb || '').trim();
    const bl = blurb.split(/\n+/).filter(Boolean);
    const outside = `<section class="spread">
      <div class="panel pL f4"><div class="blurb">${bl.length ? `<span class="q1">${esc(bl[0])}</span>${bl.slice(1).map(x => `<p>${esc(x)}</p>`).join('')}` : ''}</div>
        <div class="brand">${logoHtml || ''}</div>${isbnText ? `<p class="bt">ISBN ${esc(isbnText)}</p>` : ''}${bar ? `<div class="bc">${bar}</div>` : g ? `<div class="bcg">${isbnText ? '입력한 ISBN이 올바르지 않아 바코드를 그리지 않았어요.<br>끝자리(확인 숫자)를 다시 봐 주세요.' : 'ISBN과 바코드 자리'}</div>` : ''}</div>
      <div class="panel pS">${spine >= 3.5 ? `<div class="spine-t">${esc(book.title)}</div><div class="spine-k">${logoHtml || ''}</div>` : ''}</div>
      ${opts.faceSrc ? `<div class="panel pR f1"><img class="face" src="${esc(opts.faceSrc)}" alt=""></div>${g ? guideHtml : ''}</section>` : `<div class="panel pR f1"><div class="name"><h1>${esc(tMain)}</h1>${tSub ? `<p class="st">${esc(tSub)}</p>` : ''}</div>
        ${opts.symbolSrc ? `<img class="art" src="${esc(opts.symbolSrc)}" alt="">` : ''}${Number(ART.no || (book.cover || {}).no) > 0 ? `<div class="no">${Math.floor(Number(ART.no || book.cover.no))}</div>` : ''}<div class="brand">${logoHtml || ''}</div><img class="plogo" src="img/print/purple-logo.png" alt="퍼플"></div>${g ? guideHtml : ''}</section>`}`;
    const inside = `<section class="spread in">
      <div class="panel pL in">${g ? '<p class="tag">표 2</p>' : ''}${authorName || bioHtml ? `<div class="tx t2"><p class="lab2">지은이</p>${authorName ? `<p class="ttl">${esc(authorName)}</p>` : ''}${bioHtml}</div>` : ''}</div>
      <div class="panel pS" style="background:color-mix(in srgb, ${A} 14%, #fff)"></div>
      <div class="panel pR in">${g ? '<p class="tag">표 3</p>' : ''}${processHtml ? `<div class="tx t3"><p class="lab2">만든 과정</p>${processHtml}</div>` : ''}<div class="brand">${logoHtml || ''}</div></div>${g ? guideHtml : ''}</section>`;
    return { css, html: outside + inside, title: `${book.title} 표지 B5`, spine, spreadW, spreadH };
  }

  return { body, cover, infoOf, spineOf, coverBg, isbnOk, isbn13, barcodeSvg, splitTitle, INFO_DEFAULT };
})();
