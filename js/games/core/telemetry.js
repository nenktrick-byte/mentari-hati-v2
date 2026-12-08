/**
 * ConsoleTelemetry — implementasi ringan untuk logging performa.
 *
 * Cara pakai:
 *   const tel = createConsoleTelemetry();
 *   tel.start();
 *   // … operasi …
 *   tel.log({ source: 'cache', cacheHit: true, type: 'decision' });
 *
 * Bila suatu saat perlu Firebase Analytics, buat createFirebaseTelemetry()
 * dengan interface yang sama — tanpa mengubah GameService.
 *
 * @returns {{ start: Function, log: Function }}
 */
export function createConsoleTelemetry() {
    let t0 = 0;

    return {
        /** Mulai stopwatch. */
        start() {
            t0 = performance.now();
        },

        /**
         * Log hasil dengan durasi sejak start().
         * @param {Object} meta
         * @param {string} meta.source      - 'cache' | 'repository' | 'engine'
         * @param {boolean} [meta.cacheHit]
         * @param {string} [meta.type]
         * @param {string} [meta.fatwaId]
         */
        log(meta) {
            const ms = +(performance.now() - t0).toFixed(2);
            console.debug('[Telemetry]', { ...meta, ms });
        },
    };
}
