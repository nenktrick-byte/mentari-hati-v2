/**
 * Error saat blueprint gagal validasi.
 */
export class ValidationError extends Error {
    /** @param {string} message */
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
    }
}
