/**
 * Menghasilkan UUID v4 menggunakan Web Crypto API.
 * Tersedia di semua browser modern tanpa dependensi eksternal.
 *
 * @returns {string} UUID v4
 */
export function uuidv4() {
    return crypto.randomUUID();
}
