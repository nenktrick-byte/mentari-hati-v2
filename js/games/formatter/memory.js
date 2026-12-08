/**
 * Memory Formatter — Canonical Blueprint → ViewModel untuk Wisdom Match.
 *
 * @param {Object} bp
 * @returns {Object} ViewModel
 */
export function format(bp) {
    return {
        title:   `Pasangan Hikmah: ${bp.category}`,
        pairs:   bp.pairs.map(p => ({
            id:       p.id,
            problem:  p.problem,
            solution: p.solution,
        })),
        total:   bp.pairs.length,

        // Extension fields
        ttsText:  `Temukan pasangan kartu hikmah tentang ${bp.category}.`,
        badge:    null,
        progress: null,
        audioCue: null,

        _meta: {
            fatwaId:       bp.fatwaId,
            category:      bp.category,
            seed:          bp.seed,
            schemaVersion: bp.schemaVersion,
        },
    };
}
