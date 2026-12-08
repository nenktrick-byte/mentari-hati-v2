import { sha256 } from '../utils/hash.js?v=16.0';

/**
 * Menghasilkan seed hash deterministik dari context.
 * Seed yang sama selalu menghasilkan output Engine yang sama,
 * memastikan game bisa di-reproduce untuk debugging / testing.
 *
 * @param {Object} seedContext
 * @param {string} seedContext.fatwaId
 * @param {string} seedContext.type
 * @param {string} seedContext.role
 * @param {string} seedContext.difficulty
 * @param {string} [seedContext.locale]
 * @returns {Promise<string>} hex string
 */
export async function generateSeedHash(seedContext) {
    const payload = JSON.stringify({
        fatwaId:    seedContext.fatwaId,
        type:       seedContext.type,
        role:       seedContext.role,
        difficulty: seedContext.difficulty,
        locale:     seedContext.locale ?? 'id',
    });
    return sha256(payload);
}
