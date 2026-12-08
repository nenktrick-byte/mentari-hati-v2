/**
 * Menggabungkan dua object secara shallow (Object.assign).
 * Untuk deep merge, gunakan deepClone + spread secara eksplisit.
 *
 * @template T
 * @param {T} target
 * @param {Partial<T>} source
 * @returns {T}
 */
export function merge(target, source) {
    return { ...target, ...source };
}
