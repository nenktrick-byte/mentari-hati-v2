/**
 * Repository — layer akses data yang hanya tahu CRUD.
 *
 * Repository tidak tahu:
 * - Urutan provider (itu urusan StorageProvider)
 * - Validasi schema (itu urusan contracts/validator.js)
 * - Migrasi (itu urusan MigrationService)
 * - Cache (itu urusan CacheService)
 *
 * Semakin "bodoh" Repository, semakin mudah ia ditest.
 *
 * @param {import('../providers/storage-provider.js?v=16.0').storageProvider} storageProvider
 * @returns {{ get: Function, save: Function, delete: Function }}
 */
export function createRepository(storageProvider) {
    return {
        /**
         * Ambil GameAsset.
         * @param {string} id       - Fatwa ID
         * @param {string} type     - Game type
         * @returns {Promise<Object|null>}
         */
        async get(id, type) {
            return storageProvider.get(id, type);
        },

        /**
         * Simpan GameAsset.
         * @param {Object} asset - hasil createGameAsset()
         */
        async save(asset) {
            return storageProvider.save(asset);
        },

        /**
         * Hapus GameAsset.
         * @param {string} id
         * @param {string} type
         */
        async delete(id, type) {
            return storageProvider.delete(id, type);
        },
    };
}
