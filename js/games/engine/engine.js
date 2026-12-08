import { get }    from './registry.js?v=16.0';
import { GAME_TYPES } from '../constants/game-types.js?v=16.0';

/**
 * Engine Facade.
 *
 * Satu-satunya API yang dipakai GameService untuk membangun Blueprint.
 * Engine tidak pernah tahu Formatter. Ia hanya menghasilkan Canonical Blueprint.
 *
 * @param {string} type - Nilai dari GAME_TYPES
 * @param {import('../models/asset.js?v=16.0').GameContext} context
 * @returns {Object} Canonical Blueprint
 * @throws {Error} jika type belum didaftarkan
 */
export function build(type, context) {
    const engine = get(type);
    if (!engine) {
        throw new Error(
            `Engine "${type}" belum diregistrasi. ` +
            `Pastikan registerEngines() sudah dipanggil di bootstrap.js. ` +
            `Type yang valid: ${Object.values(GAME_TYPES).join(', ')}`
        );
    }
    return engine.build(context);
}
