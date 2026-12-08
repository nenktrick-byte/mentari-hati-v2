/**
 * ============================================
 * Search Engine v1 — history.js
 * ============================================
 * HistoryService — Abstraksi penyimpanan riwayat.
 *
 * Fase 1: LocalStorage
 * Fase 2: Dapat diganti Firestore tanpa mengubah UI.
 *
 * Keys:
 *   mh_search_history       → searchHistory  (maks 10 entry)
 *   mh_recent_materials     → recentOpenedMaterials (maks 10 entry)
 */

const SEARCH_KEY   = 'mh_search_history';
const RECENT_KEY   = 'mh_recent_materials';
const MAX_SEARCH   = 10;
const MAX_RECENT   = 10;

// ============================================
// PRIVATE HELPERS
// ============================================
function readJSON(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function writeJSON(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch { /* Quota exceeded — ignore */ }
}

// ============================================
// SEARCH HISTORY
// ============================================
/**
 * Menyimpan keyword pencarian ke riwayat.
 * @param {string} keyword
 */
export function saveSearchQuery(keyword) {
    const kw = (keyword || '').trim();
    if (!kw || kw.length < 2) return;

    const history = readJSON(SEARCH_KEY).filter(
        e => e.keyword !== kw
    );

    history.unshift({ keyword: kw, time: Date.now() });

    writeJSON(SEARCH_KEY, history.slice(0, MAX_SEARCH));
}

/**
 * Mengambil daftar riwayat pencarian terbaru.
 * @param {number} limit
 * @returns {{ keyword: string, time: number }[]}
 */
export function getSearchHistory(limit = 5) {
    return readJSON(SEARCH_KEY).slice(0, limit);
}

/**
 * Menghapus semua riwayat pencarian.
 */
export function clearSearchHistory() {
    localStorage.removeItem(SEARCH_KEY);
}

// ============================================
// RECENT OPENED MATERIALS
// ============================================
/**
 * Menyimpan materi yang baru saja dibuka.
 * Mendukung format array (Recent Learning ala Kindle).
 * @param {{ id: string|number, title: string }} material
 */
export function saveRecentMaterial(material) {
    if (!material || !material.id) return;

    const id    = String(material.id);
    const title = (material.title || `Materi ${id}`).trim();

    const recents = readJSON(RECENT_KEY).filter(
        e => String(e.id) !== id
    );

    recents.unshift({
        id,
        title,
        openedAt:  Date.now(),
        completed: false, // Akan diupdate oleh "Tandai Sudah Dibaca"
    });

    writeJSON(RECENT_KEY, recents.slice(0, MAX_RECENT));
}

/**
 * Menandai materi sebagai selesai dibaca.
 * @param {string|number} id
 */
export function markMaterialCompleted(id) {
    const sid   = String(id);
    const recents = readJSON(RECENT_KEY).map(e =>
        String(e.id) === sid ? { ...e, completed: true } : e
    );
    writeJSON(RECENT_KEY, recents);
}

/**
 * Mengambil daftar materi terakhir dibuka.
 * @param {number} limit
 * @returns {{ id: string, title: string, openedAt: number, completed: boolean }[]}
 */
export function getRecentMaterials(limit = 5) {
    return readJSON(RECENT_KEY).slice(0, limit);
}

/**
 * Mengambil satu materi terakhir dibuka (untuk banner "Lanjutkan Membaca").
 * @returns {{ id: string, title: string, openedAt: number, completed: boolean } | null}
 */
export function getLastOpenedMaterial() {
    const recents = readJSON(RECENT_KEY);
    return recents.length > 0 ? recents[0] : null;
}

/**
 * Menghapus semua riwayat materi.
 */
export function clearRecentMaterials() {
    localStorage.removeItem(RECENT_KEY);
}

// ============================================
// ALL READ HISTORY
// ============================================
const READ_KEY = 'mh_read_history';

export function markMaterialReadLocal(id) {
    const sid = String(id);
    const read = readJSON(READ_KEY);
    if (!read.includes(sid)) {
        read.push(sid);
        writeJSON(READ_KEY, read);
    }
}

export function getReadMaterialIdsLocal() {
    return readJSON(READ_KEY);
}
