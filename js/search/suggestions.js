/**
 * ============================================
 * Search Engine v1 — suggestions.js
 * ============================================
 * Membangun index dari data materi dan menghasilkan saran
 * yang terstruktur berdasarkan query.
 *
 * Index dibangun SATU KALI saat data di-load, sehingga
 * pencarian suggestion tidak perlu scan seluruh 900+ artikel.
 */

import { normalizeText } from './preprocess.js?v=16.0';

let _categoryIndex   = new Map(); // normalizedKey → { label, count }
let _behaviorIndex   = new Map(); // normalizedKey → { label, count }
let _titleIndex      = [];        // [{ id, title, normalizedTitle }]
let _indexBuilt      = false;

/**
 * Membangun index dari array data materi.
 * Panggil sekali setelah loadFatwaData() selesai.
 * @param {Object[]} allData
 */
export function buildSearchIndex(allData) {
    const catMap = new Map();
    const gapMap = new Map();
    const titles = [];

    for (const item of allData) {
        // Kategori
        const cat = (item.category || '').trim();
        if (cat) {
            const key = normalizeText(cat);
            if (key) {
                const existing = catMap.get(key) || { label: cat, count: 0 };
                existing.count++;
                catMap.set(key, existing);
            }
        }

        // Kategori 2
        for (const c2 of (item.secondaryCategories || [])) {
            const c2t = (c2 || '').trim();
            if (c2t) {
                const key = normalizeText(c2t);
                if (key) {
                    const existing = catMap.get(key) || { label: c2t, count: 0 };
                    existing.count++;
                    catMap.set(key, existing);
                }
            }
        }

        // Behavior Gap
        const gap = (item.behaviorGap || '').trim();
        if (gap) {
            const key = normalizeText(gap);
            if (key) {
                const existing = gapMap.get(key) || { label: gap, count: 0 };
                existing.count++;
                gapMap.set(key, existing);
            }
        }

        // Title Index
        const titleRaw = item.fatwa
            ? item.fatwa.trim().split('\n')[0].replace(/[\*\_~#`]/g, '').trim()
            : '';
        if (titleRaw) {
            titles.push({
                id: item.id,
                title: titleRaw,
                normalizedTitle: normalizeText(titleRaw),
            });
        }
    }

    _categoryIndex = catMap;
    _behaviorIndex = gapMap;
    _titleIndex    = titles;
    _indexBuilt    = true;
}

/**
 * Mengecek apakah index sudah dibangun.
 * @returns {boolean}
 */
export function isIndexBuilt() {
    return _indexBuilt;
}

/**
 * Highlight kata yang cocok dalam teks.
 * Menggunakan pendekatan aman (tidak regex langsung pada input user).
 * @param {string} text - Teks asli
 * @param {string[]} tokens - Token query yang sudah diproses
 * @returns {string} HTML string dengan <mark> pada bagian yang cocok
 */
export function highlightMatch(text, tokens) {
    if (!text || !tokens || tokens.length === 0) {
        return escapeHtml(text || '');
    }
    let result = escapeHtml(text);
    for (const token of tokens) {
        if (!token) continue;
        // Buat regex aman dari token (escape karakter khusus regex)
        const safeToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(${safeToken})`, 'gi');
        result = result.replace(re, '<mark>$1</mark>');
    }
    return result;
}

/**
 * Menghasilkan snippet dari body artikel yang mengandung kata kunci query.
 * @param {string} body - Isi fatwa lengkap
 * @param {string} query - Query pencarian
 * @returns {string} HTML string snippet dengan kata kunci yang disorot
 */
export function generateBodySnippet(body, query) {
    if (!body || !query) return '';
    
    const cleanQuery = query.toLowerCase().trim();
    // Cari kata-kata individu (token) dengan panjang > 1
    const words = cleanQuery.split(/\s+/).filter(w => w.length > 1);
    if (words.length === 0) return '';
    
    const lowerBody = body.toLowerCase();
    let pos = -1;
    let matchedWord = '';
    
    // Temukan kecocokan posisi kata kunci pertama yang paling dekat
    for (const word of words) {
        const index = lowerBody.indexOf(word);
        if (index !== -1) {
            if (pos === -1 || index < pos) {
                pos = index;
                matchedWord = word;
            }
        }
    }
    
    if (pos === -1) {
        // Fallback: baris pertama artikel
        const firstLine = body.split('\n')[0] || '';
        return firstLine.length > 120 ? firstLine.substring(0, 120) + '...' : firstLine;
    }
    
    // 1. Cari batas kalimat ke belakang (backward search)
    let start = 0;
    const primaryDelims = ['\n', '\r', '.', '?', '!', ';'];
    for (let i = pos - 1; i >= 0; i--) {
        if (primaryDelims.includes(body[i])) {
            start = i + 1;
            break;
        }
    }
    
    // Fallback ke koma jika jarak ke primary boundary terlalu panjang (> 120)
    if (start === 0 || (pos - start) > 120) {
        const limit = start;
        for (let i = pos - 1; i >= limit; i--) {
            if (body[i] === ',') {
                start = i + 1;
                break;
            }
        }
    }
    
    // Fallback ke character window jika masih terlalu panjang atau tidak ketemu
    if ((pos - start) > 120) {
        start = Math.max(0, pos - 70);
    }
    
    // 2. Cari batas kalimat ke depan (forward search)
    let end = body.length;
    for (let i = pos + matchedWord.length; i < body.length; i++) {
        if (primaryDelims.includes(body[i])) {
            end = i + 1; // Sertakan tanda bacanya
            break;
        }
    }
    
    // Fallback ke koma jika jarak ke primary boundary terlalu panjang (> 120)
    if (end === body.length || (end - (pos + matchedWord.length)) > 120) {
        const limit = end;
        for (let i = pos + matchedWord.length; i < limit; i++) {
            if (body[i] === ',') {
                end = i + 1;
                break;
            }
        }
    }
    
    // Fallback ke character window jika masih terlalu panjang atau tidak ketemu
    if ((end - (pos + matchedWord.length)) > 120) {
        end = Math.min(body.length, pos + matchedWord.length + 70);
    }
    
    // 3. Ambil snippet & rapikan spasi
    let snippet = body.substring(start, end).trim();
    snippet = snippet.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ');
    
    // 4. Batasi panjang sekitar 180 karakter, potong pada batas kata terdekat
    let isTruncated = false;
    if (snippet.length > 180) {
        let cutIndex = snippet.lastIndexOf(' ', 180);
        if (cutIndex === -1) {
            cutIndex = 180;
        }
        snippet = snippet.substring(0, cutIndex).trim();
        isTruncated = true;
    }
    
    // 5. Tambahkan prefix ... jika dipotong di tengah kalimat
    let prefix = '';
    if (start > 0) {
        const charBefore = body[start - 1];
        if (!primaryDelims.includes(charBefore)) {
            prefix = '...';
        }
    }
    
    // 6. Tambahkan suffix ... jika dipotong di tengah kalimat
    let suffix = '';
    if (isTruncated) {
        suffix = '...';
    } else if (end < body.length) {
        const lastBoundaryChar = body[end - 1];
        if (!primaryDelims.includes(lastBoundaryChar)) {
            suffix = '...';
        }
    }
    
    const finalSnippet = prefix + snippet + suffix;
    return highlightMatch(finalSnippet, words);
}

function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Menghasilkan saran dari index berdasarkan query.
 * Mengembalikan maks 3 item per jenis (kategori, gap, materi).
 *
 * @param {string[]} tokens - Token yang sudah diproses
 * @param {Object[]} topResults - Hasil search terurut (dari search-engine.js) untuk saran materi
 * @returns {{ categories: Object[], behaviors: Object[], materials: Object[] }}
 */
export function getSuggestions(tokens, topResults = []) {
    if (!_indexBuilt || tokens.length === 0) {
        return { categories: [], behaviors: [], materials: [] };
    }

    const matchedCategories = [];
    const matchedBehaviors  = [];

    // Cari di category index
    for (const [key, entry] of _categoryIndex) {
        if (tokens.some(t => key.includes(t) || t.includes(key))) {
            matchedCategories.push(entry);
        }
        if (matchedCategories.length >= 3) break;
    }

    // Cari di behavior index
    for (const [key, entry] of _behaviorIndex) {
        if (tokens.some(t => key.includes(t) || t.includes(key))) {
            matchedBehaviors.push(entry);
        }
        if (matchedBehaviors.length >= 3) break;
    }

    // Materi: ambil dari top 3 hasil search
    const materials = topResults.slice(0, 3).map(r => ({
        id:    r.item.id,
        title: r.item.fatwa
            ? r.item.fatwa.trim().split('\n')[0].replace(/[\*\_~#`]/g, '').trim()
            : `Materi ${r.item.id}`,
        score:      r.score,
        confidence: r.confidence,
        hasAudio:   r.hasAudio,
        notebookReady: r.notebookReady,
    }));

    return {
        categories: matchedCategories.slice(0, 3),
        behaviors:  matchedBehaviors.slice(0, 3),
        materials,
    };
}
