/* ===== SMART BOTTOM-FIRST CONTINUOUS PAGINATOR ===== */
/* Mengisi halaman sampai bawah benar-benar penuh; lagu berikutnya langsung nyambung di bawah jika masih muat */
/* ===== PAGINATOR: TIAP LAGU BEDA HALAMAN ===== */
const bookCache = {};

function buildBookLayout(bookId) {
  if (bookCache[bookId]) return bookCache[bookId];
  const B = window.__books[bookId];
  const sections = B.songs.map((sg) => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = sg.html;
    return wrapper.firstElementChild;
  }).filter(Boolean);

  const MAX_H = 514;
  const meas = document.createElement('div');
  meas.className = 'face measure-page';
  document.body.append(meas);

  const pages = [];
  const songStartPage = new Array(sections.length).fill(0);
  let curFlow = null;

  function startNewPage() {
    if (curFlow) pages.push(curFlow.innerHTML);
    meas.innerHTML = '<div class="page-flow"></div>';
    curFlow = meas.firstElementChild;
  }
  function fits() {
    return curFlow.offsetHeight <= MAX_H;
  }

  sections.forEach((sec, sIdx) => {
    const headSrc = sec.querySelector('.song-head-src');
    const rawItems = [...sec.querySelector('.song-items-src').children];

    const units = [];
    for (let i = 0; i < rawItems.length; i++) {
      if (rawItems[i].tagName === 'H2' && rawItems[i + 1]) {
        units.push([rawItems[i], rawItems[i + 1]]);
        i++;
      } else {
        units.push([rawItems[i]]);
      }
    }

    startNewPage();
    songStartPage[sIdx] = pages.length;

    const headEl = document.createElement('div');
    headEl.className = 'song-head';
    headEl.dataset.song = String(sIdx);
    headEl.innerHTML = headSrc.innerHTML;

    let activeCols = document.createElement('div');
    activeCols.className = 'cols';
    activeCols.dataset.song = String(sIdx);
    curFlow.append(headEl, activeCols);

    for (let u = 0; u < units.length; u++) {
      const clones = units[u].map((n) => n.cloneNode(true));
      clones.forEach((c) => activeCols.append(c));
      if (!fits()) {
        if (curFlow.querySelectorAll('.bar').length > clones.filter((c) => c.classList.contains('bar')).length) {
          clones.forEach((c) => c.remove());
          startNewPage();
          activeCols = document.createElement('div');
          activeCols.className = 'cols';
          activeCols.dataset.song = String(sIdx);
          clones.forEach((c) => activeCols.append(c));
          curFlow.append(activeCols);
        }
      }
    }
  });

  if (curFlow && curFlow.children.length) pages.push(curFlow.innerHTML);
  meas.remove();

  if (pages.length % 2 === 1) {
    pages.push('<div class="end-page"><span>✦</span><small>Tone Web · ' + B.title + '</small></div>');
  }

  const numSpreads = pages.length / 2;
  const pageWithNum = (inner, num) => `<div class="page-flow">${inner}</div><span class="pg-num">${num}</span>`;

  const parts = [];
  parts.push(`<div class="base"><div class="face">${pageWithNum(pages[pages.length - 1], pages.length)}</div></div>`);
  for (let i = numSpreads - 1; i >= 1; i--) {
    const rightOfPrev = pages[2 * i - 1];
    const leftOfThis = pages[2 * i];
    parts.push(
      `<div class="leaf" id="l${i}">` +
        `<div class="face">${pageWithNum(rightOfPrev, 2 * i)}</div>` +
        `<div class="face back">${pageWithNum(leftOfThis, 2 * i + 1)}</div>` +
      `</div>`
    );
  }
  parts.push(
    `<div class="leaf" id="l0">` +
      `<div class="face ${B.coverCls}"><div class="frame"><h1>${B.title}</h1><p>${B.sub}</p></div></div>` +
      `<div class="face back">${pageWithNum(pages[0], 1)}</div>` +
    `</div>`
  );

  const startSpreads = songStartPage.map((p) => Math.floor(p / 2) + 1);
  const built = { html: parts.join(''), numSpreads, startSpreads };
  bookCache[bookId] = built;
  return built;
}

function isZoomed() {
  return !!(curBook && spread && (autoZoom || manualZoom));
}

function resetCam() {
  lastFocusBar = null;
  bookCam.style.transform = 'translate3d(0,0,0) scale(1)';
}

function getZoomScale() {
  const st = stageEl.getBoundingClientRect();
  return Math.max(1.58, Math.min(2.05, (st.width * 0.72) / Math.max(300, 720 * baseZoom)));
}

function focusBar(barEl, force = false) {
  if (!isZoomed() || !barEl) return;
  if (!force && barEl === lastFocusBar) return;
  lastFocusBar = barEl;

  const st = stageEl.getBoundingClientRect();
  const cx = st.left + st.width / 2;
  const cy = st.top + st.height / 2;
  const cs = getComputedStyle(bookCam).transform;
  const m = (cs && cs !== 'none') ? new DOMMatrix(cs) : new DOMMatrix();
  const curS = m.a || 1;
  const curX = m.e || 0;
  const curY = m.f || 0;

  const r = barEl.getBoundingClientRect();
  if (!r.width || !r.height) return;

  const ux = ((r.left + r.width / 2) - cx - curX) / curS;
  const uy = ((r.top + r.height / 2) - cy - curY) / curS;

  const k = getZoomScale();
  let tx = -ux * k;
  let ty = -uy * k;

  const br = $('book').getBoundingClientRect();
  const bL = (br.left - cx - curX) / curS;
  const bR = (br.right - cx - curX) / curS;
  const bT = (br.top - cy - curY) / curS;
  const bB = (br.bottom - cy - curY) / curS;

  const maxTxL = -(bL * k + st.width * 0.46);
  const minTxR = -(bR * k - st.width * 0.46);
  if (maxTxL >= minTxR) tx = Math.max(minTxR, Math.min(maxTxL, tx));
  else tx = (maxTxL + minTxR) / 2;

  const maxTyT = -(bT * k + st.height * 0.44);
  const minTyB = -(bB * k - st.height * 0.44);
  if (maxTyT >= minTyB) ty = Math.max(minTyB, Math.min(maxTyT, ty));
  else ty = (maxTyT + minTyB) / 2;

  bookCam.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${k.toFixed(3)})`;
}

function focusFirstBarOfSpread(sp = spread) {
  if (!isZoomed() || !sp) return;
  const bars = barsOnSpread(sp);
  if (bars.length) focusBar(bars[0], true);
}

function mountBookDOM(id) {
  const B = BOOKS[id];
  const built = buildBookLayout(id);
  curBook = B;
  spread = 0;
  curSongIdx = 0;
  manualZoom = false;
  autoZoom = false;
  resetCam();
  setAccent(B.accent, B.board);
  $('book').innerHTML = built.html + '<div id="tabs"></div>';
  leaves = [...$('book').querySelectorAll('.leaf')].sort((a, b) => +a.id.slice(1) - +b.id.slice(1));
  leaves.forEach((l, i) => {
    l.classList.remove('flip');
    l.style.transitionDelay = '0s';
    l.style.zIndex = 20 - i;
  });

  B.songs.forEach((sg, idx) => { sg.s = []; sg.startSpread = built.startSpreads[idx] || 1; });
  for (let sp = 1; sp <= leaves.length; sp++) {
    const faces = [
      $('book').querySelector(`#l${sp - 1} .back`),
      sp === leaves.length ? $('book').querySelector('.base .face') : $('book').querySelector(`#l${sp} .face:not(.back)`)
    ];
    faces.forEach((f) => {
      if (!f) return;
      f.querySelectorAll('.bar').forEach((b) => {
        b.dataset.sp = String(sp);
        const si = +b.dataset.song;
        if (B.songs[si] && !B.songs[si].s.includes(sp)) B.songs[si].s.push(sp);
      });
    });
  }

  const cov = $('book').querySelector('.cover');
  if (cov) cov.onclick = () => go(1);

  const tb = $('tabs');
  B.songs.forEach((x, idx) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.style.setProperty('--c', x.color);
    b.dataset.name = x.name;
    b.dataset.song = String(idx);
    b.innerHTML = '<span>' + x.name + '</span>';
    b.title = x.name;
    b.onclick = (e) => {
      e.currentTarget.blur();
      selectSong(idx, true);
    };
    tb.append(b);
  });

  fit();
  layoutTabs();
  highlightActiveSongHead();
  ui();
}

function showShelf() {
  clearOpenTimers();
  halt();
  stopLearn();
  curBook = null;
  leaves = [];
  spread = 0;
  manualZoom = false;
  autoZoom = false;
  bookCam.style.transition = '';
  bookCam.style.opacity = '1';
  resetCam();
  setAccent('#b88940', '#470c12');
  bookCam.style.display = 'none';
  $('back-shelf').style.display = 'none';
  document.querySelectorAll('.book-slot').forEach((s) => s.classList.remove('empty'));
  document.querySelectorAll('.spine').forEach((s) => s.classList.remove('hidden-slot'));
  $('shelf-view').classList.remove('dimming', 'locked');
  ui();
}
