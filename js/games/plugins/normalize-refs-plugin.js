/**
 * Normalize Refs Plugin — membersihkan referensi ayat/hadits dari blueprint.
 * Memastikan verse selalu memiliki { surah, ayat, text } atau null.
 *
 * @param {Object} asset
 * @returns {Object}
 */
export default function normalizeRefsPlugin(asset) {
    const bp = asset.blueprint;

    // Normalisasi verse jika ada
    let verse = bp.verse ?? null;
    if (verse && typeof verse === 'object') {
        verse = {
            surah: (verse.surah ?? '').trim(),
            ayat:  parseInt(verse.ayat, 10) || 0,
            text:  (verse.text  ?? '').trim(),
        };
        // Buang verse yang tidak lengkap
        if (!verse.surah || !verse.text) verse = null;
    }

    return {
        ...asset,
        blueprint: {
            ...bp,
            verse,
        },
    };
}
