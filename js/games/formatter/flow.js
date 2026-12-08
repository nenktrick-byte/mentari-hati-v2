/**
 * Flow Formatter — Canonical Blueprint → ViewModel untuk Flow of Wisdom.
 *
 * @param {Object} bp
 * @returns {Object} ViewModel
 */
export function format(bp) {
    return {
        title:            bp.metaphor,
        goodActions:      bp.goodActions,
        badActions:       bp.badActions,
        reflection:       bp.reflection,
        verse:            bp.verse
                            ? `"${bp.verse.text}" — ${bp.verse.surah} ayat ${bp.verse.ayat}`
                            : null,
        coachTip:         bp.coachTip ?? null,

        // Extension fields
        illustrationHint: `Perjalanan ${bp.actor} menuju kebijaksanaan`,
        ttsText:          `${bp.metaphor}. ${bp.reflection}`,
        badge:            null,
        progress:         null,
        audioCue:         null,

        _meta: {
            fatwaId:       bp.fatwaId,
            category:      bp.category,
            seed:          bp.seed,
            schemaVersion: bp.schemaVersion,
        },
    };
}
