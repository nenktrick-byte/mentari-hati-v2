/**
 * Trim Plugin — menghapus whitespace berlebih dari semua string field di blueprint.
 *
 * ATURAN PLUGIN:
 * - Pure function: tidak mutasi object asli
 * - Selalu return { ...asset, blueprint: { ...asset.blueprint, ... } }
 * - Tidak ada side effect
 *
 * @param {Object} asset - { id, type, blueprint, metadata }
 * @returns {Object} asset baru dengan blueprint yang sudah di-trim
 */
export default function trimPlugin(asset) {
    const bp = asset.blueprint;

    const updatedBp = { ...bp };
    
    if (bp.actor !== undefined) {
        updatedBp.actor = typeof bp.actor === 'string' ? bp.actor.trim() : bp.actor;
    }
    if (bp.environment !== undefined) {
        updatedBp.environment = typeof bp.environment === 'string' ? bp.environment.trim() : bp.environment;
    }
    if (bp.lesson !== undefined) {
        updatedBp.lesson = typeof bp.lesson === 'string' ? bp.lesson.trim() : bp.lesson;
    }
    if (bp.reflection !== undefined) {
        updatedBp.reflection = typeof bp.reflection === 'string' ? bp.reflection.trim() : bp.reflection;
    }

    return {
        ...asset,
        blueprint: updatedBp,
    };
}
