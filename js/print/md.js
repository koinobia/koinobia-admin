// 교재 글(마크다운)을 HTML 글자로 바꾼다. 디다코 앱(gbs community/index.html)의 mdBlocks·mdHtml을 그대로 옮겼다(2026-12-02).
// 앱과 PDF의 글 모양이 달라지지 않게 같은 함수를 쓴다. 결과는 esc로 거른 글자뿐이다(PDF 쪽 print.html에서만 쓴다).
window.PrintMd = (() => {
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function mdBlocks(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), blocks = [];
  const row = l => l.trim().split('|').slice(1, -1).map(x => x.trim());
  const tableLine = l => /^\s*\|.*\|\s*$/.test(l);
  const separator = l => tableLine(l) && row(l).length > 0 && row(l).every(c => /^:?-{3,}:?$/.test(c));
  const tableStart = i => i + 1 < lines.length && tableLine(lines[i]) && separator(lines[i + 1])
    && row(lines[i]).length === row(lines[i + 1]).length;
  const heading = l => /^#{1,3} /.test(l);
  const kind = l => /^(- |· )/.test(l) ? 'ul' : /^\d+\. /.test(l) ? 'ol' : '';
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) { i++; continue; }
    if (tableStart(i)) {
      const head = row(lines[i]), rows = []; i += 2;
      while (i < lines.length && tableLine(lines[i]) && !separator(lines[i])) rows.push(row(lines[i++]));
      blocks.push({ type: 'table', head, rows }); continue;
    }
    if (heading(lines[i])) { blocks.push({ type: 'h', text: lines[i++].replace(/^#{1,3} /, '') }); continue; }
    const listType = kind(lines[i]);
    if (listType) {
      const items = [];
      while (i < lines.length && kind(lines[i]) === listType) {
        const m = /^(- |· |\d+\. )/.exec(lines[i]);
        items.push({ marker: m[0], text: lines[i++].slice(m[0].length) });
      }
      blocks.push({ type: listType, items }); continue;
    }
    if (lines[i].startsWith('> ')) {
      const parts = [];
      while (i < lines.length && lines[i].startsWith('> ')) parts.push(lines[i++].slice(2));
      blocks.push({ type: 'quote', text: parts.join('\n') }); continue;
    }
    const parts = [];
    while (i < lines.length && lines[i].trim() && !tableStart(i) && !heading(lines[i])
      && !kind(lines[i]) && !lines[i].startsWith('> ')) parts.push(lines[i++]);
    blocks.push({ type: 'p', text: parts.join('\n') });
  }
  return blocks;
}
// 줄 안 꾸미기: **굵게**와 *기울임*(2026-11-20). 기울임 별표는 바로 안쪽에 빈칸이 없고 바깥이 영문·숫자·별표가 아닐 때만 꾸미기로 본다(3 * 4 같은 곱하기는 그대로)
//  옛 아이폰 사파리가 정규식 뒤돌아보기를 못 읽어서 쓰지 않는다
function mdSpans(text) {
  const s = String(text), out = [], re = /\*\*([^\n*]+)\*\*|(^|[^\w*])\*([^\s*](?:[^\n*]*[^\s*])?)\*(?![\w*])/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    const start = m[1] !== undefined ? m.index : m.index + m[2].length;
    if (start > last) out.push({ t: s.slice(last, start) });
    out.push(m[1] !== undefined ? { t: m[1], b: true } : { t: m[3], i: true });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ t: s.slice(last) });
  return out;
}
function mdHtml(input) {
  const blocks = Array.isArray(input) ? input : input && typeof input === 'object' ? [input] : mdBlocks(input);
  const inline = s => mdSpans(s).map(x => x.b ? `<strong>${esc(x.t)}</strong>` : x.i ? `<em>${esc(x.t)}</em>` : esc(x.t)).join('');
  const withBreaks = s => inline(s).replace(/\n/g, '<br>');
  return blocks.map(b => {
    if (b.type === 'h') return '<h4 class="md-h">' + inline(b.text) + '</h4>';
    if (b.type === 'p') return '<p>' + withBreaks(b.text) + '</p>';
    if (b.type === 'quote') return '<blockquote class="md-q">' + withBreaks(b.text) + '</blockquote>';
    if (b.items) return '<' + b.type + ' class="md-list">' + b.items.map(x => '<li>' + withBreaks(x.text) + '</li>').join('') + '</' + b.type + '>';
    if (b.type === 'table') {
      const cells = (items, tag) => items.map(x => '<' + tag + '>' + inline(x) + '</' + tag + '>').join('');
      return '<div class="md-tw"><table class="md-t"><thead><tr>' + cells(b.head, 'th') + '</tr></thead><tbody>'
        + b.rows.map(items => '<tr>' + cells(items, 'td') + '</tr>').join('') + '</tbody></table></div>';
    }
    return '';
  }).join('');
}
  return { mdHtml, esc };
})();
