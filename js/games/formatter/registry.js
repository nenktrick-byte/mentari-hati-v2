/**
 * Formatter Registry — mendaftarkan formatter berdasarkan game type.
 *
 * API simetris dengan Engine Registry:
 *   register(type, formatterModule)
 *   format(type, blueprint) → ViewModel
 *
 * Formatter tidak pernah diketahui oleh Engine.
 * Engine tidak pernah diketahui oleh Formatter.
 * Keduanya hanya dihubungkan oleh GameService via type string.
 */

/** @type {Map<string, { format: Function }>} */
const formatters = new Map();

/**
 * @param {string} type
 * @param {{ format: Function }} formatterModule
 */
export function register(type, formatterModule) {
    formatters.set(type, formatterModule);
}

/** @param {string} type */
export function get(type) {
    return formatters.get(type);
}

/**
 * Format sebuah Canonical Blueprint menjadi ViewModel.
 * @param {string} type
 * @param {Object} blueprint
 * @returns {Object} ViewModel
 * @throws {Error} jika formatter belum diregistrasi
 */
export function format(type, blueprint) {
    const f = formatters.get(type);
    if (!f) {
        throw new Error(
            `Formatter "${type}" belum diregistrasi. ` +
            `Pastikan registerFormatters() sudah dipanggil di bootstrap.js.`
        );
    }
    return f.format(blueprint);
}

/**
 * Daftarkan semua formatter bawaan aplikasi.
 * Dipanggil oleh bootstrap.js.
 */
export async function registerFormatters() {
    const [decision, flow, quiz, memory] = await Promise.all([
        import('./decision.js?v=16.0'),
        import('./flow.js?v=16.0'),
        import('./quiz.js?v=16.0'),
        import('./memory.js?v=16.0'),
    ]);

    register('decision', decision);
    register('flow',     flow);
    register('quiz',     quiz);
    register('memory',   memory);
}
