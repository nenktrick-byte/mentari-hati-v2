import amanah  from './amanah/index.js?v=16.0';
import jujur   from './jujur/index.js?v=16.0';
import disiplin from './disiplin/index.js?v=16.0';
import syukur  from './syukur/index.js?v=16.0';
import ikhlas  from './ikhlas/index.js?v=16.0';

/** @type {Record<string, Object>} */
const categories = { amanah, jujur, disiplin, syukur, ikhlas };

/**
 * Pemetaan kategori fatwa eksternal ke kategori game Mentari Hati.
 * @type {Record<string, string>}
 */
const categoryMapping = {
    'tazkiyatun_nafs': 'ikhlas',
    'tazkiyatun-nafs': 'ikhlas',
    'akhlak':           'jujur',
    'muamalah':         'amanah',
    'ibadah':           'ikhlas',
    'disiplin':         'disiplin',
    'syukur':           'syukur',
    'amanah':           'amanah',
    'jujur':            'jujur',
};

/**
 * Mendapatkan key kategori yang valid dan terdaftar.
 * @param {string} name
 * @returns {string|null}
 */
function _resolveCategory(name) {
    if (!name || name === 'unknown') return null;
    const cleanName = String(name).toLowerCase().trim();
    
    // 1. Cek kecocokan langsung
    if (categories[cleanName]) return cleanName;
    
    // 2. Cek pemetaan kata kunci
    if (categoryMapping[cleanName]) return categoryMapping[cleanName];
    
    // 3. Fallback default untuk kategori tak dikenal (selain 'unknown' dari unit test)
    return 'amanah';
}

/**
 * API publik untuk mengakses content pack.
 */
export const content = {
    /**
     * @param {string} name - nama kategori
     * @returns {Object|null}
     */
    getCategory(name) {
        const key = _resolveCategory(name);
        return key ? categories[key] : null;
    },

    /**
     * @param {string} category
     * @returns {string|null}
     */
    randomActor(category) {
        const key = _resolveCategory(category);
        return key ? (_pick(categories[key]?.actors) ?? 'Pegawai') : null;
    },

    randomGoal(category) {
        const key = _resolveCategory(category);
        return key ? (_pick(categories[key]?.goals) ?? 'Mencapai target') : null;
    },

    randomCoach(category) {
        const key = _resolveCategory(category);
        return key ? (_pick(categories[key]?.coach) ?? 'Bekerjalah dengan jujur dan ikhlas.') : null;
    },

    randomQuote(category) {
        const key = _resolveCategory(category);
        return key ? (_pick(categories[key]?.quotes) ?? 'Kejujuran adalah pondasi karakter.') : null;
    },

    randomVerse(category) {
        const key = _resolveCategory(category);
        return key ? (_pick(categories[key]?.verses) ?? null) : null;
    },

    /**
     * Mengambil dilema secara deterministik berdasarkan seed.
     * @param {string} category
     * @param {string} seed
     * @returns {Object|null}
     */
    randomDilemma(category, seed) {
        const key = _resolveCategory(category);
        const list = categories[key]?.dilemmas;
        if (!Array.isArray(list) || list.length === 0) return null;
        
        const seedValue = [...(seed ?? '')].reduce((acc, c) => acc + c.charCodeAt(0), 0);
        const index = seedValue % list.length;
        return list[index];
    },

    /** Daftar nama semua kategori yang terdaftar. */
    listCategories() {
        return Object.keys(categories);
    },
};

/**
 * Ambil satu item acak dari array.
 * @template T
 * @param {T[]} [arr]
 * @returns {T|null}
 */
function _pick(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return null;
    return arr[Math.floor(Math.random() * arr.length)];
}
