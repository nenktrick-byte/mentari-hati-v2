export default {
    actors: [
        'Staf Pelaksana', 'Kepala Bagian', 'Anggota Tim Proyek',
        'Pegawai Honorer', 'Koordinator Wilayah',
    ],
    goals: [
        'Mensyukuri pencapaian', 'Melihat sisi positif', 'Bersyukur atas fasilitas',
    ],
    coach: [
        'Syukur bukan menunggu semuanya sempurna, tetapi menemukan kebaikan di tengah ketidaksempurnaan.',
        'Orang bersyukur selalu punya lebih dari cukup.',
        'Gratitude is not just a feeling — it\'s a practice.',
        'Setiap hari adalah karunia; syukuri dengan karya terbaik.',
        'Kesulitan mengajarkan kita untuk lebih menghargai kemudahan.',
    ],
    quotes: [
        'Jika kamu bersyukur, pasti Kami akan menambah nikmat kepadamu.',
        'Sesungguhnya manusia itu sangat ingkar nikmat.',
        'Syukuri apa yang ada; hidup adalah anugerah.',
        'Bersyukur membuka pintu rezeki yang tak terduga.',
        'Nikmat terbesar seringkali datang dalam bentuk yang tidak kita harapkan.',
    ],
    verses: [
        {
            surah: 'Ibrahim',
            ayat:  7,
            text:  'Jika kamu bersyukur, pasti Kami akan menambah nikmat kepadamu, dan jika kamu kufur, maka sesungguhnya azab-Ku sangat keras.',
        },
        {
            surah: 'An-Naml',
            ayat:  40,
            text:  'Ini adalah sebagian dari karunia Tuhanku untuk mengujiku apakah aku bersyukur atau kufur.',
        },
    ],
    quiz: [
        {
            question: 'Apa tanda seseorang bersyukur atas pekerjaannya?',
            options:  ['Bekerja dengan semangat dan tidak mengeluh', 'Meminta kenaikan gaji setiap bulan', 'Datang hanya ketika mau', 'Membandingkan gaji dengan orang lain'],
            answer:   0,
        },
        {
            question: 'Surah Ibrahim ayat 7 berisi janji Allah tentang…',
            options:  ['Penambahan nikmat bagi yang bersyukur', 'Ampunan dosa orang beriman', 'Rezeki dari arah yang tidak disangka', 'Kemenangan di hari akhir'],
            answer:   0,
        },
        {
            question: 'Cara terbaik mensyukuri ilmu yang dimiliki adalah…',
            options:  ['Mengamalkan dan mengajarkannya', 'Menyimpannya untuk diri sendiri', 'Memamerkannya kepada orang lain', 'Terus membandingkan dengan orang lain'],
            answer:   0,
        },
        {
            question: 'Sikap syukur di tempat kerja dapat diwujudkan dengan…',
            options:  ['Bekerja dengan tulus dan profesional', 'Sering meminta cuti', 'Menghindar dari tanggung jawab', 'Mencari-cari kelemahan sistem'],
            answer:   0,
        },
        {
            question: 'Lawan dari syukur dalam konteks Islam adalah…',
            options:  ['Kufur nikmat', 'Ikhlas berlebihan', 'Tawakkal berlebih', 'Sabar yang kurang'],
            answer:   0,
        },
    ],
    dilemmas: [
        {
            scenario: "merasa beban pekerjaan semakin berat sementara kompensasi tambahan belum bisa diberikan perusahaan.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Mensyukuri kesempatan mengasah skill dengan tetap memberikan kinerja terbaik.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Bekerja ala kadarnya saja pas dengan gaji pokok yang diterima saat ini.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Banyak mengeluh ke sesama rekan kerja dan menurunkan performa kerja harian.", outcome: "negative" }
            ]
        },
        {
            scenario: "melihat rekan kerja lain memperoleh promosi jabatan, padahal kontribusi kerja Anda dirasa relatif sama.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Mengucapkan selamat dengan tulus dan menjadikannya motivasi pribadi.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Bersikap acuh tak acuh dan mengabaikan pencapaian rekan kerja tersebut.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menaruh rasa dengki dan sengaja menjauhi rekan kerja tersebut.", outcome: "negative" }
            ]
        }
    ]
};
