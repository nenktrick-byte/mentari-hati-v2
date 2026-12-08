import { MigrationError }        from '../errors/MigrationError.js?v=16.0';
import { assertValidBlueprint }  from '../contracts/validator.js?v=16.0';

/**
 * Daftar fungsi migrasi yang tersedia.
 * Key: "fromVersion_toVersion"
 *
 * Cara menambah migrasi baru:
 *   1. Buat file migrations/v3_to_v4.js
 *   2. Daftarkan di sini
 *
 * @type {Record<string, Function>}
 */
const migrations = {};

let loadPromise = null;

// Lazy-load migrasi agar tidak semua dimuat setiap saat
function loadMigrations() {
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
        try {
            const m1 = await import('../migrations/v1_to_v2.js?v=16.0');
            const m2 = await import('../migrations/v2_to_v3.js?v=16.0');
            migrations['1_2'] = m1.migrate;
            migrations['2_3'] = m2.migrate;
        } catch (e) {
            console.warn("[MigrationService] Gagal memuat file migrasi:", e);
        }
    })();
    return loadPromise;
}

// Jalankan load di awal secara proaktif
loadMigrations();

/**
 * Upgrade Blueprint dari versi lama ke versi target secara aman (Async).
 *
 * @param {Object} blueprint
 * @param {string} targetVersion - contoh: "3.0.0"
 * @returns {Promise<Object>} Blueprint yang sudah dimigrasi
 * @throws {MigrationError}
 */
export async function migrate(blueprint, targetVersion = '3.0.0') {
    // Pastikan file migrasi sudah selesai dimuat sebelum mengeksekusi
    await loadMigrations();

    let bp          = blueprint;
    const current   = _major(bp.schemaVersion ?? '1.0.0');
    const target    = _major(targetVersion);

    for (let v = current; v < target; v++) {
        const key = `${v}_${v + 1}`;
        const fn  = migrations[key];
        if (!fn) {
            throw new MigrationError(
                `Tidak ada migration dari v${v} ke v${v + 1}`,
                v, v + 1
            );
        }
        bp = fn(bp);
    }

    return bp;
}

/** Ambil major version number dari semantic string "X.Y.Z" → X */
function _major(semver) {
    return parseInt(semver?.split('.')[0] ?? '1', 10);
}
