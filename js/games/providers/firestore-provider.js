/**
 * Firestore Provider — penyimpanan cloud (layer terakhir di chain).
 * Bergantung pada Firebase SDK yang sudah diinisialisasi di luar modul ini.
 * Injeksi `db` dilakukan via `initFirestoreProvider(db)`.
 */

const COLLECTION = 'game_assets';

/** @type {import('firebase/firestore').Firestore | null} */
let _db = null;

/**
 * Inisialisasi provider dengan instance Firestore.
 * Dipanggil satu kali di bootstrap atau adapter/firebase-adapter.js.
 *
 * @param {import('firebase/firestore').Firestore} db
 */
export function initFirestoreProvider(db) {
    _db = db;
}

export const firestoreProvider = {
    async get(id, type) {
        if (!_db) return null;
        try {
            const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js');
            const ref    = doc(_db, COLLECTION, `${type}::${id}`);
            const snap   = await getDoc(ref);
            return snap.exists() ? snap.data() : null;
        } catch (err) {
            console.warn('[FirestoreProvider] get failed (offline?):', err);
            return null;
        }
    },

    async save(asset) {
        if (!_db) {
            console.warn('[FirestoreProvider] save: _db is null or undefined!');
            return;
        }
        try {
            console.log('[FirestoreProvider] save: _db is:', _db, 'constructor:', _db?.constructor?.name);
            const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js');
            const ref = doc(_db, COLLECTION, `${asset.type}::${asset.id}`);
            await setDoc(ref, asset);
        } catch (err) {
            console.error('[FirestoreProvider] save failed:', err);
            throw err;
        }
    },

    async delete(id, type) {
        if (!_db) return;
        try {
            const { doc, deleteDoc } = await import('https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js');
            const ref = doc(_db, COLLECTION, `${type}::${id}`);
            await deleteDoc(ref);
        } catch (err) {
            console.error('[FirestoreProvider] delete failed:', err);
            throw err;
        }
    },
};
