/**
 * Memory Provider — penyimpanan sementara dalam memori (runtime saja).
 * Dipakai sebagai layer pertama di StorageProvider chain.
 * Berguna untuk testing dan caching ultra-cepat.
 */

/** @type {Map<string, Object>} */
const store = new Map();

/** @param {string} id @param {string} type */
function _key(id, type) { return `${type}::${id}`; }

export const memoryProvider = {
    async get(id, type) {
        return store.get(_key(id, type)) ?? null;
    },
    async save(asset) {
        store.set(_key(asset.id, asset.type), asset);
    },
    async delete(id, type) {
        store.delete(_key(id, type));
    },
    /** Kosongkan semua data (berguna untuk testing). */
    clear() {
        store.clear();
    },
};
