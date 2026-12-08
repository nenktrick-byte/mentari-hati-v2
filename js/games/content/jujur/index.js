export default {
    actors: [
        'Pegawai Baru', 'Staff Administrasi', 'Petugas Lapangan',
        'Asisten Manajer', 'Koordinator Tim',
    ],
    goals: [
        'Laporan akurat', 'Transparansi data', 'Integritas dokumen',
    ],
    coach: [
        'Jujur adalah fondasi dari segala kebaikan.',
        'Satu kebohongan membutuhkan seribu kebohongan untuk menutupinya.',
        'Kejujuran bukan kelemahan — ia adalah kekuatan karakter.',
        'Sampaikan kebenaran meski pahit, karena dusta lebih pahit akibatnya.',
        'Orang jujur tidur nyenyak setiap malam.',
    ],
    quotes: [
        'Hendaklah kalian berlaku jujur, karena kejujuran membawa kebaikan.',
        'Sesungguhnya kejujuran itu membawa kepada kebaikan, dan kebaikan itu membawa ke surga.',
        'Jangan sekali-kali berdusta, karena dusta membawa kepada keburukan.',
        'Orang yang jujur akan selalu mendapat pertolongan Allah.',
        'Kejujuran adalah jiwa dari setiap hubungan yang baik.',
    ],
    verses: [
        {
            surah: 'At-Tawbah',
            ayat:  119,
            text:  'Hai orang-orang yang beriman, bertaqwalah kepada Allah dan hendaklah kamu bersama orang-orang yang jujur.',
        },
        {
            surah: 'Al-Ahzab',
            ayat:  70,
            text:  'Hai orang-orang yang beriman, bertaqwalah kamu kepada Allah dan katakanlah perkataan yang benar.',
        },
    ],
    quiz: [
        {
            question: 'Ketika Anda menemukan kesalahan dalam laporan yang sudah dikirim, tindakan terbaik adalah…',
            options:  ['Segera melapor dan memperbaiki', 'Menunggu ada yang menemukan', 'Menyalahkan rekan kerja', 'Berpura-pura tidak tahu'],
            answer:   0,
        },
        {
            question: 'Lawan kata dari "jujur" dalam konteks profesional adalah…',
            options:  ['Manipulatif', 'Tepat waktu', 'Kreatif', 'Efisien'],
            answer:   0,
        },
        {
            question: 'Hadits yang menyatakan kejujuran membawa kebaikan berasal dari…',
            options:  ['Nabi Muhammad SAW', 'Sahabat Abu Bakar', 'Imam Syafi\'i', 'Imam Malik'],
            answer:   0,
        },
        {
            question: 'Manfaat utama bersikap jujur di tempat kerja adalah…',
            options:  ['Membangun kepercayaan jangka panjang', 'Pekerjaan lebih cepat selesai', 'Menghindari tugas sulit', 'Mendapat perhatian lebih'],
            answer:   0,
        },
        {
            question: 'Perilaku mana yang mencerminkan nilai kejujuran?',
            options:  ['Melaporkan data apa adanya', 'Menghias laporan agar terlihat bagus', 'Menyembunyikan kegagalan proyek', 'Mengklaim hasil kerja orang lain'],
            answer:   0,
        },
    ],
    dilemmas: [
        {
            scenario: "menyadari ada kesalahan input data dalam sistem yang dapat merugikan klien, tetapi belum ada yang menyadarinya.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Mengakui kesalahan segera dan memproses koreksi data secara resmi.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Memperbaiki data secara diam-diam tanpa memberitahu klien atau atasan.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Membiarkan data tersebut dan bersiap membuat alasan jika ditanyakan nanti.", outcome: "negative" }
            ]
        },
        {
            scenario: "ditanya oleh atasan mengenai hasil kerja tim yang terlambat karena kelalaian anggota tim lain.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Menjelaskan kendala secara jujur dan objektif tanpa menyudutkan salah satu pihak.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Mengatakan proyek sedang diproses tanpa menjelaskan alasan keterlambatan.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Menyalahkan anggota tim lain sepenuhnya untuk menyelamatkan reputasi diri.", outcome: "negative" }
            ]
        },
        {
            scenario: "menemukan barang berharga milik rekan kerja tertinggal di ruang rapat saat tidak ada orang lain.",
            choices: [
                { id: "A", label: "Pilihan Amanah", text: "Segera mengembalikan barang tersebut kepada pemiliknya atau pihak keamanan.", outcome: "positive" },
                { id: "B", label: "Pilihan Tengah", text: "Menyimpannya di laci meja sendiri menunggu pemiliknya mencari barang itu.", outcome: "neutral" },
                { id: "C", label: "Pilihan Mudah", text: "Mengambil barang tersebut karena merasa tidak ada kamera pengawas.", outcome: "negative" }
            ]
        }
    ]
};
