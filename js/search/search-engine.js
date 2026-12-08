/**
 * ============================================
 * Search Engine v1 — search-engine.js
 * ============================================
 * Orkestrasi semua modul pencarian.
 *
 * API Publik:
 *   buildIndex(allData)   — Panggil sekali setelah data di-load.
 *   search(allData, query) — Pencarian penuh dengan ranking relevansi.
 *   getSuggestions(query)  — Saran cepat dari index (Spotlight-style).
 *   isReady()              — Apakah index sudah siap?
 */

import { preprocess }                       from './preprocess.js?v=16.0';
import { expandSynonyms }                   from './synonyms.js?v=16.0';
import { scoreItem }                        from './scorer.js?v=16.0';
import { buildSearchIndex, isIndexBuilt, getSuggestions as getSuggestionsFromIndex } from './suggestions.js?v=16.0';

// Cache state for progressive subset filtering
let lastQuery = '';
let lastResults = null;

export function clearCache() {
    lastQuery = '';
    lastResults = null;
}

// ============================================
// BUILD INDEX
// ============================================

/**
 * Membangun search index dari seluruh data materi.
 * Panggil satu kali setelah loadFatwaData() selesai.
 * @param {Object[]} allData
 */
export function buildIndex(allData) {
    buildSearchIndex(allData);
    clearCache();
}

/**
 * Apakah search index sudah siap?
 * @returns {boolean}
 */
export function isReady() {
    return isIndexBuilt();
}

// ============================================
// SEARCH
// ============================================

/**
 * Mencari materi dari array allData dengan ranking relevansi.
 *
 * @param {Object[]} allData
 * @param {string} query
 * @returns {SearchResult[]}
 */
export function search(allData, query) {
    if (!query || !query.trim()) {
        clearCache();
        // Kembalikan semua data dalam format SearchResult standar (score 0)
        return allData.map(item => ({
            item,
            score:        0,
            confidence:   'low',
            matchType:    'none',
            matchedField: '',
            reasons:      [],
            hasAudio:     !!(item.audioUrl || item.nlmAudio),
            hasVideo:     !!(item.videoUrl),
            hasVideoOverview: !!(item.nlmVideo),
            notebookReady:!!(item.nlmText || item.nlmAudio || item.nlmVideo),
        }));
    }

    const trimmed = query.trim().toLowerCase();

    // 1. Preprocessing
    const { processed, tokens: rawTokens } = preprocess(query);

    // 2. Synonym expansion (Fase 1: no-op)
    const tokens = expandSynonyms(rawTokens);

    if (!processed || tokens.length === 0) {
        clearCache();
        // Query hanya mengandung stop words — tampilkan semua
        return search(allData, '');
    }

    // Subset search optimization: if query starts with lastQuery, search only within lastResults
    let dataToSearch = allData;
    if (lastQuery && trimmed.startsWith(lastQuery) && lastResults) {
        dataToSearch = lastResults.map(r => r.item);
    }

    // 3. Score setiap item
    const results = [];
    for (const item of dataToSearch) {
        const result = scoreItem(item, processed, tokens);
        if (result) {
            results.push(result);
        }
    }

    // 4. Sort: skor tertinggi → tanggal terbaru → ID terbesar
    results.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const timeA = (a.item.parsedDate && !isNaN(a.item.parsedDate)) ? a.item.parsedDate.getTime() : 0;
        const timeB = (b.item.parsedDate && !isNaN(b.item.parsedDate)) ? b.item.parsedDate.getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;
        return (parseInt(b.item.id) || 0) - (parseInt(a.item.id) || 0);
    });

    lastQuery = trimmed;
    lastResults = results;

    return results;
}

// ============================================
// SUGGESTIONS (Progressive Disclosure)
// ============================================

/**
 * Menghasilkan saran Spotlight-style dari index yang sudah dibangun.
 * Maks 3 kategori + 3 behavior gap + 3 materi.
 *
 * @param {string} query
 * @param {SearchResult[]} topResults - Hasil search() yang sudah terurut
 * @returns {{ categories: Object[], behaviors: Object[], materials: Object[] }}
 */
export function getSuggestions(query, topResults = []) {
    if (!query || query.trim().length < 2) {
        return { categories: [], behaviors: [], materials: [] };
    }
    const { tokens } = preprocess(query);
    const expanded   = expandSynonyms(tokens);
    return getSuggestionsFromIndex(expanded, topResults);
}
