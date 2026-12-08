export default {
    actors: [
        'Relawan Sosial', 'Petugas Layanan Publik', 'Staf Program',
        'Konselor', 'Fasilitator Pelatihan',
    ],
    goals: [
        'Ketulusan dalam melayani', 'Lepas dari pamrih', 'Bekerja karena Allah',
    ],
    coach: [
        'Ikhlas bukan diam-diam — ia adalah bekerja penuh hati tanpa menunggu pujian.',
        'Keikhlasan adalah rahasia amal yang tidak pernah sia-sia.',
        'Bekerja dengan ikhlas membuat beban terasa ringan.',
        'Orang ikhlas tidak perlu diakui — hasil kerjanya berbicara sendiri.',
        'Niat yang lurus lebih berharga dari hasil yang gemilang.',
    ],
    quotes: [
        'Sesungguhnya amal itu tergantung pada niatnya.',
        'Ikhlas adalah puncak dari segala ibadah dan amal.',
        'Yang dinilai bukan hasilnya, tetapi niat dan usahanya.',
        'Bekerjalah seperti semua orang melihatmu, karena Allah pasti melihatmu.',
        'Keikhlasan menjadikan pekerjaan biasa menjadi ibadah luar biasa.',
    ],
    verses: [
        {
            surah: 'Al-Bayyinah',
            ayat:  5,
            text:  'Padahal mereka hanya diperintah menyembah Allah dengan ikhlas menaati-Nya semata-mata karena menjalankan agama.',
        },
        {
            surah: 'Az-Zumar',
            ayat:  2,
            text:  'Maka sembahlah Allah dengan memurnikan ketaatan kepada-Nya.',
        },
    ],
    quiz: [
        {
            question: 'Ikhlas dalam bekerja berarti…',
            options:  ['Bekerja tanpa mengharapkan pujian manusia', 'Bekerja tanpa dibayar', 'Bekerja tanpa istirahat', 'Bekerja hanya saat diamati'],
            answer:   0,
        },
        {
            question: 'Hadits "Sesungguhnya amal tergantung niatnya" berasal dari kitab…',
            options:  ['Shahih Bukhari & Muslim', 'Sunan Abu Dawud', 'Musnad Ahmad', 'Tirmidzi'],
            answer:   0,
        },
        {
            question: 'Pegawai yang ikhlas biasanya…',
            options:  ['Tetap bekerja dengan baik meski tidak diperhatikan', 'Berhenti bekerja saat tidak dipantau', 'Hanya aktif menjelang penilaian', 'Membandingkan kontribusinya dengan orang lain'],
            answer:   0,
        },
        {
            question: 'Pekerjaan yang dilakukan dengan ikhlas akan mendatangkan…',
            options:  ['Keberkahan dan ketenangan hati', 'Kekayaan berlipat ganda', 'Pengakuan dari semua orang', 'Jabatan lebih tinggi'],
            answer:   0,
        },
        {
            question: 'Apa yang membedakan ikhlas dengan sekadar rajin bekerja?',
            options:  ['Niat dan motivasi di baliknya', 'Kecepatan menyelesaikan tugas', 'Jumlah jam kerja', 'Tingkat pendidikan'],
            answer:   0,
        },
    ],
    dilemmas: [
        {
            scenario: "diminta membantu divisi lain menyelesaikan tugas krusial mendesak di luar deskripsi kerja Anda tanpa kompensasi tambahan.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Membantu dengan ikhlas dan tulus demi kelancaran operasional tim bersama.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Membantu secukupnya agar dinilai baik oleh atasan divisi sebelah saja.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menolak tegas karena menganggap tugas tersebut bukan tanggung jawab resmi Anda.", outcome: "negative" }
            ]
        },
        {
            scenario: "melakukan inovasi sistem yang menghemat biaya operasional besar, namun pujian seluruhnya diberikan ke kepala bagian Anda.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Ikhlas dan senang karena inovasi tersebut memberikan manfaat nyata bagi kelancaran tim.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Menuntut pengakuan dari tim manajemen agar nama Anda tertulis di buletin kantor.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menyesal membuat inovasi tersebut dan memutuskan bersikap pasif ke depannya.", outcome: "negative" }
            ]
        }
    ]
};
