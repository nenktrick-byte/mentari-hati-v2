/**
 * ============================================
 * Search Engine v1 — synonyms.js
 * ============================================
 * Placeholder Fase 2.
 * Format map:  'kata' → ['sinonim1', 'sinonim2', ...]
 */

const SYNONYM_MAP = {
    // Contoh yang akan diisi Fase 2:
    // 'marah': ['emosi', 'naik darah', 'tersinggung', 'temperamen'],
    // 'ikhlas': ['tulus', 'suci hati', 'rela'],
    // 'sabar': ['tabah', 'tenang', 'tidak tergesa'],
};

/**
 * Memperluas token dengan sinonim yang terdaftar.
 * Fase 1: Mengembalikan token asli tanpa perubahan.
 * @param {string[]} tokens
 * @returns {string[]}
 */
export function expandSynonyms(tokens) {
    // Fase 1: tidak ada ekspansi sinonim
    return tokens;
    
    // --- Template Fase 2 (aktifkan saat SYNONYM_MAP sudah terisi) ---
    // const expanded = new Set(tokens);
    // for (const token of tokens) {
    //     const synonyms = SYNONYM_MAP[token] || [];
    //     synonyms.forEach(s => expanded.add(s));
    // }
    // return [...expanded];
}

export { SYNONYM_MAP };
