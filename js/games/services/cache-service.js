/**
 * CacheService — lapisan cache antara GameService dan Repository.
 *
 * Cache menyimpan **Canonical Blueprint** (bukan ViewModel).
 * Alasannya: Blueprint stabil, ViewModel berubah seiring formatter baru.
 * Saat formatter diperbarui, Blueprint yang sama menghasilkan ViewModel baru
 * tanpa perlu invalidate cache.
 *
 * @param {Object} [options]
 * @param {number} [options.ttlMs] - Time-to-live dalam milidetik (default: 30 menit)
 * @returns {{ get: Function, set: Function, invalidate: Function, clear: Function }}
 */
export function createCacheService(options = {}) {
    const TTL = options.ttlMs ?? 30 * 60 * 1000; // 30 menit default

    /**
     * Setiap entry: { value, expiresAt }
     * @type {Map<string, { value: Object, expiresAt: number }>}
     */
    const store = new Map();

    function _key(id, type) { return `${type}::${id}`; }

    function _isExpired(entry) {
        return Date.now() > entry.expiresAt;
    }

    return {
        /**
         * @param {string} id
         * @param {string} type
         * @returns {Object|null} Blueprint atau null jika miss/expired
         */
        get(id, type) {
            const entry = store.get(_key(id, type));
            if (!entry || _isExpired(entry)) {
                store.delete(_key(id, type));
                return null;
            }
            return entry.value;
        },

        /**
         * Simpan Blueprint ke cache.
         * @param {string} id
         * @param {string} type
         * @param {Object} blueprint  ← bukan ViewModel!
         */
        set(id, type, blueprint) {
            store.set(_key(id, type), {
                value:     blueprint,
                expiresAt: Date.now() + TTL,
            });
        },

        /**
         * Hapus satu entry.
         * @param {string} id
         * @param {string} type
         */
        invalidate(id, type) {
            store.delete(_key(id, type));
        },

        /** Kosongkan semua cache. */
        clear() {
            store.clear();
        },
    };
}
