import html, json, re, shutil, subprocess, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

KEY_STR = "1!2@34$5%6^78*9(0qQwWeErtTyYuiIoOpPasSdDfgGhHjJklLzZxcCvVbBnm"
STEP_SEMI = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
FIFTHS_MAJOR = {
    -7: "Cb", -6: "Gb", -5: "Db", -4: "Ab", -3: "Eb", -2: "Bb", -1: "F",
     0: "C",   1: "G",   2: "D",   3: "A",   4: "E",   5: "B",   6: "F#", 7: "C#"
}
PALETTE = [
    "#d64538", "#e39b24", "#28a0b8", "#8f5ed4", "#c9386b",
    "#2a9d7c", "#3b62a8", "#d96b27", "#5b8c3e", "#a875e6", "#c44b8a"
]

def tag(el):
    return el.tag.split("}")[-1] if isinstance(el.tag, str) else ""

def find_child(el, name):
    for c in el:
        if tag(c) == name:
            return c
    return None

def child_text(el, name, default=None):
    c = find_child(el, name)
    return c.text.strip() if c is not None and c.text else default

def slugify(text, fallback="lagu-baru"):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s if s else fallback

def load_xml_root(path: Path):
    if path.suffix.lower() == ".mxl":
        with zipfile.ZipFile(path, "r") as zf:
            xml_name = None
            if "META-INF/container.xml" in zf.namelist():
                croot = ET.fromstring(zf.read("META-INF/container.xml"))
                for rf in croot.iter():
                    if tag(rf) == "rootfile" and rf.attrib.get("full-path"):
                        xml_name = rf.attrib["full-path"]
                        break
            if not xml_name:
                for n in zf.namelist():
                    if n.lower().endswith((".musicxml", ".xml")) and not n.startswith("META-INF/"):
                        xml_name = n
                        break
            assert xml_name, f"Isi XML tidak ditemukan di dalam {path.name}"
            return ET.fromstring(zf.read(xml_name))
    return ET.fromstring(path.read_bytes())

def extract_xml_meta(root, fallback_name):
    title = None
    artist = None
    for el in root.iter():
        t = tag(el)
        if t in ("movement-title", "work-title") and el.text and el.text.strip() and not title:
            title = el.text.strip()
        elif t == "creator" and el.text and el.text.strip() and not artist:
            artist = el.text.strip()
    return title or fallback_name, artist or "Unknown Artist"

def midi_to_key(m):
    while m < 36:
        m += 12
    while m > 96:
        m -= 12
    return KEY_STR[m - 36], m

def parse_musicxml(root, default_bpm, transpose=0):
    parts = [c for c in root if tag(c) == "part"]
    assert parts, "Tag <part> tidak ditemukan di MusicXML."
    num_parts = len(parts)

    part_hands = []
    if num_parts == 1:
        part_hands = ["auto"]
    elif num_parts == 2:
        part_hands = ["rh", "lh"]
    else:
        for p in parts:
            midis = []
            has_f_clef = False
            for m in p:
                if tag(m) != "measure":
                    continue
                for c in m:
                    if tag(c) == "attributes":
                        cl = find_child(c, "clef")
                        if cl is not None and child_text(cl, "sign") == "F":
                            has_f_clef = True
                    elif tag(c) == "note" and find_child(c, "pitch") is not None:
                        pt = find_child(c, "pitch")
                        st = child_text(pt, "step", "C")
                        oc = int(child_text(pt, "octave", "4"))
                        al = int(float(child_text(pt, "alter", "0")))
                        midis.append((oc + 1) * 12 + STEP_SEMI[st] + al)
            avg = (sum(midis) / len(midis)) if midis else 60
            part_hands.append("lh" if (has_f_clef or avg < 58) else "rh")

    max_measures = max(sum(1 for m in p if tag(m) == "measure") for p in parts)
    bar_slots = [16] * max_measures
    bar_bpm = [default_bpm] * max_measures
    first_fifths = None
    first_time = "4/4"
    raw_events = []

    for pi, p in enumerate(parts):
        divisions = 1
        beats, beat_type = 4, 4
        cur_slots = 16
        cur_bpm = default_bpm
        measures = [m for m in p if tag(m) == "measure"]

        for mi, meas in enumerate(measures):
            cursor = 0
            last_onset = 0
            for ch in meas:
                t = tag(ch)
                if t == "attributes":
                    d_txt = child_text(ch, "divisions")
                    if d_txt:
                        divisions = max(1, int(float(d_txt)))
                    k_el = find_child(ch, "key")
                    if k_el is not None and first_fifths is None:
                        f_txt = child_text(k_el, "fifths")
                        if f_txt is not None:
                            first_fifths = int(f_txt)
                    tm = find_child(ch, "time")
                    if tm is not None:
                        b_txt = child_text(tm, "beats")
                        bt_txt = child_text(tm, "beat-type")
                        if b_txt and bt_txt and b_txt.isdigit() and bt_txt.isdigit():
                            beats, beat_type = int(b_txt), int(bt_txt)
                            cur_slots = max(4, int(round(beats * (4.0 / beat_type) * 4)))
                            if pi == 0 and mi == 0:
                                first_time = f"{beats}/{beat_type}"
                elif t in ("direction", "sound"):
                    for el in ch.iter():
                        if tag(el) == "sound" and "tempo" in el.attrib:
                            try:
                                cur_bpm = max(40, min(240, int(round(float(el.attrib["tempo"])))))
                            except ValueError:
                                pass
                elif t == "backup":
                    cursor = max(0, cursor - int(float(child_text(ch, "duration", "0"))))
                elif t == "forward":
                    cursor += int(float(child_text(ch, "duration", "0")))
                elif t == "note":
                    if find_child(ch, "grace") is not None:
                        continue
                    dur = int(float(child_text(ch, "duration", "0")))
                    if find_child(ch, "chord") is not None:
                        onset = last_onset
                    else:
                        onset = cursor
                        last_onset = cursor
                        cursor += dur
                    if find_child(ch, "rest") is not None:
                        continue
                    pt = find_child(ch, "pitch")
                    if pt is None:
                        continue
                    st = child_text(pt, "step", "C")
                    oc = int(child_text(pt, "octave", "4"))
                    al = int(float(child_text(pt, "alter", "0")))
                    midi = (oc + 1) * 12 + STEP_SEMI[st] + al + transpose
                    _, midi = midi_to_key(midi)

                    if part_hands[pi] == "auto":
                        staff_txt = child_text(ch, "staff")
                        if staff_txt == "2":
                            hand = "lh"
                        elif staff_txt == "1":
                            hand = "rh"
                        else:
                            hand = "lh" if midi < 60 else "rh"
                    else:
                        hand = part_hands[pi]

                    tie_types = set()
                    for sub in ch:
                        if tag(sub) == "tie" and "type" in sub.attrib:
                            tie_types.add(sub.attrib["type"])
                        elif tag(sub) == "notations":
                            for nt in sub:
                                if tag(nt) == "tied" and "type" in nt.attrib:
                                    tie_types.add(nt.attrib["type"])

                    slot_unit = divisions / 4.0
                    s_start = int(round(onset / slot_unit))
                    s_dur = max(1, int(round(dur / slot_unit)))
                    if 0 <= s_start < cur_slots:
                        raw_events.append((mi, s_start, s_dur, hand, midi, "start" in tie_types, "stop" in tie_types))

            if pi == 0:
                bar_slots[mi] = cur_slots
                bar_bpm[mi] = cur_bpm

    bar_offsets, acc = [], 0
    for sl in bar_slots:
        bar_offsets.append(acc)
        acc += sl

    raw_events.sort(key=lambda e: (bar_offsets[e[0]] + e[1], 0 if e[3] == "rh" else 1, e[4]))
    grid = [[{"rh": [], "lh": []} for _ in range(sl)] for sl in bar_slots]
    open_ties, last_ended = {}, {}

    for mi, s_start, s_dur, hand, midi, is_start, is_stop in raw_events:
        if s_start >= len(grid[mi]):
            continue
        g_start = bar_offsets[mi] + s_start
        tk = (hand, midi)
        if is_stop:
            if tk in open_ties:
                ev = open_ties[tk]
                ev["hold"] = min(24, ev["hold"] + s_dur)
                last_ended[tk] = (g_start + s_dur, ev)
                if not is_start:
                    del open_ties[tk]
                continue
            if tk in last_ended and abs(last_ended[tk][0] - g_start) <= 1:
                ev = last_ended[tk][1]
                ev["hold"] = min(24, ev["hold"] + s_dur)
                last_ended[tk] = (g_start + s_dur, ev)
                if is_start:
                    open_ties[tk] = ev
                continue

        ev = {"midi": midi, "hold": min(24, s_dur)}
        grid[mi][s_start][hand].append(ev)
        last_ended[tk] = (g_start + s_dur, ev)
        if is_start:
            open_ties[tk] = ev

    while len(grid) > 1 and all(not s["rh"] and not s["lh"] for s in grid[-1]):
        grid.pop()
        bar_slots.pop()
        bar_bpm.pop()

    key_name = FIFTHS_MAJOR.get(first_fifths, "C") + " Mayor"
    return grid, bar_slots, bar_bpm, num_parts, key_name, first_time

def render_slot_html(d, rh_evs, lh_evs):
    rh_map, lh_map = {}, {}
    for e in rh_evs:
        rh_map[e["midi"]] = max(rh_map.get(e["midi"], 0), e["hold"])
    for e in lh_evs:
        lh_map[e["midi"]] = max(lh_map.get(e["midi"], 0), e["hold"])

    rh = "".join(KEY_STR[m - 36] for m in sorted(rh_map))
    lh = "".join(KEY_STR[m - 36] for m in sorted(lh_map))
    hr = max(rh_map.values()) if rh_map else 0
    hl = max(lh_map.values()) if lh_map else 0

    if rh and lh:
        return f'<span class="n two" data-d="{d}" data-hr="{hr}" data-hl="{hl}"><b>{rh}</b><em>{lh}</em></span>'
    if rh:
        cls = "chord" if len(rh) > 1 else "one"
        return f'<span class="n {cls}" data-d="{d}" data-hr="{hr}" data-hl="0"><b>{rh}</b></span>'
    return f'<span class="n one" data-d="{d}" data-hr="0" data-hl="{hl}"><em>{lh}</em></span>'

def get_song_slot_info(idx_path: Path, song_key: str):
    txt = idx_path.read_text(encoding="utf-8")
    keys = re.findall(r"window\.__songs\[['\"]([^'\"]+)['\"]\]", txt)
    if song_key in keys:
        return keys.index(song_key), len(keys)
    return len(keys), len(keys) + 1

def update_book_index(idx_path: Path, song_key: str):
    txt = idx_path.read_text(encoding="utf-8")
    if f"'{song_key}'" in txt or f'"{song_key}"' in txt:
        print(f"[SKIP] {song_key} sudah terdaftar di {idx_path}")
        return
    s_pos = txt.find("songs")
    lb = txt.find("[", s_pos)
    depth, rb = 0, -1
    for i in range(lb, len(txt)):
        if txt[i] == "[": depth += 1
        elif txt[i] == "]":
            depth -= 1
            if depth == 0:
                rb = i
                break
    assert rb != -1, f"Array songs tidak valid di {idx_path}"
    before = txt[:rb].rstrip()
    comma = "" if before.endswith(",") or before.endswith("[") else ","
    updated = before + f"{comma}\n    window.__songs['{song_key}']\n  " + txt[rb:]
    idx_path.with_suffix(".js.bak").write_text(txt, encoding="utf-8")
    idx_path.write_text(updated, encoding="utf-8")
    print(f"[OK] Menambahkan {song_key} ke {idx_path}")

def update_index_html(html_path: Path, book_id: str, song_key: str, song_color: str, total_songs: int):
    txt = html_path.read_text(encoding="utf-8")
    orig = txt

    script_src = f"books/{book_id}/{song_key}.js"
    if script_src not in txt:
        anchor = re.search(rf'<script[^>]+src=["\']books/{re.escape(book_id)}/index\.js["\'][^>]*>\s*</script>', txt, re.I)
        assert anchor, f'Tag <script src="books/{book_id}/index.js"> tidak ditemukan di {html_path}'
        txt = txt[:anchor.start()] + f'<script src="{script_src}"></script>\n' + txt[anchor.start():]

    def patch_spine(m):
        blk = m.group(0)
        blk = re.sub(r'(title="Buka buku [^"]*\()\d+(\s*lagu\))', rf'\g<1>{total_songs}\g<2>', blk, flags=re.I)
        blk = re.sub(r'(<span class="spine-sub">)\d+\s*Lagu(</span>)', rf'\g<1>{total_songs} Lagu\g<2>', blk, flags=re.I)
        pm = re.search(r'(<span class="spine-peeks"[^>]*>)(.*?)(</span>)', blk, re.S)
        if pm:
            inner = pm.group(2)
            items = re.findall(r'<i\b[^>]*></i>', inner)
            if len(items) < total_songs:
                items.append(f'<i style="background:{song_color};--ph:17px;--pr:0deg"></i>')
            n = len(items)
            rebuilt = []
            for idx, it in enumerate(items):
                angle = int(round(-15 + (30 * idx / max(1, n - 1)))) if n > 1 else 0
                it = re.sub(r'--pr:[^;"]+', f'--pr:{angle}deg', it)
                rebuilt.append("                " + it)
            new_peeks = pm.group(1) + "\n" + "\n".join(rebuilt) + "\n              " + pm.group(3)
            blk = blk[:pm.start()] + new_peeks + blk[pm.end():]
        return blk

    txt = re.sub(
        rf'<button[^>]*class="[^"]*spine-{re.escape(book_id)}[^"]*"[^>]*>.*?</button>',
        patch_spine, txt, count=1, flags=re.S
    )
    if txt != orig:
        html_path.with_suffix(".html.bak").write_text(orig, encoding="utf-8")
        html_path.write_text(txt, encoding="utf-8")
        print(f"[OK] Memperbarui {html_path} (buku {book_id} -> {total_songs} Lagu)")
    else:
        print(f"[SKIP] {html_path} sudah mutakhir")

def main():
    # 1. Pilih file MusicXML
    xml_files = sorted(
        [p for ext in ("*.musicxml", "*.mxl", "*.xml") for p in Path(".").glob(ext)],
        key=lambda p: p.stat().st_mtime, reverse=True
    )
    assert xml_files, "Tidak ada file .musicxml / .mxl / .xml di folder ini."
    print("\n=== 1. PILIH FILE MUSICXML ===")
    for i, f in enumerate(xml_files, 1):
        print(f"  [{i}] {f.name}")
    pick = input("Pilih nomor file [default 1]: ").strip()
    xml_path = xml_files[int(pick) - 1] if pick.isdigit() and 1 <= int(pick) <= len(xml_files) else xml_files[0]

    # 2. Pilih buku tujuan
    books = sorted(p.parent.name for p in Path("books").glob("*/index.js"))
    assert books, "Tidak ditemukan folder buku di books/*/index.js"
    print("\n=== 2. PILIH BUKU TUJUAN ===")
    for i, b in enumerate(books, 1):
        print(f"  [{i}] {b}")
    bpick = input("Pilih nomor buku [default 1]: ").strip()
    book_id = books[int(bpick) - 1] if bpick.isdigit() and 1 <= int(bpick) <= len(books) else books[0]

    # 3. Isi detail lagu
    root = load_xml_root(xml_path)
    def_title, def_artist = extract_xml_meta(root, xml_path.stem.replace("-", " ").replace("_", " ").title())
    print("\n=== 3. DETAIL LAGU (tekan Enter untuk default) ===")
    song_name = input(f"Judul lagu     [{def_title}]: ").strip() or def_title
    song_artist = input(f"Artis          [{def_artist}]: ").strip() or def_artist
    bpm_in = input("Tempo BPM      [120]: ").strip()
    default_bpm = int(bpm_in) if bpm_in.isdigit() else 120
    tr_in = input("Transpose      [0]: ").strip()
    transpose = int(tr_in) if re.fullmatch(r"[+-]?\d+", tr_in) else 0

    idx_path = Path(f"books/{book_id}/index.js")
    slug = slugify(song_name, fallback=slugify(xml_path.stem))
    def_key = f"{book_id}-{slug}"
    song_key = input(f"ID file lagu   [{def_key}]: ").strip() or def_key

    song_idx, total_songs = get_song_slot_info(idx_path, song_key)
    def_color = PALETTE[song_idx % len(PALETTE)]
    song_color = input(f"Warna tab HEX  [{def_color}]: ").strip() or def_color

    # 4. Konversi & tulis file
    grid, bar_slots, bar_bpm, num_parts, key_name, time_sig = parse_musicxml(root, default_bpm, transpose)

    items_html = []
    total_notes = 0
    for bi, slots in enumerate(grid):
        if bi == 0:
            items_html.append(f'<h2 data-song="{song_idx}">Bagian 1 ({key_name}, {time_sig}, {bar_bpm[0]} BPM)</h2>')
        elif bi % 16 == 0:
            items_html.append(f'<h2 data-song="{song_idx}">Birama {bi + 1}–{min(len(grid), bi + 16)}</h2>')

        sl_count = bar_slots[bi]
        beat_step = 4 if sl_count % 4 == 0 else (3 if sl_count % 3 == 0 else (2 if sl_count % 2 == 0 else sl_count))
        beat_chunks, bar_d_sum = [], 0

        for b0 in range(0, sl_count, beat_step):
            b1 = min(sl_count, b0 + beat_step)
            pts = [t for t in range(b0, b1) if slots[t]["rh"] or slots[t]["lh"]]
            parts_html = []
            if not pts:
                d = b1 - b0
                parts_html.append(f'<i data-d="{d}">—</i>')
                bar_d_sum += d
            else:
                if pts[0] > b0:
                    d = pts[0] - b0
                    parts_html.append(f'<i data-d="{d}">—</i>')
                    bar_d_sum += d
                for k, t in enumerate(pts):
                    nxt = pts[k + 1] if k + 1 < len(pts) else b1
                    d = nxt - t
                    rh_evs, lh_evs = slots[t]["rh"], slots[t]["lh"]
                    total_notes += len(rh_evs) + len(lh_evs)
                    parts_html.append(render_slot_html(d, rh_evs, lh_evs))
                    bar_d_sum += d
            beat_chunks.append('<span class="beat">' + "".join(parts_html) + '</span>')

        items_html.append(
            f'<div class="bar" data-song="{song_idx}" data-bi="{bi}" data-bpm="{bar_bpm[bi]}">'
            f'<span class="no">{bi + 1}</span><div>{"".join(beat_chunks)}</div></div>'
        )

    esc_name = html.escape(song_name)
    esc_artist = html.escape(song_artist)
    song_js = f"""window.__songs = window.__songs || {{}};
window.__songs[{json.dumps(song_key)}] = {{
  book: {json.dumps(book_id)},
  name: {json.dumps(song_name, ensure_ascii=False)},
  artist: {json.dumps(song_artist, ensure_ascii=False)},
  color: {json.dumps(song_color)},
  bpm: {bar_bpm[0]},
  html: `<section class="song-src" data-song="{song_idx}">
<div class="song-head-src"><h1>{esc_name} <small>by {esc_artist}</small></h1><p><span class="n two"><b>J</b><em>8</em></span> dua tangan bareng (kanan | kiri) <span class="n chord">sg</span> satu tangan bareng. Tanpa warna: tangan kanan saja, hijau: kiri saja.</p><p>Aransemen Piano ({key_name}, {time_sig}, {len(grid)} birama, {bar_bpm[0]} BPM). Dikonversi dari MusicXML ({num_parts} part). Huruf besar/simbol = tuts hitam (Shift).</p></div>
<div class="song-items-src">
{chr(10).join(items_html)}
</div>
</section>`
}};
"""

    out_song = Path(f"books/{book_id}/{song_key}.js")
    out_song.write_text(song_js, encoding="utf-8")
    print(f"\n[OK] Membuat {out_song} ({len(grid)} birama, {total_notes} not, data-song={song_idx})")

    update_book_index(idx_path, song_key)
    update_index_html(Path("index.html"), book_id, song_key, song_color, total_songs)

    if shutil.which("node"):
        for jf in (out_song, idx_path):
            res = subprocess.run(["node", "--check", str(jf)], capture_output=True, text=True)
            print(f"[CHECK] {jf}: {'OK' if res.returncode == 0 else res.stderr.strip()}")
    print("\nSelesai! Buka index.html dan tekan Ctrl+Shift+R.")

if __name__ == "__main__":
    main()
