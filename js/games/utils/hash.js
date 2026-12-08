/**
 * Menghitung SHA-256 dari sebuah string menggunakan Web Crypto API.
 * Mengembalikan hex string 64 karakter.
 *
 * @param {string} data
 * @returns {Promise<string>}
 */
export async function sha256(data) {
    const encoder = new TextEncoder();
    const buffer  = await crypto.subtle.digest('SHA-256', encoder.encode(data));
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}
