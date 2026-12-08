"""
Menghasilkan TSV 6 kolom dari kategorisasi_progress.json,
disejajarkan dengan urutan baris CSV Google Sheet.

Kolom output:
  Kol 1: ID Fatwa   (referensi agar tidak salah paste)
  Kol 2: primaryConcept     → paste ke Kolom O Sheet
  Kol 3: secondaryConcepts  → paste ke Kolom P Sheet
  Kol 4: behaviorGap        → paste ke Kolom Q Sheet
  Kol 5: ownershipStage     → paste ke Kolom R Sheet
  Kol 6: confidence         → paste ke Kolom S Sheet

Cara pakai:
  python align_full.py
  -> hasil: hasil_kategori_full_6col.tsv
"""

import csv, io, json, requests

CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQT4sz0OORPYEQZEhbXGv33zR2eYXrypVhKtrqkMxOmVroY41AJV19dShfm4rGnmLQaFoYy9FzpdKC8/pub?gid=0&single=true&output=csv"
PROGRESS_FILE = "kategorisasi_progress.json"
OUTPUT_FILE = "hasil_kategori_full_6col.tsv"

print("Mengunduh data dari Google Sheets...")
text = requests.get(CSV_URL, timeout=60).text
reader = csv.reader(io.StringIO(text))
all_rows = list(reader)
rows = all_rows[1:]  # Skip header
print(f"Total baris CSV (tanpa header): {len(rows)}")

print(f"Memuat data JSON dari {PROGRESS_FILE}...")
with open(PROGRESS_FILE, 'r', encoding='utf-8') as f:
    progress = json.load(f)

# Normalisasi key: buat lookup dengan int agar "006" == "6"
def norm_id(x):
    try:
        return str(int(str(x).strip()))
    except Exception:
        return str(x).strip()

progress_norm = {norm_id(k): v for k, v in progress.items()}
print(f"Total entri JSON (setelah normalisasi): {len(progress_norm)}")

written = 0
matched = 0
empty_rows = 0
new_rows = 0

with open(OUTPUT_FILE, 'w', encoding='utf-8', newline='') as out:
    writer = csv.writer(out, delimiter='\t')

    # Header baris
    writer.writerow([
        'ID Fatwa',
        'Kategori (O)',
        'Kategori 2 (P)',
        'Behavior Gap (Q)',
        'Ownership Stage (R)',
        'Confidence (S)'
    ])

    for i, row in enumerate(rows, start=1):
        _id_raw = str(row[0]).strip() if len(row) > 0 else ''
        _id_norm = norm_id(_id_raw) if _id_raw else ''

        if not _id_raw:
            writer.writerow([f'baris-{i}-kosong', '(kosong)', '', '', '', ''])
            empty_rows += 1
        elif _id_norm in progress_norm:
            res = progress_norm[_id_norm]
            prim  = res.get('primaryConcept', '')
            sec   = ','.join(res.get('secondaryConcepts', []))
            bg    = res.get('behaviorGap', '')
            stage = res.get('ownershipStage', '')
            conf  = res.get('confidence', '')
            writer.writerow([_id_raw, prim, sec, bg, stage, conf])
            matched += 1
        else:
            # ID ada di Sheet tapi belum ada di JSON (materi baru)
            writer.writerow([_id_raw, '(belum dikategorikan)', '', '', '', ''])
            new_rows += 1

        written += 1

print(f"\nSelesai!")
print(f"  Total baris ditulis (+ header) : {written}")
print(f"  Berhasil dicocokkan            : {matched}")
print(f"  Baris tanpa ID                 : {empty_rows}")
print(f"  Materi baru/belum dikategorikan: {new_rows}")
print(f"\nFile tersimpan: {OUTPUT_FILE}")
print("\n--- Cara Paste ke Google Sheet ---")
print("  1. Buka hasil_kategori_full_6col.tsv")
print("  2. Select All -> Copy")
print("  3. Di Google Sheet, klik sel O1 (baris HEADER)")
print("  4. Paste")
print("  5. Verifikasi kolom O (ID) cocok dengan kolom A (ID Sheet)")
print("  6. Setelah yakin benar, hapus kolom O dari Sheet")
print("     -> otomatis P-U bergeser menjadi O-T")
