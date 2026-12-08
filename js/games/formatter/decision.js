/**
 * Decision Formatter — mengubah Canonical Blueprint menjadi ViewModel.
 *
 * ViewModel adalah object presentasi yang bisa digunakan oleh:
 * - Web UI (HTML rendering)
 * - Android / Flutter (JSON API)
 * - TTS (text-to-speech dari field ttsText)
 * - PDF / export
 *
 * Formatter tidak menghasilkan HTML.
 * HTML adalah tanggung jawab UI layer.
 *
 * @param {Object} bp - Canonical Blueprint dari Decision Engine
 * @returns {Object} ViewModel
 */
export function format(bp) {
    return {
        // Presentasi utama
        title:            `${bp.actor} Menghadapi Dilema`,
        story:            _buildStory(bp),
        choices:          bp.choices.map(c => ({
            id:      c.id,
            label:   c.label,
            text:    c.text,
            outcome: c.outcome,
        })),

        // Edukasi
        reflection:       bp.lesson,
        verse:            bp.verse
                            ? `"${bp.verse.text}" — ${bp.verse.surah} ayat ${bp.verse.ayat}`
                            : null,
        coachTip:         bp.coachTip ?? null,

        // Extension fields untuk platform lain
        illustrationHint: `Gambar ${bp.actor} di ${bp.environment}`,
        ttsText:          `${bp.actor} sedang menghadapi dilema di ${bp.environment}. ${bp.conflict.description}.`,
        badge:            null,        // diisi oleh reward engine nanti
        progress:         null,        // diisi oleh progress service nanti
        audioCue:         null,        // diisi oleh audio service nanti

        // Metadata debug
        _meta: {
            fatwaId:       bp.fatwaId,
            category:      bp.category,
            seed:          bp.seed,
            schemaVersion: bp.schemaVersion,
        },
    };
}

/**
 * @param {Object} bp
 * @returns {string}
 */
function _buildStory(bp) {
    const pressure = bp.conflict.pressure
        ? ' Tekanan dari lingkungan semakin berat.'
        : '';
    const risk     = bp.conflict.risk
        ? ' Risiko reputasi turut dipertaruhkan.'
        : '';

    return `Di ${bp.environment}, ${bp.conflict.description}.${pressure}${risk}`;
}
