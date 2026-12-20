/* ===== UI KONTROL, TABS, SELECT SONG, GO ===== */
function layoutTabs() {
  if (!curBook) return;
  const tabs = [...document.querySelectorAll('#tabs .tab')];
  const songs = curBook.songs;
  if (spread === 0) {
    const start = 790;
    const gap = Math.min(44, Math.floor(420 / Math.max(songs.length, 1)));
    tabs.forEach((t, i) => {
      t.style.left = (start + i * gap) + 'px';
      t.style.setProperty('--rot', (-5 + i * 3.2) + 'deg');
      t.style.setProperty('--skew', (-16 + i * 2) + 'deg');
      t.classList.remove('act');
    });
    return;
  }
  let leftIdx = 0;
  let rightIdx = 0;
  tabs.forEach((t, i) => {
    const s0 = songs[i].startSpread;
    const active = (i === curSongIdx);
    t.classList.toggle('act', active);
    if (s0 <= spread) {
      t.style.left = (62 + leftIdx * 40) + 'px';
      t.style.setProperty('--rot', (-8 + leftIdx * 2.5) + 'deg');
      t.style.setProperty('--skew', '-15deg');
      leftIdx++;
    } else {
      t.style.left = (790 + rightIdx * 40) + 'px';
      t.style.setProperty('--rot', (6 + rightIdx * 2.5) + 'deg');
      t.style.setProperty('--skew', '15deg');
      rightIdx++;
    }
  });
}

function highlightActiveSongHead() {
  document.querySelectorAll('#book .song-head').forEach((h) => {
    h.classList.toggle('active-song', +h.dataset.song === curSongIdx);
  });
}

function barsOnSpread(sp) {
  if (!sp) return [];
  return [...document.querySelectorAll(`#book .bar[data-sp="${sp}"]`)];
}

function selectSong(idx, jump = false) {
  if (!curBook || !curBook.songs[idx]) return;
  curSongIdx = idx;
  highlightActiveSongHead();
  if (jump) {
    const targetSp = curBook.songs[idx].startSpread || 1;
    if (targetSp !== spread) go(targetSp);
    else { layoutTabs(); ui(); }
  } else {
    layoutTabs(); ui();
  }
}

function syncSongToSpread(sp) {
  if (!curBook || !sp) return;
  const cur = curBook.songs[curSongIdx];
  if (cur && cur.s.includes(sp)) { highlightActiveSongHead(); return; }
  const found = curBook.songs.findIndex((x) => x.s.includes(sp));
  if (found >= 0) curSongIdx = found;
  highlightActiveSongHead();
}

function ui() {
  const onShelf = !curBook;
  $('prev').disabled = onShelf || !spread;
  $('next').disabled = onShelf || spread === leaves.length;
  $('play').disabled = onShelf || !spread;
  $('loop').disabled = onShelf;
  $('loop').classList.toggle('on', loopOn);
  $('loop').setAttribute('aria-pressed', String(loopOn));
  $('hint-btn').classList.toggle('on', hintOn);
  $('hint-btn').setAttribute('aria-pressed', String(hintOn));

  const zOn = isZoomed();
  $('zoom-btn').disabled = onShelf || !spread;
  $('zoom-btn').classList.toggle('on', zOn);
  $('zoom-btn').innerHTML = zOn ? SVG_ZOOM_OUT : SVG_ZOOM_IN;
  $('zoom-btn').title = zOn ? 'Perkecil tampilan buku' : 'Perbesar tampilan buku';

  if (onShelf) {
    $('play').innerHTML = SVG_BOOK + '<span>Pilih buku di rak</span>';
  } else if (playing) {
    $('play').innerHTML = SVG_STOP + '<span>Stop</span>';
  } else if (spread) {
    const sg = curBook.songs[curSongIdx];
    $('play').innerHTML = SVG_PLAY + '<span>' + (sg ? sg.name : 'Putar') + '</span>';
  } else {
    $('play').innerHTML = SVG_PLAY + '<span>Buka buku dulu</span>';
  }

  $('learn').disabled = onShelf || !spread;
  $('learn').classList.toggle('on', !!learn);
  $('learn').innerHTML = learn
    ? (learn.done ? '<span>🎉 Selesai!</span>' : SVG_STOP + '<span>Belajar ' + learn.i + '/' + learn.steps.length + '</span>')
    : SVG_CAP + '<span>Belajar</span>';
  layoutTabs();
}

function go(n, keep) {
  if (!curBook || n < 0 || n > leaves.length || n === spread) return;
  if (!keep) { halt(); stopLearn(); }
  const ch = leaves.map((_, i) => i).filter((i) => (n > i) !== leaves[i].classList.contains('flip')).sort((a, b) => n > spread ? a - b : b - a);
  spread = n;
  ch.forEach((i, k) => {
    const l = leaves[i];
    const f = n > i;
    l.style.zIndex = 30 + k;
    l.style.transitionDelay = k * 0.1 + 's';
    l.classList.toggle('flip', f);
    setTimeout(() => l.style.zIndex = f ? i + 3 : 20 - i, 1200 + k * 100);
  });
  if (!n) { manualZoom = false; autoZoom = false; resetCam(); }
  else {
    if (!keep) syncSongToSpread(n);
    if (isZoomed()) {
      resetCam();
      if (manualZoom && !playing && !learn) setTimeout(() => focusFirstBarOfSpread(n), 1100);
    }
  }
  fit();
  ui();
}
