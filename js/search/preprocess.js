/**
 * ============================================
 * Search Engine v1 — preprocess.js
 * ============================================
 * Pipeline:
 *   Input → Lowercase → Strip Punctuation → Normalize Spaces
 *   → Tokenize → Stop Words → [Synonym Expansion — Fase 2]
 */

const STOP_WORDS = new Set([
    // Kata ganti orang
    'aku', 'saya', 'kamu', 'anda', 'dia', 'mereka', 'kita', 'kami',
    // Kata sambung & preposisi
    'dan', 'atau', 'tetapi', 'namun', 'karena', 'sebab', 'maka',
    'sehingga', 'agar', 'supaya', 'jika', 'kalau', 'ketika', 'sewaktu',
    'setelah', 'sebelum', 'selama', 'ketika', 'sambil', 'sedangkan',
    // Kata depan
    'di', 'ke', 'dari', 'pada', 'dalam', 'untuk', 'dengan', 'oleh',
    'tentang', 'terhadap', 'kepada', 'mengenai', 'bagi', 'antara',
    // Kata keterangan umum
    'yang', 'ini', 'itu', 'tersebut', 'sini', 'situ', 'sana',
    'sangat', 'sekali', 'lebih', 'paling', 'sudah', 'sudah',
    'belum', 'tidak', 'bukan', 'jangan', 'pernah', 'selalu',
    'sering', 'jarang', 'kadang', 'terkadang', 'hampir', 'sedikit',
    // Kata bilangan & penunjuk
    'satu', 'dua', 'tiga', 'banyak', 'semua', 'setiap', 'beberapa',
    'ada', 'tidak', 'adalah', 'ialah', 'merupakan', 'yaitu', 'yakni',
    // Partikel
    'pun', 'lah', 'kah', 'tah', 'deh', 'dong', 'sih', 'nih',
    // Kata umum tambahan
    'juga', 'jadi', 'lagi', 'lalu', 'kemudian', 'setelah', 'akhirnya',
    'hal', 'cara', 'dalam', 'atas', 'bawah', 'antara', 'sesuai',
]);

/**
 * Membuang tanda baca dan karakter non-alfanumerik.
 * @param {string} text
 * @returns {string}
 */
function stripPunctuation(text) {
    return text.replace(/[^\w\s]/g, ' ').replace(/_/g, ' ');
}

/**
 * Normalisasi spasi berlebih.
 * @param {string} text
 * @returns {string}
 */
function normalizeSpaces(text) {
    return text.replace(/\s+/g, ' ').trim();
}

/**
 * Tokenize teks menjadi array kata.
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
    return text.split(' ').filter(t => t.length > 0);
}

/**
 * Menghapus stop words dari array token.
 * @param {string[]} tokens
 * @returns {string[]}
 */
function removeStopWords(tokens) {
    return tokens.filter(t => !STOP_WORDS.has(t));
}

/**
 * Pipeline preprocessing lengkap.
 * Mengembalikan dua nilai: teks yang diproses (joined) dan array token.
 * @param {string} text
 * @returns {{ processed: string, tokens: string[] }}
 */
export function preprocess(text) {
    if (!text) return { processed: '', tokens: [] };

    const lower = text.toLowerCase();
    const stripped = stripPunctuation(lower);
    const normalized = normalizeSpaces(stripped);
    const tokens = tokenize(normalized);
    const filtered = removeStopWords(tokens);

    return {
        processed: filtered.join(' '),
        tokens: filtered,
    };
}

/**
 * Membersihkan teks untuk pencocokan (tanpa menghapus stop words).
 * Berguna untuk mencocokkan nilai field tunggal seperti judul atau kategori.
 * @param {string} text
 * @returns {string}
 */
export function normalizeText(text) {
    if (!text) return '';
    return normalizeSpaces(stripPunctuation(text.toLowerCase()));
}
