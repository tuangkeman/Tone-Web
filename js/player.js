/* ===== PUTAR OTOMATIS + AUTO-ZOOM + LOOP + TEMPO PER-BIRAMA (ALIRAN KONTINYU) ===== */
const two = (n) => Array(n).fill(2);
const P = {
  A: two(6),
  H: [6, 4, 4, 1, 1],
  X: [1, 1, 1, 1, 4, 2, 1, 1, 1, 1, 2],
  Y: [1, 1, 1, 1, 4, 2, 1, 1, 1, 1, 2],
  Z: [1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 1, 1],
  Q: [1, 1, 1, 1, 4, 4, 4, 0],
  N: Array(6).fill(4 / 3),
  R: [1, 1, 1, 1, 2, 2, 2, 2, 2, 2],
  E: [1, 1, 2, 12],
  F: two(8)
};
const T = [
  [1, 1], 'A', 'H', 'A', 'H', 'A', 'H', 'A', 'A', [4, 4, 4, 4],
  'X', 'Y', 'X', 'Z', 'X', 'Y', 'X', 'Q', 'F', [2, 2, 2, 2, 2, 2, 1, 1, 1, 1],
  'F', 'F', [2, 2, 2, 2, 8, 4], [10, 1, 1],
  'A', 'H', 'A', 'H', 'A', 'H', 'A', 'A',
  'N', 'N', 'N', 'N', 'N', 'N', 'N', [4 / 3, 4 / 3, 4 / 3, .5, .5, 1, 6, 3],
  'X', 'Y', 'X', 'Z', 'X', 'Q', 'Q', 'R', 'E', 'F', [4, 4],
  'R', 'E', 'F', [4, 4, 4, 4]
];

function halt() {
  if (!playing) return;
  playing = false;
  timers.forEach(clearTimeout);
  timers = [];
  Object.keys(held).filter((k) => k[0] === 'a').forEach((k) => up(k));
  document.querySelectorAll('.now').forEach((e) => e.classList.remove('now'));
  document.querySelectorAll('.playbar').forEach((e) => e.classList.remove('playbar'));
  autoZoom = false;
  if (!manualZoom) resetCam();
  ui();
}

function planSong(songIdx, fromSpread = 0) {
  const allBars = [...document.querySelectorAll(`#book .bar[data-song="${songIdx}"]`)]
    .sort((a, b) => +a.dataset.bi - +b.dataset.bi);
  let seq = allBars.map((_, i) => i);
  if (curBook.id === 'jepum') {
    if (songIdx === 0) seq = [...Array(22).keys(), 18, 19, 20, ...Array.from({ length: allBars.length - 22 }, (_, i) => i + 22)];
    if (songIdx === 2) seq = [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, ...Array.from({ length: allBars.length - 8 }, (_, i) => i + 8)];
  }
  let list = seq.map((bi) => ({ barEl: allBars[bi], bi, sp: +allBars[bi].dataset.sp })).filter((x) => x.barEl);
  if (fromSpread > 0) {
    const cut = list.findIndex((x) => x.sp >= fromSpread);
    if (cut > 0) list = list.slice(cut);
  }
  return list;
}

function unitOf(songIdx, barEl) {
  const spd = 100 / $('spd').value;
  if (barEl && barEl.dataset.bpm) {
    return (60000 / (+barEl.dataset.bpm * 4)) * spd;
  }
  if (curBook.id === 'classic') {
    const sg = curBook.songs[songIdx];
    return (60000 / ((sg && sg.bpm ? sg.bpm : 76) * 4)) * spd;
  }
  if (songIdx === 0) return (60000 / 62 / 4) * spd;
  if (songIdx === 1) return (60000 / 146 / 4) * spd;
  if (songIdx === 2) return (60000 / 384) * spd;
  return (60000 / 520) * spd;
}

function auto(fromStart = false) {
  if (!curBook || !spread) return;
  const si = curSongIdx;
  const seq = planSong(si, fromStart ? 0 : spread);
  if (!seq.length) return;

  timers.forEach(clearTimeout);
  timers = [];
  playing = true;
  autoZoom = true;
  ui();
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  let t = 350;
  let curSp = spread;

  if (seq[0].sp !== curSp) {
    const target = seq[0].sp;
    at(t, () => go(target, true));
    curSp = target;
    t += 1350;
  } else {
    requestAnimationFrame(() => focusBar(seq[0].barEl, true));
  }

  for (const item of seq) {
    if (item.sp !== curSp) {
      const nextSp = item.sp;
      at(t, () => go(nextSp, true));
      curSp = nextSp;
      t += 1400;
    }
    const barEl = item.barEl;
    const bi = item.bi;
    const unit = unitOf(si, barEl);
    at(t, () => {
      document.querySelectorAll('.playbar').forEach((e) => e.classList.remove('playbar'));
      barEl.classList.add('playbar');
      focusBar(barEl);
    });
    const elems = [...barEl.querySelectorAll('.n,i')];
    elems.forEach((el, k) => {
      let d = 2;
      if (el.dataset.d !== undefined) d = +el.dataset.d;
      else if (curBook.id === 'jepum' && si === 0) {
        const p = T[bi];
        d = (typeof p === 'string' ? P[p] : p)[k] ?? 0;
      }
      if (el.matches('.n')) {
        const hit = (c, hold, when) => at(when, () => {
          const id = 'a' + uid++;
          down(id, c);
          at(hold, () => up(id));
        });
        const g = el.querySelector('sup');
        if (g) hit(g.textContent, 80, t - 80);
        for (const part of el.querySelectorAll('b, em')) {
          const em = part.tagName === 'EM';
          const hd = el.dataset.hr !== undefined ? +el.dataset[em ? 'hl' : 'hr'] : d;
          for (const c of part.textContent) {
            hit(c, Math.max(hd * unit * 0.95, el.dataset.hr !== undefined ? 120 : (em ? 900 : 150)), t);
          }
        }
        at(t, () => {
          el.classList.add('now');
          at(Math.max(d * unit, 120), () => el.classList.remove('now'));
        });
      }
      t += d * unit;
    });
  }
  at(t + 750, () => {
    if (playing && loopOn) auto(true);
    else halt();
  });
}

$('play').onclick = (e) => {
  e.currentTarget.blur();
  if (playing) halt();
  else { stopLearn(); auto(false); }
};
