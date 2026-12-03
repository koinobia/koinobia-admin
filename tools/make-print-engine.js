// 교재 PDF 엔진 만들기(2026-12-02). 디다코(gbs 저장소) community/book-print.js를 퍼플(교보문고 바로출판POD) 규격에 맞게 바꿔
// js/print/book-print.js로 내보낸다. 규격: 크라운판 176x248mm, 내지 흑백, 재단 여백 3mm, 퍼플 판권 쪽, 앞표지만 퍼플 로고.
// 부록(제작 과정) 쪽은 tools/print-engine-appendix.js가 끼워 넣는다.
// 사용: node tools/make-print-engine.js <gbs 폴더>   (설정 값은 tools/print-engine-config.json)
// 바꿀 자리를 못 찾으면 멈춘다(원본 book-print.js가 바뀌어 규격 고침이 어긋나는 것을 막으려는 것이다).
const fs = require('fs'), path = require('path');
const CFGJ = JSON.parse(fs.readFileSync(path.join(__dirname, 'print-engine-config.json'), 'utf8'));
const GBS = process.argv[2]; if (!GBS) { console.error('사용: node tools/make-print-engine.js <gbs 폴더>'); process.exit(1); }
const TRIM_W = CFGJ.trimW, TRIM_H = CFGJ.trimH, BLEED = 3, BW = true, SCENES = CFGJ.scenes;
const PLOGO = 'img/print/purple-logo.png', CFG = CFGJ.coverArt;
let bp = fs.readFileSync(path.join(GBS, 'community/book-print.js'), 'utf8');
const sub = (a, b) => { if (!bp.includes(a)) throw new Error('book-print.js에서 못 찾음: ' + a.slice(0, 50)); bp = bp.replace(a, b); };
sub('const PAGE = { w: 176, h: 250, bleed: 3 };', `const PAGE = { w: ${TRIM_W}, h: ${TRIM_H}, bleed: ${BLEED} };`);
sub("@page { size: ${PAGE.w}mm ${PAGE.h}mm; margin: 22mm 16mm 24mm 22mm;", "@page { size: ${PAGE.w + 6}mm ${PAGE.h + 6}mm; margin: 25mm 19mm 27mm 25mm;");   // 재단 여백 3mm를 더한 쪽, 안쪽 글 자리는 그대로
sub('@page :left { margin-left: 16mm; margin-right: 22mm; }', '@page :left { margin-left: 19mm; margin-right: 25mm; }');
sub('@page :right { margin-left: 22mm; margin-right: 16mm; }', '@page :right { margin-left: 25mm; margin-right: 19mm; }');
sub('<div class="panel pS"><div class="spine-t">${esc(book.title)}</div><div class="spine-k">${logoHtml || \'\'}</div></div>', '<div class="panel pS">${spine >= 3.5 ? `<div class="spine-t">${esc(book.title)}</div><div class="spine-k">${logoHtml || \'\'}</div>` : \'\'}</div>');
// 빈 쪽·큰 그림이 만드는 빈 자리를 줄이는 바꿈(2026-12-02, 사용자): 과·차례·읽는 법·속표지를 오른쪽 쪽에서 시작하지 않고 바로 다음 쪽에서 시작해 빈 쪽을 없애고,
// 판권 쪽은 퍼플 샘플 순서(반표제지, 판권, 속표지)로 두며, 그림을 줄인다(장면 그림은 폭 100mm 안, 도식·지도는 높이 90mm 안)
sub('.tpage { break-before: right; }', '.tpage { break-before: page; }');
sub('.toc { page: front; break-before: right; }', '.toc { page: front; break-before: page; }');
sub('.guide { page: front; break-before: right; }', '.guide { page: front; break-before: page; }');
sub('.lesson { page: lesson; break-before: right; }', '.lesson { page: lesson; break-before: page; }');
sub('@page lesson:first { @top-right { content: ""; } }', '@page lesson:first { @top-left { content: ""; } @top-right { content: ""; } }');
sub('figure img { display: block; margin: 0 auto; width: min(100%, calc(100mm * var(--r)), 138mm); height: auto; max-height: 104mm; object-fit: contain; }',
  'figure img { display: block; margin: 0 auto; width: min(100%, calc(100mm * var(--r)), var(--w, 138mm)); height: auto; max-height: 104mm; object-fit: contain; }\n    figure img[src$="fe01-year.jpg"] { width: min(100%, 138mm); max-height: 126mm; }');   // 「성경의 절기」 한 해의 절기 그림은 글자가 잘 보이게 본문 폭 가득(2026-12-02, 사용자)
sub('<figure style="--r:${(img.w / img.h).toFixed(4)}">', '<figure data-fi="${figN++}"${Math.abs(img.w / img.h - 16 / 9) < 0.02 && ' + JSON.stringify(SCENES) + '.includes(img.src) ? \' class="sc"\' : \'\'} style="--r:${(img.w / img.h).toFixed(4)}${(opts.figW || {})[figN - 1] ? \';--w:\' + opts.figW[figN - 1] + \'mm\' : \'\'}">');
// 그림이 자리가 모자라 다음 쪽으로 넘어가고 앞 쪽에 40mm 넘는 빈자리가 남으면, 그 그림을 바로 뒤 문단 아래로 옮겨 문단이 빈자리를 채우게 한다(figSwap, 2026-12-02)
sub("return out.join('');", "return ((h) => (opts.figSwap || []).reduce((s, k) => s.replace(new RegExp('(<figure data-fi=\"' + k + '\"[\\\\s\\\\S]*?</figure>)(<p[\\\\s\\\\S]*?</p>)'), '$2$1'), h))(out.join(''));");
sub('.notes { break-inside: avoid; margin-top: 8mm; padding-top: 3mm;', '.notes { break-inside: avoid; margin-top: 4mm; padding-top: 2mm;');   // 각주가 홀로 다음 쪽으로 넘어가는 일을 줄이려고 위 간격을 줄인다(2026-12-02)
sub('let anyNotes = false, anyTriple = false;', 'let anyNotes = false, anyTriple = false, figN = 0;');
sub('html: `${front}${toc}${guide}${lessonsHtml}${memoHtml}`', 'html: `${(f => { const p = f.split(\'<section class="front\').slice(1).map(x => \'<section class="front\' + x); return [p[0], p[2], p[1]].join(\'\'); })(front)}${toc}${guide}${lessonsHtml}${memoHtml}`');
if (BW) {
  // 내지 흑백(2026-12-02, 사용자): 글·선·바탕의 색을 같은 밝기의 회색으로 바꾸고, 색으로 구분하던 부분(작은 제목, 강조 줄, 표 머리, 마무리 상자)은 검정·회색 + 굵기·테두리로 구분한다
  sub('return { css, html:', `return { css: ((s) => s.replace(/#([0-9a-fA-F]{6})\\b/g, (m, h) => { const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), y = Math.round(.299 * v[0] + .587 * v[1] + .114 * v[2]); return '#' + y.toString(16).padStart(2, '0').repeat(3); }))(css) + BW_CSS, html:`);
  bp = bp.replace('const PAGE =', `const BW_CSS = ${JSON.stringify(`
:root { --ac: #1c1c1c; --ink: #101010; --mut: #444444; --line: #8c8c8c; --tint: #e9e9e9; }
.md em { background: linear-gradient(transparent 60%, #cfcfcf 60%); }
.md th { background: #dcdcdc; border-bottom: .5mm solid #1c1c1c; }
.wrap { background: #ececec; border: .3mm solid #1c1c1c; border-left: 1.2mm solid #1c1c1c; }
.lines { background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #8c8c8c 7.7mm 8mm); }
.memo .grid { background-image: repeating-linear-gradient(to bottom, transparent 0 7.7mm, #b4b4b4 7.7mm 8mm); }
.logo, .tp .logo { color: #1c1c1c; }
.tp .sym { width: auto; height: auto; max-width: 78mm; max-height: 62mm; margin: 14mm auto 0; }
`)};\nconst PAGE =`);
}
// 부록 "제작 과정"(2026-12-03): 본문 맨 끝 쪽. 글·순서도는 tools/print-engine-appendix.js 한 곳에 있다
require('./print-engine-appendix.js').apply(sub, BW);
const a = bp.indexOf('const rightsLines = ['), b = bp.indexOf("].join('');", a) + "].join('');".length;
if (a < 0 || b < a) throw new Error('rightsLines 못 찾음');
bp = bp.slice(0, a) + `const pr = opts.purple || {};
    const rightsLines = [
      \`<p><b>\${esc(book.title)}</b></p>\`, '<div class="sep"></div>',
      '<p>성경 본문은 싣지 않았습니다. 각 과의 본문은 각자 성경에서 펴서 읽습니다.</p>', '<div class="sep"></div>',
      \`<p>발행일 \${esc(pr.issued)}</p>\`, \`<p>지은이 \${esc(pr.author)}</p>\`, \`<p>디자인 \${esc(pr.design)}</p>\`, \`<p>편집 \${esc(pr.edit)}</p>\`, '<p>발행처 퍼플</p>', '<p>출판등록 제300-2012-167호 (2012년 09월 07일)</p>',
      '<p>주 소 서울시 종로구 종로1가 1번지</p>', '<p>대표전화 1544-1900</p>', '<p>홈페이지 www.kyobobook.co.kr</p>', '<div class="sep"></div>',
      \`<p>문의 \${esc(pr.email)}</p>\`, \`<p>저자 홈페이지 \${esc(pr.home)}</p>\`, '<div class="sep"></div>',
      \`<p>ⓒ \${esc(pr.copyright)}</p>\`, '<p>본 책 내용의 전부 또는 일부를 재사용하려면</p>', '<p>반드시 저작권자의 동의를 받으셔야 합니다.</p>'
    ].join('');` + bp.slice(b);

function coverPatch() {
  const sub = (a, b) => { if (!bp.includes(a)) throw new Error('cover-art: book-print.js에서 못 찾음: ' + a.slice(0, 60)); bp = bp.replace(a, b); };
  const art = {};
  for (const [id, v] of Object.entries(CFG.books)) art[id] = { ...v, ground: CFG.ground[v.color] };
  // 책마다 분류 색·바탕색·글자 자리·권 번호
  sub("const A = COLORS[(book.cover || {}).color] || COLORS.amber;\n    const spine = spineOf(opts.pages, info)",
    `const ART = ${JSON.stringify(art)}[book.id] || {};\n    const A = COLORS[ART.color || (book.cover || {}).color] || COLORS.amber, GROUND = ART.ground || coverBg(book), POS = ART.pos === 'B' ? 'B' : 'T';\n    const spine = spineOf(opts.pages, info)`);
  sub('overflow: hidden; background: ${coverBg(book)}; }', 'overflow: hidden; background: ${GROUND}; }');
  sub('.pS { background: color-mix(in srgb, ${A} 52%, #F7F8F6); }', '.pS { background: ${GROUND}; }');
  // 앞표지 글자와 그림: 그림은 182x254mm 한 장이 앞표지 전체(왼쪽 3mm는 책등 쪽이라 잘림)를 채우고, 글자는 T(위)·B(아래) 자리에 얹는다
  sub(".f1 .name { position: absolute; left: 12%; right: 12%; top: ${B + 26}mm; text-align: center; color: #2E261C; }",
    ".f1 .name { position: absolute; left: 10%; right: 8%; z-index: 2; ${POS === 'B' ? `bottom: ${B + 14 + 9 + 9}mm;` : `top: ${B + 20}mm;`} text-align: center; color: #2E261C; }");
  sub(".f1 img { position: absolute; left: 25%; width: 52%; top: 42%; }",
    ".f1 img.art { position: absolute; left: 0; top: 0; width: ${W + B}mm; height: ${spreadH}mm; max-width: none; z-index: 0; -webkit-mask-image: linear-gradient(to right, transparent 1.5mm, #000 8mm); mask-image: linear-gradient(to right, transparent 1.5mm, #000 8mm); }");
  // 그림 왼쪽(책등 쪽) 가장자리는 8mm에 걸쳐 바탕색으로 녹인다. 풍경 그림의 왼쪽이 세로로 딱 잘려 보이지 않게 한다. 그림은 179x254mm에 맞춰 넣는다(원본 182mm와 1.6% 차이)
  // 표4 소개 글의 첫 줄(굵은 글)이 한 글자만 남아 줄바꿈되지 않게 균형 있게 나눈다
  sub(".f4 .blurb .q1 { font: 700 15pt/1.7 'Gowun Batang';", ".f4 .blurb .q1 { text-wrap: balance; font: 700 15pt/1.7 'Gowun Batang';");
  sub(".f1 .no { position: absolute; left: 12%; right: 12%; top: 79%; text-align: center; font: 700 60pt/1 'Gowun Batang';",
    ".f1 .no { position: absolute; left: 10%; right: 8%; z-index: 2; top: ${B + 86}mm; text-align: center; font: 700 44pt/1 'Gowun Batang';");
  sub(".f1 .brand { position: absolute; left: 12%; right: 12%; bottom: ${B + 14}mm;", ".f1 .brand { position: absolute; left: 10%; right: 8%; z-index: 2; bottom: ${B + 14}mm;");
  sub('${opts.symbolSrc ? `<img src="${esc(opts.symbolSrc)}" alt="">` : \'\'}${Number((book.cover || {}).no) > 0 ? `<div class="no">${Math.floor(Number(book.cover.no))}</div>` : \'\'}',
    '${opts.symbolSrc ? `<img class="art" src="${esc(opts.symbolSrc)}" alt="">` : \'\'}${Number(ART.no || (book.cover || {}).no) > 0 ? `<div class="no">${Math.floor(Number(ART.no || book.cover.no))}</div>` : \'\'}');
  // 퍼플 로고: 앞표지 오른쪽 아래(재단선 10mm 안쪽, 로고는 원본 크기 15mm 폭)
  sub('<div class="brand">${logoHtml || \'\'}</div></div>${g ? guideHtml : \'\'}</section>', '<div class="brand">${logoHtml || \'\'}</div><img class="plogo" src="' + PLOGO + '" alt="퍼플"></div>${g ? guideHtml : \'\'}</section>');
  sub('.k { width: 9mm; height: 9mm; }', '.f1 .plogo { position: absolute; right: ${B + 10}mm; bottom: ${B + 10}mm; width: 15mm; height: auto; z-index: 2; }\n.k { width: 9mm; height: 9mm; }');
  return bp;
}
coverPatch();
// 표4 소개 글의 처음 값(koinobia.com 소개 글): 서버에 맡긴 글이 있으면 그것이 우선이다
{
  const b = JSON.stringify(CFGJ.blurbs);
  sub('const BLURB = {', 'const BLURB = Object.assign(' + b + ', {');
  sub("    'hebrew-eyes': '성경이 처음 들렸던 세계의 사람들은 하나님과 세상과 사람을 어떻게 보았을까요?\\n그 눈을 하나씩 빌려 구약 성경을 다시 읽어 봅니다.'\n  };", "  });");
}
bp = '// 이 파일은 tools/make-print-engine.js가 만든다. 직접 고치지 말고 그 파일(또는 gbs의 book-print.js)을 고쳐 다시 만든다.\n' + bp;
fs.mkdirSync(path.join(__dirname, '../js/print'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../js/print/book-print.js'), bp);
console.log('js/print/book-print.js', bp.length, '자');
