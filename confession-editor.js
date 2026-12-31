/* CASA 신앙고백 편집 화면 (2026-12-31). 관리자 화면이 iframe으로 띄우고 parent.CasaConfessionHost로 연결한다.
 * 조항을 하나씩 고치고, "게시"할 때만 SITE_DATA.confessionFull이 바뀐다. 그 전 내용은 이 브라우저(localStorage)에만 남는다.
 * 저장 형식: 조항 { h:{ko,en,es}, done, old:{en,es}, blocks:[{ t:'q'|'p', x:{ko,en,es} }] }  (q = 성경 구절, p = 문단)
 * 조항은 부(parts)에 담긴다: { title:{ko,en,es}, num:'each'|'cont'|'none', items:[조항] }. 부 제목은 비워도 된다.
 *   done = 다듬기를 마쳤다는 표시, old = 한국어를 고친 뒤 번역을 아직 확인하지 않음. 둘 다 이 화면에서만 쓴다. */
{
const host = parent !== window && parent.CasaConfessionHost;
const $ = id => document.getElementById(id);
const LANGS = ['ko', 'en', 'es'], NAME = { ko: '한국어', en: '영어', es: '스페인어' };
const empty3 = () => ({ ko: '', en: '', es: '' });
let seq = 0;
const uid = () => 'c' + Date.now().toString(36) + (seq++);
const copy = o => JSON.parse(JSON.stringify(o));
/* 저장소에서 다시 받으면 항목 순서가 달라질 수 있어, 순서를 맞춘 뒤 비교한다 */
const stamp = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort((a, b) => a[0] < b[0] ? -1 : 1)) : v);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const escText = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/* ---------- 성경 구절 색인 ---------- */
/* 약어(한·영·스), 한글 책 이름, 색인에서 같은 줄에 놓는 묶음 번호 */
const BOOKS = `창|Gen|Gn|창세기|0
출|Exod|Ex|출애굽기|1
레|Lev|Lv|레위기|2
민|Num|Nm|민수기|2
신|Deut|Dt|신명기|3
수|Josh|Jos|여호수아|4
삿|Judg|Jue|사사기|4
룻|Ruth|Rt|룻기|4
삼상|1 Sam|1 S|사무엘상|4
삼하|2 Sam|2 S|사무엘하|4
왕상|1 Kgs|1 R|열왕기상|4
왕하|2 Kgs|2 R|열왕기하|4
대상|1 Chr|1 Cr|역대상|4
대하|2 Chr|2 Cr|역대하|4
스|Ezra|Esd|에스라|4
느|Neh|Neh|느헤미야|4
에|Esth|Est|에스더|4
욥|Job|Job|욥기|5
시|Ps|Sal|시편|5
잠|Prov|Pr|잠언|5
전|Eccl|Ec|전도서|5
아|Song|Cnt|아가|5
사|Isa|Is|이사야|6
렘|Jer|Jer|예레미야|6
애|Lam|Lm|예레미야애가|6
겔|Ezek|Ez|에스겔|6
단|Dan|Dn|다니엘|7
호|Hos|Os|호세아|7
욜|Joel|Jl|요엘|7
암|Amos|Am|아모스|7
옵|Obad|Abd|오바댜|7
욘|Jonah|Jon|요나|7
미|Mic|Mi|미가|7
나|Nah|Nah|나훔|7
합|Hab|Hab|하박국|7
습|Zeph|Sof|스바냐|7
학|Hag|Hag|학개|7
슥|Zech|Zac|스가랴|7
말|Mal|Mal|말라기|7
마|Matt|Mt|마태복음|10
막|Mark|Mr|마가복음|11
눅|Luke|Lc|누가복음|12
요|John|Jn|요한복음|13
행|Acts|Hch|사도행전|13
롬|Rom|Ro|로마서|14
고전|1 Cor|1 Co|고린도전서|15
고후|2 Cor|2 Co|고린도후서|16
갈|Gal|Gá|갈라디아서|16
엡|Eph|Ef|에베소서|17
빌|Phil|Fil|빌립보서|17
골|Col|Col|골로새서|17
살전|1 Thess|1 Ts|데살로니가전서|17
살후|2 Thess|2 Ts|데살로니가후서|17
딤전|1 Tim|1 Ti|디모데전서|18
딤후|2 Tim|2 Ti|디모데후서|18
딛|Titus|Tit|디도서|18
몬|Phlm|Flm|빌레몬서|18
히|Heb|He|히브리서|18
약|James|Stg|야고보서|18
벧전|1 Pet|1 P|베드로전서|18
벧후|2 Pet|2 P|베드로후서|18
요일|1 John|1 Jn|요한일서|18
요이|2 John|2 Jn|요한이서|18
요삼|3 John|3 Jn|요한삼서|18
유|Jude|Jud|유다서|18
계|Rev|Ap|요한계시록|18`.split('\n').map(r => { const [ko, en, es, full, g] = r.split('|'); return { ko, en, es, full, g: +g }; });
const VERSE = '\\d+:\\d+(?:[-–]\\d+(?::\\d+)?)?';
const finder = {}, bookNo = {};
LANGS.forEach(l => {
  bookNo[l] = {};
  BOOKS.forEach((b, i) => { bookNo[l][b[l]] = i; if (l === 'ko') bookNo[l][b.full] = i; });
  if (l === 'es') bookNo[l]['Éx'] = bookNo[l].Ex;
  const names = Object.keys(bookNo[l]).sort((a, b) => b.length - a.length).join('|');
  finder[l] = new RegExp('(?<![\\p{L}\\d])(' + names + ')\\.?\\s*(' + VERSE + '(?:\\s*,\\s*' + VERSE + ')*)', 'gu');
});
function findRefs(text, l) {
  const out = [];
  for (const m of text.matchAll(finder[l])) m[2].split(',').forEach(v => out.push([bookNo[l][m[1]], v.trim().replace('–', '-')]));
  return out;
}
const span = v => { const m = v.match(/^(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/); const a = m[1] * 1000 + +m[2]; return [a, m[4] ? (m[3] || m[1]) * 1000 + +m[4] : a]; };
const covers = (a, b) => { if (a[0] !== b[0]) return false; const x = span(a[1]), y = span(b[1]); return x[0] <= y[0] && x[1] >= y[1]; };
const textRefs = () => LANGS.flatMap(l => doc.parts.flatMap(p => p.items.flatMap(it => it.blocks.flatMap(b => findRefs(plain(b.x[l]), l)))));
/* 색인 = 전부터 있던 구절 + 본문에 있는 구절 */
function allRefs() {
  const out = doc.refs.slice();
  textRefs().forEach(r => { if (!out.some(o => covers(o, r))) out.push(r); });
  return out.sort((a, b) => a[0] - b[0] || span(a[1])[0] - span(b[1])[0] || span(a[1])[1] - span(b[1])[1]);
}
function refLines(refs, l, nt) {
  const lines = new Map();
  refs.filter(r => (BOOKS[r[0]].g >= 10) === nt).forEach(([b, v]) => {
    const g = BOOKS[b].g; if (!lines.has(g)) lines.set(g, new Map());
    const m = lines.get(g); if (!m.has(b)) m.set(b, []); m.get(b).push(v);
  });
  return [...lines.values()].map(m => [...m].map(([b, vs]) => nt ? BOOKS[b][l] + ' ' + vs.join(', ') : vs.map(v => BOOKS[b][l] + ' ' + v).join(' · ')).join(' · '));
}
/* ---------- 상태 ---------- */
let doc = null, cur = '', lang = 'ko', view = 'write', caret = null, hist = [], hpos = -1, composing = false, timer = 0, base = '', dead = false;
const body = () => document.querySelector('.w .body');
const items = () => doc.parts.flatMap(p => p.items);
const item = () => items().find(i => i.id === cur);
const part = () => doc.parts.find(p => p.id === cur);
const partOf = it => doc.parts.find(p => p.items.includes(it));
function persist() {
  if (dead) return;
  const now = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  $('status').textContent = host.saveDraft({ doc, base, cur }) ? '임시저장됨 ' + now : '이 브라우저에 임시저장하지 못했습니다';
}

/* 글자 안에는 굵게, 기울임, 줄바꿈만 남긴다 */
function clean(node) {
  let h = '';
  node.childNodes.forEach(n => {
    if (n.nodeType === 3) { h += escText(n.data.replace(/\u200b/g, '').replace(/\u00a0/g, ' ')); return; }
    if (n.nodeType !== 1) return;
    const t = n.tagName, inner = clean(n);
    if (t === 'BR') h += '<br>';
    else if ((t === 'B' || t === 'STRONG') && inner) h += '<strong>' + inner + '</strong>';
    else if ((t === 'I' || t === 'EM') && inner) h += '<em>' + inner + '</em>';
    else h += inner;
  });
  return h;
}
const frag = html => { const t = document.createElement('template'); t.innerHTML = html || ''; return t.content; };
const safe = html => clean(frag(html));
const plain = html => frag(html).textContent.trim();
const blank = html => !plain(html);

/* 번역: 비어 있거나(missing) 한국어를 고친 뒤 확인하지 않은(old) 조항 */
const missing = (it, l) => !blank(it.h.ko) && blank(it.h[l]) || it.blocks.some(b => !blank(b.x.ko) && blank(b.x[l]));
const todo = (it, l) => l !== 'ko' && (missing(it, l) ? '번역 필요' : it.old[l] ? '확인 필요' : '');
const partTodo = (p, l) => l !== 'ko' && !blank(p.title.ko) && blank(p.title[l]) ? '번역 필요' : '';
const field = f => f === 'h' ? item().h : f === 'amen' ? doc.amen : part().title;
/* 부 안에서 조항에 붙는 번호. 번호 없는 부는 0 */
function numbers() {
  const out = new Map(); let n = 0;
  doc.parts.forEach(p => { if (p.num !== 'cont') n = 0; p.items.forEach(it => out.set(it.id, p.num === 'none' ? 0 : ++n)); });
  return out;
}
const cut = s => s.length > 22 ? s.slice(0, 22) + '…' : s;
const label = it => it.h[lang] || it.h.ko || cut(plain((it.blocks.find(b => !blank(b.x.ko)) || { x: { ko: '' } }).x.ko)) || '제목 없음';
const partLabel = p => p.title[lang] || p.title.ko || '제목 없는 부';

/* ---------- 그리기 ---------- */
function makeEl(b) {
  const el = document.createElement(b.t === 'q' ? 'blockquote' : 'p');
  el.innerHTML = safe(b.x[lang]) || '<br>'; el.dataset.id = b.id; return el;
}
const edit = (tag, cls, f, ph, o) => '<' + tag + ' class="' + cls + '" contenteditable="true" role="textbox" data-f="' + f + '" aria-label="' + esc(ph) + '" data-ph="' + esc(lang !== 'ko' && !blank(o.ko) ? o.ko : ph) + '">' + esc(o[lang]) + '</' + tag + '>';
function toc() {
  const all = items(), done = all.filter(i => i.done).length, no = numbers();
  $('toc').innerHTML = '<p id="prog">' + (lang === 'ko' ? '모두 ' + all.length + '개 조항 중 ' + done + '개 완성' : NAME[lang] + ' 손볼 조항 ' + all.filter(i => todo(i, lang)).length + '개') + '</p>' +
    doc.parts.map((p, k) => '<button class="part' + (p.id === cur ? ' on" aria-current="true' : '') + '" data-go="' + p.id + '"><span class="t">' + esc(partLabel(p)) + '</span><small' + (partTodo(p, lang) ? ' class="todo">번역 필요' : ' class="fix">부 고치기') + '</small></button>' + p.items.map(it => {
      const t = todo(it, lang);
      return '<button data-go="' + it.id + '"' + (it.id === cur ? ' class="on" aria-current="true"' : '') + '><span class="n">' + (no.get(it.id) || '') + '</span><span class="t">' + esc(label(it)) + '</span>' +
        (t ? '<small class="todo">' + t + '</small>' : lang === 'ko' && it.done ? '<small>✓ 완성</small>' : '') + '</button>';
    }).join('') + '<button class="add" data-add="' + k + '">+ 조항 더하기</button>').join('') +
    '<button class="addpart" data-act="newpart">+ 부 더하기</button>' +
    '<button data-go="end"' + (cur === 'end' ? ' class="on" aria-current="true"' : '') + '><span class="t">맺음말, 성경 색인</span></button>';
  const it = item(), pt = part();
  $('tocbtn').textContent = (it ? (no.get(it.id) ? no.get(it.id) + '. ' : '') + label(it) : pt ? partLabel(pt) : '맺음말, 성경 색인') + '  ▾ 목록';
  document.querySelectorAll('#langs button').forEach(b => {
    const l = b.dataset.lang; b.classList.toggle('on', l === lang);
    const n = all.filter(i => todo(i, l)).length + doc.parts.filter(p => partTodo(p, l)).length, old = b.querySelector('small'); if (old) old.remove();
    if (n) { const s = document.createElement('small'); s.textContent = n; s.title = '번역을 손볼 곳 ' + n + '곳'; b.append(s); }
  });
}
function paperItem() {
  const it = item(), p = partOf(it), no = numbers().get(it.id), all = items(), k = all.indexOf(it), l = lang;
  const srcTxt = l === 'ko' ? '' : '<details class="src" open><summary>한국어 원문</summary><p><b>' + esc(it.h.ko) + '</b></p>' + it.blocks.filter(b => !blank(b.x.ko)).map(b => '<p>' + safe(b.x.ko) + '</p>').join('') + '</details>';
  const stale = l !== 'ko' && it.old[l] ? '<div class="stale"><span>한국어 글이 바뀌었습니다. ' + NAME[l] + '도 뜻이 맞는지 봐 주세요.</span><button data-act="okay">번역 확인했음</button></div>' : '';
  return '<div class="paper w"><div class="bar"><span>' + esc(p.title.ko || '제목 없는 부') + (no ? ', ' + no + '번 조항' : ', 번호 없는 조항') + '</span>' +
    '<button data-act="up"' + (k || doc.parts.indexOf(p) ? '' : ' disabled') + '>↑ 위로</button><button data-act="down"' + (all[k + 1] || doc.parts.indexOf(p) < doc.parts.length - 1 ? '' : ' disabled') + '>↓ 아래로</button><button data-act="del" class="del">조항 지우기</button></div>' +
    stale + srcTxt + edit('h1', '', 'h', p.num === 'none' ? '조항 제목 (비워 두어도 됩니다)' : '조항 제목을 쓰세요', it.h) +
    '<div class="body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"></div>' +
    (l === 'ko' ? '<label class="done"><input type="checkbox" id="done"' + (it.done ? ' checked' : '') + '>이 조항은 다 다듬었습니다</label>' : '') +
    '<div class="move">' + (k ? '<button class="plain" data-go="' + all[k - 1].id + '">← 이전 조항</button>' : '<span></span>') +
    (all[k + 1] ? '<button class="plain" data-go="' + all[k + 1].id + '">다음 조항 →</button>' : '') + '</div></div>';
}
function paperPart() {
  const p = part(), k = doc.parts.indexOf(p), near = doc.parts[k - 1] || doc.parts[k + 1];
  const opt = (v, t) => '<label class="pick"><input type="radio" name="num" value="' + v + '"' + (p.num === v ? ' checked' : '') + '>' + t + '</label>';
  return '<div class="paper w end"><div class="bar"><span>' + doc.parts.length + '개 부 가운데 ' + (k + 1) + '번째</span>' +
    '<button data-act="pup"' + (k ? '' : ' disabled') + '>↑ 위로</button><button data-act="pdown"' + (k < doc.parts.length - 1 ? '' : ' disabled') + '>↓ 아래로</button></div>' +
    '<h3>부 제목</h3>' + edit('div', 'line', 'pt', '제목 없음', p.title) +
    '<p class="note">비워 두면 홈페이지에 제목 없이 조항만 이어집니다.</p>' +
    '<h3>조항 번호</h3>' + opt('each', '1번부터 매기기') + (k ? opt('cont', '앞 부에 이어서 매기기') : '') + opt('none', '번호 없이 (사도신경처럼 한 편으로 된 글)') +
    '<h3>이 부 없애기</h3>' + (near ? '<p>' + (p.items.length ? '조항 ' + p.items.length + '개는 지워지지 않고 "' + esc(partLabel(near)) + '"(으)로 옮겨집니다.' : '이 부에는 조항이 없습니다.') + '</p><button class="kill" data-act="pdel">이 부 없애기</button>'
      : '<p>부가 하나뿐입니다. 부 표시를 없애려면 위의 부 제목을 비워 두세요.</p>') + '</div>';
}
function paperEnd() {
  const used = textRefs(), refs = allRefs();
  const chip = r => { const t = esc(BOOKS[r[0]][lang] + ' ' + r[1]); return used.some(u => covers(r, u)) ? '<span>' + t + '</span>' : '<button data-ref="' + r.join('|') + '" aria-label="' + t + ' 빼기">' + t + ' ✕</button>'; };
  const extra = refs.filter(r => !used.some(u => covers(r, u))).length;
  const ot = refs.filter(r => BOOKS[r[0]].g < 10), nt = refs.filter(r => BOOKS[r[0]].g >= 10);
  return '<div class="paper w end"><h3>맺음말</h3>' + edit('div', 'line', 'amen', '맺음말', doc.amen) +
    '<h3>인용 성경 구절</h3><p>본문에 (요 8:32)처럼 쓴 구절은 저절로 여기에 들어가고, 개수도 저절로 맞춰집니다. ✕가 있는 구절은 지금 본문에는 없는 것입니다. 누르면 색인에서 빠집니다.</p>' +
    (extra ? '<button class="kill" data-act="trim">본문에 없는 구절 ' + extra + '곳 모두 빼기</button>' : '') +
    '<h3>구약 ' + ot.length + '곳</h3><div class="chips">' + ot.map(chip).join('') + '</div><h3>신약 ' + nt.length + '곳</h3><div class="chips">' + nt.map(chip).join('') + '</div></div>';
}
function preview() {
  const cf = toCf(), l = lang, art = document.createElement('article'); art.className = 'art conf';
  const refs = allRefs();
  art.innerHTML = '<div class="tb">' + { ko: '신앙고백', en: 'Faith Confession', es: 'Confesión de fe' }[l] + '</div><div class="date">' + esc(host.dateLine(cf.date, l)) + '</div>' +
    cf.parts.map(p => { const x = host.articles(p.items, l); return x && '<section>' + (p.title[l] ? '<h2>' + esc(p.title[l]) + '</h2>' : '') + x + '</section>'; }).join('') +
    (cf.amen[l] ? '<section class="amen">' + esc(cf.amen[l]) + '</section>' : '') + '<section class="idx"><b>' + esc(cf.indexSummary[l]) + '</b>' + [...cf.otRefs[l], ...cf.ntRefs[l]].map(esc).join('<br>') + '</section>';
  return art;
}
function render(at) {
  const stage = $('stage'), open = $('toc') && $('toc').scrollTop; stage.textContent = '';
  if (cur !== 'end' && !item() && !part()) cur = items()[0] ? items()[0].id : 'end';
  if (view === 'write') {
    stage.innerHTML = '<div class="desk"><button id="tocbtn" aria-controls="toc"></button><nav id="toc" aria-label="조항 목록"></nav>' + (cur === 'end' ? paperEnd() : part() ? paperPart() : paperItem()) + '</div>';
    toc(); if (open) $('toc').scrollTop = open;
    if (item()) { const it = item(); if (!it.blocks.length) it.blocks.push({ id: uid(), t: 'p', x: empty3() }); it.blocks.forEach(b => body().append(makeEl(b))); }
    wire(); marks(); if (at) setCaret(at);
  } else {
    const v = document.createElement('div'); v.className = 'view ' + view;
    v.innerHTML = '<p class="vnote">' + (view === 'pc' ? 'PC에서 보이는 모습' : '휴대폰에서 보이는 모습') + '</p>';
    v.append(preview()); stage.append(v);
  }
  $('cmds').hidden = view !== 'write';
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  document.querySelectorAll('#langs button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  buttons();
}
/* 빈칸 안내와 번역할 원문을 흐리게 보여 준다 */
function marks() {
  document.querySelectorAll('.w [data-f]').forEach(e => e.classList.toggle('empty', !e.textContent.trim()));
  const bd = body(); if (!bd) return;
  const kids = [...bd.children], it = item();
  kids.forEach((e, i) => {
    const b = it.blocks.find(x => x.id === e.dataset.id);
    const hint = lang !== 'ko' && b && !blank(b.x.ko) ? plain(b.x.ko) : e.tagName === 'BLOCKQUOTE' ? '성경 구절을 쓰세요. 끝에 (요 8:32)처럼 장과 절을 적어 주세요' : i === 0 && kids.length === 1 ? '여기에 고백을 쓰세요' : '';
    if (hint) e.dataset.ph = hint; else delete e.dataset.ph;
    e.classList.toggle('empty', !!hint && !e.textContent.trim());
    e.style.minHeight = '';
    if (e.classList.contains('empty')) {
      const pad = e.tagName === 'BLOCKQUOTE' ? 28 : 0, m = document.createElement('div'); m.textContent = hint;
      e.append(m); const h = m.offsetHeight; m.remove(); e.style.minHeight = h + pad + 'px';
    }
  });
}

/* ---------- 화면 → 글 ---------- */
const typeOf = e => e.tagName === 'BLOCKQUOTE' ? 'q' : 'p';
const koText = it => it.h.ko + '\n' + it.blocks.map(b => plain(b.x.ko)).filter(Boolean).join('\n');
function sync() {
  if (view !== 'write') return;
  const it = item(), before = it && koText(it);
  document.querySelectorAll('.w [data-f]').forEach(e => { field(e.dataset.f)[lang] = e.innerText.replace(/[\u200b\n]/g, '').replace(/\u00a0/g, ' ').trim(); });
  const bd = body(); if (!bd || !it) return;
  [...bd.childNodes].forEach(n => {
    if (n.nodeType === 3 && !n.data.trim()) { n.remove(); return; }
    if (n.nodeType === 3 || !/^(P|BLOCKQUOTE)$/.test(n.tagName)) { const p = document.createElement('p'); n.replaceWith(p); n.nodeType === 3 ? p.append(n) : p.append(...n.childNodes); }
  });
  if (!bd.children.length) bd.append(makeEl({ id: uid(), t: 'p', x: empty3() }));
  const seen = new Set(), old = new Map(it.blocks.map(b => [b.id, b]));
  it.blocks = [...bd.children].map(e => {
    let id = e.dataset.id; if (!id || seen.has(id)) id = e.dataset.id = uid(); seen.add(id);
    const x = old.has(id) ? old.get(id).x : empty3(); x[lang] = clean(e).replace(/^(<br>)+$/, '');
    return { id, t: typeOf(e), x };
  });
  if (lang === 'ko' && koText(it) !== before) ['en', 'es'].forEach(l => { if (it.blocks.some(b => !blank(b.x[l]))) it.old[l] = true; });
}
const snap = () => JSON.stringify(doc);
function commit(now) {
  clearTimeout(timer);
  const run = () => {
    if (!doc || dead) return;
    sync(); const s = snap(); if (hist[hpos] && hist[hpos].s === s) return;
    hist = hist.slice(0, hpos + 1); hist.push({ s, at: getCaret(), cur, lang }); if (hist.length > 100) hist.shift(); hpos = hist.length - 1;
    persist(); if (view === 'write') toc(); buttons();
  };
  now ? run() : (timer = setTimeout(run, 450));
}
function travel(d) {
  commit(true); const from = hist[hpos], to = hist[hpos + d]; if (!to) return;
  hpos += d; doc = JSON.parse(to.s);
  /* 바뀐 곳이 보이도록, 그 고침이 일어난 조항으로 간다 */
  const where = d < 0 ? from : to; cur = where.cur; lang = where.lang; persist(); render(to.at);
}

/* ---------- 커서와 문단 ---------- */
const blockOf = n => { const bd = body(); if (!bd || !n || !bd.contains(n) || n === bd) return null; while (n.parentNode !== bd) n = n.parentNode; return n.nodeType === 1 ? n : null; };
function getCaret() {
  const s = getSelection(); if (!s.rangeCount) return null;
  const b = blockOf(s.focusNode); if (!b) return null;
  const r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.focusNode, s.focusOffset);
  return { id: b.dataset.id, n: r.toString().length };
}
function setCaret(at) {
  const e = body() && body().querySelector('[data-id="' + CSS.escape(at.id) + '"]'); if (!e) return;
  const w = document.createTreeWalker(e, 4), r = document.createRange(); let n, left = at.n;
  r.selectNodeContents(e); r.collapse(true);
  while ((n = w.nextNode())) { if (left <= n.length) { r.setStart(n, left); r.collapse(true); break; } left -= n.length; }
  body().focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); caret = at;
}
function selected() {
  const s = getSelection(); if (!s.rangeCount || !body()) return [];
  const r = s.getRangeAt(0); if (!body().contains(r.commonAncestorContainer)) return [];
  return [...body().children].filter(e => r.intersectsNode(e));
}
function splitBlock() {
  const s = getSelection(); s.getRangeAt(0).deleteContents(); sync();
  const c = s.getRangeAt(0), e = blockOf(c.startContainer) || body().lastElementChild;
  const tail = document.createRange(); tail.setStart(c.startContainer, c.startOffset); tail.setEnd(e, e.childNodes.length);
  const f = tail.extractContents(), p = document.createElement(typeOf(e) === 'q' && f.textContent ? 'blockquote' : 'p');
  p.append(f); if (!p.textContent) p.innerHTML = '<br>'; if (!e.textContent) e.innerHTML = '<br>';
  p.dataset.id = uid(); e.after(p); setCaret({ id: p.dataset.id, n: 0 }); p.scrollIntoView({ block: 'nearest' });
}
function mergeBack(e) {
  const prev = e.previousElementSibling;
  if (typeOf(e) === 'q') { setType('q'); return; }
  if (!prev) return;
  sync(); const it = item(), a = it.blocks.find(b => b.id === prev.dataset.id), b = it.blocks.find(x => x.id === e.dataset.id);
  LANGS.forEach(l => { if (l !== lang) a.x[l] = [a.x[l], b.x[l]].filter(Boolean).join(' '); });
  const n = prev.textContent.length;
  prev.append(...e.childNodes); if (prev.textContent) prev.querySelectorAll('br').forEach(x => x.remove()); else prev.innerHTML = '<br>';
  e.remove(); setCaret({ id: prev.dataset.id, n });
}
/* 고른 문단을 성경 구절로, 이미 성경 구절이면 문단으로 */
function setType(t) {
  const at = getCaret() || caret; if (!at || !body()) return;
  let els = selected(); if (!els.length) els = [...body().children].filter(e => e.dataset.id === at.id);
  const to = els.every(e => typeOf(e) === t) ? 'p' : t;
  els.forEach(e => { const n = document.createElement(to === 'q' ? 'blockquote' : 'p'); n.dataset.id = e.dataset.id; n.append(...e.childNodes); e.replaceWith(n); });
  setCaret(at); commit(true); marks(); buttons();
}

/* ---------- 화면 연결 ---------- */
function go(id) { commit(true); cur = id; render(); scrollTo(0, 0); }
function rebuild() { const s = snap(); if (hist[hpos].s !== s) { hist = hist.slice(0, hpos + 1); hist.push({ s, at: null, cur, lang }); hpos++; } persist(); render(); }
function wire() {
  const desk = document.querySelector('.desk'), w = document.querySelector('.w');
  desk.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tocbtn') { $('toc').classList.toggle('open'); return; }
    if (b.dataset.go) { go(b.dataset.go); return; }
    if (b.dataset.add) {
      commit(true); const it = { id: uid(), h: empty3(), done: false, old: {}, blocks: [{ id: uid(), t: 'p', x: empty3() }] };
      doc.parts[+b.dataset.add].items.push(it); cur = it.id; rebuild(); scrollTo(0, 0); document.querySelector('.w h1').focus({ preventScroll: true }); return;
    }
    if (b.dataset.ref) { commit(true); doc.refs = doc.refs.filter(r => r.join('|') !== b.dataset.ref); rebuild(); return; }
    const act = b.dataset.act; if (!act) return;
    commit(true); const P = doc.parts;
    if (act === 'trim') { const used = textRefs(); doc.refs = doc.refs.filter(r => used.some(u => covers(r, u))); rebuild(); toast('색인에서 뺐습니다. 되돌리기를 누르면 돌아옵니다', 5000); return; }
    if (act === 'newpart') {
      const p = { id: uid(), title: empty3(), num: 'each', items: [] }; P.push(p); cur = p.id; rebuild(); scrollTo(0, 0);
      document.querySelector('.w [data-f=pt]').focus({ preventScroll: true }); return;
    }
    const pt = part();
    if (pt) {
      const k = P.indexOf(pt);
      if (act === 'pup' || act === 'pdown') { const j = k + (act === 'pup' ? -1 : 1); if (!P[j]) return; P.splice(k, 1); P.splice(j, 0, pt); if (P[0].num === 'cont') P[0].num = 'each'; rebuild(); return; }
      if (act === 'pdel') {
        const near = P[k - 1] || P[k + 1]; if (!near) return;
        k ? near.items.push(...pt.items) : near.items.unshift(...pt.items); P.splice(k, 1); if (P[0].num === 'cont') P[0].num = 'each';
        rebuildAt(near.id, pt.id); toast((pt.items.length ? '부를 없애고 조항은 옮겼습니다' : '부를 없앴습니다') + '. 되돌리기를 누르면 돌아옵니다', 5000);
      }
      return;
    }
    const it = item(), own = partOf(it), list = own.items, i = list.indexOf(it);
    if (act === 'okay') { delete it.old[lang]; rebuild(); return; }
    if (act === 'del') { list.splice(i, 1); const near = list[i] || list[i - 1]; rebuildAt(near ? near.id : own.id, it.id); toast('조항을 지웠습니다. 되돌리기를 누르면 돌아옵니다', 5000); return; }
    const j = i + (act === 'up' ? -1 : 1); 
    /* 부의 끝에서 더 옮기면 옆 부로 넘어간다 */
    if (j < 0 || j >= list.length) { const to = P[P.indexOf(own) + (j < 0 ? -1 : 1)]; if (!to) return; list.splice(i, 1); j < 0 ? to.items.push(it) : to.items.unshift(it); rebuild(); toast('"' + partLabel(to) + '"(으)로 옮겼습니다'); return; }
    list.splice(i, 1); list.splice(j, 0, it); rebuild();
  });
  w.addEventListener('change', e => { if (e.target.id === 'done') { item().done = e.target.checked; commit(true); } if (e.target.name === 'num') { part().num = e.target.value; commit(true); } });
  w.addEventListener('compositionstart', () => { composing = true; });
  w.addEventListener('compositionend', () => { composing = false; commit(); marks(); });
  w.addEventListener('beforeinput', e => {
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); travel(e.inputType === 'historyUndo' ? -1 : 1); return; }
    if (e.target.closest('[data-f]')) { if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); if (e.target.dataset.f === 'h' && body()) setCaret({ id: body().firstElementChild.dataset.id, n: 0 }); } else if (/^format/.test(e.inputType)) e.preventDefault(); return; }
    if (/^format(?!Bold)/.test(e.inputType)) { e.preventDefault(); return; }
    if (e.inputType === 'insertParagraph') { e.preventDefault(); splitBlock(); commit(true); marks(); return; }
    if (e.inputType === 'deleteContentBackward') {
      const at = getCaret(); if (at && at.n === 0 && getSelection().isCollapsed) { e.preventDefault(); mergeBack(blockOf(getSelection().focusNode)); commit(true); marks(); }
    }
  });
  w.addEventListener('input', () => { if (!composing) { commit(); marks(); } });
  w.addEventListener('paste', e => {
    e.preventDefault(); const t = e.clipboardData.getData('text/plain');
    if (e.target.closest('[data-f]')) document.execCommand('insertText', false, t.replace(/\s+/g, ' '));
    else t.replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean).forEach((s, i) => { if (i) splitBlock(); document.execCommand('insertText', false, s); });
    commit(true); marks();
  });
  w.addEventListener('dragover', e => e.preventDefault()); w.addEventListener('drop', e => e.preventDefault());
}
function rebuildAt(next, was) {
  /* 지운 조항은 되돌렸을 때 그 조항이 다시 열리게 자리를 적어 둔다 */
  hist = hist.slice(0, hpos + 1); hist.push({ s: snap(), at: null, cur: was, lang }); hpos++; cur = next; persist(); render(); scrollTo(0, 0);
}
document.addEventListener('selectionchange', () => { const at = doc && view === 'write' && getCaret(); if (at) { caret = at; buttons(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('pub').hidden = true; return; }
  if (!doc || view !== 'write' || !$('pub').hidden) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); } else if (mod && k === 'y') { e.preventDefault(); travel(1); }
});
function buttons() {
  if (!doc) return;
  const els = view === 'write' ? selected() : [], cmd = n => document.querySelector('[data-cmd=' + n + ']');
  cmd('quote').classList.toggle('on', els.length > 0 && els.every(e => typeOf(e) === 'q'));
  let bold = false; try { bold = els.length > 0 && document.queryCommandState('bold'); } catch (e) {}
  cmd('bold').classList.toggle('on', bold); cmd('quote').disabled = cmd('bold').disabled = !item();
  cmd('undo').disabled = hpos < 1; cmd('redo').disabled = hpos >= hist.length - 1;
}
$('cmds').addEventListener('mousedown', e => e.preventDefault());
$('cmds').addEventListener('click', e => {
  const b = e.target.closest('button'), c = b && b.dataset.cmd;
  if (c === 'undo') travel(-1); if (c === 'redo') travel(1);
  if (c === 'quote') { if (getCaret() || caret && body().querySelector('[data-id="' + CSS.escape(caret.id) + '"]')) setType('q'); else toast('성경 구절로 바꿀 문단을 먼저 눌러 주세요'); }
  if (c === 'bold') { if (selected().length && !getSelection().isCollapsed) { document.execCommand('styleWithCSS', false, false); document.execCommand('bold'); commit(true); buttons(); } else toast('굵게 할 글자를 먼저 끌어서 선택해 주세요'); }
});
$('langs').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; commit(true); lang = b.dataset.lang; const y = scrollY; render(); scrollTo(0, y); });
$('views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; commit(true); view = b.dataset.view; render(); scrollTo(0, 0); });
let tt = 0;
function toast(m, ms) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, ms || 3200); }

/* ---------- 게시 ---------- */
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function toCf() {
  const refs = allRefs(), ot = refs.filter(r => BOOKS[r[0]].g < 10).length;
  const by = nt => Object.fromEntries(LANGS.map(l => [l, refLines(refs, l, nt)]));
  const full = it => LANGS.some(l => it.h[l] || it.blocks.some(b => !blank(b.x[l])));
  let n = 0;
  const parts = doc.parts.map(p => { if (p.num !== 'cont') n = 0; return { title: p.title, num: p.num, items: p.items.filter(full).map(it => { const no = p.num === 'none' ? 0 : ++n; return {
    h: Object.fromEntries(LANGS.map(l => [l, it.h[l] ? (no ? no + '. ' : '') + it.h[l] : ''])), done: !!it.done, old: it.old,
    blocks: it.blocks.filter(b => LANGS.some(l => !blank(b.x[l]))).map(b => ({ t: b.t, x: b.x }))
  }; }) }; }).filter(p => p.items.length);
  const { part1, part2, part1Title, part2Title, ...rest } = host.data();
  return copy({ ...rest, date: doc.date, parts, amen: doc.amen, indexSummary: host.indexTitle(ot, refs.length - ot), otRefs: by(false), ntRefs: by(true) });
}
$('publish').addEventListener('click', () => {
  commit(true); const all = items(), c = [];
  const bad = all.filter(it => blank(it.h.ko) && partOf(it).num !== 'none' || it.blocks.every(b => blank(b.x.ko)));
  c.push([!bad.length, '조항마다 제목과 본문이 있습니다', '제목이나 본문이 빈 조항이 ' + bad.length + '개 있습니다: ' + bad.map(label).join(', ')]);
  const bare = doc.parts.filter(p => !p.items.length); if (bare.length) c.push([false, '', '조항이 없는 부는 홈페이지에 나오지 않습니다: ' + bare.map(partLabel).join(', ')]);
  ['en', 'es'].forEach(l => { const pm = doc.parts.filter(p => partTodo(p, l)).length; if (pm) c.push([false, '', NAME[l] + '로 옮기지 않은 부 제목이 ' + pm + '개 있습니다']);
    const m = all.filter(i => missing(i, l)).length, o = all.filter(i => !missing(i, l) && i.old[l]).length;
    c.push([!m && !o, NAME[l] + ' 번역', [m && NAME[l] + '로 옮길 조항이 ' + m + '개 있습니다. 빈 곳은 ' + NAME[l] + ' 화면에 나오지 않습니다', o && '한국어를 고친 뒤 ' + NAME[l] + '를 확인하지 않은 조항이 ' + o + '개 있습니다'].filter(Boolean).join('. ')]); });
  const n = allRefs().length - doc.refs.length; if (n > 0) c.push([true, '새로 인용한 성경 구절 ' + n + '곳을 색인에 넣습니다', '']);
  $('checks').innerHTML = c.map(x => '<li class="' + (x[0] ? 'ok' : 'no') + '">' + (x[0] ? '✓ ' + esc(x[1]) : esc(x[2])) + '</li>').join('');
  $('pdate').value = doc.date; $('pubgo').disabled = !all.length; $('pub').hidden = false;
});
$('today').addEventListener('click', () => { $('pdate').value = iso(new Date()); });
$('pub').addEventListener('click', e => { if (e.target === $('pub') || e.target.closest('[data-close]')) $('pub').hidden = true; });
$('pubgo').addEventListener('click', async () => {
  if ($('pdate').value) doc.date = $('pdate').value;
  const b = $('pubgo'), cf = toCf(); b.disabled = true; b.textContent = '게시하는 중';
  let ok = false; try { ok = await host.publish(cf); } catch (e) { console.error(e); }
  b.disabled = false; b.textContent = '이대로 게시'; $('pub').hidden = true;
  if (!ok) { commit(true); toast('게시하지 못했습니다. 쓰신 내용은 임시저장되어 있습니다. 다시 로그인한 뒤 해 보세요', 8000); return; }
  clearTimeout(timer); host.saveDraft(null); base = stamp(host.data()); doc.refs = allRefs();
  hist = hist.slice(0, hpos + 1); hist[hpos].s = snap(); render();
  $('status').textContent = '게시됨'; toast('홈페이지에 게시했습니다');
});

/* ---------- 열기 ---------- */
function fromCf(cf) {
  const three = o => Object.fromEntries(LANGS.map(l => [l, plain(o && o[l])]));
  const list = p => (p.items || []).map(it => ({ id: uid(), h: Object.fromEntries(LANGS.map(l => [l, p.num === 'none' ? plain(it.h[l]) : plain(it.h[l]).replace(/^\d+\.\s*/, '')])), done: !!it.done, old: it.old || {},
    blocks: host.blocks(it).map(b => ({ id: uid(), t: b.t === 'q' ? 'q' : 'p', x: Object.fromEntries(LANGS.map(l => [l, safe(b.x[l])])) })) }));
  return { date: cf.date || host.firstDate, parts: host.parts(cf).map(p => ({ id: uid(), title: three(p.title), num: p.num || 'each', items: list(p) })), amen: three(cf.amen),
    refs: [...cf.otRefs.ko, ...cf.ntRefs.ko].flatMap(s => findRefs(s, 'ko')) };
}
function open() {
  const cf = host.data(), draft = host.draft(); base = stamp(cf);
  let use = draft;
  if (draft && draft.base !== base) use = confirm('임시저장한 뒤에 다른 곳에서 신앙고백이 다시 게시되었습니다.\n\n확인: 임시저장한 내용으로 열기\n취소: 지금 게시된 신앙고백으로 열기') && draft;
  doc = use ? use.doc : fromCf(cf);
  doc.parts.forEach(p => { p.id = p.id || uid(); p.num = p.num || 'each'; }); /* 부를 고칠 수 없던 때의 임시저장 */
  const next = use && [...items(), ...doc.parts].find(i => i.id === use.cur) || items().find(i => !i.done) || items()[0]; cur = next ? next.id : 'end';
  hist = [{ s: snap(), at: null, cur, lang }]; hpos = 0;
  $('edit').hidden = false; $('status').textContent = use ? '임시저장한 내용을 불러왔습니다' : '쓰는 대로 이 브라우저에 임시저장됩니다'; render(); scrollTo(0, 0);
}
$('back').addEventListener('click', () => { commit(true); dead = true; host.close(); });
addEventListener('pagehide', () => { if (doc && !dead) commit(true); });
addEventListener('resize', () => { if (doc && view === 'write') marks(); });
document.execCommand('defaultParagraphSeparator', false, 'p');
if (host) open(); else $('alone').hidden = false;
}
