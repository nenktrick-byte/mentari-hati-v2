/**
 * Membuat salinan dalam (deep clone) dari sebuah object.
 * Menggunakan structuredClone() yang tersedia di browser modern.
 * Fallback ke JSON parse/stringify untuk kompatibilitas.
 *
 * @template T
 * @param {T} obj
 * @returns {T}
 */
export function deepClone(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}
