/* 교재 PDF 쪽(print.html). 관리자 사이트 [교재]에서 새 탭으로 열고, 서버에서 책을 받아 종이책 쪽으로 나눈 뒤
   브라우저 인쇄 창의 'PDF로 저장'으로 받는다. 서버 부르기는 api.js만 쓴다.
   주소: print.html?book=<교재 id>&kind=body | cover | lesson [&no=<과>] [&who=member|leader] [&fit=0] [&appendix=0]
   - body: 본문 PDF(제본용). 퍼플 규격(크라운판 176x248mm, 내지 흑백, 재단 여백 3mm). 맨 끝에 부록 '제작 과정' 한 쪽(&appendix=0이면 뺀다). 4의 배수 쪽으로 맞추고, 빈자리가 큰 쪽은 그림을 줄이거나 옮겨 맞춘다
   - cover: 표지 PDF. 바깥(뒤표지·책등·앞표지)과 안쪽(표2·표3)을 따로 저장한다. 책등은 본문 쪽수로 셈한다
   - lesson: 과 한 장 인쇄(A4). 참여자판(답 쓰는 줄)과 모임장판(진행 안내·해설)
   글자는 모두 esc를 거친 HTML로 만든다(js/print/md.js, js/print/book-print.js). */
(async () => {
  const $ = s => document.querySelector(s);
  const msg = t => { $('#msg').textContent = t; };
  const q = new URLSearchParams(location.search);
  const id = q.get('book') || '', kind = ['body', 'cover', 'lesson'].includes(q.get('kind')) ? q.get('kind') : 'body';
  const lessonNo = Number(q.get('no')) || 0, who = q.get('who') === 'leader' ? 'leader' : 'member', fit = q.get('fit') !== '0', appendix = q.get('appendix') !== '0';
  const PAGES_KEY = 'koinobia-admin-print-pages';
  const esc = PrintMd.esc, BP = window.DidakoBookPrint;
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = v => (v == null ? '' : String(v));
  const PURPLE = { author: '이준유 with Claude.ai', copyright: '이준유 2026', design: 'Codex.ai', edit: '이준유', email: 'koinobia.admin@gmail.com', home: 'koinobia.com' };
  const SPINE_SLOPE = 0.058333, SPINE_BASE = 0.666667;   // 퍼플 실측 두 점(64쪽 4.4mm, 76쪽 5.1mm)으로 맞춘 책등 식(미색모조 100g)
  const MAX_PASS = 6;

  const readPages = () => { try { const o = JSON.parse(localStorage.getItem(PAGES_KEY) || '{}'); return isObj(o) ? o : {}; } catch (e) { return {}; } };
  const savePages = n => { try { const o = readPages(); o[id] = n; localStorage.setItem(PAGES_KEY, JSON.stringify(o)); } catch (e) { /* 저장하지 못해도 이 쪽은 그대로 쓴다 */ } };
  const addStyle = css => { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); return st; };
  const button = (label, onclick, ghost) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (ghost) b.className = 'ghost'; b.onclick = onclick; $('#btns').append(b); return b; };
  const fail = t => { $('#stage').replaceChildren(); const d = document.createElement('div'); d.id = 'err'; const p = document.createElement('p'); p.textContent = t; d.append(p); $('#stage').append(d); msg('열 수 없어요'); };
  const probe = url => new Promise(r => { const im = new Image(); im.onload = () => r(true); im.onerror = () => r(false); im.src = url; });
  const todayText = () => { const d = new Date(); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };

  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return fail('교재를 정하지 못했어요. 관리자 사이트 [교재]에서 다시 열어 주세요.');
  $('#ttl').textContent = kind === 'cover' ? '표지 PDF' : kind === 'lesson' ? '과 인쇄' : '본문 PDF(제본용)';

  // ---- 서버에서 책 받기 ----
  let rows, guides, printInfo = {};
  try {
    msg('책을 받고 있어요…');
    const r = await Promise.all([api.baseList(), api.baseGuides(id), api.basePrintList().catch(() => ({}))]);
    rows = r[0] || []; guides = isObj(r[1] && r[1].guides) ? r[1].guides : {}; printInfo = isObj(r[2]) ? r[2] : {};
  } catch (e) {
    return fail((e && e.code === 'login') ? '관리자 사이트에서 로그인한 뒤 [교재]에서 다시 열어 주세요.' : (e && e.message) || '책을 받지 못했어요.');
  }
  const row = rows.find(x => x && x.id === id), data = row && isObj(row.data) ? row.data : null;
  if (!data) return fail('서버에 이 교재의 책 정보가 없어요.');
  const book = Object.assign({}, data, { id });
  const lessonsAll = (Array.isArray(data.lessons) ? data.lessons : []).filter(L => str(L.name).trim());
  const lessons = lessonsAll.map(L => { const g = guides[String(L.no)] || {}; return { no: L.no, name: L.name, ref: L.ref, intro: L.intro, wrap: L.wrap, guide: g.guide, stages: g.stages || [], triple: g.triple || [] }; });
  if (!lessons.length) return fail('제목이 있는 과가 없어요. 본문이 서버에 올라와 있는지 확인해 주세요.');

  // ---- 과 한 장 인쇄(A4) ----
  if (kind === 'lesson') {
    const L = lessons.find(x => Number(x.no) === lessonNo);
    if (!L) return fail('그 과를 찾지 못했어요.');
    document.body.classList.add('a4');
    addStyle('@page { size: A4; margin: 16mm 18mm; }');
    const lines = n => (n ? '<div class="lines"></div>' : '');
    const vs = q0 => (Array.isArray(q0.vs) && q0.vs.length ? `<p class="vs">${esc(q0.vs.join(' · '))}</p>` : '');
    const draw = () => {
      const lead = who === 'leader';
      let qn = 0, h = `<p class="bk">${esc(book.title)}</p><h1>제${L.no}과 ${esc(L.name)}</h1>${L.ref ? `<p class="ref">${esc(L.ref)}</p>` : ''}${L.intro ? `<p class="intro">${esc(L.intro)}</p>` : ''}`;
      if (lead && str(L.guide).trim()) h += `<div class="guide"><b>진행 안내</b>\n${esc(L.guide)}</div>`;
      L.stages.filter(s => (s.qs || []).length).forEach(s => {
        h += `<h2>${esc(s.name)}</h2>`;
        s.qs.forEach(x => {
          if (x.kind === 'read') h += `<div class="rd">${x.h ? `<h3>${esc(x.h)}</h3>` : ''}<div class="md">${PrintMd.mdHtml(str(x.t))}</div>${vs(x)}</div>`;
          else { qn++; h += `<div class="q"><p class="qt">${qn}. ${esc(x.t)}</p>${x.sub ? `<p class="sub">${esc(x.sub)}</p>` : ''}${vs(x)}${lead && x.lead ? `<p class="lead"><b>모임장 해설</b>${esc(x.lead)}</p>` : ''}${lead ? '' : lines(1)}</div>`; }
        });
      });
      if (L.triple.length) { h += '<h2>깊이 묵상하기</h2>'; L.triple.forEach(t => { h += `<div class="q"><p class="qt">${esc(t.who)}</p><p class="sub">${esc(t.t)}</p>${lead ? '' : lines(1)}</div>`; }); }
      if (str(L.wrap).trim()) h += `<div class="wrapbox">${esc(L.wrap)}</div>`;
      $('#stage').innerHTML = `<article class="a4p">${h}</article>`;
      $('#btns').replaceChildren();
      button('참여자판', () => { q.set('who', 'member'); location.search = q.toString(); }, lead);
      button('모임장판', () => { q.set('who', 'leader'); location.search = q.toString(); }, !lead);
      button('PDF로 저장', () => window.print());
      msg(`제${L.no}과 ${lead ? '모임장판' : '참여자판'}(A4)이에요. [PDF로 저장]을 누르고, 인쇄 창의 대상을 'PDF로 저장'으로 해 주세요.`);
    };
    draw();
    return;
  }

  // ---- 본문·표지: 책 정보와 그림 ----
  const info0 = BP.infoOf(id, printInfo[id]);
  const pages0 = Number(readPages()[id]) || 0;
  const spineOf = n => +(n * SPINE_SLOPE + SPINE_BASE).toFixed(1);
  const info = Object.assign({}, info0, {
    author: !info0.author || info0.author === '이준유 + Claude.ai' ? PURPLE.author : info0.author,
    spine: Number(info0.spine) > 0 ? String(info0.spine) : (pages0 ? String(spineOf(pages0)) : '')
  });
  const abs = rel => new URL(rel, location.href).href;
  const artUrl = abs('img/print/art/' + id + '.jpg'), symUrl = abs('img/print/titlesym/' + id + '.png');
  const hasArt = await probe(artUrl), hasSym = await probe(symUrl);
  const purple = () => Object.assign({ issued: info.madeAt || todayText() }, PURPLE, { author: info.author });
  const common = symbol => ({ book, info, logoHtml: window.KoinobiaLogo ? window.KoinobiaLogo.html() : '', symbolSrc: symbol });

  // 글꼴 조각과 그림이 모두 도착한 뒤에 쪽을 나눠야 쪽 수가 맞다
  async function settle(root) {
    const imgs = Array.from(root.querySelectorAll('img'));
    await Promise.race([Promise.all(imgs.map(im => (im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })))), new Promise(r => setTimeout(r, 20000))]);
    for (let i = 0; i < 40; i++) { await document.fonts.ready; await new Promise(r => setTimeout(r, 150)); if (document.fonts.status === 'loaded') break; }
    await Promise.all(imgs.map(im => (im.decode && im.naturalWidth ? im.decode().catch(() => {}) : 0)));
    return imgs.filter(im => !im.naturalWidth).length;
  }

  // ---- 표지 ----
  if (kind === 'cover') {
    if (!(Number(info.spine) > 0)) return fail('책등 폭을 셈하려면 본문을 먼저 만들어야 해요(또는 책 정보에 책등 폭을 적어 주세요).');
    document.body.classList.add('cover');
    const r = BP.cover(Object.assign(common(hasArt ? artUrl : ''), { pages: pages0 }));
    addStyle(r.css); $('#stage').innerHTML = r.html;
    const missing = await settle($('#stage'));
    const stage = $('#stage');
    const only = w => { stage.classList.remove('only-0', 'only-1'); stage.classList.add('only-' + w); window.print(); stage.classList.remove('only-0', 'only-1'); };
    button('바깥 표지 PDF 저장', () => only(0));
    button('안쪽 표지(표2·표3) PDF 저장', () => only(1), true);
    msg(`펼침면 ${r.spreadW} × ${r.spreadH}mm(재단선 3mm 포함), 책등 ${r.spine}mm${hasArt ? '' : '. 이 교재의 새 앞표지 그림이 아직 없어 그림 없이 만들었어요'}${missing ? `. 그림 ${missing}장을 불러오지 못했어요` : ''}. 단추를 누르고 인쇄 창의 대상을 'PDF로 저장', 여백은 '없음', 배경 그래픽은 '켜기'로 해 주세요.`);
    return;
  }

  // ---- 본문 ----
  const previewer = () => new Paged.Previewer();
  let lastMissing = 0;
  async function paginate(memo, figW, figSwap) {
    $('#stage').replaceChildren(); $('#src').replaceChildren();
    const r = BP.body(Object.assign(common(hasSym ? symUrl : ''), { lessons, md: PrintMd.mdHtml, imgBase: abs('img/print/bw/'), memo, today: new Date(), purple: purple(), figW, figSwap, aip: appendix ? 'bw' : 'none' }));
    const css = addStyle(r.css);
    $('#src').innerHTML = r.html;
    lastMissing = await settle($('#src'));
    const flow = await previewer().preview(r.html, [{ bp: r.css }], $('#stage'));
    $('#src').replaceChildren(); css.remove();
    return flow.total;
  }
  // 4의 배수 쪽으로 맞춘다(모자란 만큼 메모 쪽을 더한다. 메모 쪽은 부록(제작 과정) 앞에 들어가 부록이 늘 마지막 쪽이다)
  async function paginateFour(figW, figSwap) {
    let n = await paginate(0, figW, figSwap);
    if (n % 4) { msg(n + '쪽이에요. 4의 배수로 맞추려고 메모 쪽을 더하는 중이에요…'); n = await paginate((4 - n % 4) % 4, figW, figSwap); }
    return n;
  }
  // 쪽마다 아래 빈자리와 그림 자리를 잰다
  function analyze() {
    const mm = 96 / 25.4, out = [];
    document.querySelectorAll('.pagedjs_page').forEach((pg, i) => {
      const area = pg.querySelector('.pagedjs_area'), cont = pg.querySelector('.pagedjs_page_content'), ar = area.getBoundingClientRect();
      let bottom = ar.top;
      cont.querySelectorAll('*').forEach(el => {
        if (el.children.length && !['FIGURE', 'TABLE', 'UL', 'OL'].includes(el.tagName)) return;
        const r = el.getBoundingClientRect(); if (r.height > 0 && r.bottom > bottom) bottom = r.bottom;
      });
      const figs = [...cont.querySelectorAll('figure[data-fi]')].map(f => { const fr = f.getBoundingClientRect(), im = f.querySelector('img').getBoundingClientRect(); return { fi: +f.dataset.fi, sc: f.classList.contains('sc'), top: (fr.top - ar.top) / mm, bottom: (fr.bottom - ar.top) / mm, imgH: im.height / mm, imgW: im.width / mm, r: +getComputedStyle(f).getPropertyValue('--r') }; });
      out.push({ page: i + 1, figs, fig: figs.length ? figs[0] : null, gap: (ar.bottom - bottom) / mm });
    });
    return out;
  }
  // 그림이 자리가 모자라 다음 쪽 맨 위로 넘어가 앞 쪽에 큰 빈자리(25mm 이상)가 생기면 그 그림을 줄여 앞 쪽에 넣는다. 장면 그림은 42mm 높이까지,
  // 지도·도식은 80%까지만 줄이고, 모자란 만큼은 앞 쪽의 장면 그림을 줄여 채운다. 줄여도 못 들어가면 그림을 바로 뒤 문단 아래로 옮긴다
  function fitStep(info1, figW, swapped) {
    const adj = {}, swp = [], MIN_SCENE = 42, MIN_DIAGRAM = 0.8, SWAP_GAP = 40;
    for (let i = 0; i + 1 < info1.length; i++) {
      const g = info1[i].gap, f = info1[i + 1].fig;
      if (!f || f.top > 24 || figW[f.fi] || g < 25) continue;
      const need = f.bottom + 2, deficit = need - g + 3;
      if (deficit <= 0) continue;
      const minSelf = f.sc ? MIN_SCENE : f.imgH * MIN_DIAGRAM;
      const selfCut = Math.max(0, Math.min(deficit, f.imgH - minSelf));
      let rest = deficit - selfCut; const prevAdj = {};
      if (rest > 0) for (const pf of info1[i].figs.slice().reverse()) {
        if (figW[pf.fi] || !pf.sc) continue;
        const cut = Math.min(rest, Math.max(0, pf.imgH - MIN_SCENE));
        if (cut > 0) { prevAdj[pf.fi] = +(Math.min(pf.imgW, (pf.imgH - cut) * pf.r)).toFixed(1); rest -= cut; }
      }
      if (rest > 0.5) { if (g >= SWAP_GAP && !swapped.includes(f.fi)) swp.push(f.fi); continue; }
      if (selfCut > 0 || f.sc) adj[f.fi] = +(Math.min(f.imgW, (f.imgH - selfCut) * f.r)).toFixed(1);
      Object.assign(adj, prevAdj);
    }
    return { adj, swp };
  }

  try {
    msg('쪽을 나누고 있어요. 책 한 권이라 몇 분 걸릴 수 있어요. 이 탭을 닫지 말아 주세요…');
    const figW = {}, swapped = [];
    let n = 0, tries = 0;
    for (;;) {
      n = await paginateFour(figW, swapped);
      if (!fit) break;
      const step = fitStep(analyze(), figW, swapped);
      swapped.push(...step.swp);
      tries++;
      if (!(Object.keys(step.adj).length + step.swp.length) || tries >= MAX_PASS) break;
      Object.assign(figW, step.adj);
      msg(`${n}쪽이에요. 빈자리를 줄이려고 그림 자리를 맞추는 중이에요(${tries}번째)…`);
    }
    savePages(n);
    button('PDF로 저장', () => window.print());
    const sp = Number(info0.spine) > 0 ? Number(info0.spine) : spineOf(n);
    msg(`모두 ${n}쪽(크라운판 176×248mm, 흑백)이고 책등은 ${sp}mm예요${lastMissing ? `. 그림 ${lastMissing}장을 불러오지 못했어요` : ''}. [PDF로 저장]을 누르고, 인쇄 창의 대상은 'PDF로 저장', 여백은 '없음', 배경 그래픽은 '켜기'로 해 주세요.`);
  } catch (e) {
    console.error(e);
    msg('쪽을 나누지 못했어요. 이 탭을 닫고 다시 눌러 주세요.');
  }
})();
