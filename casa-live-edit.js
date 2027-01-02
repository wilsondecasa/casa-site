/* Project CASA — 관리자 "페이지 편집 (전체 화면)" (2026-12-20)
 *
 * The real site is opened inside an iframe (index.html?casaEdit=1#home) and
 * edited in place, like the GADELO shop editor but data-driven:
 *   - text that comes from SITE_DATA (hero, mission, roadmap…) is matched to
 *     its field and edited in the current language — the change goes back
 *     into that field, so "홈 · 소개 문구" and this editor stay in sync;
 *   - photos that come from SITE_DATA are swapped by upload;
 *   - any element can be hidden (SITE_DATA.hiddenEls) and shown again;
 *   - sections (home/about) move up/down, hide, and new ones are added with
 *     the ＋ button between sections (they become "자유 편집" blocks);
 *   - text in 자유 편집 blocks is edited in place too; "편집기" opens the
 *     drag-and-drop editor (casa-builder.js) for deeper changes.
 * Nothing is saved until "저장하고 사이트에 반영"; then the whole draft goes to
 * Firestore through window.__casaCommitDraft (index.html).
 */
(function () {
  'use strict';

  var SKIP_KEYS = { homeBlocks: 1, aboutBlocks: 1, homeOrder: 1, aboutOrder: 1, theme: 1, hiddenEls: 1, posts: 1, donationLog: 1, categories: 1, contactEmail: 1, snsLinks: 1, paymentMethods: 1 };
  var LANGS = ['ko', 'en', 'es'];
  var PAGES = [['home', '홈'], ['about', '소개'], ['faith', '신앙고백'], ['donate', '후원'], ['contact', '문의'], ['blog', '블로그']];
  var TEXT_TAGS = /^(H1|H2|H3|H4|H5|H6|P|LI|SPAN|A|STRONG|EM|B|SMALL|BLOCKQUOTE|DT|DD|LABEL|FIGCAPTION|TD|TH|BUTTON)$/;

  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function getAt(obj, path) { return path.reduce(function (o, k) { return o == null ? o : o[k]; }, obj); }
  function setAt(obj, path, v) { var o = obj; for (var i = 0; i < path.length - 1; i++) o = o[path[i]]; o[path[path.length - 1]] = v; }
  function norm(s) {
    return String(s || '').replace(/<br\s*\/?>/gi, '<br>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/\s*<br>\s*/g, '<br>').trim();
  }
  function htmlToValue(html) {
    return String(html || '')
      .replace(/<div><br\s*\/?><\/div>/gi, '\n').replace(/<\/div>\s*<div[^>]*>/gi, '\n').replace(/<\/?div[^>]*>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n').replace(/&nbsp;/g, ' ').replace(/\s+$/, '');
  }


  var CSS = [
    '.le-ov{position:fixed;inset:0;z-index:6500;background:#e9e6df;display:flex;flex-direction:column;font-family:"Noto Sans KR",sans-serif;color:#1d1d1b;}',
    '.le-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;background:#fff;border-bottom:1px solid #e3e0d8;}',
    '.le-top b{font-size:15px;margin-right:4px;}',
    '.le-top select{padding:7px 9px;border:1px solid #d9d5cb;border-radius:8px;font:inherit;font-size:13px;}',
    '.le-seg{display:inline-flex;}.le-seg button{border:1px solid #d9d5cb;background:#fff;padding:7px 11px;font:inherit;font-size:12.5px;cursor:pointer;margin-left:-1px;}',
    '.le-seg button:first-child{border-radius:8px 0 0 8px;}.le-seg button:last-child{border-radius:0 8px 8px 0;}.le-seg button.on{background:#1d1d1b;color:#fff;border-color:#1d1d1b;}',
    '.le-hidden-chip{background:#fde8e8;color:#b42318;border-radius:999px;padding:6px 11px;font-size:12px;cursor:pointer;}',
    '.le-sp{flex:1;}.le-status{font-size:12px;color:#b45309;}',
    '.le-btn{padding:8px 13px;border:1px solid #d9d5cb;border-radius:8px;background:#fff;font:inherit;font-size:13px;cursor:pointer;}',
    '.le-primary{background:#0B4121;color:#fff;border-color:#0B4121;font-weight:600;}.le-primary:disabled{opacity:.6;}',
    '.le-hint{padding:8px 14px;background:#fffbe9;border-bottom:1px solid #eee3bd;font-size:12.5px;color:#5c5545;}',
    '.le-stage{flex:1;min-height:0;display:flex;justify-content:center;overflow:hidden;padding:0;}',
    '.le-frame{border:0;background:#fff;width:100%;height:100%;box-shadow:0 0 0 1px #d9d5cb;transition:width .2s;}',
    '.le-bar{position:fixed;z-index:6600;display:flex;align-items:center;gap:6px;background:#1d1d1b;color:#fff;border-radius:9px;padding:5px 6px;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,.25);}',
    '.le-bar button{border:0;border-radius:6px;padding:5px 9px;background:#fff;color:#1d1d1b;font:inherit;font-size:12px;cursor:pointer;}',
    '.le-bar-lang{background:#1f6feb;border-radius:6px;padding:5px 8px;}.le-bar-where{opacity:.6;font-size:11px;padding:0 4px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.le-sectools{white-space:nowrap;flex-wrap:nowrap;position:fixed;z-index:6550;transform:translateX(-100%);display:flex;gap:4px;align-items:center;background:#0B4121;color:#fff;border-radius:9px;padding:4px 5px 4px 10px;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.25);}',
    '.le-sectools button{border:0;border-radius:6px;padding:4px 8px;background:#fff;color:#0B4121;font:inherit;font-size:12px;cursor:pointer;}',
    '.le-plus{position:fixed;z-index:6550;transform:translateX(-50%);border:0;border-radius:999px;background:#1f6feb;color:#fff;padding:6px 14px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);}',
    '.le-menu{position:fixed;z-index:6600;transform:translate(-50%,34px);width:420px;max-height:60vh;overflow:auto;background:#fff;border:1px solid #e3e0d8;border-radius:14px;box-shadow:0 16px 40px rgba(0,0,0,.25);padding:10px 12px 14px;}',
    '.le-menu-h{display:flex;justify-content:space-between;font-weight:700;font-size:13px;}.le-menu-h button{border:0;background:none;cursor:pointer;font-size:15px;}',
    '.le-menu-c{font-size:11.5px;color:#7a7564;margin:10px 0 6px;}.le-menu-g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}',
    '.le-menu-g button{padding:10px 6px;border:1px solid #e3e0d8;border-radius:8px;background:#fff;font:inherit;font-size:12px;cursor:pointer;}.le-menu-g button:hover{border-color:#1d1d1b;}',
    '.le-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1d1d1b;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:6700;}'
  ].join('\n');
  function ensureCss() { if (document.getElementById('le-css')) return; var st = document.createElement('style'); st.id = 'le-css'; st.textContent = CSS; document.head.appendChild(st); }

  var S = null; // session state

  function open(opts) {
    // opts: { data (current SITE_DATA), commit(draft) → Promise<bool>, upload(file) → Promise<url>, openBuilder(block, done) }
    if (S) return;
    ensureCss();
    S = { opts: opts, draft: clone(opts.data), lang: 'ko', page: 'home', dirty: false, map: [], frame: null };
    if (!S.draft.hiddenEls) S.draft.hiddenEls = [];
    buildUI();
  }

  // ------------------------------------------------------------------ UI
  function buildUI() {
    var ov = h('div', 'le-ov');
    ov.innerHTML =
      '<div class="le-top">' +
        '<b>페이지 편집</b>' +
        '<select class="le-page">' + PAGES.map(function (p) { return '<option value="' + p[0] + '">' + p[1] + '</option>'; }).join('') + '</select>' +
        '<span class="le-seg le-lang">' + LANGS.map(function (l, i) { return '<button type="button" data-lang="' + l + '"' + (i ? '' : ' class="on"') + '>' + { ko: '한국어', en: 'EN', es: 'ES' }[l] + '</button>'; }).join('') + '</span>' +
        '<span class="le-seg le-dev"><button type="button" data-w="" class="on">PC</button><button type="button" data-w="820">태블릿</button><button type="button" data-w="390">모바일</button></span>' +
        '<span class="le-hidden-chip" hidden></span>' +
        '<span class="le-sp"></span>' +
        '<span class="le-status"></span>' +
        '<button type="button" class="le-btn" data-act="close">닫기</button>' +
        '<button type="button" class="le-btn le-primary" data-act="save">저장하고 사이트에 반영</button>' +
      '</div>' +
      '<div class="le-hint">글자를 <b>클릭</b>하면 바로 고쳐요(지금 고르는 언어만 바뀌어요). 사진을 클릭하면 바꿀 수 있어요. 섹션에 마우스를 올리면 오른쪽 위에 <b>↑ ↓ 숨기기</b>, 아래에 <b>＋ 섹션 추가</b>가 나와요.</div>' +
      '<div class="le-stage"><iframe class="le-frame" title="편집 중인 사이트"></iframe></div>' +
      '<div class="le-bar" hidden></div>' +
      '<div class="le-menu" hidden></div>' +
      '<input type="file" accept="image/*" class="le-file" hidden>';
    document.body.appendChild(ov);
    document.documentElement.style.overflow = 'hidden';
    S.ov = ov;
    S.frame = ov.querySelector('.le-frame');
    var q = function (s) { return ov.querySelector(s); };
    q('.le-page').onchange = function (e) { goPage(e.target.value); };
    ov.querySelectorAll('.le-lang button').forEach(function (b) {
      b.onclick = function () { ov.querySelectorAll('.le-lang button').forEach(function (x) { x.classList.toggle('on', x === b); }); setLang(b.dataset.lang); };
    });
    ov.querySelectorAll('.le-dev button').forEach(function (b) {
      b.onclick = function () { ov.querySelectorAll('.le-dev button').forEach(function (x) { x.classList.toggle('on', x === b); }); S.frame.style.width = b.dataset.w ? b.dataset.w + 'px' : '100%'; };
    });
    q('[data-act=close]').onclick = function () { if (!S.dirty || confirm('저장하지 않은 수정이 있어요. 닫을까요?')) close(); };
    q('[data-act=save]').onclick = save;
    q('.le-hidden-chip').onclick = function () {
      if (!confirm('숨긴 요소 ' + S.draft.hiddenEls.length + '개를 모두 다시 보이게 할까요?')) return;
      S.draft.hiddenEls = []; markDirty(); rerender();
    };
    S.frame.src = 'index.html?casaEdit=1#' + S.page;
    S.frame.addEventListener('load', waitReady);
    updateStatus();
  }
  function close() {
    if (!S) return;
    S.ov.remove();
    document.documentElement.style.overflow = '';
    var done = S.opts.onClose; S = null;
    if (done) done();
  }
  function markDirty() { S.dirty = true; updateStatus(); }
  function updateStatus() {
    var st = S.ov.querySelector('.le-status');
    st.textContent = S.dirty ? '● 저장 안 한 수정 있음' : '';
    var chip = S.ov.querySelector('.le-hidden-chip');
    var n = (S.draft.hiddenEls || []).length;
    chip.hidden = !n;
    chip.textContent = '숨긴 요소 ' + n + '개 · 모두 보이기';
  }
  function toast(msg) {
    var t = h('div', 'le-toast', esc(msg)); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  // ------------------------------------------------------------------ frame
  function fw() { return S && S.frame.contentWindow; }
  function fd() { return S && S.frame.contentDocument; }
  function waitReady() {
    var tries = 0;
    (function poll() {
      var w = fw();
      if (w && w.__casaSetDraft && !w.document.getElementById('casa-loading-overlay')) {
        w.__casaSetDraft(S.draft);
        setLang(S.lang, true);
        setTimeout(bindFrame, 60);
      } else if (tries++ < 100) setTimeout(poll, 150);
      else toast('사이트를 불러오지 못했어요. 닫고 다시 열어 주세요.');
    })();
  }
  function rerender() {
    var w = fw(); if (!w || !w.__casaSetDraft) return;
    var y = w.scrollY;
    w.__casaSetDraft(S.draft);
    setTimeout(function () { w.scrollTo(0, y); bindFrame(); }, 40);
  }
  function setLang(lang, silent) {
    S.lang = lang;
    var d = fd(); if (!d) return;
    var b = d.querySelector('#lang-switch [data-lang-btn="' + lang + '"]');
    if (b) b.click();
    if (!silent) setTimeout(bindFrame, 60);
  }
  function goPage(p) {
    S.page = p;
    var w = fw(); if (w) w.location.hash = '#' + p;
    setTimeout(bindFrame, 120);
  }

  // ------------------------------------------------------------------ binding
  function collect() {
    var out = [];
    (function walk(o, path) {
      if (o == null) return;
      if (typeof o === 'string') { out.push({ path: path, value: o, plain: true }); return; }
      if (typeof o !== 'object') return;
      if (!Array.isArray(o) && typeof o.ko === 'string' && LANGS.every(function (l) { return l in o; })) {
        out.push({ path: path.concat(S.lang), value: o[S.lang] || '' });
        return;
      }
      Object.keys(o).forEach(function (k) { if (path.length === 0 && SKIP_KEYS[k]) return; walk(o[k], path.concat(k)); });
    })(S.draft, []);
    return out;
  }
  function pageEl() { return fd().getElementById('page-' + S.page); }
  function blockOf(el) { var c = el.closest('[data-sec-custom]'); return c ? c.getAttribute('data-sec-id') : null; }
  function findBlock(id) {
    var arr = (S.draft.homeBlocks || []).concat(S.draft.aboutBlocks || []);
    return arr.find(function (b) { return b.id === id; });
  }
  function isLeafText(el) {
    if (!TEXT_TAGS.test(el.tagName) && el.tagName !== 'DIV') return false;
    for (var i = 0; i < el.children.length; i++) {
      if (!/^(BR|SPAN|STRONG|EM|B|I|SMALL|SUP|SUB|A|MARK|U)$/.test(el.children[i].tagName)) return false;
    }
    return el.textContent.trim().length > 0;
  }
  function bindFrame() {
    var d = fd(); if (!d || !S) return;
    d.documentElement.classList.add('casa-editing');
    if (!d.__le) { d.__le = true; installFrameUI(d); }
    // clear old marks
    d.querySelectorAll('[data-le]').forEach(function (e) { e.removeAttribute('data-le'); e.removeAttribute('data-le-path'); });
    var root = pageEl(); if (!root) return;
    var strings = collect();
    var byNorm = {};
    strings.forEach(function (s) {
      if (s.plain) return;
      var n = norm(String(s.value).replace(/\r\n|\r|\n/g, '<br>'));
      if (n.length > 1 && !byNorm[n]) byNorm[n] = s.path;
    });
    var plainByVal = {};
    strings.forEach(function (s) { if (s.plain && s.value && s.value.length > 4 && !plainByVal[s.value]) plainByVal[s.value] = s.path; });
    var scope = [root, d.querySelector('footer')].filter(Boolean);
    scope.forEach(function (r) {
      r.querySelectorAll('*').forEach(function (el) {
        if (el.closest('[data-le]')) return;
        if (blockOf(el)) {
          if (isLeafText(el) && !el.closest('.gb-marquee-track [aria-hidden]')) { el.setAttribute('data-le', 'blocktext'); }
          else if (el.tagName === 'IMG') el.setAttribute('data-le', 'blockimg');
          return;
        }
        if (el.tagName === 'IMG') {
          var src = el.getAttribute('src');
          if (src && plainByVal[src]) { el.setAttribute('data-le', 'img'); el.setAttribute('data-le-path', JSON.stringify(plainByVal[src])); }
          return;
        }
        if (!isLeafText(el)) return;
        var p = byNorm[norm(el.innerHTML)];
        if (p) { el.setAttribute('data-le', 'text'); el.setAttribute('data-le-path', JSON.stringify(p)); }
      });
    });
  }

  // ------------------------------------------------------------------ in-frame interaction
  var current = null; // element being edited
  function installFrameUI(d) {
    var w = d.defaultView;
    var st = d.createElement('style');
    st.textContent = [
      'html.casa-editing [data-le]{cursor:text;}',
      'html.casa-editing [data-le="img"],html.casa-editing [data-le="blockimg"]{cursor:pointer;}',
      'html.casa-editing [data-le]:hover{outline:2px solid rgba(31,111,235,.55);outline-offset:2px;}',
      'html.casa-editing [data-le][contenteditable]{outline:2px solid #1f6feb !important;outline-offset:3px;background:rgba(31,111,235,.05);}',
      'html.casa-editing .page > [data-sec-id]:hover{box-shadow:inset 0 0 0 2px rgba(10,118,78,.45);}',
      'html.casa-editing a[href]{cursor:text;}'
    ].join('\n');
    d.head.appendChild(st);
    // links inside the editor don't navigate (hash links still switch pages via the top bar)
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && !e.target.closest('[contenteditable]')) e.preventDefault();
      var t = e.target.closest && e.target.closest('[data-le]');
      var hiddenEl = e.target.closest && hiddenMatch(e.target);
      if (hiddenEl) { e.preventDefault(); offerUnhide(hiddenEl); return; }
      if (!t) { stopEditing(); hideBar(); return; }
      e.preventDefault();
      var kind = t.getAttribute('data-le');
      if (kind === 'img' || kind === 'blockimg') { stopEditing(); showBar(t, 'img'); return; }
      startEditing(t);
    }, true);
    d.addEventListener('mouseover', function (e) { var sec = e.target.closest && e.target.closest('.page.active > [data-sec-id]'); if (sec) showSecTools(sec); }, true);
    w.addEventListener('scroll', function () { positionBar(); hideSecTools(); }, { passive: true });
    d.addEventListener('keydown', function (e) {
      if (!current) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); d.execCommand('insertLineBreak'); }
      if (e.key === 'Escape') { stopEditing(); hideBar(); }
    });
  }
  function startEditing(el) {
    if (current === el) return;
    stopEditing();
    current = el;
    el.setAttribute('contenteditable', 'true');
    el.focus();
    showBar(el, 'text');
    el.addEventListener('input', onInput);
  }
  function onInput() { if (current) commitText(current); }
  function stopEditing() {
    if (!current) return;
    var el = current; current = null;
    commitText(el);
    el.removeEventListener('input', onInput);
    el.removeAttribute('contenteditable');
  }
  function commitText(el) {
    var kind = el.getAttribute('data-le');
    if (kind === 'text') {
      var path = JSON.parse(el.getAttribute('data-le-path'));
      var v = htmlToValue(el.innerHTML);
      if (getAt(S.draft, path) !== v) { setAt(S.draft, path, v); markDirty(); }
    } else if (kind === 'blocktext') {
      saveBlockFromDom(blockOf(el));
    }
  }
  // 자유 편집 block: read its current DOM back into html[lang|all]
  function saveBlockFromDom(id) {
    var b = findBlock(id); if (!b) return;
    var wrap = fd().querySelector('[data-sec-custom][data-sec-id="' + id + '"]'); if (!wrap) return;
    var c = wrap.cloneNode(true);
    c.querySelectorAll('style').forEach(function (s) { s.remove(); });
    c.querySelectorAll('video.gb-bgvideo').forEach(function (v) { v.remove(); });
    c.querySelectorAll('.gb-marquee-track').forEach(function (t) { t.querySelectorAll(':scope > [aria-hidden]').forEach(function (x) { x.remove(); }); t.removeAttribute('data-gb-cloned'); });
    c.querySelectorAll('[contenteditable],[data-le],[data-le-path],.gb-in').forEach(function (x) {
      x.removeAttribute('contenteditable'); x.removeAttribute('data-le'); x.removeAttribute('data-le-path'); x.classList.remove('gb-in');
      if (!x.getAttribute('class')) x.removeAttribute('class');
    });
    var html = c.innerHTML.trim();
    var key = (b.html && b.html[S.lang]) ? S.lang : 'all';
    b.html = b.html || { all: '', ko: '', en: '', es: '' };
    if (b.html[key] !== html) { b.html[key] = html; markDirty(); }
  }

  // ------------------------------------------------------------------ floating bar (parent doc)
  var barFor = null;
  function showBar(el, kind) {
    var bar = S.ov.querySelector('.le-bar');
    barFor = el;
    var where = blockOf(el) ? '자유 편집 섹션' : (el.getAttribute('data-le-path') ? '홈·소개 문구와 연결된 글' : '');
    bar.innerHTML =
      (kind === 'img' ? '<button type="button" data-b="photo">📷 사진 바꾸기</button>' : '<span class="le-bar-lang">' + { ko: '한국어', en: 'English', es: 'Español' }[S.lang] + '</span>') +
      '<button type="button" data-b="hide" title="이 요소를 사이트에서 숨겨요 (지우지 않아요)">🙈 숨기기</button>' +
      (where ? '<span class="le-bar-where">' + esc(where) + '</span>' : '');
    bar.hidden = false;
    positionBar();
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.b === 'photo') pickPhoto(el);
      if (b.dataset.b === 'hide') { stopEditing(); hideEl(el); }
    };
  }
  function hideBar() { var bar = S && S.ov.querySelector('.le-bar'); if (bar) bar.hidden = true; barFor = null; }
  function positionBar() {
    if (!barFor || !S) return;
    var bar = S.ov.querySelector('.le-bar');
    var fr = S.frame.getBoundingClientRect(), r = barFor.getBoundingClientRect();
    bar.style.left = Math.max(8, fr.left + r.left) + 'px';
    bar.style.top = Math.max(fr.top + 4, fr.top + r.top - 42) + 'px';
  }
  function pickPhoto(el) {
    var inp = S.ov.querySelector('.le-file');
    inp.value = '';
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      toast('사진 올리는 중…');
      S.opts.upload(f).then(function (url) {
        el.setAttribute('src', url);
        if (el.getAttribute('data-le') === 'img') { setAt(S.draft, JSON.parse(el.getAttribute('data-le-path')), url); markDirty(); rerender(); }
        else { saveBlockFromDom(blockOf(el)); }
        toast('사진을 바꿨어요');
      }).catch(function (e) { alert('사진을 올리지 못했어요.\n(' + ((e && (e.code || e.message)) || '오류') + ')'); });
    };
    inp.click();
  }

  // ------------------------------------------------------------------ hide / unhide elements
  function selectorFor(el) {
    var d = fd(); var parts = [];
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.hasAttribute('data-sec-id') && cur.parentNode && cur.parentNode.classList && cur.parentNode.classList.contains('page')) {
        parts.unshift('[data-sec-id="' + cur.getAttribute('data-sec-id') + '"]'); break;
      }
      if (cur.classList && cur.classList.contains('page') && cur.id) { parts.unshift('#' + cur.id); break; }
      if (cur.tagName === 'FOOTER') { parts.unshift('footer'); break; }
      var i = 1, sib = cur;
      while ((sib = sib.previousElementSibling)) if (sib.tagName === cur.tagName) i++;
      parts.unshift(cur.tagName.toLowerCase() + ':nth-of-type(' + i + ')');
      cur = cur.parentNode;
    }
    var sel = parts.join(' > ');
    try { return d.querySelector(sel) === el ? sel : null; } catch (e) { return null; }
  }
  function hideEl(el) {
    var bid = blockOf(el);
    if (bid) {
      if (!confirm('자유 편집 섹션 안의 요소는 지워져요. 지울까요?')) return;
      el.remove(); saveBlockFromDom(bid); hideBar(); return;
    }
    var sel = selectorFor(el);
    if (!sel) { toast('이 요소는 숨길 수 없어요'); return; }
    if (S.draft.hiddenEls.indexOf(sel) < 0) S.draft.hiddenEls.push(sel);
    markDirty(); hideBar(); rerender();
    toast('숨겼어요. 흐리게 보이는 걸 클릭하면 다시 보이게 할 수 있어요.');
  }
  function hiddenMatch(t) {
    var d = fd();
    for (var i = 0; i < S.draft.hiddenEls.length; i++) {
      try { var m = d.querySelector(S.draft.hiddenEls[i]); if (m && (m === t || m.contains(t))) return { el: m, sel: S.draft.hiddenEls[i] }; } catch (e) {}
    }
    return null;
  }
  function offerUnhide(hm) {
    if (!confirm('숨긴 요소예요. 다시 보이게 할까요?')) return;
    S.draft.hiddenEls = S.draft.hiddenEls.filter(function (s) { return s !== hm.sel; });
    markDirty(); rerender();
  }

  // ------------------------------------------------------------------ section tools
  var secTools = null, secFor = null;
  function orderFor(page) { return page === 'home' ? S.draft.homeOrder : page === 'about' ? S.draft.aboutOrder : null; }
  function blocksFor(page) { return page === 'home' ? S.draft.homeBlocks : S.draft.aboutBlocks; }
  function showSecTools(sec) {
    if (secFor === sec) return;
    secFor = sec;
    var ord = orderFor(S.page);
    if (!ord) return;
    if (!secTools) {
      secTools = h('div', 'le-sectools');
      S.ov.appendChild(secTools);
      secTools.addEventListener('click', onSecTool);
      var plus = h('button', 'le-plus', '＋ 여기에 섹션 추가'); plus.type = 'button';
      S.ov.appendChild(plus); S.plus = plus;
      plus.addEventListener('click', openAddMenu);
    }
    var id = sec.getAttribute('data-sec-id');
    var custom = sec.hasAttribute('data-sec-custom');
    secTools.innerHTML = '<span>' + esc(custom ? ((findBlock(id) || {}).name || '자유 편집 섹션') : sectionLabel(id)) + '</span>' +
      '<button type="button" data-s="up" title="위로">↑</button><button type="button" data-s="down" title="아래로">↓</button>' +
      '<button type="button" data-s="hide">숨기기</button>' +
      (custom ? '<button type="button" data-s="builder">끌어서 편집기</button><button type="button" data-s="del">삭제</button>' : '');
    var fr = S.frame.getBoundingClientRect(), r = sec.getBoundingClientRect();
    secTools.style.left = (fr.left + Math.min(r.right, fr.width) - 8) + 'px';
    secTools.style.top = Math.max(fr.top + 6, fr.top + r.top + 6) + 'px';
    secTools.hidden = false;
    S.plus.style.left = (fr.left + r.left + r.width / 2) + 'px';
    S.plus.style.top = (fr.top + r.bottom - 15) + 'px';
    S.plus.hidden = r.bottom > fr.height + 10 || r.bottom < 0;
  }
  function hideSecTools() { if (secTools) secTools.hidden = true; if (S && S.plus) S.plus.hidden = true; secFor = null; }
  var LABELS = { hero: '히어로 배너', 'mission-journey': '사역 여정과 계획', scholarship: '겨자씨 장학금', partner: '동역 요청 배너', 'news-preview': '블로그 미리보기',
    'mission-vision': '비전과 미션', 'journey-about': '준비 여정', 'faith-summary': '신앙고백 요약', roadmap: '로드맵' };
  function sectionLabel(id) { return LABELS[id] || id; }
  function onSecTool(e) {
    var b = e.target.closest('button'); if (!b || !secFor) return;
    var id = secFor.getAttribute('data-sec-id');
    var ord = orderFor(S.page); if (!ord) return;
    var idx = ord.findIndex(function (x) { return x.id === id; });
    var act = b.dataset.s;
    if (act === 'up' || act === 'down') {
      // skip hidden neighbours so the move is visible
      var j = idx;
      do { j += act === 'up' ? -1 : 1; } while (j >= 0 && j < ord.length && ord[j].visible === false);
      if (j < 0 || j >= ord.length) return;
      var tmp = ord[idx]; ord.splice(idx, 1); ord.splice(j, 0, tmp);
    } else if (act === 'hide') {
      if (!confirm('"' + sectionLabel(id) + '" 섹션을 숨길까요? (섹션 관리 탭에서 다시 보이게 할 수 있어요)')) return;
      ord[idx].visible = false;
    } else if (act === 'del') {
      if (!confirm('이 섹션을 완전히 지울까요?')) return;
      ord.splice(idx, 1);
      var arr = blocksFor(S.page); var bi = arr.findIndex(function (x) { return x.id === id; }); if (bi > -1) arr.splice(bi, 1);
    } else if (act === 'builder') {
      var blk = findBlock(id); if (!blk) return;
      S.opts.openBuilder(blk, function () { markDirty(); rerender(); });
      return;
    }
    markDirty(); hideSecTools(); rerender();
  }
  function openAddMenu() {
    if (!secFor) return;
    var after = secFor.getAttribute('data-sec-id');
    var menu = S.ov.querySelector('.le-menu');
    var list = (window.CasaBuilder && window.CasaBuilder.blockList) ? window.CasaBuilder.blockList() : [];
    var groups = {};
    list.forEach(function (b) { if (b.category === '기본' || b.category === '레이아웃') return; (groups[b.category] = groups[b.category] || []).push(b); });
    menu.innerHTML = '<div class="le-menu-h">이 섹션 아래에 넣기<button type="button" data-x>✕</button></div>' +
      Object.keys(groups).map(function (c) {
        return '<div class="le-menu-c">' + esc(c) + '</div><div class="le-menu-g">' + groups[c].map(function (b) { return '<button type="button" data-id="' + b.id + '">' + esc(b.label) + '</button>'; }).join('') + '</div>';
      }).join('');
    menu.style.left = S.plus.style.left; menu.style.top = S.plus.style.top;
    menu.hidden = false;
    menu.onclick = function (e) {
      if (e.target.hasAttribute('data-x')) { menu.hidden = true; return; }
      var id = e.target.getAttribute('data-id'); if (!id) return;
      var blk = list.find(function (x) { return x.id === id; });
      var ord = orderFor(S.page);
      var nb = { id: 'blk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), type: 'builder', name: blk.label, html: { all: blk.content, ko: '', en: '', es: '' }, css: '' };
      blocksFor(S.page).push(nb);
      var at = ord.findIndex(function (x) { return x.id === after; });
      ord.splice(at + 1, 0, { id: nb.id, visible: true });
      menu.hidden = true; markDirty(); hideSecTools(); rerender();
      setTimeout(function () { var el = fd().querySelector('[data-sec-id="' + nb.id + '"]'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 200);
    };
  }

  // ------------------------------------------------------------------ save
  function save() {
    stopEditing();
    if (!S.dirty) { toast('바뀐 내용이 없어요'); return; }
    var btn = S.ov.querySelector('[data-act=save]');
    btn.disabled = true; btn.textContent = '저장 중…';
    Promise.resolve(S.opts.commit(clone(S.draft))).then(function (ok) {
      btn.disabled = false; btn.textContent = '저장하고 사이트에 반영';
      if (ok === false) { alert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; }
      S.dirty = false; updateStatus();
      toast('저장했어요! 사이트에 바로 반영돼요.');
    });
  }

  window.CasaLiveEdit = { open: open, _state: function () { return S; } };
})();
