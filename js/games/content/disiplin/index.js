export default {
    actors: [
        'Pegawai Berprestasi', 'Kepala Divisi', 'Koordinator Lapangan',
        'Staf Administrasi', 'Supervisor Shift',
    ],
    goals: [
        'Ketepatan waktu', 'Konsistensi kinerja', 'Kepatuhan prosedur',
    ],
    coach: [
        'Disiplin bukan penjara — ia adalah kebebasan yang terstruktur.',
        'Konsistensi kecil setiap hari menghasilkan perubahan besar.',
        'Orang disiplin tidak menunggu motivasi; mereka bertindak.',
        'Aturan dibuat bukan untuk membatasi, tetapi untuk melindungi.',
        'Waktu yang terbuang tidak bisa dikembalikan — gunakan sebaik-baiknya.',
    ],
    quotes: [
        'Disiplin adalah jembatan antara tujuan dan pencapaian.',
        'Kemenangan bukan milik orang cerdas, tetapi milik orang yang konsisten.',
        'Setiap kebiasaan baik adalah tabungan untuk masa depan.',
        'Orang yang disiplin dihormati bahkan oleh mereka yang tidak menyukainya.',
        'Tepat waktu adalah bentuk penghormatan kepada orang lain.',
    ],
    verses: [
        {
            surah: 'Al-Ashr',
            ayat:  1,
            text:  'Demi masa, sesungguhnya manusia benar-benar berada dalam kerugian.',
        },
        {
            surah: 'An-Nisa',
            ayat:  103,
            text:  'Sesungguhnya shalat itu adalah kewajiban yang ditentukan waktunya atas orang-orang yang beriman.',
        },
    ],
    quiz: [
        {
            question: 'Pegawai yang selalu hadir tepat waktu menunjukkan nilai…',
            options:  ['Disiplin dan profesionalisme', 'Rasa takut pada atasan', 'Tidak ada kegiatan lain', 'Tinggal dekat kantor'],
            answer:   0,
        },
        {
            question: 'Surah Al-Ashr mengajarkan pentingnya…',
            options:  ['Menghargai waktu', 'Berdoa setiap saat', 'Membaca Al-Quran', 'Bekerja keras tanpa henti'],
            answer:   0,
        },
        {
            question: 'Apa dampak positif disiplin bagi sebuah organisasi?',
            options:  ['Meningkatkan produktivitas dan kepercayaan', 'Membuat semua orang takut', 'Menghilangkan kreativitas', 'Memperlambat inovasi'],
            answer:   0,
        },
        {
            question: 'Manakah contoh disiplin dalam konteks kerja?',
            options:  ['Menyelesaikan laporan sebelum deadline', 'Datang saat diingatkan', 'Bekerja hanya jika diawasi', 'Mengikuti aturan sesekali saja'],
            answer:   0,
        },
        {
            question: 'Bentuk disiplin paling mendasar di lingkungan kerja adalah…',
            options:  ['Tepat waktu dan mengikuti prosedur', 'Bekerja paling lama', 'Tidak pernah istirahat', 'Selalu mengikuti perintah tanpa pertanyaan'],
            answer:   0,
        },
    ],
    dilemmas: [
        {
            scenario: "menghapi tenggat waktu laporan yang sangat ketat, sementara rekan kerja terus mengajak bersenda gurau di jam kerja.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Menolak ajakan dengan sopan dan fokus menyelesaikan laporan tepat waktu.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Ikut bersantai sejenak lalu berencana lembur malam hari demi mengejar deadline.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menunda pekerjaan sepenuhnya dan membiarkan laporan diserahkan terlambat.", outcome: "negative" }
            ]
        },
        {
            scenario: "melihat Standar Operasional Prosedur (SOP) kerja lambat, sedangkan ada cara pintas yang melanggar ketentuan.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Tetap konsisten mematuhi SOP demi menjaga keselamatan dan kualitas hasil kerja.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Mengikuti SOP hanya saat diawasi ketat oleh kepala bagian saja.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menggunakan cara instan secara rutin untuk menghemat waktu pribadi.", outcome: "negative" }
            ]
        }
    ]
};
