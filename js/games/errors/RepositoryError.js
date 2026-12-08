/**
 * Error saat operasi repository gagal (I/O, serialisasi, dll.).
 */
export class RepositoryError extends Error {
    /**
     * @param {string} message
     * @param {Error} [cause]
     */
    constructor(message, cause) {
        super(message, { cause });
        this.name  = 'RepositoryError';
        this.cause = cause;
    }
}
