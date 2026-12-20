/* ===== MODE BELAJAR + AUTO-ZOOM ===== */
const keysOf = (el, sel) => {
  const k = new Set();
  el.querySelectorAll(sel).forEach((p) => [...p.textContent].forEach((c) => { if (els[c]) k.add(c); }));
  return k;
};

function startLearn() {
  if (!curBook || !spread) return;
  halt();
  const seq = planSong(curSongIdx, spread);
  const steps = [];
  for (const item of seq) {
    item.barEl.querySelectorAll('.n').forEach((el) => {
      const g = keysOf(el, 'sup');
      const k = keysOf(el, 'b,em');
      if (g.size) steps.push({ el, bar: item.barEl, keys: g, sp: item.sp });
      if (k.size) steps.push({ el, bar: item.barEl, keys: k, sp: item.sp });
    });
  }
  if (!steps.length) return;
  autoZoom = true;
  learn = { steps, i: 0, got: new Set(), done: false };
  learnSet(0);
}

function stopLearn() {
  if (!learn) return;
  learn = null;
  clearMarks(true);
  autoZoom = false;
  if (!manualZoom) resetCam();
  ui();
}

function clearMarks(all) {
  document.querySelectorAll('.n.cur,.n.part,.bar.curbar,.hint,.got').forEach((e) => e.classList.remove('cur', 'part', 'curbar', 'hint', 'got'));
  if (all) document.querySelectorAll('.n.ok').forEach((e) => e.classList.remove('ok'));
}

function showHints() {
  document.querySelectorAll('.hint').forEach((e) => e.classList.remove('hint'));
  const Lr = learn;
  if (!Lr || Lr.done || !hintOn) return;
  Lr.steps[Lr.i].keys.forEach((c) => { if (!Lr.got.has(c)) els[c].e.classList.add('hint'); });
}

function learnSet(i) {
  const Lr = learn;
  const prev = Lr.steps[Lr.i];
  clearMarks(false);
  if (i >= Lr.steps.length) {
    Lr.i = Lr.steps.length;
    Lr.done = true;
    ui();
    setTimeout(() => { if (learn === Lr) stopLearn(); }, 2200);
    return;
  }
  const st = Lr.steps[i];
  if (prev && prev.bar !== st.bar) document.querySelectorAll('.n.ok').forEach((e) => e.classList.remove('ok'));
  Lr.i = i;
  Lr.got = new Set();
  const turned = st.sp !== spread;
  if (turned) go(st.sp, true);
  st.el.classList.add('cur');
  st.bar.classList.add('curbar');
  showHints();
  ui();
  if (turned) setTimeout(() => { if (learn === Lr && Lr.i === i) focusBar(st.bar, true); }, 1150);
  else requestAnimationFrame(() => focusBar(st.bar, i === 0));
}

function learnHit(ch) {
  const Lr = learn;
  if (!Lr || Lr.done) return;
  const st = Lr.steps[Lr.i];
  const e = els[ch].e;
  if (st.keys.has(ch)) {
    if (!Lr.got.has(ch)) {
      Lr.got.add(ch);
      e.classList.remove('hint');
      e.classList.add('got');
      st.el.classList.add('part');
    }
    if (Lr.got.size === st.keys.size) {
      const el = st.el;
      el.classList.remove('hit');
      void el.offsetWidth;
      el.classList.add('hit');
      el.classList.add('ok');
      setTimeout(() => el.classList.remove('hit'), 650);
      learnSet(Lr.i + 1);
    }
  } else {
    e.classList.add('bad');
    setTimeout(() => e.classList.remove('bad'), 220);
  }
}
