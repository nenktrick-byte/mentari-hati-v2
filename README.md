# Mentari Hati ☀️

> *"Mentari Hati bukanlah aplikasi yang memiliki banyak fitur. Mentari Hati adalah aplikasi yang membuat orang mudah menemukan satu pelajaran, memahaminya dengan tenang, lalu mempraktikkannya dalam kehidupan sehari-hari."*

## 🎯 Visi & Filosofi Utama

Aplikasi ini dibangun dengan mengedepankan North Star Metric berikut:
- Lebih cepat menemukan materi
- Lebih mudah memahami materi
- Lebih nyaman mempraktikkan materi
- Lebih mudah kembali melanjutkan belajar

Setiap baris kode dibuat agar pengguna lebih fokus pada **pembelajaran**, bukan pada kecanggihan aplikasinya. Antarmuka didesain menggunakan pedoman *Rule of Three* (Maksimal 3 Aksi Utama, 3 Kelompok Info, dan 3 Warna Dominan) untuk menjaga ketenangan pikiran pengguna.

## 🛠️ Teknologi yang Digunakan
Sesuai filosofi kesederhanaan, Mentari Hati tidak dibangun di atas framework yang rumit. 
- **Frontend**: Vanilla HTML5, CSS3, JavaScript murni.
- **Backend/Database**: Firebase (Firestore) & Google Apps Script terintegrasi.
- **Tools**: Python (digunakan untuk *scripting* otomatisasi seperti kategori data dan versi aplikasi).

## 🚀 Cara Menjalankan Secara Lokal (Local Development)
Karena aplikasi ini berbasis murni HTML/JS/CSS, menjalankannya sangat mudah:
1. Pastikan Anda memiliki *local web server* (misalnya XAMPP, WAMP, atau fitur *Live Server* dari VSCode).
2. Simpan folder repositori ini di dalam direktori publik (seperti `htdocs` pada XAMPP).
3. Buka browser dan akses (misal: `http://localhost/app-mentari-hati-v5/`).

## 📁 Struktur Proyek Utama
*   `/css/` - Kumpulan *styling* halaman.
*   `/js/` - Logika utama aplikasi (Core, Firebase, Engine permainan).
*   `/img/` - Aset visual dan logo.
*   `index.html` - Halaman utama (*Home/Landing*).
*   `materi.html` - Layar tempat pengguna membaca/mendengarkan materi.
*   `refleksi.html` - Halaman untuk mencatat kemajuan dan refleksi harian.
*   `games.html` - Kuis pemahaman yang berfokus pada ketenangan (*No Timer Rush*).
*   `admin.html` - Dashboard operasional internal.

---
*Dibuat dengan sepenuh hati untuk membantu setiap orang menjadi pribadi yang lebih baik setiap harinya.*
