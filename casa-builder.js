/* Project CASA — 관리자 "자유 편집" 빌더 + 디자인·테마 패널 (2026-12-20)
 *
 * The same drag-and-drop editor as the GADELO shop admin (GrapesJS, open
 * source), wired into CASA's own admin (#admin → 섹션 관리 / 디자인 · 테마).
 * Only loaded when the admin opens it — the public site never downloads it.
 *
 *  - A "자유 편집" section is one entry in SITE_DATA.homeBlocks / aboutBlocks:
 *      { id, type: 'builder', name, html: { all, ko, en, es }, css }
 *    html.all is shown in every language unless that language has its own.
 *    It is saved to Firestore (casa/site) through the admin's persist(), like
 *    every other section; photos go to Firebase Storage.
 *  - Effects (나타나기·호버·배경 연출·흐르는 띠) are data-gb-* attributes —
 *    gb-fx.css / gb-fx.js on the public page make them work.
 *  - The site theme is SITE_DATA.theme; index.html turns it into CSS
 *    (window.__casaThemeCss) on every render.
 *
 * Add a preset: THEME_PRESETS. Add an effect option: FX_GROUPS here + a rule
 * in gb-fx.css.
 */
(function () {
  'use strict';

  var GJS = 'https://cdn.jsdelivr.net/npm/grapesjs@0.22.16/dist/';
  var ORIGIN = location.origin + location.pathname.replace(/[^/]*$/, '');
  var FONTS_URL = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500;600;700&family=Noto+Sans+KR:wght@400;500;600;700&display=swap';

  // ------------------------------------------------------------------ theme
  var THEME_FONTS = {
    'Noto Serif KR': "'Noto Serif KR',serif",
    'Noto Sans KR': "'Noto Sans KR',sans-serif",
    'Gowun Batang': "'Gowun Batang',serif",
    'Gowun Dodum': "'Gowun Dodum',sans-serif",
    'Nanum Myeongjo': "'Nanum Myeongjo',serif",
    'Black Han Sans': "'Black Han Sans',sans-serif",
    'Playfair Display': "'Playfair Display','Noto Serif KR',serif"
  };
  var THEME_COLORS = [
    ['bg', '페이지 배경'], ['bg-alt', '구분 섹션 배경'], ['surface', '카드 배경'], ['heading', '제목 글자'],
    ['text', '본문 글자'], ['border', '선'], ['red', '주 색 (버튼)'], ['red-deep', '주 색 진하게'],
    ['green', '보조 색'], ['green-deep', '보조 색 진하게']
  ];
  var BASE = {
    'bg': '#FFFFFF', 'bg-alt': '#EEEEEE', 'surface': '#FFFFFF', 'heading': '#121212', 'text': '#737373',
    'text-muted': '#737373', 'text-soft': '#8a8a8a', 'border': '#E2E2E2', 'red': '#8C2300', 'red-deep': '#6E1B00',
    'red-tint': '#F4E4DC', 'green': '#0A764E', 'green-deep': '#0B4121', 'green-tint': '#E4EEE8',
    'blue': '#2B5B7A', 'blue-deep': '#1E4259', 'blue-tint': '#EBF1F5'
  };
  var THEME_PRESETS = [
    { id: '', name: 'CASA 기본', desc: '지금 사이트 그대로', vars: BASE },
    { id: 'warm', name: '따뜻한 흙빛', desc: '크림 바탕, 부드러운 명조', head: 'Gowun Batang', body: 'Gowun Dodum', radius: 8,
      vars: { 'bg': '#FBF7F1', 'bg-alt': '#F2EBE0', 'surface': '#FFFDF9', 'heading': '#2E2118', 'text': '#6B5B4E', 'text-muted': '#7D6D60',
        'text-soft': '#9A8A7D', 'border': '#E6DCCD', 'red': '#9A3A12', 'red-deep': '#7A2C0C', 'red-tint': '#F3E2D6', 'green': '#4E6B3A',
        'green-deep': '#34492A', 'green-tint': '#E6ECDD', 'blue': '#4A6A7E', 'blue-deep': '#344E5E', 'blue-tint': '#E9EEF1' } },
    { id: 'minimal', name: '미니멀 모노', desc: '흑백, 깔끔한 고딕', head: 'Noto Sans KR', body: 'Noto Sans KR', radius: 2,
      vars: { 'bg': '#FFFFFF', 'bg-alt': '#F5F5F5', 'surface': '#FFFFFF', 'heading': '#111111', 'text': '#555555', 'text-muted': '#666666',
        'text-soft': '#888888', 'border': '#E5E5E5', 'red': '#111111', 'red-deep': '#000000', 'red-tint': '#EFEFEF', 'green': '#111111',
        'green-deep': '#000000', 'green-tint': '#F0F0F0', 'blue': '#333333', 'blue-deep': '#111111', 'blue-tint': '#F2F2F2' } },
    { id: 'forest', name: '숲과 땅', desc: '초록이 주인공', head: 'Noto Serif KR', body: 'Noto Sans KR', radius: 10,
      vars: { 'bg': '#F7F9F6', 'bg-alt': '#E9F0E8', 'surface': '#FFFFFF', 'heading': '#13261B', 'text': '#56645B', 'text-muted': '#5E6C63',
        'text-soft': '#7C8A81', 'border': '#D9E3D7', 'red': '#0A764E', 'red-deep': '#0B4121', 'red-tint': '#E4EEE8', 'green': '#8C5A1E',
        'green-deep': '#6B4314', 'green-tint': '#F1E7D9', 'blue': '#2B5B7A', 'blue-deep': '#1E4259', 'blue-tint': '#EBF1F5' } },
    { id: 'night', name: '깊은 밤', desc: '어두운 바탕 + 주황 포인트', head: 'Noto Serif KR', body: 'Noto Sans KR', radius: 4, dark: true,
      vars: { 'bg': '#121413', 'bg-alt': '#1A1D1B', 'surface': '#1B1E1C', 'heading': '#F2EFE8', 'text': '#B9B4AA', 'text-muted': '#A9A498',
        'text-soft': '#8F8A80', 'border': '#2C302D', 'red': '#D9693A', 'red-deep': '#B8542A', 'red-tint': '#2A1D16', 'green': '#4FB386',
        'green-deep': '#3A8F69', 'green-tint': '#16261F', 'blue': '#6FA3C4', 'blue-deep': '#4E86A8', 'blue-tint': '#16212A' } }
  ];

  // ------------------------------------------------------------------ effects
  var FX_GROUPS = [
    { title: '나타나기 (스크롤하면)', items: [
      { attr: 'data-gb-anim', label: '효과', opts: [['', '없음'], ['fade', '서서히'], ['slide-up', '아래에서 올라오기'], ['slide-left', '왼쪽에서'], ['slide-right', '오른쪽에서'], ['zoom', '작았다가 커지기'], ['blur', '흐릿했다가 선명하게']] },
      { attr: 'data-gb-dur', label: '속도', opts: [['', '보통'], ['fast', '빠르게'], ['slow', '느리게']] },
      { attr: 'data-gb-delay', label: '시작 지연', opts: [['', '바로'], ['200', '0.2초'], ['400', '0.4초'], ['600', '0.6초'], ['800', '0.8초']] }
    ] },
    { title: '마우스 올렸을 때', items: [
      { attr: 'data-gb-hover', label: '효과', opts: [['', '없음'], ['zoom', '사진 살짝 확대'], ['lift', '카드 떠오르기'], ['color', '색 바뀌기 (버튼)'], ['bright', '밝아지기']] }
    ] },
    { title: '배경 연출 (섹션에 추천)', items: [
      { attr: 'data-gb-ov', label: '덮는 색 진하기', opts: [['', '없음'], ['20', '20%'], ['40', '40%'], ['60', '60%'], ['80', '80%']] },
      { attr: 'data-gb-ovc', label: '덮는 색', opts: [['', '검정'], ['brand', '보조 색 (초록)'], ['accent', '주 색 (붉은 흙)'], ['white', '흰색']] },
      { attr: 'data-gb-grad', label: '그라데이션', opts: [['', '없음'], ['bottom', '아래로 어둡게'], ['top', '위로 어둡게'], ['side', '왼쪽 어둡게'], ['brand', '브랜드 색']] },
      { attr: 'data-gb-blur', label: '배경 흐림', opts: [['', '없음'], ['soft', '약하게'], ['strong', '강하게']] },
      { attr: 'data-gb-parallax', label: '배경 사진 고정', opts: [['', '끔'], ['1', '켬']] },
      { attr: 'data-gb-video', label: '배경 영상 주소 (mp4)', text: true, placeholder: 'https://…/video.mp4' }
    ] },
    { title: '흐르는 띠', onlyClass: 'gb-marquee', items: [
      { attr: 'data-gb-marquee', label: '속도', opts: [['normal', '보통'], ['slow', '느리게'], ['fast', '빠르게']] },
      { attr: 'data-gb-dir', label: '방향', opts: [['', '왼쪽으로'], ['rev', '오른쪽으로']] }
    ] }
  ];

  // ------------------------------------------------------------------ helpers
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var loading = null;
  function loadGrapes() {
    if (window.grapesjs) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var l = h('link', { rel: 'stylesheet', href: GJS + 'css/grapes.min.css' });
      document.head.appendChild(l);
      var s = h('script', { src: GJS + 'grapes.min.js' });
      s.onload = resolve;
      s.onerror = function () { loading = null; reject(new Error('편집기를 불러오지 못했어요 (인터넷 연결 확인)')); };
      document.head.appendChild(s);
    });
    return loading;
  }
  function siteCss() {
    // CASA's whole stylesheet lives inline in index.html's <head>.
    return Array.prototype.map.call(document.querySelectorAll('head style:not(#casa-theme)'), function (s) { return s.textContent; }).join('\n');
  }
  var UI_CSS = [
    '.cb-ov{position:fixed;inset:0;z-index:7000;background:#f4f2ee;display:flex;flex-direction:column;font-family:"Noto Sans KR",sans-serif;color:#1d1d1b;}',
    '.cb-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;background:#fff;border-bottom:1px solid #e3e0d8;}',
    '.cb-top .t{font-weight:700;font-size:15px;margin-right:6px;}',
    '.cb-top select,.cb-top input{padding:7px 9px;border:1px solid #d9d5cb;border-radius:8px;font:inherit;font-size:13px;background:#fff;}',
    '.cb-btn{padding:8px 12px;border:1px solid #d9d5cb;border-radius:8px;background:#fff;font:inherit;font-size:13px;cursor:pointer;color:#1d1d1b;}',
    '.cb-btn:hover{border-color:#1d1d1b;}',
    '.cb-btn.on{background:#1d1d1b;color:#fff;border-color:#1d1d1b;}',
    '.cb-primary{background:#0B4121;color:#fff;border-color:#0B4121;font-weight:600;}',
    '.cb-primary:hover{background:#0A764E;}',
    '.cb-sp{flex:1;}',
    '.cb-seg{display:inline-flex;}.cb-seg .cb-btn{border-radius:0;margin-left:-1px;}.cb-seg .cb-btn:first-child{border-radius:8px 0 0 8px;}.cb-seg .cb-btn:last-child{border-radius:0 8px 8px 0;}',
    '.cb-work{flex:1;min-height:0;display:grid;grid-template-columns:230px 1fr 290px;}',
    '.cb-pane{background:#fff;overflow-y:auto;min-height:0;}',
    '.cb-left{border-right:1px solid #e3e0d8;}.cb-right{border-left:1px solid #e3e0d8;display:flex;flex-direction:column;}',
    '.cb-canvas{min-height:0;position:relative;}',
    '.cb-tabs{display:flex;border-bottom:1px solid #e3e0d8;position:sticky;top:0;background:#fff;z-index:2;}',
    '.cb-tab{flex:1;border:0;background:none;padding:11px 0;font:inherit;font-size:12.5px;color:#7a7564;border-bottom:2px solid transparent;cursor:pointer;}',
    '.cb-tab.on{color:#1d1d1b;border-bottom-color:#1d1d1b;font-weight:600;}',
    '.cb-body{flex:1;overflow-y:auto;}',
    '.cb-hint{padding:8px 14px;background:#fffbe9;border-bottom:1px solid #eee3bd;font-size:12.5px;color:#5c5545;}',
    '.cb-ov .gjs-one-bg{background:#fff;}.cb-ov .gjs-two-color{color:#1d1d1b;}.cb-ov .gjs-three-bg{background:#1d1d1b;color:#fff;}.cb-ov .gjs-four-color,.cb-ov .gjs-four-color-h:hover{color:#0A764E;}',
    '.cb-ov .gjs-block{width:calc(50% - 10px);min-height:64px;margin:5px;padding:8px 4px;border:1px solid #e3e0d8;border-radius:10px;box-shadow:none;font-size:12px;font-weight:500;}',
    '.cb-ov .gjs-block:hover{border-color:#1d1d1b;}',
    '.cb-ov .gjs-block-category .gjs-title{background:#fff;border-bottom:1px solid #eee;font-size:12.5px;font-weight:600;}',
    '.cb-ov .gjs-sm-sector .gjs-sm-sector-title,.cb-ov .gjs-layer-title{background:#fff;font-weight:600;}',
    '.cb-ov .gjs-field{background:#f6f5f1;}',
    '.cb-ov .gjs-sm-label,.cb-ov .gjs-label,.cb-ov .gjs-layer-name,.cb-ov .gjs-sm-sector-title{font-weight:500 !important;}',
    '.cb-ov .gjs-clm-tags{display:none;}',
    '.cb-ov .gjs-cv-canvas{width:100%;height:100%;top:0;left:0;}',
    '.fx-box{padding:12px 14px 24px;font-size:13px;}',
    '.fx-note{color:#7a7564;line-height:1.55;margin:2px 0 12px;font-size:12.5px;}.fx-note b{color:#1d1d1b;}',
    '.fx-h{font-weight:700;font-size:12px;margin:18px 0 8px;padding-top:12px;border-top:1px solid #e3e0d8;}',
    '.fx-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px;}',
    '.fx-row>span{flex:none;font-size:12.5px;}',
    '.fx-row select,.fx-row input[type=text]{min-width:0;flex:1;max-width:62%;padding:6px 8px;border:1px solid #e3e0d8;border-radius:6px;background:#fff;font:inherit;font-size:12.5px;}',
    '.fx-col{flex-direction:column;align-items:stretch;}.fx-col input[type=text]{max-width:none;}',
    '.fx-wide{width:100%;margin-top:10px;}',
    '.cb-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1d1d1b;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;z-index:7100;}',
    /* theme panel (inside CASA admin) */
    '.ct-presets{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin:6px 0 4px;}',
    '.ct-preset{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:10px;border:1px solid var(--border,#e2e2e2);border-radius:10px;background:#fff;cursor:pointer;text-align:left;font:inherit;color:#121212;}',
    '.ct-preset.on{box-shadow:0 0 0 2px #121212 inset;}',
    '.ct-preset small{font-size:11.5px;color:#8a8a8a;}',
    '.ct-sw{display:flex;gap:4px;width:100%;padding:8px;border:1px solid;border-radius:6px;margin-bottom:4px;}',
    '.ct-sw i{flex:1;height:14px;border-radius:3px;display:block;}',
    '.ct-colors{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px 18px;}',
    '.ct-color{display:flex;align-items:center;gap:8px;font-size:13.5px;}',
    '.ct-color input{width:38px;height:28px;padding:0;border:1px solid #ddd;border-radius:6px;background:none;cursor:pointer;}',
    '.ct-color code{font-size:11.5px;color:#8a8a8a;margin-left:auto;}',
    '.ct-preview{margin-top:14px;border:1px solid #ddd;border-radius:10px;overflow:hidden;}',
    '@media (max-width:900px){.cb-work{grid-template-columns:1fr;}.cb-left,.cb-right{display:none;}}'
  ].join('\n');
  function ensureUiCss() {
    if (document.getElementById('cb-ui-css')) return;
    var s = h('style', { id: 'cb-ui-css' });
    s.textContent = UI_CSS;
    document.head.appendChild(s);
  }
  function toast(msg, ms) {
    var t = h('div', { class: 'cb-toast' }, esc(msg));
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 2500);
  }

  // ------------------------------------------------------------------ blocks
  function blocks() {
    var img = 'https://placehold.co/1200x800/E4EEE8/0B4121?text=CASA';
    var card = function (n, d) {
      return '<div data-gb-anim="slide-up" data-gb-delay="' + d + '" data-gb-hover="lift" style="flex:1 1 240px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-l);overflow:hidden;">' +
        '<div data-gb-hover="zoom" style="aspect-ratio:4/3;"><img src="' + img + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block;"></div>' +
        '<div style="padding:20px 22px 24px;"><h4 style="margin:0 0 6px;color:var(--heading);">카드 제목 ' + n + '</h4><p style="margin:0;">짧은 설명을 입력하세요.</p></div></div>';
    };
    var items = ['PROJECT CASA', 'CABÉCAR', 'COSTA RICA', 'PRAY · GIVE · GO'];
    return [
      { id: 'c-h2', label: '제목', category: '기본', content: '<h2 style="color:var(--heading);">제목을 입력하세요</h2>' },
      { id: 'c-text', label: '텍스트', category: '기본', content: '<p>내용을 입력하세요. 더블클릭하면 바로 고칠 수 있어요.</p>' },
      { id: 'c-img', label: '이미지', category: '기본', activate: true, content: { type: 'image', style: { 'max-width': '100%', display: 'block' } } },
      { id: 'c-btn', label: '버튼', category: '기본', content: '<a href="#donate" class="btn btn-primary">후원하기</a>' },
      { id: 'c-btn2', label: '테두리 버튼', category: '기본', content: '<a href="#about" class="btn btn-ghost">더 알아보기</a>' },
      { id: 'c-space', label: '여백', category: '기본', content: '<div style="height:48px;"></div>' },
      { id: 'c-col2', label: '2단', category: '레이아웃', content: '<div style="display:flex;flex-wrap:wrap;gap:32px;"><div style="flex:1 1 280px;min-height:80px;"></div><div style="flex:1 1 280px;min-height:80px;"></div></div>' },
      { id: 'c-col3', label: '3단', category: '레이아웃', content: '<div style="display:flex;flex-wrap:wrap;gap:24px;"><div style="flex:1 1 220px;min-height:80px;"></div><div style="flex:1 1 220px;min-height:80px;"></div><div style="flex:1 1 220px;min-height:80px;"></div></div>' },
      { id: 'c-head', label: '제목 + 설명 섹션', category: 'CASA 섹션', content:
        '<section class="section"><div class="wrap"><div class="section-head"><div class="rule-title">섹션 제목</div><p>짧은 설명을 입력하세요.</p></div></div></section>' },
      { id: 'c-cards', label: '카드 그리드', category: 'CASA 섹션', content:
        '<section class="section"><div class="wrap"><div class="section-head"><div class="rule-title">섹션 제목</div></div><div class="cb-cards">' +
        '<div class="cb-card"><h4>카드 1</h4><p>설명을 입력하세요.</p></div><div class="cb-card"><h4>카드 2</h4><p>설명을 입력하세요.</p></div><div class="cb-card"><h4>카드 3</h4><p>설명을 입력하세요.</p></div></div></div></section>' },
      { id: 'c-photo', label: '사진 + 설명', category: 'CASA 섹션', content:
        '<section class="section"><div class="wrap cb-photo-wrap"><img src="' + img + '" alt=""><p>사진 설명을 입력하세요.</p></div></section>' },
      { id: 'c-quote', label: '인용구 / 말씀', category: 'CASA 섹션', content:
        '<section class="section alt"><div class="wrap cb-quote"><p class="cb-quote-text">“말씀이나 인용문을 입력하세요.”</p><p class="cb-quote-source">— 출처</p></div></section>' },
      { id: 'c-split', label: '사진 옆 이야기', category: 'CASA 섹션', content:
        '<section class="section"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:48px;align-items:center;">' +
        '<div style="flex:1 1 320px;" data-gb-hover="zoom"><img src="' + img + '" alt="" style="width:100%;border-radius:var(--radius-l);display:block;"></div>' +
        '<div style="flex:1 1 320px;"><h2 style="color:var(--heading);margin-bottom:14px;">제목을 입력하세요</h2><p>내용을 입력하세요.</p><p style="margin-top:22px;"><a href="#donate" class="btn btn-primary">함께하기</a></p></div></div></section>' },
      { id: 'c-cta', label: '후원 안내 띠', category: 'CASA 섹션', content:
        '<section class="section" style="background:var(--green-deep);color:#fff;text-align:center;"><div class="wrap"><h2 style="color:#fff;margin-bottom:12px;">함께 기도하고 후원해 주세요</h2>' +
        '<p style="color:rgba(255,255,255,.85);max-width:560px;margin:0 auto 24px;">짧은 안내 문구를 입력하세요.</p><a href="#donate" class="btn btn-primary">후원하기</a></div></section>' },
      { id: 'fx-marquee', label: '흐르는 띠', category: '연출', content:
        '<div class="gb-marquee" data-gb-marquee="slow"><div class="gb-marquee-track">' +
        items.map(function (t) { return '<span class="gb-marquee-item">' + t + '</span><span class="gb-marquee-item gb-marquee-dot">✦</span>'; }).join('') + '</div></div>' },
      { id: 'fx-photo', label: '사진 배경 + 고정', category: '연출', content:
        '<section data-gb-parallax="1" data-gb-ov="60" style="min-height:60vh;display:flex;align-items:center;text-align:center;background-image:url(\'' + img + '\');background-size:cover;background-position:center;">' +
        '<div class="wrap" style="width:100%;"><h2 style="font-size:clamp(28px,4vw,48px);" data-gb-anim="zoom">제목을 입력하세요</h2><p data-gb-anim="fade" data-gb-delay="200">스크롤하면 사진은 고정되고 글만 지나가요.</p></div></section>' },
      { id: 'fx-video', label: '영상 배경 섹션', category: '연출', content:
        '<section data-gb-video="" data-gb-ov="40" data-gb-grad="bottom" style="min-height:70vh;display:flex;align-items:center;background:#0B4121;">' +
        '<div class="wrap" style="width:100%;"><h2 style="font-size:clamp(32px,5vw,56px);margin-bottom:14px;" data-gb-anim="slide-up">큰 문구를 입력하세요</h2>' +
        '<p style="max-width:560px;" data-gb-anim="slide-up" data-gb-delay="300">영상 주소(mp4)는 이 섹션을 고른 뒤 효과 탭에서 넣어요.</p></div></section>' },
      { id: 'fx-cards', label: '움직이는 카드 3개', category: '연출', content:
        '<section class="section"><div class="wrap"><div style="display:flex;flex-wrap:wrap;gap:24px;">' + card(1, '') + card(2, '200') + card(3, '400') + '</div></div></section>' }
    ];
  }

  // ------------------------------------------------------------------ editor
  var LANGS = [['all', '공통 (모든 언어)'], ['ko', '한국어만'], ['en', 'English만'], ['es', 'Español만']];

  function open(opts) {
    // opts: { block, uploadImage(file) → Promise<url>, onSave({html, css, name}), theme }
    ensureUiCss();
    return loadGrapes().then(function () { buildEditor(opts); });
  }

  function buildEditor(opts) {
    var b = opts.block;
    var drafts = { all: '', ko: '', en: '', es: '' };
    Object.keys(drafts).forEach(function (k) { drafts[k] = (b.html && b.html[k]) || ''; });
    // A section copied from the live site keeps one version per language — open the Korean one.
    var cur = (!drafts.all && drafts.ko) ? 'ko' : 'all';
    var ov = h('div', { class: 'cb-ov', role: 'dialog', 'aria-label': '자유 편집' });
    ov.innerHTML =
      '<div class="cb-top">' +
        '<span class="t">자유 편집</span>' +
        '<input type="text" class="cb-name" placeholder="섹션 이름 (관리용)" value="' + esc(b.name || '') + '">' +
        '<select class="cb-lang" title="편집할 언어">' + LANGS.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + '</option>'; }).join('') + '</select>' +
        '<span class="cb-seg"><button type="button" class="cb-btn on" data-dev="d">PC</button><button type="button" class="cb-btn" data-dev="t">태블릿</button><button type="button" class="cb-btn" data-dev="m">모바일</button></span>' +
        '<button type="button" class="cb-btn" data-act="undo" title="되돌리기">↶</button><button type="button" class="cb-btn" data-act="redo" title="다시 실행">↷</button>' +
        '<button type="button" class="cb-btn" data-act="preview">미리보기</button>' +
        '<span class="cb-sp"></span>' +
        '<button type="button" class="cb-btn" data-act="close">닫기</button>' +
        '<button type="button" class="cb-btn cb-primary" data-act="save">저장하고 사이트에 반영</button>' +
      '</div>' +
      '<div class="cb-hint">왼쪽 블록을 끌어다 놓고, 글자는 더블클릭해서 고쳐요. <b>공통</b>에 만든 내용은 모든 언어에 보이고, <b>한국어만/English만/Español만</b>에 따로 만들면 그 언어에서는 그게 대신 보여요.</div>' +
      '<div class="cb-work">' +
        '<div class="cb-pane cb-left"><div class="cb-blocks"></div></div>' +
        '<div class="cb-canvas"><div class="cb-gjs"></div></div>' +
        '<div class="cb-pane cb-right"><div class="cb-tabs">' +
          '<button type="button" class="cb-tab on" data-tab="styles">스타일</button><button type="button" class="cb-tab" data-tab="fx">효과</button>' +
          '<button type="button" class="cb-tab" data-tab="traits">설정</button><button type="button" class="cb-tab" data-tab="layers">레이어</button></div>' +
          '<div class="cb-body" data-body="styles"><div class="cb-styles"></div></div>' +
          '<div class="cb-body" data-body="fx" hidden><div class="cb-fx fx-box"></div></div>' +
          '<div class="cb-body" data-body="traits" hidden><div class="cb-traits"></div></div>' +
          '<div class="cb-body" data-body="layers" hidden><div class="cb-layers"></div></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    document.documentElement.style.overflow = 'hidden';
    var q = function (sel) { return ov.querySelector(sel); };
    window.__gbEditing = true;

    var editor = window.grapesjs.init({
      container: q('.cb-gjs'),
      height: '100%', width: 'auto',
      fromElement: false,
      storageManager: false,
      undoManager: { trackSelection: false },
      keepUnusedStyles: true, // CSS is shared by the 4 language versions
      canvas: { styles: [FONTS_URL, ORIGIN + 'gb-fx.css'], scripts: [ORIGIN + 'gb-fx.js'] },
      protectedCss: '',
      panels: { defaults: [] },
      assetManager: { upload: 'casa', uploadFile: uploadFile, autoAdd: true },
      blockManager: { appendTo: q('.cb-blocks'), blocks: blocks() },
      selectorManager: { componentFirst: true },
      styleManager: { appendTo: q('.cb-styles') },
      traitManager: { appendTo: q('.cb-traits') },
      layerManager: { appendTo: q('.cb-layers') },
      deviceManager: { devices: [
        { id: 'd', name: 'PC', width: '' },
        { id: 't', name: '태블릿', width: '820px', widthMedia: '992px' },
        { id: 'm', name: '모바일', width: '390px', widthMedia: '600px' }
      ] },
      i18n: { locale: 'ko', detectLocale: false, localeFallback: 'en', messages: { ko: {
        styleManager: {
          empty: '고칠 요소를 화면에서 클릭하세요',
          sectors: { general: '배치', layout: '레이아웃', typography: '글자', decorations: '꾸미기', extra: '기타', flex: '정렬(Flex)', dimension: '크기·여백' },
          properties: { display: '표시 방식', position: '위치 방식', width: '너비', height: '높이', 'max-width': '최대 너비', 'min-height': '최소 높이',
            margin: '바깥 여백', padding: '안쪽 여백', 'font-family': '글꼴', 'font-size': '글자 크기', 'font-weight': '굵기', 'letter-spacing': '자간',
            color: '글자 색', 'line-height': '줄 간격', 'text-align': '정렬', 'background-color': '배경 색', 'border-radius': '모서리 둥글기',
            border: '테두리', 'box-shadow': '그림자', background: '배경 이미지', opacity: '투명도' }
        },
        traitManager: { empty: '고칠 요소를 화면에서 클릭하세요', label: '요소 설정' },
        assetManager: { addButton: '주소로 추가', inputPlh: '이미지 주소 붙여넣기', modalTitle: '이미지 선택', uploadTitle: '여기로 사진을 끌어 놓거나 클릭해서 올리세요' },
        layerManager: { layers: '레이어' }
      } } }
    });

    function uploadFile(e) {
      var files = (e.dataTransfer ? e.dataTransfer.files : e.target.files) || [];
      Array.prototype.forEach.call(files, function (f) {
        toast('사진 올리는 중…', 4000);
        opts.uploadImage(f).then(function (url) {
          editor.AssetManager.add({ src: url });
          var sel = editor.getSelected();
          if (sel && sel.is('image')) sel.set('src', url);
          toast('사진을 올렸어요');
        }).catch(function (err) { alert('사진을 올리지 못했어요.\n(' + ((err && (err.code || err.message)) || '알 수 없는 오류') + ')'); });
      });
    }

    function cdoc() { try { return editor.Canvas.getDocument(); } catch (e) { return null; } }
    function cwin() { try { return editor.Canvas.getWindow(); } catch (e) { return null; } }
    function paintCanvas() {
      var d = cdoc();
      if (!d || !d.head) return;
      var s = d.getElementById('cb-site-css');
      if (!s) {
        s = d.createElement('style'); s.id = 'cb-site-css'; d.head.appendChild(s);
        s.textContent = siteCss() +
          '\n[data-gjs-type="wrapper"]{min-height:100vh;}' +
          '\n[data-gjs-type="wrapper"]:empty::before{content:"← 왼쪽 블록을 이 화면으로 끌어다 놓으세요";display:block;margin:80px auto;max-width:420px;padding:40px 24px;' +
          'border:2px dashed #c9c4b8;border-radius:14px;text-align:center;color:#8a8478;font:500 16px/1.6 "Noto Sans KR",sans-serif;}';
      }
      var t = d.getElementById('cb-theme-css');
      if (!t) { t = d.createElement('style'); t.id = 'cb-theme-css'; d.head.appendChild(t); }
      t.textContent = window.__casaThemeCss ? window.__casaThemeCss(opts.theme, true) : '';
      d.documentElement.classList.add('gb-editing');
      // the site shows [lang-ko]/[lang-en]/[lang-es] text by html[data-lang] — match the language being edited
      d.documentElement.setAttribute('data-lang', cur === 'all' ? 'ko' : cur);
      d.documentElement.classList.remove('gb-fx');
      if (d.body) { d.body.style.overflowX = 'hidden'; }
    }
    var rt;
    function refreshFx() {
      clearTimeout(rt);
      rt = setTimeout(function () { paintCanvas(); var w = cwin(); if (w && w.gbFx) w.gbFx.refresh(); }, 120);
    }
    var baseline = '';
    function out() { return { html: editor.getHtml().replace(/^<body[^>]*>/i, '').replace(/<\/body>\s*$/i, ''), css: editor.getCss({ avoidProtected: true }) || '' }; }
    var STARTER =
      '<section class="section"><div class="wrap"><div class="section-head"><div class="rule-title">새 섹션 제목</div>' +
      '<p>여기를 더블클릭해서 글을 고치세요. 왼쪽 블록을 끌어다 놓으면 사진·카드·버튼을 더할 수 있어요.</p></div></div></section>';
    function load(lang) {
      editor.select(null);
      var isNew = lang === 'all' && !drafts.all && !drafts.ko && !drafts.en && !drafts.es;
      editor.setComponents(isNew ? STARTER : (drafts[lang] || ''));
      editor.UndoManager.clear();
      refreshFx();
    }
    var changed = false;
    function capture() {
      var o = out();
      if (o.html !== drafts[cur]) { drafts[cur] = o.html; changed = true; }
      return o;
    }

    editor.on('load', function () {
      editor.setStyle(b.css || '');
      langSel.value = cur;
      langNote();
      load(cur);
      baseline = JSON.stringify(out());
      renderFx();
    });
    editor.on('canvas:frame:load', refreshFx);
    editor.on('component:update:attributes', refreshFx);
    editor.on('component:selected component:deselected', renderFx);

    // ---- effects panel
    function renderFx() {
      var box = q('.cb-fx');
      var comp = editor.getSelected();
      box.innerHTML = '';
      if (!comp || comp.get('type') === 'wrapper') {
        box.appendChild(h('p', { class: 'fx-note' }, '화면에서 섹션·사진·버튼 같은 요소를 클릭하면 움직임과 배경 연출을 고를 수 있어요.<br><br><b>팁</b> · 섹션 전체를 고르려면 <b>레이어</b> 탭에서 고르면 편해요.'));
        return;
      }
      var attrs = comp.getAttributes();
      var classes = comp.getClasses().join(' ');
      box.appendChild(h('p', { class: 'fx-note' }, '선택: <b>' + esc(comp.getName ? comp.getName() : comp.get('tagName')) + '</b>'));
      FX_GROUPS.forEach(function (g) {
        if (g.onlyClass && classes.indexOf(g.onlyClass) < 0) return;
        box.appendChild(h('div', { class: 'fx-h' }, g.title));
        g.items.forEach(function (it) {
          var cur = attrs[it.attr] || '';
          var row;
          if (it.text) {
            row = h('label', { class: 'fx-row fx-col' }, '<span>' + it.label + '</span><input type="text" placeholder="' + it.placeholder + '">');
            var t = row.querySelector('input');
            t.value = cur;
            t.onchange = function () { setAttr(comp, it.attr, t.value.trim()); };
          } else {
            row = h('label', { class: 'fx-row' }, '<span>' + it.label + '</span><select>' + it.opts.map(function (o) {
              return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select>');
            row.querySelector('select').onchange = function (e) { setAttr(comp, it.attr, e.target.value); };
          }
          box.appendChild(row);
        });
      });
      var play = h('button', { type: 'button', class: 'cb-btn fx-wide' }, '▶ 나타나기 효과 미리 보기');
      play.onclick = function () { var w = cwin(); if (w && w.gbFx) w.gbFx.replay(); };
      box.appendChild(play);
      var clr = h('button', { type: 'button', class: 'cb-btn fx-wide' }, '이 요소의 효과 모두 지우기');
      clr.onclick = function () {
        Object.keys(comp.getAttributes()).forEach(function (k) { if (/^data-gb-/.test(k) && k !== 'data-gb-marquee') comp.removeAttributes(k); });
        refreshFx(); renderFx();
      };
      box.appendChild(clr);
    }
    function setAttr(comp, name, value) {
      if (value) { var a = {}; a[name] = value; comp.addAttributes(a); } else comp.removeAttributes(name);
      refreshFx();
      if (name === 'data-gb-anim' && value) setTimeout(function () { var w = cwin(); if (w && w.gbFx) w.gbFx.replay(); }, 150);
    }

    // ---- top bar
    var langSel = q('.cb-lang');
    function langNote() {
      var others = ['ko', 'en', 'es'].filter(function (l) { return l !== cur && drafts[l]; });
      var hint = q('.cb-hint');
      var base = '왼쪽 블록을 끌어다 놓고, 글자는 더블클릭해서 고쳐요. <b>공통</b>에 만든 내용은 모든 언어에 보이고, <b>한국어만/English만/Español만</b>에 따로 만들면 그 언어에서는 그게 대신 보여요.';
      hint.innerHTML = (cur !== 'all' && others.length)
        ? '지금 <b>' + ({ ko: '한국어', en: 'English', es: 'Español' })[cur] + '</b> 화면을 고치고 있어요. 다른 언어(' + others.map(function (l) { return ({ ko: '한국어', en: 'English', es: 'Español' })[l]; }).join(', ') +
          ')는 위 언어 선택에서 바꿔서 따로 고쳐요.'
        : base;
    }
    langSel.onchange = function () {
      var next = langSel.value;
      capture();
      if (next !== 'all' && !drafts[next] && drafts.all &&
          confirm('이 언어 전용 내용이 아직 없어요. 공통 내용을 복사해서 시작할까요?\n(취소하면 빈 화면에서 시작해요)')) {
        drafts[next] = drafts.all;
      }
      cur = next;
      langNote();
      load(cur);
    };
    ov.querySelectorAll('[data-dev]').forEach(function (btn) {
      btn.onclick = function () {
        ov.querySelectorAll('[data-dev]').forEach(function (x) { x.classList.toggle('on', x === btn); });
        editor.setDevice(btn.getAttribute('data-dev'));
      };
    });
    ov.querySelectorAll('.cb-tab').forEach(function (tab) {
      tab.onclick = function () {
        ov.querySelectorAll('.cb-tab').forEach(function (t) { t.classList.toggle('on', t === tab); });
        ov.querySelectorAll('.cb-body').forEach(function (bd) { bd.hidden = bd.getAttribute('data-body') !== tab.getAttribute('data-tab'); });
      };
    });
    var previewing = false;
    function act(name) {
      if (name === 'undo') editor.UndoManager.undo();
      else if (name === 'redo') editor.UndoManager.redo();
      else if (name === 'preview') {
        previewing = !previewing;
        if (previewing) editor.runCommand('preview'); else editor.stopCommand('preview');
        q('[data-act=preview]').textContent = previewing ? '편집으로' : '미리보기';
        q('.cb-left').style.display = q('.cb-right').style.display = previewing ? 'none' : '';
      } else if (name === 'close') {
        var o = capture();
        var dirty = changed || JSON.stringify(o) !== baseline || (q('.cb-name').value.trim() !== (b.name || ''));
        if (dirty && !confirm('저장하지 않은 수정이 있어요. 닫을까요?')) return;
        close();
      } else if (name === 'save') {
        var res = capture();
        var payload = { html: drafts, css: res.css, name: q('.cb-name').value.trim() };
        var size = JSON.stringify(payload).length;
        if (size > 300000) { alert('이 섹션이 너무 커요 (' + Math.round(size / 1024) + 'KB). 사진을 붙여넣지 말고 업로드로 넣어 주세요.'); return; }
        Promise.resolve(opts.onSave(payload)).then(function (ok) {
          if (ok === false) return;
          baseline = JSON.stringify(out()); changed = false;
          toast('저장했어요! 사이트에 바로 반영돼요.', 3000);
        });
      }
    }
    ov.querySelectorAll('[data-act]').forEach(function (btn) { btn.onclick = function () { act(btn.getAttribute('data-act')); }; });
    function onKey(e) { if (e.key === 'Escape' && previewing) act('preview'); }
    document.addEventListener('keydown', onKey);
    function close() {
      document.removeEventListener('keydown', onKey);
      try { editor.destroy(); } catch (e) {}
      ov.remove();
      document.documentElement.style.overflow = '';
      window.__gbEditing = false;
      CasaBuilder.current = null;
      if (opts.onClose) opts.onClose();
    }
    CasaBuilder.current = { editor: editor, drafts: drafts, close: close, act: act, lang: function () { return cur; } };
  }

  // ------------------------------------------------------------------ theme panel (admin tab)
  function renderThemePanel(el, api) {
    // api: { get() → theme|null, set(theme|null) → saves }
    ensureUiCss();
    var theme = api.get() ? JSON.parse(JSON.stringify(api.get())) : null;
    function vars() { var o = {}; Object.keys(BASE).forEach(function (k) { o[k] = (theme && theme.vars && theme.vars[k]) || BASE[k]; }); return o; }
    function draw() {
      var pid = theme ? String(theme.preset || 'custom').replace('+', '') : '';
      var v = vars();
      el.innerHTML =
        '<div class="admin-card"><h3>디자인 · 테마</h3>' +
          '<p class="admin-card-desc">사이트 전체의 색·글꼴·모서리를 한 번에 바꿔요. 프리셋을 고른 뒤 아래에서 색을 하나씩 다듬을 수 있어요. <b>저장</b>을 눌러야 방문자 화면에 반영돼요. 관리자 화면 색은 바뀌지 않아요.</p>' +
          '<div class="ct-presets">' + THEME_PRESETS.map(function (p) {
            var pv = p.vars;
            return '<button type="button" class="ct-preset' + (p.id === pid ? ' on' : '') + '" data-preset="' + p.id + '">' +
              '<span class="ct-sw" style="background:' + pv.bg + ';border-color:' + pv.border + '"><i style="background:' + pv.heading + '"></i><i style="background:' + pv.red + '"></i><i style="background:' + pv.green + '"></i><i style="background:' + pv['bg-alt'] + '"></i></span>' +
              '<b>' + p.name + '</b><small>' + p.desc + '</small></button>';
          }).join('') + '</div>' +
          (theme && String(theme.preset).indexOf('+') > 0 ? '<p class="admin-hint" style="margin-top:6px;">프리셋에서 조금 바꾼 상태예요.</p>' : '') +
        '</div>' +
        '<div class="admin-card"><h3>글꼴 · 모서리</h3><div class="admin-row">' +
          fontField('head', '제목 글꼴') + fontField('body', '본문 글꼴') +
          '<div class="admin-field"><label>모서리</label><select id="ct-radius">' +
            [[0, '각지게'], [4, '살짝 (기본)'], [8, '둥글게'], [14, '많이 둥글게']].map(function (o) {
              return '<option value="' + o[0] + '"' + (((theme && theme.radius != null) ? +theme.radius : 4) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select></div>' +
        '</div></div>' +
        '<div class="admin-card"><h3>색</h3><div class="ct-colors">' +
          THEME_COLORS.map(function (c) {
            return '<label class="ct-color"><input type="color" data-var="' + c[0] + '" value="' + v[c[0]].slice(0, 7) + '"><span>' + c[1] + '</span><code>' + v[c[0]] + '</code></label>';
          }).join('') + '</div></div>' +
        '<div class="admin-card"><h3>미리 보기</h3><div class="ct-preview" id="ct-preview"></div>' +
          '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
            '<button type="button" class="admin-save-btn" id="ct-save">저장하고 사이트에 반영</button>' +
            '<button type="button" class="admin-ghost-btn" id="ct-reset">CASA 기본으로 되돌리기</button>' +
            '<span class="admin-save-toast" id="ct-toast">저장되었습니다</span>' +
          '</div></div>';
      paintPreview();
      el.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.onclick = function () {
          var p = THEME_PRESETS.find(function (x) { return x.id === btn.getAttribute('data-preset'); });
          theme = p.id ? { preset: p.id, dark: !!p.dark, vars: Object.assign({}, p.vars), head: p.head || '', body: p.body || '', radius: p.radius } : null;
          draw();
        };
      });
      el.querySelectorAll('[data-font]').forEach(function (s) { s.onchange = function () { var p = {}; p[s.getAttribute('data-font')] = s.value; tweak(p); }; });
      el.querySelector('#ct-radius').onchange = function (e) { tweak({ radius: +e.target.value }); };
      el.querySelectorAll('input[type=color]').forEach(function (inp) {
        inp.oninput = function () { inp.parentNode.querySelector('code').textContent = inp.value; var p = {}; p[inp.getAttribute('data-var')] = inp.value; tweak({ vars: p }, true); };
        inp.onchange = function () { draw(); };
      });
      el.querySelector('#ct-reset').onclick = function () { theme = null; draw(); };
      el.querySelector('#ct-save').onclick = function () {
        Promise.resolve(api.set(theme ? JSON.parse(JSON.stringify(theme)) : null)).then(function () {
          var t = el.querySelector('#ct-toast'); if (t) { t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2000); }
        });
      };
    }
    function fontField(key, label) {
      var curF = theme ? (theme[key] || '') : '';
      return '<div class="admin-field"><label>' + label + '</label><select data-font="' + key + '"><option value="">CASA 기본 (Noto Serif KR)</option>' +
        Object.keys(THEME_FONTS).map(function (f) { return '<option' + (f === curF ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>';
    }
    function tweak(patch, quiet) {
      var t = theme ? theme : { preset: 'custom', vars: Object.assign({}, BASE), head: '', body: '', radius: 4 };
      if (patch.vars) t.vars = Object.assign({}, t.vars || {}, patch.vars);
      ['head', 'body', 'radius'].forEach(function (k) { if (k in patch) t[k] = patch[k]; });
      if (t.preset && t.preset !== 'custom' && t.preset.indexOf('+') < 0) t.preset += '+';
      theme = t;
      if (quiet) paintPreview(); else draw();
    }
    function paintPreview() {
      var box = el.querySelector('#ct-preview');
      if (!box) return;
      loadThemeFonts(theme);
      var v = vars();
      // a small sample, painted with the theme's own variables
      box.innerHTML = '<div class="ct-sample" style="--bg:' + v.bg + ';--bg-alt:' + v['bg-alt'] + ';--surface:' + v.surface + ';--heading:' + v.heading +
        ';--text:' + v.text + ';--border:' + v.border + ';--red:' + v.red + ';--red-deep:' + v['red-deep'] + ';--green:' + v.green + ';--green-deep:' + v['green-deep'] +
        ';background:var(--bg);color:var(--text);padding:28px 26px;font-family:' + (THEME_FONTS[theme && theme.body] || '"Noto Serif KR",serif') + ';">' +
        '<div style="font-size:12px;letter-spacing:.12em;color:var(--green);">PROJECT CASA</div>' +
        '<h3 style="color:var(--heading);font-size:24px;margin:6px 0 10px;font-family:' + (THEME_FONTS[theme && theme.head] || '"Noto Serif KR",serif') + ';">코스타리카 카베카르 아이들과 함께</h3>' +
        '<p style="margin:0 0 16px;">본문 글자는 이렇게 보여요. 사진과 카드, 버튼 색이 함께 바뀌어요.</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;"><span class="btn btn-primary">후원하기</span><span class="btn btn-ghost">더 알아보기</span></div>' +
        '<div style="display:flex;gap:12px;flex-wrap:wrap;"><div style="flex:1 1 160px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-l);padding:14px;"><b style="color:var(--heading);">카드</b><br>카드 배경과 선</div>' +
        '<div style="flex:1 1 160px;background:var(--bg-alt);border-radius:var(--radius-l);padding:14px;"><b style="color:var(--heading);">구분 섹션</b><br>회색 띠 배경</div></div></div>';
    }
    draw();
  }

  function loadThemeFonts(t) {
    var css = t && window.__casaThemeCss ? window.__casaThemeCss(t, true) : '';
    var m = css.match(/@import url\('([^']+)'\)/);
    if (!m) return;
    var id = 'ct-font-' + m[1].length + '-' + m[1].slice(-40).replace(/[^a-z0-9]/gi, '');
    if (document.getElementById(id)) return;
    document.head.appendChild(h('link', { rel: 'stylesheet', href: m[1], id: id }));
  }

  var CasaBuilder = window.CasaBuilder = {
    open: open,
    renderThemePanel: renderThemePanel,
    presets: THEME_PRESETS,
    blockList: function () { return blocks().map(function (b) { return { id: b.id, label: b.label, category: b.category, content: b.content }; }); },
    fonts: THEME_FONTS,
    current: null
  };
})();
