/**
 * Quiz Formatter — Canonical Blueprint → ViewModel untuk Kuis.
 *
 * @param {Object} bp
 * @returns {Object} ViewModel
 */
export function format(bp) {
    return {
        title:        `Kuis: ${bp.category}`,
        questions:    bp.questions.map((q, i) => ({
            index:    i + 1,
            question: q.question,
            options:  q.options,
            answer:   q.answer,  // index jawaban benar
        })),
        passingScore: bp.passingScore,
        total:        bp.questions.length,

        // Extension fields
        ttsText:      `Kuis tentang ${bp.category}. Pertanyaan pertama: ${bp.questions[0]?.question ?? ''}`,
        badge:        null,
        progress:     null,
        audioCue:     null,

        _meta: {
            fatwaId:       bp.fatwaId,
            category:      bp.category,
            seed:          bp.seed,
            schemaVersion: bp.schemaVersion,
        },
    };
}
