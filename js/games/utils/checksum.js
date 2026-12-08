import { sha256 } from './hash.js?v=16.0';

/**
 * Menghitung checksum dari blueprint + metadata suatu aset.
 * Dipakai oleh AssetService dan plugin checksum-plugin.
 *
 * @param {Object} blueprint
 * @param {Object} [metadata]
 * @returns {Promise<string>} hex string
 */
export async function computeChecksum(blueprint, metadata = {}) {
    const payload = JSON.stringify({ blueprint, metadata });
    return sha256(payload);
}
