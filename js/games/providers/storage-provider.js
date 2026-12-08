import { memoryProvider }       from './memory-provider.js?v=16.0';
import { localStorageProvider }  from './localstorage-provider.js?v=16.0';
import { firestoreProvider }     from './firestore-provider.js?v=16.0';

/**
 * StorageProvider — mengelola ProviderChain secara internal.
 *
 * Urutan chain: Memory → LocalStorage → Firestore
 *
 * Repository tidak tahu urutan ini.
 * Repository hanya tahu StorageProvider.
 *
 * Menambah provider baru (IndexedDB, SQLite, dll.) cukup
 * dengan mengubah file ini — Repository dan GameService
 * tidak perlu disentuh.
 */

/** @type {Array<{ get: Function, save: Function, delete: Function }>} */
const _chain = [
    memoryProvider,
    localStorageProvider,
    firestoreProvider,
];

export const storageProvider = {
    /**
     * Ambil aset dari chain — provider pertama yang menemukan data menang.
     * @param {string} id
     * @param {string} type
     * @returns {Promise<Object|null>}
     */
    async get(id, type) {
        for (const provider of _chain) {
            const result = await provider.get(id, type);
            if (result) {
                // Backfill ke provider yang lebih cepat (cache warming)
                await _backfill(id, type, result, provider);
                return result;
            }
        }
        return null;
    },

    /**
     * Simpan ke semua provider yang mendukung write.
     * @param {Object} asset
     */
    async save(asset) {
        for (const provider of _chain) {
            await provider.save(asset);
        }
    },

    /**
     * Hapus dari semua provider.
     * @param {string} id
     * @param {string} type
     */
    async delete(id, type) {
        for (const provider of _chain) {
            await provider.delete(id, type);
        }
    },
};

/**
 * Backfill provider yang lebih cepat dari provider yang menemukan data.
 * @param {string} id
 * @param {string} type
 * @param {Object} asset
 * @param {Object} foundProvider
 */
async function _backfill(id, type, asset, foundProvider) {
    for (const provider of _chain) {
        if (provider === foundProvider) break; // hanya provider sebelum yang menemukan
        await provider.save(asset).catch(() => {}); // silent fail
    }
}

/**
 * Daftarkan semua provider ke registry (jika dibutuhkan oleh bootstrap).
 */
export function registerProviders() {
    // Provider sudah diinisialisasi sebagai singleton di file ini.
    // Fungsi ini adalah hook untuk bootstrap.js agar konsisten.
    console.debug('[StorageProvider] Providers registered: Memory → LocalStorage → Firestore');
}
