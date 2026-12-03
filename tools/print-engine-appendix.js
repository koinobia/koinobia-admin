// 교재 본문 PDF 맨 끝 부록 "제작 과정"(2026-12-03). tools/make-print-engine.js가 불러 js/print/book-print.js에 끼워 넣는다.
// 글과 그림(순서도)은 아래 DATA 한 곳에만 있다. 부록은 늘 책의 마지막 쪽이고, 모자란 쪽은 메모 쪽이 부록 앞에서 채운다(쪽 수가 4의 배수가 되도록).
// 글을 고치려면 DATA를 고치고 `node tools/make-print-engine.js <gbs 폴더>`로 엔진을 다시 만든다.
const DATA = {
  label: '부록 제작 과정',
  title: '디다코 교재는 이렇게 만들었습니다',
  intro: '디다코 교재는 생성형 인공지능 Claude(Anthropic)와 Codex(OpenAI)와 함께 만듭니다. 누구나 따라 해 볼 수 있도록, 어떤 도구가 어느 단계에 어떻게 쓰였고 사람이 어느 부분에서 확인했는지 밝히고자 합니다.',
  ideas: [
    ['Orchestrator Agent', '지휘 역할의 AI가 일을 나누어 여러 AI에게 맡기고, 돌아온 결과를 모아 살핍니다.'],
    ['Loop Engineering', '쓰고 검토하고 고치는 일을 기준에 이를 때까지 되풀이합니다.'],
    ['Human-in-the-Loop', '처음 기획과 마지막 확인은 반드시 사람이 맡습니다.']
  ],
  // [번호, 단계, 도구, 하는 일, 오른쪽 표시]  kind: top(사람, 검정) · mid(지휘, 회색) · loop(되풀이 안) · pic(삽화) · repo(저장소) · end(사람, 검정)
  before: [
    [1, '기획', '이준유', '주제, 신학적 방향, 과 구성, 질문의 틀', '사람', 'top'],
    [2, '계획과 분배', 'Claude Opus', '일을 나누어 각 AI에게 맡김', 'Orchestrator', 'mid']
  ],
  loopLabel: ['Loop Engineering', '기준에 이를 때까지 되풀이'],
  loop: [
    [3, '출처 수집', 'Claude Sonnet 1', '공신력 있는 공개 문헌과 사이트에서'],
    [4, '원고 작성', 'Claude Sonnet 2', '해설과 질문의 초안'],
    [5, '원고 검토', 'Claude Sonnet 3', '사실 관계, 성경 장절, 구성'],
    [6, '교열·교정', 'Claude Haiku', '맞춤법과 문장'],
    [7, '검토', 'Claude Opus', '계획에 비춰 보고 미흡하면 되돌림']
  ],
  back: '못 미치면 처음으로',
  after: [
    [8, '삽화·디자인', 'Codex-Sol', '그림과 표지를 따로 만들어 각 과에 배치', '', 'pic'],
    [9, '저장소', 'GitHub', '모든 단계의 원고와 고친 기록을 보관', '', 'repo'],
    [10, '편집·수정', '이준유', '전체 원고를 읽고 고쳐서 확정', '사람', 'end']
  ],
  note: 'AI는 틀릴 수 있습니다. 그래서 출처와 성경 장절은 검토 단계에서 다시 맞춰 보고, 마지막에는 사람이 읽고 고칩니다. 그래도 잘못이 보이면 알려 주세요. 사용한 모델은 2026년 12월을 기준으로 적었습니다.',
  closing: '인공지능의 도움으로 하나님 나라가 더 넓게 확장되기를 소망합니다.'
};

// 쪽 안에 넣을 HTML을 만든다. 엔진 안에서 esc와 함께 쓰이므로 바깥 값을 쓰지 않는다(toString으로 엔진에 옮겨 넣는다).
function appendixHtml(esc, D) {
  const row = (r, cls) => `<div class="ax-n ${cls}">${r[0]}</div><div class="ax-b ${cls}"><span class="t">${esc(r[1])}</span><span class="m">${esc(r[2])}</span><span class="d">${esc(r[3])}</span>${r[4] ? `<span class="g">${esc(r[4])}</span>` : ''}</div>`;
  const plain = (list) => list.map((r) => row(r, r[5])).join('');
  return `<section class="appendix"><p class="ax-lab">${esc(D.label)}</p><h1>${esc(D.title)}</h1><p class="ax-intro">${esc(D.intro)}</p>
<div class="ax-ideas">${D.ideas.map((x) => `<div><h2>${esc(x[0])}</h2><p>${esc(x[1])}</p></div>`).join('')}</div>
<div class="ax-flow">${plain(D.before)}
<div class="ax-loop"><p class="ax-ll"><b>${esc(D.loopLabel[0])}</b>${esc(D.loopLabel[1])}</p><div class="ax-rows">${D.loop.map((r) => `<div class="ax-lr"><div class="ax-n loop">${r[0]}</div><div class="ax-b loop"><span class="t">${esc(r[1])}</span><span class="m">${esc(r[2])}</span><span class="d">${esc(r[3])}</span></div></div>`).join('')}<div class="ax-ret"><i></i><span>${esc(D.back)}</span></div></div></div>
${plain(D.after)}</div>
<p class="ax-note">${esc(D.note)}</p><p class="ax-end">${esc(D.closing)}</p></section>`;
}

// 색: 컬러판(앱 교재 PDF)은 갈색 바탕의 따뜻한 색, 흑백판(퍼플 본문)은 같은 밝기의 회색이다. 모양은 같고 아래 두 묶음만 다르다.
const PALETTE = {
  color: { ink: '#2A2520', mut: '#6B6358', acc: '#A9561B', n: '#2A2520', n1: '#A9561B', n8: '#2B6A62', n9: '#6B6358', rail: '#D6C8B8',
    hiBg: '#A9561B', hiFg: '#FFFFFF', hiSub: '#F6E3D3', midBg: '#2E2620', midFg: '#FFFFFF', midSub: '#EAD9C6',
    barBg: '#FFFFFF', barLine: '#A9561B', loopBg: '#FFF9F3', picBg: '#E8F0EE', picLine: '#2B6A62', picFg: '#2B6A62', repoBg: '#F4F1EB', repoLine: '#D8CFC2', arrow: '#2E2620' },
  bw: { ink: '#101010', mut: '#444444', acc: '#1C1C1C', n: '#1C1C1C', n1: '#1C1C1C', n8: '#3C3C3C', n9: '#666666', rail: '#8C8C8C',
    hiBg: '#1C1C1C', hiFg: '#FFFFFF', hiSub: '#E6E6E6', midBg: '#E4E4E4', midFg: '#101010', midSub: '#444444',
    barBg: '#FFFFFF', barLine: '#1C1C1C', loopBg: '#FFFFFF', picBg: '#ECECEC', picLine: '#1C1C1C', picFg: '#101010', repoBg: '#F6F6F6', repoLine: '#8C8C8C', arrow: '#1C1C1C' }
};
const cssFor = (bw) => {
  const P = PALETTE[bw ? 'bw' : 'color'];
  return `
@page appx:left { @bottom-left { content: counter(page); } }
@page appx:right { @bottom-right { content: counter(page); } }
.appendix { ${Object.keys(P).map((k) => `--ax-${k}: ${P[k]};`).join(' ')} page: appx; break-before: page; break-inside: avoid; color: var(--ax-ink); }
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
};

// 엔진(book-print.js 텍스트)에 부록을 끼운다. sub는 make-print-engine.js의 바꿔치기 함수(못 찾으면 멈춘다).
function apply(sub, bw = true) {
  const CSS = cssFor(bw);
  // 바꿔 넣을 글에 String.replace의 특수 기호($&, $1 …)가 있으면 어긋나므로 먼저 막는다
  const safe = (t) => { if (/\$[$&`'\d<]/.test(t)) throw new Error('부록 글에 $ 특수 기호가 있음'); return t; };
  sub('const memoHtml = Array.from(', safe(`const AXD = ${JSON.stringify(DATA)};\n    const appendixHtml = ${appendixHtml.toString()};\n    const appendix = opts.appendix === false ? '' : appendixHtml(esc, AXD);\n    const memoHtml = Array.from(`));
  sub("margin-bottom: 4mm; }`;\n    return { css:", safe("margin-bottom: 4mm; }" + CSS.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + "`;\n    return { css:"));
  sub('${lessonsHtml}${memoHtml}`, title:', '${lessonsHtml}${memoHtml}${appendix}`, title:');
}

module.exports = { apply, DATA, cssFor, appendixHtml };
