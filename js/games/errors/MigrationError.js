/**
 * Error saat migrasi schema blueprint gagal.
 */
export class MigrationError extends Error {
    /**
     * @param {string} message
     * @param {number|string} fromVersion
     * @param {number|string} toVersion
     */
    constructor(message, fromVersion, toVersion) {
        super(message);
        this.name        = 'MigrationError';
        this.fromVersion = fromVersion;
        this.toVersion   = toVersion;
    }
}
