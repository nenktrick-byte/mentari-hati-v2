/**
 * Engine Registry — mendaftarkan sub-engine berdasarkan game type.
 *
 * Cara mendaftarkan engine baru:
 *   import { register } from './registry.js?v=16.0';
 *   import MyEngine from './my-engine.js?v=16.0';
 *   register('mygame', MyEngine);
 *
 * Tidak ada switch-case. Engine baru tidak mengubah file ini.
 */

/** @type {Map<string, { build: Function }>} */
const engines = new Map();

/**
 * Daftarkan sub-engine untuk sebuah game type.
 * @param {string} type - Nilai dari GAME_TYPES
 * @param {{ build: Function }} engineModule
 */
export function register(type, engineModule) {
    engines.set(type, engineModule);
}

/**
 * Ambil sub-engine berdasarkan type.
 * @param {string} type
 * @returns {{ build: Function } | undefined}
 */
export function get(type) {
    return engines.get(type);
}

/**
 * Daftarkan semua engine bawaan aplikasi.
 * Dipanggil oleh bootstrap.js.
 */
export async function registerEngines() {
    const [decision, flow, quiz, memory] = await Promise.all([
        import('./decision-engine.js?v=16.0'),
        import('./flow-engine.js?v=16.0'),
        import('./quiz-engine.js?v=16.0'),
        import('./memory-engine.js?v=16.0'),
    ]);

    register('decision', decision);
    register('flow',     flow);
    register('quiz',     quiz);
    register('memory',   memory);
}
