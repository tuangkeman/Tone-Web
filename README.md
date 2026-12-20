# Piano-Web
piano web yang diplay dibrowser untuk lagu bisa req nanti ku tambahkan

**Tone Web** adalah aplikasi piano web interaktif berbasis HTML, CSS, dan JavaScript murni yang menggabungkan pengalaman bermain grand piano (sample *Salamander Grand Piano*) dengan antarmuka **rak buku partitur 3D**.

---

## Fitur Utama

* **Rak Buku Interaktif 3D:** Efek *parallax* mengikuti gerakan kursor, animasi menarik buku keluar dari rak dalam perspektif 3D, serta navigasi halaman layaknya buku asli.
* **Grand Piano 61 Tuts (Web Audio API):** Mendukung input mouse/sentuh dan keyboard fisik (termasuk tombol *Shift* untuk tuts hitam dan *Spasi* untuk pedal sustain), lengkap dengan efek *spark* visual.
* **Panel Kontrol Audio & Tampilan:** Pengaturan Volume (dengan mute cepat), Reverb, Release/Panjang Nada, Tone (lowpass filter), Kecepatan Tempo (`40%–150%`), Loop, dan Zoom kamera ke birama aktif.
* **Auto-Play Dinamis:** Memutar partitur otomatis dengan perubahan tempo per birama (`data-bpm`), dukungan durasi tahan tangan kanan/kiri terpisah (`data-hr` / `data-hl`), serta *auto-zoom* mengikuti birama yang sedang dimainkan.
* **Mode Belajar Interaktif:** Menuntun pengguna menekan not langkah demi langkah dengan petunjuk warna pada tuts (*hint*) yang bisa diaktifkan atau dimatikan.
* **Paginator Otomatis:** Setiap lagu otomatis dimulai di halaman baru dan mengalir ke halaman berikutnya sesuai tinggi kertas.

---

## Koleksi Buku & Lagu

### Buku Jepum (5 Lagu)
1. **Theme Mitsuha** — RADWIMPS
2. **Grand Escape** — RADWIMPS
3. **Sparkle** — RADWIMPS
4. **Tada Koe Hitotsu** — Rokudenashi
5. **Unravel** — TK from Ling tosite sigure (*G minor, 36 birama, tempo dinamis 66 → 138 → 52 BPM*)

### Buku Classic (3 Lagu)
1. **Mariage d'Amour** — Paul de Senneville (*76 BPM*)
2. **Ballade No. 1** — Frédéric Chopin (*96 BPM*)
3. **Piano Sonata No. 2** — Ludwig van Beethoven (*120 BPM*)

---

## Cara Menjalankan

Tidak memerlukan instalasi *bundler* atau *build tool* apa pun:

1. Unduh atau *clone* folder proyek `Tone-Web`.
2. Buka file `index.html` langsung di browser modern (Chrome, Edge, Firefox, atau Safari).
3. Jika sebelumnya pernah membuka versi lama, tekan **`Ctrl + Shift + R`** (hard refresh) agar browser memuat skrip terbaru.

---

## Kontrol Keyboard

| Input | Fungsi |
| :--- | :--- |
| `1–0`, `Q–P`, `A–L`, `Z–M` | Tuts putih (36 nada, MIDI 36–96) |
| `Shift` + tombol (mis. `!`, `@`, `Q`, `W`) | Tuts hitam (25 nada) |
| `Spasi` (tahan) | Pedal Sustain |
| `Panah Kiri` / `Panah Kanan` | Pindah halaman buku saat buku terbuka |

---

## Struktur Proyek

```text
Tone-Web/
├── index.html          # Struktur utama rak buku, panel kontrol, piano, & pemuatan skrip
├── css/
│   └── style.css       # Gaya visual rak 3D, buku, notasi, & piano
├── js/
│   ├── audio.js        # Sample Salamander Grand Piano (base64), audio engine, & state global
│   ├── shelf.js        # Animasi parallax rak & tarik buku 3D
│   ├── book.js         # Paginator halaman, zoom kamera, & DOM buku
│   ├── player.js       # Engine Auto-Play & tempo per birama
│   ├── learn.js        # Mode Belajar & hint tuts
│   ├── ui.js           # Tab lagu, navigasi halaman, & sinkronisasi tombol
│   └── main.js         # Inisialisasi panel & semua event listener
├── books/
│   ├── jepum/          # File lagu buku Jepum & index.js
│   └── classic/        # File lagu buku Classic & index.js
├── AGENT.md            # Panduan teknis untuk agen / pengembang
└── README.md           # Dokumentasi utama proyek
```

---

## Menambahkan Lagu Baru

1. Buat file baru di `books/<kategori>/<kategori>-<judul>.js` dengan format `window.__songs['...']`.
2. Daftarkan objek lagu tersebut ke array `songs` di `books/<kategori>/index.js`.
3. Tambahkan tag `<script src="books/<kategori>/<file>.js"></script>` di `index.html` **sebelum** `books/<kategori>/index.js`, lalu perbarui label jumlah lagu pada punggung buku terkait.

Detail aturan notasi (`data-d`, `data-hr`, `data-hl`, `data-bpm`), validasi karakter tuts, dan catatan teknis dapat dilihat di **`AGENT.md`**.

---

## Kredit Audio

Menggunakan sample **Salamander Grand Piano** oleh Alexander Holm, berlisensi **CC BY 3.0**.