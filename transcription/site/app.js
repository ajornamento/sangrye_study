
(function() {
  const body = document.body;
  const volTabs = document.querySelectorAll('button.vol-tab');
  const volSections = document.querySelectorAll('.volume-section');
  const sidebar = document.getElementById('sidebar');
  const menuBtn = document.getElementById('menuBtn');
  const tocFilter = document.getElementById('tocFilter');
  const searchInput = document.getElementById('searchInput');
  const searchCount = document.getElementById('searchCount');
  const prevHitBtn = document.getElementById('prevHitBtn');
  const nextHitBtn = document.getElementById('nextHitBtn');

  // 모바일 메뉴 토글
  if (menuBtn) {
    menuBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
  }

  // 권별 탭 전환
  function setActiveVol(targetId) {
    volTabs.forEach(btn => btn.classList.toggle('active', btn.dataset.target === targetId));
    volSections.forEach(sec => {
      if (targetId === 'all') {
        sec.classList.toggle('hidden-vol', sec.id === 'guide');
      } else {
        sec.classList.toggle('hidden-vol', sec.id !== targetId);
      }
    });
    document.querySelectorAll('.toc-vol-group').forEach(grp => {
      if (targetId === 'all' || targetId === 'guide') {
        grp.style.display = '';
      } else {
        grp.style.display = (grp.dataset.volId === targetId) ? '' : 'none';
        if (grp.dataset.volId === targetId) grp.classList.remove('collapsed');
      }
    });
  }

  volTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      setActiveVol(btn.dataset.target);
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  // 목차 아코디언
  document.querySelectorAll('.toc-vol-head').forEach(head => {
    head.addEventListener('click', () => {
      head.parentElement.classList.toggle('collapsed');
    });
  });

  // 목차를 누른 직후에는 스크롤 감시가 강조 항목을 바꾸지 않게 한다
  let pinTocUntil = 0;

  // 화면 밖 본문은 크기를 어림해 두므로, 주변이 실제 크기로 그려지는 몇 프레임 동안 위치를 다시 맞춘다
  function jumpTo(el, frames = 6) {
    el.scrollIntoView({ behavior: 'instant', block: 'center' });
    if (frames > 0) requestAnimationFrame(() => jumpTo(el, frames - 1));
  }

  // 접힌 그림 안이나 접힌 그림의 제목으로 갈 때는 그림을 편다
  function openFolds(el) {
    for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    const next = el.nextElementSibling;
    if (next && next.matches('details.fig-fold')) next.open = true;
  }

  // 목차 링크 클릭 시 숨겨진 권이면 자동 표시
  function revealElementSection(el) {
    openFolds(el);
    const sec = el.closest('.volume-section');
    if (sec && sec.matches('[data-figs="hidden"]')) sec.dataset.figs = 'shown';
    if (sec && sec.classList.contains('hidden-vol')) {
      setActiveVol(sec.id === 'guide' ? 'guide' : 'all');
    }
  }

  document.querySelectorAll('.toc-link, .page-jump-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href && href.startsWith('#')) {
        const target = document.getElementById(href.slice(1));
        if (target) {
          e.preventDefault();
          revealElementSection(target);
          if (target.classList.contains('page-mark')) {
            const pagesBox = document.getElementById('chkPages');
            if (pagesBox) { pagesBox.checked = true; pagesBox.dispatchEvent(new Event('change')); }
          }
          jumpTo(target);
          // 즉시 이동하면 중간 제목을 지나가지 않으므로 누른 목차 항목을 직접 강조한다
          if (link.classList.contains('toc-link')) {
            document.querySelectorAll('.toc-link.active').forEach(el => el.classList.remove('active'));
            link.classList.add('active');
            pinTocUntil = performance.now() + 1000;
          }
          if (target.classList.contains('page-mark')) {
            target.classList.add('flash-target');
            setTimeout(() => target.classList.remove('flash-target'), 1400);
          }
          sidebar.classList.remove('open');
        }
      }
    });
  });

  // 목차 대항목(圖式, 初終, 襲…) 접고 펴기
  function setSecClosed(btn, closed) {
    btn.classList.toggle('closed', closed);
    btn.setAttribute('aria-expanded', String(!closed));
    document.querySelectorAll('.toc-item.lvl-3[data-sec="' + btn.dataset.sec + '"]').forEach(li => li.classList.toggle('sec-closed', closed));
  }
  document.querySelectorAll('button.toc-sec-toggle').forEach(btn => {
    btn.addEventListener('click', () => setSecClosed(btn, btn.getAttribute('aria-expanded') === 'true'));
  });

  // 목차 필터링
  tocFilter.addEventListener('input', () => {
    const q = tocFilter.value.trim().toLowerCase();
    if (q) document.querySelectorAll('button.toc-sec-toggle').forEach(btn => setSecClosed(btn, false));
    document.querySelectorAll('.toc-vol-group').forEach(grp => {
      let anyVisible = false;
      grp.querySelectorAll('.toc-item').forEach(item => {
        const match = !q || item.textContent.toLowerCase().includes(q);
        item.style.display = match ? '' : 'none';
        if (match) anyVisible = true;
      });
      if (q && anyVisible) grp.classList.remove('collapsed');
    });
  });

  // 도구줄: 체크박스
  function bindCheck(id, apply) {
    const box = document.getElementById(id);
    if (!box) return;
    apply(box.checked);
    box.addEventListener('change', () => apply(box.checked));
  }
  bindCheck('chkCoreOnly', on => body.classList.toggle('core-only', on));
  bindCheck('chkJegu', on => body.classList.toggle('jegu-split', on));
  bindCheck('chkPages', on => body.classList.toggle('hide-pages', !on));

  // 圖式의 그림을 권마다 한꺼번에 접고 편다
  const figButtons = Array.from(document.querySelectorAll('.fig-all-btn'));
  const figFoldsOf = btn => Array.from(btn.closest('.volume-section').querySelectorAll('details.fig-fold'));
  function syncFigButtons() {
    figButtons.forEach(btn => {
      btn.closest('.volume-section').dataset.figs = figFoldsOf(btn).some(d => d.open) ? 'shown' : 'hidden';
      const anyClosed = figFoldsOf(btn).some(d => !d.open);
      btn.textContent = anyClosed ? '그림 모두 펼치기' : '그림 모두 접기';
      btn.classList.toggle('active', !anyClosed);
    });
  }
  figButtons.forEach(btn => btn.addEventListener('click', () => {
    const open = figFoldsOf(btn).some(d => !d.open);
    figFoldsOf(btn).forEach(d => { d.open = open; });
    syncFigButtons();
  }));
  document.addEventListener('toggle', syncFigButtons, true);
  syncFigButtons();
  // 그림 단추 끝

  // 한자음 루비는 화면 근처의 본문에만 만든다. 5만 개를 모두 두면 권을 바꿀 때 몇 초씩 걸린다.
  const rubyUnits = document.querySelectorAll('.volume-section [data-r]');
  const nearUnits = new Set();

  function hydrate(unit) {
    if (unit.dataset.hy) return;
    unit.dataset.hy = '1';
    const readings = unit.dataset.r;
    const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('rt') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let at = 0;
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      let plain = '', changed = false;
      for (const ch of node.nodeValue) {
        const reading = readings[at++];
        if (!reading || reading === '.') { plain += ch; continue; }
        if (plain) { frag.append(plain); plain = ''; }
        const ruby = document.createElement('ruby');
        ruby.className = 'lz';
        const rt = document.createElement('rt');
        rt.textContent = reading;
        ruby.append(ch, rt);
        frag.append(ruby);
        changed = true;
      }
      if (!changed) return;
      if (plain) frag.append(plain);
      node.replaceWith(frag);
    });
  }

  function dehydrate(unit) {
    if (!unit.dataset.hy) return;
    delete unit.dataset.hy;
    unit.querySelectorAll('ruby.lz').forEach(rb => {
      rb.querySelector('rt').remove();
      rb.replaceWith(...rb.childNodes);
    });
    unit.normalize();
  }

  // 한자음이 꺼져 있지 않으면 화면 근처 덩어리만 루비를 갖게 맞춘다
  function syncRuby() {
    const on = body.dataset.ruby !== 'off';
    rubyUnits.forEach(u => (on && nearUnits.has(u)) ? hydrate(u) : dehydrate(u));
  }

  // 도구줄: 콤보박스(한자음, 번역). 선택한 값은 브라우저에 저장한다
  function bindSelect(id, storageKey, allowed, fallback, apply) {
    const box = document.getElementById(id);
    const saved = localStorage.getItem(storageKey);
    const value = allowed.includes(saved) ? saved : fallback;
    if (box) box.value = value;
    apply(value);
    box?.addEventListener('change', () => {
      localStorage.setItem(storageKey, box.value);
      apply(box.value);
    });
  }
  bindSelect('selRuby', 'sarye_ruby', ['on', 'hover', 'off'], 'on', m => {
    body.dataset.ruby = m;
    syncRuby();
  });
  bindSelect('selTrans', 'sarye_trans', ['both', 'ko', 'ori'], 'both', m => {
    body.dataset.trans = m;
  });

  // 글자 크기 조절
  let scale = parseFloat(localStorage.getItem('sarye_scale') || '1');
  function applyScale() {
    document.documentElement.style.setProperty('--font-scale', scale.toFixed(2));
    localStorage.setItem('sarye_scale', scale.toFixed(2));
  }
  applyScale();

  document.getElementById('fontSmaller')?.addEventListener('click', () => {
    scale = Math.max(0.8, scale - 0.08);
    applyScale();
  });
  document.getElementById('fontReset')?.addEventListener('click', () => {
    scale = 1.0;
    applyScale();
  });
  document.getElementById('fontLarger')?.addEventListener('click', () => {
    scale = Math.min(1.45, scale + 0.08);
    applyScale();
  });

  // 배경 테마
  bindSelect('selTheme', 'sarye_theme', ['hanji', 'white', 'dark'], 'hanji', t => {
    body.dataset.theme = t;
  });

  // 본문 검색 및 쪽 번호 바로가기
  let hits = [];
  let hitIdx = -1;

  function clearHighlights() {
    document.querySelectorAll('mark.search-hit').forEach(m => {
      const parent = m.parentNode;
      m.replaceWith(...m.childNodes);
      parent.normalize();
    });
    hits = [];
    hitIdx = -1;
    searchCount.textContent = '';
  }

  function wrapRangeInTextNode(textNode, startOffset, endOffset) {
    let target = textNode;
    if (startOffset > 0) target = target.splitText(startOffset);
    if (endOffset - startOffset < target.nodeValue.length) {
      target.splitText(endOffset - startOffset);
    }
    const mark = document.createElement('mark');
    mark.className = 'search-hit';
    target.parentNode.replaceChild(mark, target);
    mark.appendChild(target);
    return mark;
  }

  function highlightInStream(entries, query) {
    if (!entries.length) return;
    const joined = entries.map(e => e.text).join('');
    if (!joined.includes(query)) return;
    const matches = [];
    let pos = joined.indexOf(query);
    while (pos !== -1) {
      matches.push([pos, pos + query.length]);
      pos = joined.indexOf(query, pos + query.length);
    }
    // 뒤에서부터 감싸야 앞쪽 오프셋이 변하지 않는다
    for (let m = matches.length - 1; m >= 0; m--) {
      const [mStart, mEnd] = matches[m];
      let firstMark = null;
      for (let i = entries.length - 1; i >= 0; i--) {
        const e = entries[i];
        if (e.end <= mStart || e.start >= mEnd) continue;
        const s = Math.max(0, mStart - e.start);
        const en = Math.min(e.text.length, mEnd - e.start);
        const targetNode = e.markNode || e.node;
        const mark = wrapRangeInTextNode(targetNode, s, en);
        firstMark = mark;
      }
      if (firstMark) hits.unshift(firstMark);
    }
  }

  function highlightTextNodes(root, query) {
    const blocks = root.querySelectorAll(
      '.fig-text, .vol-title, .vol-subtitle, .ori-heading, .ko-heading, .body-para, .ori-subpara, .ko-subpara, p.ref-para, .jegu-head > span, .jegu-head:not(.has-ko), .jegu-body > div, .jegu-body:not(.has-ko), .form-head > span, .form-head:not(.has-ko), .form-line, .vol-colophon'
    );
    const isHangulQuery = /^[\uac00-\ud7a3]+$/.test(query);

    blocks.forEach(blk => {
      const baseEntries = [];
      let baseOffset = 0;
      const walker = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
          const p = node.parentElement;
          if (!p || p.closest('.page-mark, rt, script, style, .guide-section')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      while (walker.nextNode()) {
        const n = walker.currentNode;
        const t = n.nodeValue;
        baseEntries.push({ node: n, text: t, start: baseOffset, end: baseOffset + t.length });
        baseOffset += t.length;
      }
      const prevHits = hits.length;
      const savedHits = hits;
      hits = [];
      highlightInStream(baseEntries, query);
      // 한글 검색어가 원문 한자 블록에서 직접 매칭되지 않았으면 루비 독음(rt) 연속열에서도 검색
      if (isHangulQuery && hits.length === 0 && !blk.classList.contains('ko-block') && !blk.classList.contains('ko-subpara') && !blk.classList.contains('ko-heading') && !blk.classList.contains('ko-span')) {
        // 아직 루비를 만들지 않은 덩어리는 모아 둔 독음에 검색어가 있을 때만 만든다
        const unit = blk.closest('[data-r]');
        if (unit && (unit.dataset.r.replaceAll('.', '').includes(query) || unit.querySelector('.ids-glyph'))) hydrate(unit);
        const rtEntries = [];
        let rtOffset = 0;
        blk.querySelectorAll('ruby').forEach(rb => {
          const rt = rb.querySelector('rt');
          const baseNode = Array.from(rb.childNodes).find(c => c.nodeType === Node.TEXT_NODE);
          if (rt && baseNode && rt.textContent) {
            const t = rt.textContent;
            rtEntries.push({ node: rt.firstChild, markNode: baseNode, text: t, start: rtOffset, end: rtOffset + t.length });
            rtOffset += t.length;
          }
        });
        if (rtEntries.length) {
          const joinedRt = rtEntries.map(e => e.text).join('');
          let pos = joinedRt.indexOf(query);
          const rtMatches = [];
          while (pos !== -1) {
            rtMatches.push([pos, pos + query.length]);
            pos = joinedRt.indexOf(query, pos + query.length);
          }
          for (let m = rtMatches.length - 1; m >= 0; m--) {
            const [mStart, mEnd] = rtMatches[m];
            let firstMark = null;
            for (let i = rtEntries.length - 1; i >= 0; i--) {
              const e = rtEntries[i];
              if (e.end <= mStart || e.start >= mEnd) continue;
              const mark = wrapRangeInTextNode(e.markNode, 0, e.markNode.nodeValue.length);
              firstMark = mark;
            }
            if (firstMark) hits.unshift(firstMark);
          }
        }
      }
      savedHits.push(...hits);
      hits = savedHits;
    });
  }

  function focusHit(index) {
    if (!hits.length) return;
    hits.forEach(h => h.classList.remove('current-hit'));
    hitIdx = (index + hits.length) % hits.length;
    const cur = hits[hitIdx];
    cur.classList.add('current-hit');
    revealElementSection(cur);
    jumpTo(cur);
    searchCount.textContent = (hitIdx + 1) + ' / ' + hits.length;
  }

  // 권별 페이지: 쪽 번호가 어느 파일에 있는지(빌드가 window.SARYE 에 넣어 둔다)
  function fileOfPage(n) {
    const ranges = (window.SARYE && window.SARYE.pageRanges) || [];
    const r = ranges.find(x => n >= x[0] && n <= x[1]);
    return r ? r[2] : null;
  }

  // 전권 검색: 쪽 단위 색인을 처음 필요할 때 한 번만 불러온다
  const globalBox = document.getElementById('globalResults');
  let indexPromise = null;
  function loadIndex() {
    // file:// 로 열면 fetch 가 막히므로 <script> 로 읽는다
    if (!indexPromise) indexPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'search-index.js';
      s.onload = () => resolve(window.SARYE_INDEX);
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return indexPromise;
  }
  const volLabels = { 'vol3.html': '卷三', 'vol4.html': '卷四', 'vol5.html': '卷五', 'vol6.html': '卷六' };
  function runGlobalSearch(q) {
    if (!globalBox) return;
    if (!window.SARYE || q.length < 2 || /^p?\.?\d{3,4}$/i.test(q)) { globalBox.hidden = true; return; }
    loadIndex().then(index => {
      if (searchInput.value.trim() !== q) return;
      const here = location.pathname.split('/').pop() || 'vol3.html';
      const lower = q.toLowerCase();
      const found = index.filter(e => e.v !== here && e.t.toLowerCase().includes(lower));
      globalBox.replaceChildren();
      if (!found.length) { globalBox.hidden = true; return; }
      const head = document.createElement('div');
      head.className = 'global-head';
      head.textContent = '다른 권에서 ' + found.length + '쪽에 있음';
      globalBox.appendChild(head);
      found.slice(0, 40).forEach(e => {
        const at = e.t.toLowerCase().indexOf(lower);
        const snip = e.t.slice(Math.max(0, at - 12), at + q.length + 18);
        const a = document.createElement('a');
        a.href = e.v + '?q=' + encodeURIComponent(q) + '#p' + e.p;
        a.textContent = volLabels[e.v] + ' p.' + e.p + '  ' + snip;
        globalBox.appendChild(a);
      });
      globalBox.hidden = false;
    }).catch(() => { globalBox.hidden = true; });
  }
  document.addEventListener('click', e => {
    if (globalBox && !globalBox.hidden && !globalBox.contains(e.target) && e.target !== searchInput) globalBox.hidden = true;
  });

  function runSearch() {
    const q = searchInput.value.trim();
    clearHighlights();
    if (globalBox) globalBox.hidden = true;
    if (!q) return;
    runGlobalSearch(q);

    // 쪽 번호 점프 (예: 180, p180, p.412)
    const pm = q.match(/^p?\.?(\d{3,4})$/i);
    if (pm) {
      const target = document.getElementById('p' + parseInt(pm[1], 10));
      if (target) {
        const pagesBox = document.getElementById('chkPages');
        if (pagesBox) { pagesBox.checked = true; pagesBox.dispatchEvent(new Event('change')); }
        revealElementSection(target);
        jumpTo(target);
        target.classList.add('flash-target');
        setTimeout(() => target.classList.remove('flash-target'), 1500);
        searchCount.textContent = 'p.' + pm[1] + ' 이동';
      } else {
        const file = fileOfPage(parseInt(pm[1], 10));
        if (file) location.href = file + '#p' + parseInt(pm[1], 10);
        else searchCount.textContent = '쪽 없음';
      }
      return;
    }

    document.querySelectorAll('.volume-section:not(.guide-section)').forEach(sec => {
      highlightTextNodes(sec, q);
    });
    syncRuby();
    if (hits.length > 0) {
      focusHit(0);
    } else {
      searchCount.textContent = '0건';
    }
  }

  let debounceTimer = null;
  searchInput?.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runSearch, 220);
  });

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!hits.length) runSearch();
      else focusHit(e.shiftKey ? hitIdx - 1 : hitIdx + 1);
    }
  });

  prevHitBtn?.addEventListener('click', () => focusHit(hitIdx - 1));
  nextHitBtn?.addEventListener('click', () => focusHit(hitIdx + 1));

  // 스크롤 위치에 따른 목차 활성화
  const tocMap = new Map();
  document.querySelectorAll('.toc-link').forEach(a => {
    const id = a.getAttribute('href')?.slice(1);
    if (id) tocMap.set(id, a);
  });

  const observer = new IntersectionObserver((entries) => {
    if (performance.now() < pinTocUntil) return;
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const link = tocMap.get(entry.target.id);
        if (link) {
          document.querySelectorAll('.toc-link.active').forEach(el => el.classList.remove('active'));
          link.classList.add('active');
        }
      }
    });
  }, { rootMargin: '-12% 0px -78% 0px' });

  document.querySelectorAll('.sec-h2, .sec-h3').forEach(h => observer.observe(h));

  const rubyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const unit = entry.target;
      if (entry.isIntersecting) nearUnits.add(unit); else nearUnits.delete(unit);
      if (entry.isIntersecting && body.dataset.ruby !== 'off') hydrate(unit); else dehydrate(unit);
    });
  }, { rootMargin: '1500px 0px' });
  rubyUnits.forEach(u => rubyObserver.observe(u));

  // 인쇄할 때는 모든 본문에 루비를 만들고, 끝나면 화면 근처만 남긴다
  window.addEventListener('beforeprint', () => { if (body.dataset.ruby !== 'off') rubyUnits.forEach(hydrate); });
  window.addEventListener('afterprint', syncRuby);

  // 접어 둔 그림도 인쇄하고, 끝나면 다시 접는다
  let foldedForPrint = [];
  window.addEventListener('beforeprint', () => {
    foldedForPrint = Array.from(document.querySelectorAll('details.fig-fold:not([open])'));
    foldedForPrint.forEach(d => d.open = true);
  });
  window.addEventListener('afterprint', () => foldedForPrint.forEach(d => d.open = false));

  // 도착한 자리가 접힌 목차 안에 있으면 그 권과 대항목을 펼쳐 지금 위치를 보여 준다
  function revealTocFor(id) {
    const link = document.querySelector('.toc-link[href$="#' + id + '"]');
    if (!link) return;
    const li = link.closest('.toc-item');
    li.closest('.toc-vol-group')?.classList.remove('collapsed');
    const btn = document.querySelector('button.toc-sec-toggle[data-sec="' + li.dataset.sec + '"]');
    if (btn) setSecClosed(btn, false);
  }

  // 다른 권에서 주소(#쪽번호·#제목, ?q=검색어)로 들어왔을 때: 접힌 그림을 펴고 그 자리로 간다
  const arrivedQuery = new URLSearchParams(location.search).get('q');
  const arrivedTarget = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (arrivedQuery && searchInput) {
    searchInput.value = arrivedQuery;
    runSearch();
    // 검색 결과 쪽으로 왔다면 그 쪽 이후의 첫 일치부터 보여 준다
    if (arrivedTarget && hits.length) {
      const k = hits.findIndex(h => arrivedTarget.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING);
      focusHit(k < 0 ? 0 : k);
    }
  } else if (arrivedTarget) {
    revealElementSection(arrivedTarget);
    jumpTo(arrivedTarget);
    revealTocFor(arrivedTarget.id);
  }
})();
