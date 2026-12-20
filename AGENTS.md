# Tone Web — Project Structure & Reconstruction Guide

Dokumen ini membantu agen memahami arsitektur project tanpa harus membaca semua file sumber. Tujuan: mengurangi token yang dibutuhkan saat membaca/memodifikasi project.

## 1. Struktur Folder

```
Tone-Web/
├── index.html              ← Entry point. Muat CSS + semua JS dalam urutan tertentu.
├── Tone-web.html           ← File asli (backup, tidak digunakan lagi)
├── AGENTS.md               ← Dokumentasi ini
├── css/
│   └── style.css           ← Semua CSS (diekstrak dari Tone-web.html baris 7-668)
├── js/
│   ├── audio.js            ← Audio engine: SAMPLES (5MB base64), AudioContext, tombol piano, play/stop/pedal
│   ├── shelf.js            ← Rak buku: parallax mouse, animasi tarik buku 3D, fit()
│   ├── book.js             ← Layout buku: buildBookLayout, mountBookDOM, pagination, halaman
│   ├── player.js           ← Auto-play: planSong, unitOf, auto, halt, tempo per-birama
│   ├── learn.js            ← Mode belajar: startLearn, learnSet, learnHit, showHints
│   └── ui.js               ← Kontrol UI: layoutTabs, selectSong, go, syncSongToSpread, ui()
├── books/
│   ├── jepum/              ← Kategori "Jepum" (4 lagu)
│   │   ├── index.js        ← Daftar buku + referensi ke file lagu (window.__books['jepum'])
│   │   ├── jepum-theme-mitsuha.js
│   │   ├── jepum-grand-escape.js
│   │   ├── jepum-sparkle.js
│   │   └── jepum-tada-koe-hitotsu.js
│   └── classic/            ← Kategori "Classic" (3 lagu)
│       ├── index.js
│       ├── classic-mariage-damour.js
│       ├── classic-ballade-no-1.js
│       └── classic-piano-sonata-no-2.js
└── .github/
```

## 2. Urutan Muat Script (index.html)

Penting: `main.js` harus dimuat **terakhir** karena bergantung pada `window.__books` yang diisi oleh file buku.

```html
<script src="js/audio.js"></script>      // 1. Audio engine + tombol piano
<script src="js/shelf.js"></script>      // 2. Rak buku + animasi
<script src="js/book.js"></script>       // 3. Layout buku + pagination
<script src="js/player.js"></script>     // 4. Auto-play engine
<script src="js/learn.js"></script>      // 5. Mode belajar
<script src="js/ui.js"></script>         // 6. Kontrol UI + navigasi
<!-- File lagu per kategori (urutan bebas, sebelum index buku) -->
<script src="books/jepum/*.js"></script>
<script src="books/jepum/index.js"></script>
<script src="books/classic/*.js"></script>
<script src="books/classic/index.js"></script>
<script src="js/main.js"></script>       // 7. Inisialisasi akhir + BOOKS = window.__books
```

## 3. Tanggung Jawab Setiap File JS

| File | Fungsi Utama | Digunakan Oleh |
|------|-------------|----------------|
| `audio.js` | `window.SAMPLES`, `init()`, `play(ch)`, `down(id,ch)`, `up(id)`, `setPedal(on)`, `stop(ch)` | Semua file yang butuh suara |
| `shelf.js` | `animateShelf()`, `openBook(id, spineEl)`, `fit()`, `calcBookZoom()`, `setAccent()`, `clearOpenTimers()` | `main.js`, `book.js` |
| `book.js` | `buildBookLayout(bookId)`, `mountBookDOM(id)`, `showShelf()`, `isZoomed()`, `focusBar()`, `resetCam()` | `main.js`, `ui.js`, `player.js`, `learn.js` |
| `player.js` | `auto(fromStart)`, `planSong(songIdx, fromSpread)`, `unitOf(songIdx, barEl)`, `halt()` | `main.js`, `learn.js` |
| `learn.js` | `startLearn()`, `stopLearn()`, `learnSet(i)`, `learnHit(ch)`, `showHints()`, `clearMarks()` | `main.js`, `ui.js` |
| `ui.js` | `layoutTabs()`, `selectSong(idx, jump)`, `go(n, keep)`, `syncSongToSpread(sp)`, `ui()`, `barsOnSpread(sp)` | `main.js`, `book.js`, `learn.js`, `player.js` |
| `main.js` | `BOOKS = window.__books`, event listeners (keydown, click, resize), `showShelf()` awal | Semua file |

## 4. Variabel Global Utama (didefinisikan di `main.js`)

| Variabel | Tipe | Keterangan |
|----------|------|------------|
| `BOOKS` | object | `window.__books`, berisi semua kategori dan lagu |
| `curBook` | object | Buku yang sedang dibuka (null jika di rak) |
| `curSongIdx` | number | Index lagu aktif dalam `curBook.songs` |
| `leaves` | array | Elemen `.leaf` (halaman buku) yang diurutkan |
| `spread` | number | Spread saat ini (0 = buku tertutup) |
| `learn` | object|null | State mode belajar (null jika tidak aktif) |
| `loopOn`, `hintOn`, `manualZoom`, `autoZoom` | boolean | Toggle UI |
| `playing` | boolean | Apakah lagu sedang diputar otomatis |
| `held`, `live`, `sus` | object/Set | State tombol piano yang ditekan |
| `buf` | object | Buffer audio yang sudah didekode |
| `timers` | array | Timer auto-play (untuk dihentikan via `halt()`) |

## 5. Data Flow Utama

```
Klik spine di rak
    → openBook(id, spineEl) [shelf.js]
        → mountBookDOM(id) [book.js]
            → buildBookLayout(id) [book.js]  ← baca window.__books[id].songs[].html
            → render halaman + cover + tabs
        → animasi tarik buku 3D [shelf.js]
        → fit() [shelf.js]

Pilih lagu (tab / klik song-head)
    → selectSong(idx, jump) [ui.js]
        → go(targetSpread) [ui.js]  ← balik halaman
        → layoutTabs(), highlightActiveSongHead()

Putar otomatis (tombol play)
    → auto(false) [player.js]
        → planSong(songIdx, spread)  ← urutan birama lintas halaman
        → per bar: go(nextSpread, true) [ui.js] jika pindah halaman
        → focusBar(barEl) [book.js]  ← zoom kamera ke birama
        → down('a'+id, ch) / up(id) [audio.js]  ← nyunyikan tombol

Mode belajar
    → startLearn() [learn.js]
        → learnSet(i) [learn.js]  ← go(st.sp, true) jika pindah halaman
        → learnHit(ch) [learn.js]  ← validasi tombol yang ditekan user
```

## 6. Cara Menambah Lagu Baru (Tanpa Sentuh Kode Inti)

### Langkah 1: Buat file lagu di folder kategori

Contoh: `books/jepum/lagu-baru.js`

```js
window.__songs = window.__songs || {};
window.__songs['jepum-lagu-baru'] = {
  book: 'jepum',
  name: 'Nama Lagu',
  artist: 'Nama Penyanyi',
  color: '#hexwarna',
  html: `<section class="song-src" data-song="0">
    <div class="song-head-src">
      <h1>Nama Lagu <small>by Penyanyi</small></h1>
      <p>Petunjuk permainan...</p>
    </div>
    <div class="song-items-src">
      <h2 data-song="0">Bagian A</h2>
      <div class="bar" data-song="0" data-bi="0">
        <span class="no">1</span>
        <div>
          <span class="beat"><span class="n two"><b>f</b><em>i</em></span></span>
        </div>
      </div>
      <!-- lebih banyak .bar -->
    </div>
  </section>`
};
```

### Langkah 2: Register di `books/<kategori>/index.js`

```js
window.__books = window.__books || {};
window.__books['jepum'] = {
  id: 'jepum',
  title: 'Jepum',
  sub: 'klik untuk membuka',
  accent: '#b11d25',
  board: '#4c0b12',
  coverCls: 'cover',
  songs: [
    window.__songs['jepum-theme-mitsuha'],
    window.__songs['jepum-grand-escape'],
    window.__songs['jepum-sparkle'],
    window.__songs['jepum-tada-koe-hitotsu'],
    window.__songs['jepum-lagu-baru']   // ← tambahkan di sini
  ]
};
```

### Langkah 3: Tambah `<script>` di `index.html`

```html
<script src="books/jepum/lagu-baru.js"></script>
<script src="books/jepum/index.js"></script>
```

### Langkah 4 (opsional): Tambah slot buku di rak di `index.html`

Jika kategori baru, tambah `<div class="book-slot">` dengan `<button class="spine" data-book="kategori-baru">` di dalam `<div class="tier-main">` atau tier lain.

## 7. Format Data Lagu (HTML di dalam file JS)

Setiap lagu adalah `<section class="song-src">` dengan dua div anak:

- `.song-head-src` → judul, artis, petunjuk (dijadikan `.song-head` di halaman)
- `.song-items-src` → berisi `<h2>` (subjudul bagian) dan `<div class="bar">` (birama)

Setiap `.bar` butuh atribut:
- `data-song="<index>"` — index lagu dalam array `songs`
- `data-bi="<index>"` — index birama dalam lagu
- `data-bpm="<angka>"` (opsional) — tempo override per birama

Setiap not di dalam `.bar`:
- `<span class="n two"><b>f</b><em>i</em></span>` — `two` = dua tangan, `b` = tangan kanan, `em` = tangan kiri
- `<span class="n chord">sh</span>` — akor (satu tangan bareng)
- `<span class="n left">w</span>` — tangan kiri saja
- `sup` di dalam `.n` — not hias (sentil)
- `data-d`, `data-hr`, `data-hl` — durasi dan highlight per not

## 8. Fungsi Kunci yang Paling Sering Dibaca

Jika agen hanya perlu memahami alur utama, baca fungsi ini:

1. `mountBookDOM(id)` di `book.js` — membangun DOM buku dari data lagu
2. `selectSong(idx, jump)` di `ui.js` — memilih lagu dan pindah halaman
3. `auto(fromStart)` di `player.js` — engine auto-play utama
4. `openBook(id, spineEl)` di `shelf.js` — membuka buku dari rak
5. `go(n, keep)` di `ui.js` — navigasi halaman (balik lembar)
6. `buildBookLayout(bookId)` di `book.js` — pagination halaman buku

## 9. Catatan Penting

- `window.__books` diisi oleh `books/*/index.js`, lalu dibaca oleh `main.js` sebagai `BOOKS`.
- `window.__songs` diisi oleh setiap file lagu individual, lalu direferensi oleh `books/*/index.js`.
- File `audio.js` berisi `window.SAMPLES` yang sangat besar (~5MB base64). Jangan edit secara manual.
- Semua file lolos diagnostics (tidak ada error/peringatan).
- Project bisa dibuka langsung via `file://` (tidak perlu build step atau server).

## 10. Perbaikan Bug (Reconstruction)

- `book.js` `mountBookDOM`: properti tab berubah dari `x.c`/`x.n` → `x.color`/`x.name` (sesuai data `__songs`).
- `ui.js` `ui()`: `sg.n` → `sg.name` untuk teks tombol play.
- `player.js` `unitOf()`: `sg.bpm` ditangani via `Object.assign` di `books/classic/index.js` (bpm: 76, 96, 120).
- `books/classic/index.js`: menambahkan `bpm` ke setiap lagu classic agar tempo per-birama benar.
