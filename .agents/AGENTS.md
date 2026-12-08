# Aturan Pengembangan & Filosofi Desain Mentari Hati

Dokumen ini berisi prinsip arsitektur, panduan desain antarmuka, dan checklist evaluasi fitur yang wajib dipatuhi oleh seluruh AI agent dalam pengembangan aplikasi Mentari Hati.

---

## 🎯 Visi & Filosofi Utama

> **"Mentari Hati bukanlah aplikasi yang memiliki banyak fitur. Mentari Hati adalah aplikasi yang membuat orang mudah menemukan satu pelajaran, memahaminya dengan tenang, lalu mempraktikkannya dalam kehidupan sehari-hari."**

Setiap kali ingin menambahkan atau mengubah sesuatu, tanyakan:
**"Apa yang bisa kita hilangkan/sederhanakan tanpa mengurangi manfaat nyata?"** (Bukan menambah kerumitan, tetapi menyempurnakan kesederhanaan).

---

## 🧭 Filosofi Pengambilan Keputusan

Saat ada dua solusi yang sama-sama benar, pilih dengan urutan prioritas berikut:
1.  **Pilih yang lebih sederhana.**
2.  **Pilih yang membutuhkan lebih sedikit klik (efisiensi navigasi).**
3.  **Pilih yang lebih cepat dimuat (performa).**
4.  **Pilih yang lebih mudah dipelihara 5 tahun ke depan (maintainability).**

---

## 📏 Aturan Desain: Rule of Three

Dalam satu layar/antarmuka pengguna, tidak boleh ada lebih dari:
1.  **3 Aksi Utama** (e.g., Cari, Lanjutkan Membaca, Telusuri Materi).
2.  **3 Kelompok Informasi** (e.g., Informasi Detail, Pilihan Format Baca/Dengar, Kuis Pemahaman).
3.  **3 Warna Dominan** (Menjaga konsistensi estetika yang menenangkan dan premium).

---

## ⭐ North Star

Setiap perubahan pada Mentari Hati harus meningkatkan minimal salah satu dari empat hal berikut:
*   **Lebih cepat menemukan materi**
*   **Lebih mudah memahami materi**
*   **Lebih nyaman mempraktikkan materi**
*   **Lebih mudah kembali melanjutkan belajar**

Jika perubahan tidak meningkatkan salah satu dari empat hal tersebut, maka perubahan tersebut **bukan** prioritas.

---

## 🔍 Checklist Evaluasi Sebelum Menambah Fitur

Sebelum merencanakan atau menulis kode untuk fitur baru, wajib lolos 3 pertanyaan berikut:
1.  **5-Second Rule**: Apakah pengguna baru dapat langsung memahami cara memakai fitur ini dalam 5 detik tanpa penjelasan?
2.  **Essential Value**: Jika fitur ini dihapus, apakah esensi dan manfaat utama aplikasi benar-benar berkurang?
3.  **Learning Over Tech**: Apakah fitur ini membantu pengguna belajar dan bertumbuh secara nyata, atau hanya membuat aplikasi terlihat lebih canggih?

Jika salah satu jawabannya **tidak**, fitur tersebut harus ditunda/dibatalkan. Fokus pengembangan diprioritaskan pada **Refinement** (kecepatan loading, kehalusan transisi, kemudahan membaca di mobile, kenyamanan audio, dan akurasi konten).

---

## 🚫 Anti Goals

Mentari Hati **bukan** bertujuan menjadi:
*   Super App
*   Social Media
*   Learning Management System (LMS)
*   AI Chat yang menggantikan proses tadabbur
*   Dashboard penuh grafik
*   Aplikasi dengan fitur terbanyak

---

## 🤖 AI Development Guardrails

AI Assistant tidak boleh secara otomatis mengusulkan:
*   Penambahan halaman baru
*   Penambahan menu baru
*   Penambahan dashboard baru
*   Penambahan database baru
*   Penambahan dependency/library baru

Kecuali memang mutlak diperlukan untuk menyelesaikan kebutuhan pengguna yang tidak dapat diselesaikan dengan arsitektur yang sudah ada.

Prioritas tindakan AI:
1.  **Reuse** (Gunakan kembali kode/arsitektur yang ada)
2.  **Refactor** (Perbaiki struktur tanpa merusak alur)
3.  **Simplify** (Sederhanakan kode yang rumit)
4.  **Baru Create** (Buat baru hanya jika 3 langkah di atas tidak memungkinkan)

---

> **"Setiap baris kode harus membuat pengguna lebih fokus pada pembelajaran, bukan lebih fokus pada aplikasi."**
