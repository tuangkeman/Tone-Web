/* ===== INISIALISASI & EVENT LISTENERS ===== */
const SVG_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.86-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14z"/></svg>';
const SVG_STOP = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
const SVG_BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
const SVG_CAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/></svg>';
const SVG_VOL_HI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>';
const SVG_VOL_LO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
const SVG_VOL_MUTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';
const SVG_ZOOM_IN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';
const SVG_ZOOM_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';


const BOOKS = window.__books || {};

function settings() {
  const v = +$('vol').value;
  master.gain.value = v / 75;
  wet.gain.value = $('rev').value / 100;
  lp.frequency.value = 600 * 2 ** ($('tone').value / 20);
  $('vol-ico').innerHTML = v === 0 ? SVG_VOL_MUTE : v < 45 ? SVG_VOL_LO : SVG_VOL_HI;
  $('spd-val').textContent = $('spd').value + '%';
  document.querySelectorAll('input.pro-range').forEach((p) => paintRange(p));
}

function paintRange(el) {
  const pct = ((+el.value - +el.min) / (+el.max - +el.min)) * 100;
  el.style.setProperty('--pct', pct + '%');
}

settings();
['vol', 'rev', 'len', 'tone', 'spd'].forEach((id) => { $(id).oninput = settings; });
$('vol-ico').onclick = () => {
  const el = $('vol');
  if (+el.value > 0) { lastVol = +el.value; el.value = 0; } else { el.value = lastVol || 75; }
  settings();
};

['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, (e) => up('p' + e.pointerId)));
addEventListener('blur', () => { Object.keys(held).forEach(up); setPedal(false); });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); setPedal(true); return; }
  if (curBook && !opening && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
    e.preventDefault();
    return go(spread + (e.code === 'ArrowLeft' ? -1 : 1));
  }
  const m = e.code.match(/^(?:Digit|Numpad|Key)(\w)$/);
  if (!m) return;
  e.preventDefault();
  if (e.repeat) return;
  const c = m[1].toLowerCase();
  down(e.code, e.shiftKey ? (SH[c] || c.toUpperCase()) : c);
});
addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); setPedal(false); } else up(e.code); });

$('prev').onclick = (e) => { e.currentTarget.blur(); go(spread - 1); };
$('next').onclick = (e) => { e.currentTarget.blur(); go(spread + 1); };
$('back-shelf').onclick = (e) => { e.currentTarget.blur(); showShelf(); };
$('loop').onclick = (e) => { e.currentTarget.blur(); loopOn = !loopOn; ui(); };
$('hint-btn').onclick = (e) => { e.currentTarget.blur(); hintOn = !hintOn; showHints(); ui(); };
$('zoom-btn').onclick = (e) => {
  e.currentTarget.blur();
  if (!curBook || !spread) return;
  if (isZoomed()) { manualZoom = false; autoZoom = false; resetCam(); }
  else { manualZoom = true; focusBar(lastFocusBar || barsOnSpread(spread)[0], true); }
  ui();
};
document.querySelectorAll('.spine').forEach((s) => {
  s.onclick = (e) => {
    e.currentTarget.blur();
    openBook(s.dataset.book, s);
  };
});
addEventListener('resize', fit);

$('learn').onclick = (e) => { e.currentTarget.blur(); learn ? stopLearn() : startLearn(); };

document.addEventListener('click', (e) => {
  const head = e.target.closest && e.target.closest('.song-head');
  if (head && curBook) {
    const si = +head.dataset.song;
    if (!playing && !learn) selectSong(si, false);
    return;
  }
  const bar = e.target.closest && e.target.closest('.bar');
  if (!bar || !curBook) return;
  const si = +bar.dataset.song;
  if (learn && !learn.done) {
    const i = learn.steps.findIndex((x) => x.bar === bar);
    if (i >= 0) { learnSet(i); return; }
  }
  if (!playing && !learn && si !== curSongIdx) selectSong(si, false);
  if (manualZoom && !playing) focusBar(bar, true);
});

showShelf();
