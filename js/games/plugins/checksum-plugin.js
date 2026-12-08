import { computeChecksum } from '../utils/checksum.js?v=16.0';

/**
 * Checksum Plugin — menghitung dan menempelkan checksum ke metadata aset.
 * Dijalankan terakhir setelah semua normalisasi selesai.
 *
 * CATATAN: Plugin ini async karena computeChecksum menggunakan crypto.subtle.
 * AssetService harus menggunakan `await plugin(asset)` untuk plugin ini.
 *
 * @param {Object} asset
 * @returns {Promise<Object>}
 */
export default async function checksumPlugin(asset) {
    const checksum = await computeChecksum(asset.blueprint, asset.metadata);

    return {
        ...asset,
        checksum,
        metadata: {
            ...asset.metadata,
            checksumAt: new Date().toISOString(),
        },
    };
}
