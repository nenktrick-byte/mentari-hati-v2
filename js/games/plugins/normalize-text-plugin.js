/**
 * Normalize Text Plugin — menyamakan kapitalisasi dan tanda baca dasar.
 * Dijalankan setelah trim-plugin.
 *
 * @param {Object} asset
 * @returns {Object}
 */
export default function normalizeTextPlugin(asset) {
    const bp = asset.blueprint;

    function capitalize(str) {
        if (typeof str !== 'string' || str.length === 0) return str;
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    const updatedBp = { ...bp };
    
    if (bp.actor !== undefined) {
        updatedBp.actor = capitalize(bp.actor);
    } else {
        delete updatedBp.actor;
    }
    
    if (bp.environment !== undefined) {
        updatedBp.environment = capitalize(bp.environment);
    } else {
        delete updatedBp.environment;
    }
    
    if (bp.lesson !== undefined) {
        updatedBp.lesson = capitalize(bp.lesson);
    } else {
        delete updatedBp.lesson;
    }

    return {
        ...asset,
        blueprint: updatedBp,
    };
}
