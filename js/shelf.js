/* ===== MOUSE-FOLLOW PARALLAX RAK BUKU ===== */
const shelfWorld = $('shelf-world');
const stageEl = $('stage');
const bookCam = $('book-cam');
const pullStage = $('pull-stage');

const pan = {
  tx: 0, ty: 0, cx: 0, cy: 0,
  trx: 0, try: 0, crx: 0, cry: 0,
  active: false
};

stageEl.addEventListener('mousemove', (e) => {
  if (curBook || opening) return;
  const r = stageEl.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
  const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
  pan.active = true;
  pan.tx = -nx * (r.width * 0.105);
  pan.ty = -ny * (r.height * 0.12);
  pan.try = nx * 3.5;
  pan.trx = -ny * 2.8;
});
stageEl.addEventListener('mouseleave', () => { pan.active = false });
$('panel').addEventListener('mouseenter', () => { pan.active = false });
$('piano').addEventListener('mouseenter', () => { pan.active = false });

function animateShelf() {
  if (!curBook && !opening && pan.active) {
    pan.cx += (pan.tx - pan.cx) * 0.09;
    pan.cy += (pan.ty - pan.cy) * 0.09;
    pan.crx += (pan.trx - pan.crx) * 0.09;
    pan.cry += (pan.try - pan.cry) * 0.09;
    shelfWorld.style.transform =
      `translate3d(${pan.cx.toFixed(2)}px,${pan.cy.toFixed(2)}px,0) ` +
      `rotateX(${pan.crx.toFixed(2)}deg) rotateY(${pan.cry.toFixed(2)}deg)`;
  }
  requestAnimationFrame(animateShelf);
}
requestAnimationFrame(animateShelf);

/* ===== RAK BUKU & ANIMASI 3D TARIK BUKU NYAMPING -> COVER -> GELAP ===== */
function clearOpenTimers() {
  openTimers.forEach(clearTimeout);
  openTimers = [];
  opening = false;
  pullStage.style.display = 'none';
  pullStage.innerHTML = '';
}

function setAccent(col, board) {
  document.documentElement.style.setProperty('--accent', col);
  document.documentElement.style.setProperty('--accent-soft', col + '44');
  if (board) document.documentElement.style.setProperty('--cover-board', board);
}

function calcBookZoom(isOpen) {
  const st = stageEl;
  return Math.min(st.clientWidth / (isOpen ? 1500 : 800), st.clientHeight / 660);
}

function fit() {
  if (!curBook) return;
  baseZoom = calcBookZoom(!!spread);
  const bk = $('book');
  bk.classList.toggle('open', !!spread);
  bk.style.transform = spread
    ? `scale(${baseZoom.toFixed(4)}) translateX(0px)`
    : `scale(${baseZoom.toFixed(4)}) translateX(-360px)`;
  if (isZoomed() && lastFocusBar) {
    requestAnimationFrame(() => focusBar(lastFocusBar, true));
  } else if (!isZoomed()) {
    resetCam();
  }
}

function openBook(id, spineEl) {
  const B = BOOKS[id];
  if (!B || opening) return;
  clearOpenTimers();
  halt();
  stopLearn();
  opening = true;
  pan.active = false;

  const shelf = $('shelf-view');
  shelf.classList.add('locked');

  mountBookDOM(id);
  const zClosed = calcBookZoom(false);
  const w = 720 * zClosed;
  const h = 560 * zClosed;

  const st = stageEl.getBoundingClientRect();
  const sr = spineEl
    ? spineEl.getBoundingClientRect()
    : { left: st.left + st.width / 2 - 24, top: st.top + st.height / 2 - 120, width: 48, height: 240 };

  const scale0 = sr.height / h;
  const thick = Math.max(36, Math.min(58, sr.width / Math.max(scale0, 0.35)));

  const endCx = st.width / 2;
  const endCy = st.height / 2 + 18 * zClosed;
  const startCx = (sr.left - st.left) + sr.width / 2;
  const startCy = (sr.top - st.top) + sr.height / 2;

  pullStage.innerHTML = `
    <div class="pb-wrap" id="pb-wrap" style="width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;">
      <div class="pb-cover ${id}" style="transform:translateZ(${thick / 2}px)">
        <div class="frame">
          <h1 style="font-size:${(76 * zClosed).toFixed(1)}px">${B.title}</h1>
          <p style="font-size:${(17 * zClosed).toFixed(1)}px">${B.sub}</p>
        </div>
      </div>
      <div class="pb-back ${id}" style="transform:rotateY(180deg) translateZ(${thick / 2}px)"></div>
      <div class="pb-spine ${id}" style="width:${thick}px;left:${-thick / 2}px;transform:rotateY(-90deg)">
        <span class="spine-title" style="font-size:${(18.5 / scale0 * scale0 * 1.12).toFixed(1)}px">${B.title}</span>
        <span class="spine-sub">${B.songs.length} Lagu</span>
      </div>
      <div class="pb-pages" style="width:${thick - 4}px;left:${w - (thick - 4) / 2}px;transform:rotateY(90deg)"></div>
      <div class="pb-top" style="height:${thick - 4}px;top:${-(thick - 4) / 2 + 3}px;transform:rotateX(90deg)"></div>
    </div>
  `;

  if (spineEl) {
    spineEl.classList.add('hidden-slot');
    const slot = spineEl.closest('.book-slot');
    if (slot) slot.classList.add('empty');
  }

  pullStage.style.display = 'block';
  const pb = $('pb-wrap');

  const x0 = startCx;
  const y0 = startCy;
  pb.style.transition = 'none';
  pb.style.transform =
    `translate3d(${x0.toFixed(1)}px,${y0.toFixed(1)}px,0px) scale(${scale0.toFixed(4)}) rotateY(90deg) translateX(${(w / 2).toFixed(1)}px)`;
  void pb.offsetWidth;

  const pullX = x0 + (endCx - x0) * 0.18;
  const pullY = y0 - 18;
  const pullScale = Math.min(0.86, scale0 * 1.26);
  pb.style.transition = 'transform .48s cubic-bezier(.22,.85,.3,1)';
  pb.style.transform =
    `translate3d(${pullX.toFixed(1)}px,${pullY.toFixed(1)}px,110px) scale(${pullScale.toFixed(4)}) rotateY(76deg) rotateX(2.5deg) translateX(${(w / 2 * 0.65).toFixed(1)}px)`;

  openTimers.push(setTimeout(() => {
    pb.style.transition = 'transform .68s cubic-bezier(.22,.84,.24,1)';
    pb.style.transform =
      `translate3d(${endCx.toFixed(1)}px,${endCy.toFixed(1)}px,0px) scale(1) rotateY(0deg) rotateX(0deg) translateX(0px)`;
  }, 490));

  openTimers.push(setTimeout(() => {
    bookCam.style.display = 'block';
    fit();
    pullStage.style.display = 'none';
    pullStage.innerHTML = '';
    shelf.classList.add('dimming');
    $('back-shelf').style.display = 'flex';
    opening = false;
  }, 1170));
}
