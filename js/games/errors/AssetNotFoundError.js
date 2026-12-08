/**
 * Error saat aset (blueprint) tidak ditemukan di semua provider.
 */
export class AssetNotFoundError extends Error {
    /**
     * @param {string} fatwaId
     * @param {string} type
     */
    constructor(fatwaId, type) {
        super(`Asset tidak ditemukan: fatwaId="${fatwaId}", type="${type}"`);
        this.name    = 'AssetNotFoundError';
        this.fatwaId = fatwaId;
        this.type    = type;
    }
}
