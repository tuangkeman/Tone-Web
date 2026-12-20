# AGENT.md — Panduan Proyek Tone Web

Dokumen ini menjadi acuan utama bagi agen atau pengembang yang memodifikasi, men-debug, atau menambahkan lagu ke proyek **Tone Web** (aplikasi piano web dengan tampilan rak buku 3D, paginator otomatis, Auto-Play, dan Mode Belajar).

---

## 1. Struktur Folder Proyek

```text
Tone-Web/
├── index.html                          # Struktur rak buku, panel kontrol (#panel), piano (#piano), & urutan <script>
├── css/
│   └── style.css                       # Gaya visual rak 3D, buku, notasi, tuts piano, & animasi spark
├── js/
│   ├── audio.js                        # window.SAMPLES (base64), Web Audio engine, render tuts, & STATE GLOBAL
│   ├── shelf.js                        # Parallax rak mengikuti kursor & animasi 3D tarik buku
│   ├── book.js                         # Paginator (buildBookLayout), zoom kamera, mountBookDOM, showShelf
│   ├── player.js                       # Auto-Play, planSong, unitOf (tempo per-birama), fallback ritme Mitsuha
│   ├── learn.js                        # Mode Belajar (step-by-step), highlight hint, & auto-zoom
│   ├── ui.js                           # Tab lagu, selectSong, sinkronisasi spread, ui(), & navigasi go()
│   └── main.js                         # Ikon SVG, settings(), semua event listener (keyboard, pointer, klik), & showShelf()
└── books/
    ├── jepum/
    │   ├── jepum-theme-mitsuha.js      # song index 0
    │   ├── jepum-grand-escape.js       # song index 1
    │   ├── jepum-sparkle.js            # song index 2
    │   ├── jepum-tada-koe-hitotsu.js   # song index 3
    │   ├── jepum-unravel.js            # song index 4 (baru, 36 birama, G minor)
    │   └── index.js                    # Registrasi window.__books['jepum']
    └── classic/
        ├── classic-mariage-damour.js   # song index 0 (bpm default: 76)
        ├── classic-ballade-no-1.js     # song index 1 (bpm default: 96)
        ├── classic-piano-sonata-no-2.js# song index 2 (bpm default: 120)
        └── index.js                    # Registrasi window.__books['classic']
```

---

## 2. Urutan Muat `<script>` (Wajib Dipertahankan)

Di `index.html`, semua file menggunakan `<script>` klasik (bukan ES module) sehingga berbagi scope global. Urutan muat harus selalu:

1. `js/audio.js` — mendefinisikan `$`, `L`, `SH`, `els`, `live`, `held`, `sus`, `buf`, serta **seluruh state global** (`ac`, `out`, `wet`, `master`, `lp`, `pedal`, `spread`, `timers`, `playing`, `uid`, `curBook`, `curSongIdx`, `leaves`, `learn`, `loopOn`, `hintOn`, `lastVol`, `manualZoom`, `autoZoom`, `lastFocusBar`, `baseZoom`, `openTimers`, `opening`).
2. `js/shelf.js` — bergantung pada `$`, `curBook`, `opening`, `openTimers`.
3. `js/book.js` — bergantung pada `window.__books`, `stageEl`, `bookCam`, `spread`, `curBook`.
4. `js/player.js` — bergantung pada `curBook`, `playing`, `timers`, `down`, `up`, `focusBar`.
5. `js/learn.js` — bergantung pada `learn`, `els`, `planSong`, `focusBar`.
6. `js/ui.js` — bergantung pada `curBook`, `leaves`, `spread`, ikon SVG dari `main.js` saat runtime.
7. Semua file lagu `books/<kategori>/<lagu>.js` **sebelum** `books/<kategori>/index.js`.
8. `js/main.js` — dieksekusi terakhir; memasang listener `keydown`/`keyup`, `pointerup`/`pointercancel`, kontrol `#panel`, klik `.spine`, dan memanggil `showShelf()`.

---

## 3. Daftar Buku & Lagu Terkini

### Buku `jepum` (5 Lagu)
| Index | ID (`window.__songs`) | Judul | Catatan |
| :---: | --- | --- | --- |
| `0` | `jepum-theme-mitsuha` | Theme Mitsuha | Menggunakan fallback ritme tabel `P`/`T` di `js/player.js` & pengulangan birama |
| `1` | `jepum-grand-escape` | Grand Escape | Fallback tempo `146/4` jika birama tanpa `data-bpm` |
| `2` | `jepum-sparkle` | Sparkle | Pengulangan intro di `planSong()`, fallback `384` |
| `3` | `jepum-tada-koe-hitotsu` | Tada Koe Hitotsu | Fallback `520` |
| `4` | `jepum-unravel` | Unravel | 36 birama, warna tab `#c9386b`, `data-bpm` dinamis (66 → 124 → 134–138 → 52 BPM) |

### Buku `classic` (3 Lagu)
| Index | ID (`window.__songs`) | Judul | BPM Default |
| :---: | --- | --- | :---: |
| `0` | `classic-mariage-damour` | Mariage d'Amour | `76` |
| `1` | `classic-ballade-no-1` | Ballade No. 1 | `96` |
| `2` | `classic-piano-sonata-no-2` | Piano Sonata No. 2 | `120` |

---

## 4. Konvensi Menambahkan Lagu Baru

1. **Buat file lagu** di `books/<kategori>/<kategori>-<slug>.js` dengan struktur:
   ```js
   window.__songs = window.__songs || {};
   window.__songs['jepum-judul-lagu'] = {
     book: 'jepum',
     name: "Judul Lagu",
     artist: "Nama Artis",
     color: "#hexwarna",
     html: `<section class="song-src" data-song="INDEX">
       <div class="song-head-src"><h1>Judul Lagu <small>by Artis</small></h1><p>Keterangan...</p></div>
       <div class="song-items-src">
         <h2 data-song="INDEX">Intro</h2>
         <div class="bar" data-song="INDEX" data-bi="0" data-bpm="120">
           <span class="no">1</span>
           <div>
             <span class="beat">
               <span class="n two" data-d="2" data-hr="2" data-hl="4"><b>J</b><em>(</em></span>
               ...
             </span>
           </div>
         </div>
       </div>
     </section>`
   };
   ```
2. **Aturan Notasi & Ritme:**
   * Setiap `.bar` wajib memiliki `data-song`, `data-bi` (urut mulai dari `0`), dan disarankan `data-bpm` eksplisit.
   * Total `data-d` dalam 1 birama 4/4 standar = **`16`** (1 ketuk = 4 unit seperenambelas).
   * Elemen not:
     * `<span class="n one" ...><b>...</b></span>`: tangan kanan saja.
     * `<span class="n one" ...><em>...</em></span>`: tangan kiri saja.
     * `<span class="n two" ...><b>...</b><em>...</em></span>`: dua tangan bersamaan.
     * `<span class="n chord" ...><b>...</b></span>`: akor satu tangan.
     * `<i data-d="N">—</i>`: tanda diam (rest).
   * `data-hr` = durasi tahan tangan kanan; `data-hl` = durasi tahan tangan kiri.
3. **Pemetaan Tuts Keyboard Valid (61 tuts, MIDI 36–96):**
   * Putih (`L`): `1234567890qwertyuiopasdfghjklzxcvbnm`
   * Hitam (`SH` / Shift): `!@$%^*(` dan huruf kapital (`Q W E T Y I O P S D G H J L Z C V B` dst.)
   * Selalu validasi karakter tuts agar tidak ada karakter liar yang gagal berbunyi di `els[ch]`.
4. **Daftarkan di `books/<kategori>/index.js`** (tambahkan `window.__songs['...']` ke array `songs`).
5. **Daftarkan di `index.html`**:
   * Tambahkan `<script src="books/<kategori>/<file>.js"></script>` sebelum `books/<kategori>/index.js`.
   * Perbarui jumlah lagu (`title` dan `.spine-sub`) serta `<i style="background:#...">` di `.spine-peeks` pada punggung buku terkait.

---

## 5. Aturan Kritis & Riwayat Bug yang Sudah Diperbaiki

Jangan sampai hal-hal berikut terulang saat melakukan refactor atau edit otomatis:

1. **Jangan ada tag `<script>` / `</script>` di dalam file `.js`** (khususnya `js/audio.js` di sekitar `window.SAMPLES={...};`). Satu `<script>` liar akan memicu `SyntaxError` dan melumpuhkan piano, parallax, dan klik buku sekaligus.
2. **Jangan duplikasi deklarasi `let` global di `js/main.js`.** Semua variabel state (`curBook`, `curSongIdx`, `leaves`, `learn`, `loopOn`, `hintOn`, `lastVol`, `manualZoom`, `autoZoom`, `lastFocusBar`, `baseZoom`, `openTimers`, `opening`, `spread`) hanya boleh dideklarasikan satu kali di `js/audio.js`. Duplikasi `let` menyebabkan `js/main.js` batal dieksekusi sehingga:
   * Tuts piano stuck berwarna kuning (listener `pointerup` tidak terpasang),
   * Keyboard/keycaps tidak terdeteksi (listener `keydown`/`keyup` tidak terpasang),
   * Klik buku `.spine` tidak merespons.
3. **ID wajib di `#panel` (`index.html`):** `prev`, `next`, `play`, `learn`, `loop`, `zoom-btn`, `vol`, `vol-ico`, `rev`, `len`, `tone`, `spd`, `spd-val`, `hint-btn`, `sus-ind`. Kehilangan tombol seperti `id="next"` akan membuat `js/main.js` dan `ui()` crash.
4. **Default slider `#panel` yang benar:**
   * `#vol`: `min="0" max="100" value="75"`
   * `#rev`: `min="0" max="60" value="16"`
   * `#len`: `min="5" max="100" value="32"`
   * `#tone`: `min="10" max="100" value="70"` (bukan `0`, karena `600 * 2**(0/20)` membuat filter lowpass mendem di 600 Hz)
   * `#spd`: `min="40" max="150" value="100"`
5. **Mode Belajar di `js/audio.js`:** fungsi `down(id, ch)` harus tetap memanggil:
   ```js
   if (learn && id[0] !== 'a') learnHit(ch);
   ```
6. **Pola ritme `P.Z` di `js/player.js`:** array `Z` memiliki **13 elemen** `[1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 1, 1]` (total 16 ketuk) untuk *Theme Mitsuha*.
7. **Ukuran `js/audio.js` sangat besar (~5 MB)** karena berisi base64 sample Salamander Grand Piano. Saat melakukan patch otomatis, selalu strip sementara atau manipulasi hanya bagian setelah `const $=` dan buat cadangan `.bak`.