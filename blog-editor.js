/* CASA 블로그 글쓰기 화면 (2026-12-31). 관리자 화면이 iframe으로 띄우고 parent.CasaBlogHost로 연결한다.
 * 블록 형식은 index.html의 casaPostBlocks() 설명 참고. 게시 전 내용은 이 브라우저(localStorage)에만 남는다. */
{
const host = parent !== window && parent.CasaBlogHost;
const $ = id => document.getElementById(id);
const LANGS = ['ko', 'en', 'es'];
const AUTHOR = host && host.author, BIO = host && host.bio;
const PRAY = { ko: '함께 나누는 기도 제목', en: 'Prayer Request', es: 'Motivo de oración' };
const empty3 = () => ({ ko: '', en: '', es: '' });
let seq = 0;
const uid = () => 'n' + Date.now().toString(36) + (seq++);
const copy = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- 임시저장 (이 브라우저에만) ---------- */
const src = k => /^https:\/\//.test(k) ? k : '';
let base = '', dead = false;
function persist() {
  if (dead) return;
  const now = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  $('status').textContent = host.saveDraft(doc.id, { doc, base }) ? '임시저장됨 ' + now : '이 브라우저에 임시저장하지 못했습니다';
}

/* ---------- 상태 ---------- */
let doc = null, lang = 'ko', view = 'write', caret = null, hist = [], hpos = -1, composing = false, timer = 0;
const body = () => document.querySelector('.w .body');

/* 글자 안에는 굵게, 링크, 줄바꿈만 남긴다 */
function clean(node) {
  let h = '';
  node.childNodes.forEach(n => {
    if (n.nodeType === 3) { h += esc(n.data.replace(/\u200b/g, '')); return; }
    if (n.nodeType !== 1) return;
    const t = n.tagName, inner = clean(n);
    if (t === 'BR') h += '<br>';
    else if ((t === 'B' || t === 'STRONG') && inner) h += '<strong>' + inner + '</strong>';
    else if ((t === 'I' || t === 'EM') && inner) h += '<em>' + inner + '</em>';
    else if (t === 'A' && /^(https?:|mailto:)/i.test(n.getAttribute('href') || '') && inner) h += '<a href="' + esc(n.getAttribute('href')) + '">' + inner + '</a>';
    else h += inner;
  });
  return h;
}
function safe(html) { const t = document.createElement('template'); t.innerHTML = html || ''; return clean(t.content); }
const plain = html => { const t = document.createElement('template'); t.innerHTML = html || ''; return t.content.textContent.trim(); };
const blank = html => !plain(html);

/* ---------- 그리기 ---------- */
function photosHTML(b, write) {
  const two = b.ph.length > 1;
  return b.ph.map((p, i) => '<figure data-i="' + i + '"' + (write ? ' draggable="true"' : '') + '><img src="' + esc(src(p.s)) + '" alt="' + esc(p.c[lang]) + '" draggable="false">' +
    (write ? '<figcaption contenteditable="true" data-ph="' + esc(lang !== 'ko' && p.c.ko ? p.c.ko : '사진 설명') + '">' + esc(p.c[lang]) + '</figcaption>'
           : p.c[lang] ? '<figcaption>' + esc(p.c[lang]) + '</figcaption>' : '') + '</figure>').join('') +
    (write ? '<div class="pwrap"><div class="pbar">' +
      '<button data-p="wide"' + (!two && b.lay === 'wide' ? ' class="on"' : '') + '>크게</button>' +
      '<button data-p="side"' + (!two && b.lay === 'side' ? ' class="on"' : '') + '>글 옆으로</button>' +
      '<button data-p="pair"' + (two ? ' class="on"' : '') + '>나란히</button>' +
      '<button data-p="up" aria-label="위로 옮기기">↑ 위로</button><button data-p="down" aria-label="아래로 옮기기">↓ 아래로</button>' +
      '<button data-p="hero">대표 사진으로</button><button data-p="del" class="del">빼기</button></div></div>' : '');
}
function makeEl(b, write) {
  let el;
  if (b.t === 'photos') {
    el = document.createElement('div');
    el.className = 'photos' + (b.lay === 'side' && b.ph.length === 1 ? ' side' : '');
    el.innerHTML = photosHTML(b, write);
    el.querySelectorAll('img').forEach(im => {
      const fit = () => { if (im.naturalWidth) im.closest('figure').style.flexGrow = im.naturalWidth / im.naturalHeight * 10; };
      im.complete ? fit() : im.addEventListener('load', fit);
    });
  } else if (b.t === 'hr') {
    el = document.createElement('div'); el.className = 'rule'; el.innerHTML = '<hr>';
  } else {
    el = document.createElement({ p: 'p', h2: 'h2', quote: 'blockquote', pull: 'blockquote' }[b.t]);
    if (b.t === 'quote' || b.t === 'pull') el.className = b.t;
    el.innerHTML = safe(b.x[lang]) || (write ? '<br>' : '');
  }
  if (write) {
    el.dataset.id = b.id;
    if (b.t === 'photos' || b.t === 'hr') el.contentEditable = 'false';
  }
  return el;
}
const fmtDate = iso => iso.replace(/(\d+)-(\d+)-(\d+)/, '$1. $2. $3.');
const isoDate = s => { const m = (s || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : ''; };

function frame(write) {
  const cat = host.cats.find(c => c.id === doc.cat), lost = cat ? '' : '<option value="' + esc(doc.cat) + '" selected>주제를 고르세요</option>';
  const ph = (f, ko) => esc(lang !== 'ko' && !blank(doc[f].ko) ? plain(doc[f].ko) : ko);
  const field = (tag, cls, f, ko) => write
    ? '<' + tag + ' class="' + cls + '" contenteditable="true" data-f="' + f + '" data-ph="' + ph(f, ko) + '">' + esc(doc[f][lang]) + '</' + tag + '>'
    : doc[f][lang] ? '<' + tag + ' class="' + cls + '">' + esc(doc[f][lang]) + '</' + tag + '>' : '';
  const art = document.createElement('article');
  art.className = 'art' + (write ? ' w' : '');
  art.innerHTML = '<div class="band"></div><div class="in">' +
    '<div class="hero' + (doc.hero ? ' has' : '') + '">' + (doc.hero ? '<img src="' + esc(src(doc.hero)) + '" alt="">' : '') +
      (write ? '<button data-hero>' + (doc.hero ? '대표 사진 바꾸기' : '대표 사진 넣기') + '</button>' : '') + '</div>' +
    (write ? '<div class="meta"><select id="m-cat" aria-label="주제">' + lost + host.cats.map(c => '<option value="' + esc(c.id) + '"' + (c.id === doc.cat ? ' selected' : '') + '>' + esc(c.label[lang]) + '</option>').join('') + '</select>' +
      '<input type="date" id="m-date" aria-label="날짜" value="' + isoDate(doc.date) + '">' +
      '<label><input type="checkbox" id="m-pin"' + (doc.pin ? ' checked' : '') + '>목록 맨 위에 고정</label></div>'
      : '<span class="cat">' + esc(cat ? cat.label[lang] : '') + '</span>') +
    field('h1', '', 'title', '제목을 쓰세요') +
    field('p', 'lede', 'sum', '요약 한 줄 (제목 아래와 글 목록에 보입니다)') +
    '<p class="by"><b>' + AUTHOR[lang] + '</b> | ' + esc(doc.date) + '</p>' +
    '<div class="body"' + (write ? ' contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"' : '') + '></div>' +
    (write || doc.pray[lang] ? '<div class="pray"><h3>' + PRAY[lang] + '</h3>' + (write
      ? '<div contenteditable="true" data-f="pray" data-ph="' + ph('pray', '기도 제목을 쓰세요. 비워 두면 이 상자는 글에 나오지 않습니다.') + '">' + esc(doc.pray[lang]) + '</div>'
      : '<div>' + esc(doc.pray[lang]) + '</div>') + '</div>' : '') +
    '<div class="who"><b>' + AUTHOR[lang] + '</b>' + BIO[lang] + '</div></div>';
  const bd = art.querySelector('.body');
  doc.blocks.forEach(b => { if (write || b.t === 'photos' || b.t === 'hr' || !blank(b.x[lang])) bd.append(makeEl(b, write)); });
  return art;
}
function render(at) {
  const stage = $('stage'); stage.textContent = '';
  if (view === 'write') { stage.append(frame(true)); wire(); marks(); if (at) setCaret(at); }
  else {
    const v = document.createElement('div'); v.className = 'view ' + view;
    v.innerHTML = '<p class="vnote">' + (view === 'pc' ? 'PC에서 보이는 모습' : '휴대폰에서 보이는 모습') + '</p>';
    v.append(frame(false)); stage.append(v);
  }
  $('cmds').hidden = view !== 'write';
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  langTabs(); buttons();
}
/* 빈칸 안내와 번역할 원문을 흐리게 보여 준다 */
function marks() {
  document.querySelectorAll('.w [contenteditable=true][data-ph]').forEach(e => e.classList.toggle('empty', !e.textContent.trim()));
  const bd = body(); if (!bd) return;
  const kids = [...bd.children];
  kids.forEach((e, i) => {
    if (e.contentEditable === 'false') return;
    const b = doc.blocks.find(x => x.id === e.dataset.id);
    const hint = lang !== 'ko' && b && !blank(b.x.ko) ? plain(b.x.ko) : i === 0 && kids.length === 1 ? '여기에 이야기를 쓰세요' : '';
    if (hint) e.dataset.ph = hint; else delete e.dataset.ph;
    e.classList.toggle('empty', !!hint && !e.textContent.trim());
    /* 원문이 여러 줄이어도 다음 문단과 겹치지 않게 */
    e.style.minHeight = '';
    if (e.classList.contains('empty')) {
      const m = document.createElement('div'); m.textContent = hint;
      e.append(m); const h = m.offsetHeight; m.remove();
      e.style.minHeight = h + 'px';
    }
  });
}
function langTabs() {
  document.querySelectorAll('#langs button').forEach(b => {
    const l = b.dataset.lang; b.classList.toggle('on', l === lang);
    const n = missing(l), old = b.querySelector('small'); if (old) old.remove();
    if (l !== 'ko' && n) { const s = document.createElement('small'); s.textContent = n; s.title = '아직 옮기지 않은 곳 ' + n + '곳'; b.append(s); }
  });
}
const missing = l => ['title', 'sum', 'pray'].filter(f => !blank(doc[f].ko) && blank(doc[f][l])).length +
  doc.blocks.filter(b => b.x && !blank(b.x.ko) && blank(b.x[l])).length;

/* ---------- 화면 → 글 ---------- */
const typeOf = e => e.classList.contains('photos') ? 'photos' : e.classList.contains('rule') ? 'hr' : e.tagName === 'H2' ? 'h2' : e.tagName === 'BLOCKQUOTE' ? (e.classList.contains('pull') ? 'pull' : 'quote') : 'p';
function sync() {
  const bd = body(); if (!bd) return;
  document.querySelectorAll('.w [data-f]').forEach(e => { doc[e.dataset.f][lang] = e.innerText.replace(/\u200b/g, '').trim(); });
  [...bd.childNodes].forEach(n => {
    if (n.nodeType === 3 && !n.data.trim()) { n.remove(); return; }
    if (n.nodeType === 3 || !/^(P|H2|BLOCKQUOTE)$/.test(n.tagName) && n.contentEditable !== 'false') {
      const p = document.createElement('p'); n.replaceWith(p); n.nodeType === 3 ? p.append(n) : p.append(...n.childNodes);
    }
  });
  const seen = new Set(), old = new Map(doc.blocks.map(b => [b.id, b]));
  doc.blocks = [...bd.children].map(e => {
    let id = e.dataset.id;
    if (!id || seen.has(id)) id = e.dataset.id = uid();
    seen.add(id);
    const t = typeOf(e), o = old.get(id);
    if (t === 'photos') { e.querySelectorAll('figure').forEach(f => { const p = o.ph[f.dataset.i]; if (p) p.c[lang] = f.querySelector('figcaption').innerText.trim(); }); return o; }
    if (t === 'hr') return o || { id, t };
    const x = o && o.x ? o.x : empty3(); x[lang] = clean(e).replace(/^<br>$/, '');
    return { id, t, x };
  });
  const last = doc.blocks[doc.blocks.length - 1];
  if (!last || !last.x) { const b = { id: uid(), t: 'p', x: empty3() }; doc.blocks.push(b); bd.append(makeEl(b, true)); }
}
function commit(now) {
  clearTimeout(timer);
  const run = () => {
    if (!doc || dead) return;
    if (view === 'write') sync();
    const s = JSON.stringify(doc);
    if (hist[hpos] && hist[hpos].s === s) return;
    hist = hist.slice(0, hpos + 1); hist.push({ s, at: getCaret() }); if (hist.length > 120) hist.shift(); hpos = hist.length - 1;
    persist(); langTabs(); buttons();
  };
  now ? run() : (timer = setTimeout(run, 450));
}
function travel(d) {
  commit(true);
  if (!hist[hpos + d]) return;
  hpos += d; doc = JSON.parse(hist[hpos].s);
  persist(); render(hist[hpos].at);
}

/* ---------- 커서 ---------- */
const blockOf = n => { const bd = body(); if (!bd || !n || !bd.contains(n) || n === bd) return null; while (n.parentNode !== bd) n = n.parentNode; return n.nodeType === 1 ? n : null; };
function getCaret() {
  const s = getSelection(); if (!s.rangeCount) return null;
  const b = blockOf(s.focusNode); if (!b || b.contentEditable === 'false') return null;
  const r = document.createRange(); r.selectNodeContents(b); r.setEnd(s.focusNode, s.focusOffset);
  return { id: b.dataset.id, n: r.toString().length };
}
function setCaret(at) {
  const e = body() && body().querySelector('[data-id="' + CSS.escape(at.id) + '"]'); if (!e || e.contentEditable === 'false') return;
  const w = document.createTreeWalker(e, 4); let n, left = at.n, r = document.createRange();
  r.selectNodeContents(e); r.collapse(true);
  while ((n = w.nextNode())) { if (left <= n.length) { r.setStart(n, left); r.collapse(true); break; } left -= n.length; }
  body().focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r); caret = { id: at.id, n: at.n };
}
function selected() {
  const s = getSelection(); if (!s.rangeCount || !body()) return [];
  const r = s.getRangeAt(0); if (!body().contains(r.commonAncestorContainer)) return [];
  return [...body().children].filter(e => e.contentEditable !== 'false' && r.intersectsNode(e));
}

/* ---------- 쓰기 ---------- */
function splitBlock() {
  const s = getSelection(), r = s.getRangeAt(0); r.deleteContents();
  sync(); const e = blockOf(s.getRangeAt(0).startContainer) || body().lastElementChild;
  const c = s.getRangeAt(0), tail = document.createRange(); tail.setStart(c.startContainer, c.startOffset); tail.setEnd(e, e.childNodes.length);
  const frag = tail.extractContents();
  const p = document.createElement(e.tagName === 'BLOCKQUOTE' && frag.textContent ? 'blockquote' : 'p');
  if (p.tagName === 'BLOCKQUOTE') p.className = typeOf(e);
  p.append(frag); if (!p.textContent) p.innerHTML = '<br>'; if (!e.textContent) e.innerHTML = '<br>';
  p.dataset.id = uid(); e.after(p); setCaret({ id: p.dataset.id, n: 0 });
  p.scrollIntoView({ block: 'nearest' });
}
function mergeBack(e) {
  const prev = e.previousElementSibling;
  if (typeOf(e) !== 'p') { setType('p'); return; }
  if (!prev) return;
  if (prev.contentEditable === 'false') { if (!e.textContent.trim() && e.nextElementSibling) e.remove(); pick(prev); return; }
  sync();
  const a = doc.blocks.find(b => b.id === prev.dataset.id), b = doc.blocks.find(x => x.id === e.dataset.id);
  LANGS.forEach(l => { if (l !== lang) a.x[l] = [a.x[l], b.x[l]].filter(Boolean).join(' '); });
  const n = prev.textContent.length; if (!prev.textContent) prev.textContent = '';
  prev.append(...e.childNodes); prev.querySelectorAll('br').forEach(x => { if (prev.textContent) x.remove(); }); if (!prev.childNodes.length) prev.innerHTML = '<br>';
  e.remove(); setCaret({ id: prev.dataset.id, n });
}
function setType(t) {
  const at = getCaret() || caret; if (!at) return;
  let els = selected(); if (!els.length) els = [...body().children].filter(e => e.dataset.id === at.id);
  const to = els.every(e => typeOf(e) === t) ? 'p' : t;
  els.forEach(e => {
    const n = document.createElement({ p: 'p', h2: 'h2', quote: 'blockquote', pull: 'blockquote' }[to]);
    if (to === 'quote' || to === 'pull') n.className = to;
    n.dataset.id = e.dataset.id; n.append(...e.childNodes); e.replaceWith(n);
  });
  setCaret(at); commit(true); marks(); buttons();
}
function pasteText(text) {
  const parts = text.replace(/\r/g, '').split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean);
  parts.forEach((t, i) => { if (i) splitBlock(); document.execCommand('insertText', false, t); });
}

/* ---------- 사진 ---------- */
function pick(el) {
  document.querySelectorAll('.w .sel').forEach(e => e.classList.remove('sel'));
  if (el) { el.classList.add('sel'); getSelection().removeAllRanges(); if (document.activeElement) document.activeElement.blur(); }
}
const spot = () => { const i = doc.blocks.findIndex(b => caret && b.id === caret.id); return i < 0 ? doc.blocks.length - 1 : i; };
function insertAt(i, keys) {
  /* 두 장까지는 한 줄에, 그 이상은 두 장씩 */
  const rows = [];
  for (let k = 0; k < keys.length; k += 2) rows.push({ id: uid(), t: 'photos', lay: 'wide', ph: keys.slice(k, k + 2).map(s => ({ s, c: empty3() })) });
  doc.blocks.splice(i, 0, ...rows); return rows[0];
}
function rerender(id) { const y = scrollY; render(); scrollTo(0, y); commit(true); if (id) pick(body().querySelector('[data-id="' + CSS.escape(id) + '"]')); }
function photoCmd(cmd, el) {
  sync(); const i = doc.blocks.findIndex(b => b.id === el.dataset.id), b = doc.blocks[i];
  if (cmd === 'wide' || cmd === 'side') {
    if (b.ph.length > 1) { const rest = b.ph.splice(1).map(p => ({ id: uid(), t: 'photos', lay: 'wide', ph: [p] })); doc.blocks.splice(i + 1, 0, ...rest); }
    b.lay = cmd;
  } else if (cmd === 'pair') {
    if (b.ph.length > 1) return;
    const near = [doc.blocks[i + 1], doc.blocks[i - 1]].find(x => x && x.t === 'photos' && x.ph.length === 1);
    if (!near) return openPicker('pair', b.id);
    b.ph.push(near.ph[0]); b.lay = 'wide'; doc.blocks.splice(doc.blocks.indexOf(near), 1);
  } else if (cmd === 'up' || cmd === 'down') {
    const j = i + (cmd === 'up' ? -1 : 1); if (j < 0 || j >= doc.blocks.length) return;
    doc.blocks.splice(i, 1); doc.blocks.splice(j, 0, b); rerender(b.id);
    body().querySelector('.sel').scrollIntoView({ block: 'nearest' }); return;
  } else if (cmd === 'hero') { const k = b.ph[0].s, kc = b.ph[0].c; if (doc.hero) b.ph[0] = { s: doc.hero, c: doc.heroCap || empty3() }; else { b.ph.shift(); if (!b.ph.length) doc.blocks.splice(i, 1); } doc.hero = k; doc.heroCap = kc; rerender(); toast('대표 사진을 바꿨습니다'); return; }
  else if (cmd === 'del') { doc.blocks.splice(i, 1); rerender(); toast('사진을 뺐습니다. 되돌리기를 누르면 돌아옵니다'); return; }
  rerender(b.id);
}
let want = null, chosen = [];
function openPicker(mode, id) {
  if (view === 'write') sync();
  want = { mode, id }; chosen = [];
  $('ptitle').textContent = { hero: '대표 사진 고르기', pair: '나란히 놓을 사진 고르기' }[mode] || '사진 넣기';
  $('file').multiple = mode === 'body'; thumbs(); $('picker').hidden = false;
}
const pool = () => {
  const used = [doc.hero, ...doc.blocks.flatMap(b => b.ph ? b.ph.map(p => p.s) : [])].filter(Boolean);
  const p = host.post(doc.id), base = p ? [...(p.slides || []).map(s => s.photo), ...host.blocks(p).flatMap(b => b.ph ? b.ph.map(x => x.s) : [])].filter(Boolean) : [];
  return { used, all: [...new Set([...(doc.up || []), ...base, ...used])] };
};
function thumbs() {
  const { used, all } = pool();
  $('pnote').textContent = all.length ? '이 글에 올려 둔 사진' : '아직 올려 둔 사진이 없습니다';
  $('thumbs').innerHTML = all.map(k => { const n = chosen.indexOf(k); return '<button type="button" data-k="' + esc(k) + '" aria-pressed="' + (n >= 0) + '" data-n="' + (n + 1) + '"><img src="' + esc(src(k)) + '" alt="사진">' + (used.includes(k) ? '<small>사용 중</small>' : '') + '</button>'; }).join('');
  $('padd').disabled = !chosen.length;
}
async function upload(files) {
  const keys = []; let n = 0;
  document.body.classList.add('busy');
  for (const f of files) {
    toast('사진을 올리는 중입니다 (' + (++n) + '/' + files.length + ')', 60000);
    try { const k = await host.upload(f); (doc.up = doc.up || []).unshift(k); keys.push(k); }
    catch (e) { toast('사진을 올리지 못했습니다: ' + f.name); await new Promise(r => setTimeout(r, 1800)); }
  }
  document.body.classList.remove('busy'); if (keys.length) toast('사진을 올렸습니다', 1500);
  return keys;
}
function usePhotos(keys) {
  if (!keys.length) return;
  if (want.mode === 'hero') { doc.hero = keys[0]; doc.heroCap = empty3(); rerender(); }
  else if (want.mode === 'pair') { const b = doc.blocks.find(x => x.id === want.id); b.ph.push({ s: keys[0], c: empty3() }); b.lay = 'wide'; rerender(b.id); }
  else {
    let i = spot(); const cur = doc.blocks[i];
    const row = insertAt(i + 1, keys);
    if (cur && cur.x && LANGS.every(l => blank(cur.x[l]))) doc.blocks.splice(i, 1);
    if (!doc.blocks[doc.blocks.length - 1].x) doc.blocks.push({ id: uid(), t: 'p', x: empty3() });
    rerender(row.id); body().querySelector('.sel').scrollIntoView({ block: 'center' });
  }
}

/* 끌어다 놓기 */
let moving = null, target = null;
function aim(x, y) {
  const bd = body(), kids = [...bd.children];
  let line = $('line'); if (!line) { line = document.createElement('div'); line.id = 'line'; document.body.append(line); }
  const over = kids.find(e => { const r = e.getBoundingClientRect(); return y >= r.top && y <= r.bottom && x >= r.left && x <= r.right; });
  const wide = bd.getBoundingClientRect(); let r;
  if (over && over.classList.contains('photos') && over.querySelectorAll('figure').length === 1 && !(moving && moving.id === over.dataset.id)) {
    r = over.getBoundingClientRect(); const f = (x - r.left) / r.width;
    if (f < .3 || f > .7) {
      target = { join: over.dataset.id, first: f < .3 }; line.className = 'v';
      Object.assign(line.style, { left: (f < .3 ? r.left - 8 : r.right + 2) + scrollX + 'px', top: r.top + scrollY + 'px', height: r.height + 'px', width: '' }); return;
    }
  }
  let i = kids.findIndex(e => { const q = e.getBoundingClientRect(); return y < q.top + q.height / 2; }); if (i < 0) i = kids.length;
  target = { i }; line.className = '';
  const top = i < kids.length ? kids[i].getBoundingClientRect().top - 14 : kids[kids.length - 1].getBoundingClientRect().bottom + 6;
  Object.assign(line.style, { left: wide.left + scrollX + 'px', width: wide.width + 'px', top: top + scrollY + 'px', height: '' });
}
function endDrag() { const l = $('line'); if (l) l.remove(); document.querySelectorAll('.moving').forEach(e => e.classList.remove('moving')); moving = target = null; }
async function dropped(files) {
  const t = target, m = moving; endDrag(); if (!t) return; sync();
  const anchor = t.join ? null : doc.blocks[t.i] && doc.blocks[t.i].id;
  let ph;
  if (m) {
    const from = doc.blocks.find(b => b.id === m.id); if (!from) return;
    ph = from.ph.splice(m.i, 1); if (!from.ph.length) from.gone = true;
  } else { const keys = await upload(files); if (!keys.length) return; ph = keys.map(s => ({ s, c: empty3() })); }
  let row;
  if (t.join) { row = doc.blocks.find(b => b.id === t.join); t.first ? row.ph.unshift(ph[0]) : row.ph.push(ph[0]); row.lay = 'wide'; ph = ph.slice(1); }
  if (ph.length) {
    let i = anchor ? doc.blocks.findIndex(b => b.id === anchor) : doc.blocks.length; if (t.join) i = doc.blocks.indexOf(row) + 1;
    for (let k = 0; k < ph.length; k += 2) { const b = { id: uid(), t: 'photos', lay: 'wide', ph: ph.slice(k, k + 2) }; doc.blocks.splice(i++, 0, b); row = row || b; }
  }
  doc.blocks = doc.blocks.filter(b => !b.gone);
  if (!doc.blocks[doc.blocks.length - 1].x) doc.blocks.push({ id: uid(), t: 'p', x: empty3() });
  rerender(row.id);
}

/* ---------- 글 화면 연결 ---------- */
function wire() {
  const art = document.querySelector('.w'), bd = body();
  art.addEventListener('compositionstart', () => { composing = true; });
  art.addEventListener('compositionend', () => { composing = false; commit(); marks(); });
  art.addEventListener('beforeinput', e => {
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); travel(e.inputType === 'historyUndo' ? -1 : 1); return; }
    const line = e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak';
    const small = e.target.closest('figcaption,[data-f]');
    if (small) { if (line && small.dataset.f !== 'pray') { e.preventDefault(); if (small.dataset.f === 'title') art.querySelector('.lede').focus(); } return; }
    if (/^format(?!Bold)/.test(e.inputType)) { e.preventDefault(); return; }
    if (e.inputType === 'insertParagraph') { e.preventDefault(); splitBlock(); commit(true); marks(); return; }
    if (e.inputType === 'deleteContentBackward') {
      const at = getCaret(); if (at && at.n === 0 && getSelection().isCollapsed) { e.preventDefault(); mergeBack(blockOf(getSelection().focusNode)); commit(true); marks(); }
    }
  });
  art.addEventListener('input', () => { if (!composing) { commit(); marks(); } });
  art.addEventListener('paste', e => {
    e.preventDefault(); const t = e.clipboardData.getData('text/plain'), small = e.target.closest('figcaption,[data-f]');
    const files = [...e.clipboardData.files].filter(f => f.type.startsWith('image/'));
    if (files.length && !small) { sync(); want = { mode: 'body' }; upload(files).then(usePhotos); return; }
    if (small) document.execCommand('insertText', false, small.dataset.f === 'pray' ? t : t.replace(/\s+/g, ' ')); else pasteText(t);
    commit(true); marks();
  });
  art.addEventListener('click', e => {
    const p = e.target.closest('[data-p]'), ph = e.target.closest('.photos,.rule');
    if (e.target.closest('a')) e.preventDefault();
    if (p) { photoCmd(p.dataset.p, ph); return; }
    if (e.target.closest('[data-hero]')) { openPicker('hero'); return; }
    if (ph && !e.target.closest('figcaption')) pick(ph); else pick(null);
  });
  art.addEventListener('change', e => {
    if (e.target.id === 'm-cat') doc.cat = e.target.value;
    if (e.target.id === 'm-date' && e.target.value) { doc.date = fmtDate(e.target.value); art.querySelector('.by').lastChild.data = ' | ' + doc.date; }
    if (e.target.id === 'm-pin') doc.pin = e.target.checked;
    commit(true);
  });
  bd.addEventListener('dragstart', e => {
    const f = e.target.closest && e.target.closest('figure'); if (!f) { e.preventDefault(); return; }
    sync(); moving = { id: f.parentNode.dataset.id, i: +f.dataset.i }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); f.parentNode.classList.add('moving');
  });
  art.addEventListener('dragover', e => { if (moving || [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); aim(e.clientX, e.clientY); } });
  art.addEventListener('dragleave', e => { if (!moving && !art.contains(e.relatedTarget)) endDrag(); });
  art.addEventListener('drop', e => {
    e.preventDefault(); const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    if (!moving && e.target.closest('.hero')) { endDrag(); if (files.length) { sync(); want = { mode: 'hero' }; upload(files.slice(0, 1)).then(usePhotos); } return; }
    if (moving || files.length) dropped(files); else endDrag();
  });
  art.addEventListener('dragend', endDrag);
}
document.addEventListener('selectionchange', () => { const at = doc && view === 'write' && getCaret(); if (at) { caret = at; document.querySelectorAll('.w .sel').forEach(e => e.classList.remove('sel')); buttons(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const p = [...document.querySelectorAll('.pop')].find(x => !x.hidden); if (p) p.hidden = true; else pick(null); return; }
  if (!doc || view !== 'write' || [...document.querySelectorAll('.pop')].some(x => !x.hidden)) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); }
  else if (mod && k === 'y') { e.preventDefault(); travel(1); }
  else if (mod && k === 'k') { e.preventDefault(); openLink(); }
  const s = document.querySelector('.w .sel');
  if (s && (e.key === 'Delete' || e.key === 'Backspace') && !document.activeElement.isContentEditable) { e.preventDefault(); photoCmd('del', s); }
});
function buttons() {
  if (!doc) return;
  const els = view === 'write' ? selected() : [];
  document.querySelectorAll('[data-type]').forEach(b => b.classList.toggle('on', els.length > 0 && els.every(e => typeOf(e) === b.dataset.type)));
  const cmd = n => document.querySelector('[data-cmd=' + n + ']');
  let bold = false; try { bold = els.length > 0 && typeOf(els[0]) === 'p' && document.queryCommandState('bold'); } catch (e) {}
  cmd('bold').classList.toggle('on', bold); cmd('undo').disabled = hpos < 1; cmd('redo').disabled = hpos >= hist.length - 1;
}

/* ---------- 도구 막대 ---------- */
$('cmds').addEventListener('mousedown', e => e.preventDefault());
$('cmds').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.type) { if (getCaret() || caret) setType(b.dataset.type); else toast('바꿀 문단을 먼저 눌러 주세요'); return; }
  const c = b.dataset.cmd;
  if (c === 'undo') travel(-1); if (c === 'redo') travel(1);
  if (c === 'photo') openPicker('body');
  if (c === 'bold') { if (selected().length && !getSelection().isCollapsed) { document.execCommand('styleWithCSS', false, false); document.execCommand('bold'); commit(true); buttons(); } else toast('굵게 할 글자를 먼저 끌어서 선택해 주세요'); }
  if (c === 'link') openLink();
  if (c === 'hr') { sync(); const i = spot(), h = { id: uid(), t: 'hr' }; doc.blocks.splice(i + 1, 0, h); if (!doc.blocks[i + 2]) doc.blocks.push({ id: uid(), t: 'p', x: empty3() }); rerender(); }
});
let range = null;
function openLink() {
  const s = getSelection(); if (!selected().length || s.isCollapsed && !s.focusNode.parentElement.closest('a')) { toast('링크를 걸 글자를 먼저 끌어서 선택해 주세요'); return; }
  range = s.getRangeAt(0).cloneRange(); const a = s.focusNode.parentElement.closest('a') || s.anchorNode.parentElement.closest('a');
  if (a && s.isCollapsed) range.selectNodeContents(a);
  $('lurl').value = a ? a.getAttribute('href') : ''; $('lrm').hidden = !a; $('lerr').hidden = true; $('linker').hidden = false; $('lurl').focus();
}
const relink = f => { $('linker').hidden = true; body().focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(range); f(); commit(true); };
$('linker').querySelector('form').addEventListener('submit', e => {
  e.preventDefault(); let u = $('lurl').value.trim(); if (/^[\w-]+(\.[\w-]+)+/.test(u)) u = 'https://' + u;
  if (!/^(https?:\/\/[^\s.]+\.\S+|mailto:\S+@\S+)$/i.test(u)) { $('lerr').hidden = false; return; }
  relink(() => document.execCommand('createLink', false, u));
});
$('lrm').addEventListener('click', () => relink(() => document.execCommand('unlink')));

/* ---------- 창 ---------- */
document.querySelectorAll('.pop').forEach(p => p.addEventListener('click', e => { if (e.target === p || e.target.closest('[data-close]')) p.hidden = true; }));
$('thumbs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (want.mode !== 'body') chosen = [k]; else chosen = chosen.includes(k) ? chosen.filter(x => x !== k) : [...chosen, k]; thumbs(); });
$('padd').addEventListener('click', () => { $('picker').hidden = true; usePhotos(chosen); });
$('file').addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; const keys = await upload(f); if (keys.length) { $('picker').hidden = true; usePhotos(keys); } });
let tt = 0;
function toast(m, ms) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, ms || 3200); }

$('publish').addEventListener('click', () => {
  if (view === 'write') commit(true);
  const c = [];
  c.push([!blank(doc.title.ko), '제목', '제목이 비어 있습니다']);
  c.push([!!doc.hero, '대표 사진', doc.blocks.some(b => b.ph) ? '대표 사진이 없어 본문의 첫 사진이 대신 쓰입니다' : '대표 사진이 없어 기본 그림이 쓰입니다']);
  c.push([doc.blocks.some(b => b.x && !blank(b.x.ko)), '본문', '본문이 비어 있습니다']);
  [['en', '영어'], ['es', '스페인어']].forEach(([l, n]) => { const m = missing(l); c.push([!m, n + ' 번역', n + '로 아직 옮기지 않은 곳이 ' + m + '곳 있습니다. 그 문단은 ' + n + ' 화면에 나오지 않습니다']); });
  $('checks').innerHTML = c.map(x => '<li class="' + (x[0] ? 'ok' : 'no') + '">' + (x[0] ? '✓ ' + x[1] : x[2]) + '</li>').join('');
  $('pubgo').disabled = !c[0][0] || !c[2][0]; $('pub').hidden = false;
});
/* 화면의 글 → 홈페이지에 저장하는 글. body·slides는 카드 그림과 예전 화면에서도 읽히도록 함께 만든다 */
function toPost() {
  const old = host.post(doc.id) || {}, blocks = copy(doc.blocks).filter(b => !b.x || LANGS.some(l => !blank(b.x[l])));
  const photos = [...(doc.hero ? [{ s: doc.hero, c: doc.heroCap || empty3() }] : []), ...blocks.flatMap(b => b.ph || [])];
  const texts = blocks.filter(b => b.x);
  return { ...old, id: doc.id, category: doc.cat, date: doc.date, pinned: doc.pin, title: doc.title, summary: doc.sum, prayer: doc.pray, blocks,
    body: Object.fromEntries(LANGS.map(l => [l, texts.map(b => b.x[l]).filter(h => !blank(h))])),
    slides: photos.map(p => ({ photo: p.s, iconType: 'default', bg1: '#0A764E', bg2: '#0B4121', accent: '#E4EEE8', caption: p.c })) };
}
$('pubgo').addEventListener('click', async () => {
  const b = $('pubgo'); b.disabled = true; b.textContent = '게시하는 중';
  let ok = false; try { ok = await host.publish(copy(toPost())); } catch (e) { console.error(e); }
  b.disabled = false; b.textContent = '이대로 게시'; $('pub').hidden = true;
  if (!ok) { toast('게시하지 못했습니다. 쓰신 내용은 임시저장되어 있습니다. 다시 로그인한 뒤 해 보세요', 8000); return; }
  clearTimeout(timer); host.saveDraft(doc.id, null); base = JSON.stringify(host.post(doc.id));
  $('status').textContent = '게시됨'; toast('홈페이지에 게시했습니다');
});

/* ---------- 이동 ---------- */
$('langs').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; if (view === 'write') commit(true); lang = b.dataset.lang; const y = scrollY; render(); scrollTo(0, y); });
$('views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; if (view === 'write') commit(true); view = b.dataset.view; render(); scrollTo(0, 0); });
function open(id) {
  const p = id && host.post(id), draft = id && host.draft(id);
  base = p ? JSON.stringify(p) : '';
  let use = draft;
  if (draft && p && draft.base !== base) use = confirm('이 글은 임시저장한 뒤에 다른 곳에서 다시 게시되었습니다.\n\n확인: 임시저장한 내용으로 열기\n취소: 지금 게시된 글로 열기') && draft;
  if (use) doc = use.doc;
  else if (p) {
    const line = o => Object.fromEntries(LANGS.map(l => [l, String(o && o[l] || '').replace(/<br\s*\/?>/gi, '\n')]));
    const s = (p.slides || [])[0] || {};
    doc = { id: p.id, cat: p.category, date: p.date || '', pin: !!p.pinned, hero: s.photo || '', heroCap: s.caption, title: line(p.title), sum: line(p.summary), pray: line(p.prayer), blocks: copy(host.blocks(p)) };
  } else {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    doc = { id: 'post_' + Date.now(), cat: host.cats[0] ? host.cats[0].id : '', date: d.getFullYear() + '. ' + two(d.getMonth() + 1) + '. ' + two(d.getDate()) + '.', pin: false, hero: '', title: empty3(), sum: empty3(), pray: empty3(), blocks: [] };
  }
  const last = doc.blocks[doc.blocks.length - 1];
  if (!last || !last.x) doc.blocks.push({ id: uid(), t: 'p', x: empty3() });
  hist = [{ s: JSON.stringify(doc), at: null }]; hpos = 0;
  $('edit').hidden = false; $('status').textContent = use ? '임시저장한 내용을 불러왔습니다' : '쓰는 대로 이 브라우저에 임시저장됩니다'; render(); scrollTo(0, 0);
  if (!p && !use) document.querySelector('.w h1').focus({ preventScroll: true });
}
$('back').addEventListener('click', () => { if (view === 'write') commit(true); dead = true; host.close(); });
addEventListener('pagehide', () => { if (doc && !dead && view === 'write') commit(true); });
addEventListener('resize', () => { if (doc && view === 'write') marks(); });
document.execCommand('defaultParagraphSeparator', false, 'p');
if (host) open(host.id); else $('alone').hidden = false;
}
