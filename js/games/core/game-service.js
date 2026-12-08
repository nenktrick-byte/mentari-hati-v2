import { build }              from '../engine/engine.js?v=16.0';
import { format }             from '../formatter/registry.js?v=16.0';
import { migrate }            from '../services/migration-service.js?v=16.0';
import { assertValidBlueprint } from '../contracts/validator.js?v=16.0';
import { createGameContext }  from '../models/asset.js?v=16.0';
import { generateSeedHash }   from './seed.js?v=16.0';
import { VERSION }            from './version.js?v=16.0';
import { EVENTS }             from '../constants/events.js?v=16.0';

/**
 * GameService — orkestrator utama player pipeline.
 *
 * Player pipeline:
 *   load(params)
 *     → CacheService.get(id, type)        ← Blueprint cache (bukan ViewModel)
 *     → Repository.get(id, type)          ← miss? ambil dari storage
 *     → MigrationService.migrate()        ← upgrade schema jika perlu
 *     → assertValidBlueprint()            ← konfirmasi valid
 *     → CacheService.set(id, type, bp)    ← simpan Blueprint ke cache
 *     → format(type, blueprint)           ← Blueprint → ViewModel
 *     → telemetry.log()
 *     → return ViewModel
 *
 *   Jika Repository juga kosong:
 *     → Engine.build(type, context)       ← generate Blueprint baru
 *     → format(type, blueprint)
 *     → return ViewModel
 *
 * @param {Object} deps
 * @param {Object} deps.repository    - createRepository()
 * @param {Object} deps.cacheService  - createCacheService()
 * @param {Object} deps.eventBus      - createEventBus()
 * @param {Object} deps.telemetry     - createConsoleTelemetry()
 * @returns {{ load: Function }}
 */
export function createGameService({ repository, cacheService, eventBus, telemetry }) {

    /**
     * Load game data untuk satu fatwa.
     *
     * @param {Object} params
     * @param {string} params.type       - GAME_TYPES
     * @param {Object} params.fatwa      - { id, title, category }
     * @param {string} params.difficulty - DIFFICULTY
     * @param {string} params.role       - ROLES
     * @param {string} [params.locale]   - default 'id'
     * @returns {Promise<Object>} ViewModel (siap dirender UI)
     */
    async function load({ type, fatwa, difficulty, role, locale = 'id' }) {
        telemetry.start();

        const seed = await generateSeedHash({ fatwaId: fatwa.id, type, role, difficulty, locale });

        // 1. Cek cache (Blueprint, bukan ViewModel)
        const cached = cacheService.get(fatwa.id, type);
        if (cached) {
            const vm = format(type, cached);
            telemetry.log({ source: 'cache', cacheHit: true, type, fatwaId: fatwa.id });
            eventBus.emit(EVENTS.GAME_LOADED, { type, fatwaId: fatwa.id, source: 'cache' });
            return vm;
        }

        // 2. Cek Repository
        let blueprint = null;
        const asset = await repository.get(fatwa.id, type);

        if (asset) {
            // 2a. Migrasi jika schema lama
            let bp = asset.blueprint;
            if (bp.schemaVersion !== VERSION.schema) {
                bp = await migrate(bp, VERSION.schema);
            }
            // 2b. Validasi
            assertValidBlueprint(type, bp);
            blueprint = bp;

            // 2c. Simpan Blueprint ke cache
            cacheService.set(fatwa.id, type, blueprint);

            const vm = format(type, blueprint);
            telemetry.log({ source: 'repository', cacheHit: false, type, fatwaId: fatwa.id });
            eventBus.emit(EVENTS.GAME_LOADED, { type, fatwaId: fatwa.id, source: 'repository' });
            return vm;
        }

        // Kirim request latar belakang agar Admin dapat men-generate aset premium AI untuk materi ini
        try {
            import('../services/asset-catalog-service.js?v=16.0').then(({ AssetCatalogService }) => {
                AssetCatalogService.requestAsset({ assetType: type, fatwaId: fatwa.id }).catch(e => {});
            });
        } catch (e) {
            console.warn("[GameService] Gagal memicu request latar belakang:", e);
        }

        // 3. Fallback: generate via Engine (offline-first, tidak butuh AI)
        const context = createGameContext({ fatwa, difficulty, role, seed, locale });
        blueprint = build(type, context);

        // 3a. Simpan Blueprint ke cache (tidak simpan ke repository — itu tugas admin)
        cacheService.set(fatwa.id, type, blueprint);

        const vm = format(type, blueprint);
        telemetry.log({ source: 'engine', cacheHit: false, type, fatwaId: fatwa.id });
        eventBus.emit(EVENTS.GAME_LOADED, { type, fatwaId: fatwa.id, source: 'engine' });
        return vm;
    }

    return { load };
}
