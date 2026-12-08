import { RepositoryError } from '../errors/RepositoryError.js?v=16.0';

/**
 * LocalStorage Provider — persistensi offline di browser.
 * Dipakai sebagai layer kedua di StorageProvider chain.
 *
 * Batasan: LocalStorage hanya menyimpan string, sehingga data
 * di-serialize via JSON. Tidak cocok untuk aset > 5 MB.
 */
const PREFIX = 'mh_asset::';

/** @param {string} id @param {string} type */
function _key(id, type) { return `${PREFIX}${type}::${id}`; }

export const localStorageProvider = {
    async get(id, type) {
        try {
            const raw = localStorage.getItem(_key(id, type));
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            console.warn('[LocalStorageProvider] get failed:', err);
            return null;
        }
    },

    async save(asset) {
        try {
            localStorage.setItem(_key(asset.id, asset.type), JSON.stringify(asset));
        } catch (err) {
            // QuotaExceededError — abaikan, Firestore tetap tersimpan
            console.warn('[LocalStorageProvider] save failed (quota?):', err);
        }
    },

    async delete(id, type) {
        localStorage.removeItem(_key(id, type));
    },
};
