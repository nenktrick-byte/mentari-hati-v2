/**
 * Content Pack: Amanah (Kepercayaan & Tanggung Jawab)
 *
 * Satu file per kategori — tidak dibagi menjadi actors.js, goals.js, dll.
 * Semua data tersedia via content API di content/index.js.
 */
export default {
    actors: [
        'Bendahara', 'Supervisor', 'Staf Keuangan', 'Kepala Seksi',
        'Pegawai Baru', 'Auditor Internal', 'Manajer Proyek',
    ],
    goals: [
        'Transparansi laporan', 'Menjaga kepercayaan atasan',
        'Pengelolaan amanah publik', 'Pertanggungjawaban anggaran',
    ],
    coach: [
        'Amanah bukan sekadar kata — ia adalah karakter yang teruji.',
        'Orang yang dipercaya adalah orang yang jujur bahkan ketika tidak ada yang melihat.',
        'Menjaga amanah adalah kunci keberkahan dalam pekerjaan.',
        'Sekecil apapun tanggung jawabmu, selesaikan dengan sepenuh hati.',
        'Kepercayaan dibangun bertahun-tahun, tapi bisa runtuh dalam satu detik.',
        'Pemimpin sejati dipilih karena amanahnya, bukan karena jabatannya.',
    ],
    quotes: [
        'Sesungguhnya Allah menyuruh kamu menyampaikan amanat kepada yang berhak menerimanya.',
        'Dan janganlah kamu mengkhianati Allah dan Rasul, sedang kamu mengetahui.',
        'Barangsiapa yang tidak dapat dipercaya dalam urusan kecil, tidak akan dipercaya dalam urusan besar.',
        'Orang beriman adalah orang yang memelihara amanahnya.',
        'Amanah adalah mahkota seorang hamba di sisi Allah.',
        'Kejujuran membawa ketenangan, kebohongan membawa kegelisahan.',
    ],
    verses: [
        {
            surah: 'An-Nisa',
            ayat:  58,
            text:  'Sesungguhnya Allah menyuruh kamu menyampaikan amanat kepada yang berhak menerimanya.',
        },
        {
            surah: 'Al-Anfal',
            ayat:  27,
            text:  'Janganlah kamu mengkhianati Allah dan Rasul, dan janganlah kamu mengkhianati amanat yang dipercayakan kepadamu.',
        },
        {
            surah: 'Al-Mu\'minun',
            ayat:  8,
            text:  'Dan orang-orang yang memelihara amanat-amanat dan janjinya.',
        },
    ],
    quiz: [
        {
            question: 'Apa yang harus dilakukan seorang bendahara ketika menemukan selisih dalam laporan keuangan?',
            options:  ['Melaporkan kepada atasan segera', 'Menyesuaikan angka agar seimbang', 'Menunggu akhir bulan', 'Mengabaikannya'],
            answer:   0,
        },
        {
            question: 'Sifat amanah dalam Islam paling dekat artinya dengan…',
            options:  ['Kepercayaan & tanggung jawab', 'Kecepatan kerja', 'Kepatuhan buta', 'Efisiensi anggaran'],
            answer:   0,
        },
        {
            question: 'Surah An-Nisa ayat 58 berisi perintah untuk…',
            options:  ['Menyampaikan amanat kepada yang berhak', 'Membayar zakat tepat waktu', 'Mendirikan sholat berjamaah', 'Menghormati orang tua'],
            answer:   0,
        },
        {
            question: 'Mana dari berikut ini yang merupakan contoh pengkhianatan amanah di tempat kerja?',
            options:  ['Memanipulasi laporan', 'Melapor tepat waktu', 'Meminta izin sebelum pergi', 'Menyelesaikan tugas lebih awal'],
            answer:   0,
        },
        {
            question: 'Dampak jangka panjang dari tidak amanah adalah…',
            options:  ['Kehilangan kepercayaan', 'Promosi cepat', 'Lebih banyak waktu luang', 'Pekerjaan lebih ringan'],
            answer:   0,
        },
    ],
    dilemmas: [
        {
            scenario: "menemukan selisih dalam laporan anggaran tahunan yang dikelola bersama tim.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Melaporkan selisih secara transparan meskipun ada risiko tim ditegur.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Membahasnya secara internal saja dan mencari solusi tanpa melibatkan manajemen.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menyesuaikan angka laporan agar terlihat balance demi kenyamanan bersama.", outcome: "negative" }
            ]
        },
        {
            scenario: "dititipi amanah dokumen rahasia proyek oleh atasan, namun pihak kompetitor menawarkan imbalan untuk melihatnya.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Menolak tegas tawaran tersebut dan melaporkannya ke manajemen perusahaan.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Menolak tawaran secara halus tanpa melaporkan tindakan kompetitor.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Memberikan sebagian info yang dianggap tidak terlalu krusial demi imbalan.", outcome: "negative" }
            ]
        },
        {
            scenario: "menerima amanah mengelola dana bantuan sosial, namun instruksi penggunaannya kurang spesifik.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Membuat rincian alokasi secara transparan dan meminta persetujuan tertulis.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Mengalokasikan dana sesuai perkiraan pribadi tanpa dokumen tertulis.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menggunakan sebagian dana untuk keperluan operasional pribadi terlebih dahulu.", outcome: "negative" }
            ]
        }
    ]
};
