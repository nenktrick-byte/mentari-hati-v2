import { createGameAsset }       from '../models/asset.js?v=16.0';
import { assertValidBlueprint }  from '../contracts/validator.js?v=16.0';
import { computeChecksum }       from '../utils/checksum.js?v=16.0';
import { VERSION }               from '../core/version.js?v=16.0';
import { EVENTS }                from '../constants/events.js?v=16.0';

/**
 * Default plugin chain untuk normalisasi aset dari AI.
 * Setiap plugin adalah pure function: (asset) => newAsset
 *
 * Urutan: Trim → Normalize Text → Normalize Refs → Checksum
 */
async function loadDefaultPlugins() {
    const ts = Date.now();
    const [trim, normText, normRefs, checksum] = await Promise.all([
        import(`../plugins/trim-plugin.js?v=${ts}`),
        import(`../plugins/normalize-text-plugin.js?v=${ts}`),
        import(`../plugins/normalize-refs-plugin.js?v=${ts}`),
        import(`../plugins/checksum-plugin.js?v=${ts}`),
    ]);
    return [trim.default, normText.default, normRefs.default, checksum.default];
}

/**
 * AssetService — pipeline admin: Raw Blueprint → Canonical GameAsset → Repository.
 *
 * Admin pipeline:
 *   rawBlueprint
 *     → plugins[] (trim, normalize, refs, checksum)
 *     → assertValidBlueprint()
 *     → enricher (metadata, version)
 *     → createGameAsset()
 *     → repository.save()
 *     → eventBus.emit(EVENTS.ASSET_GENERATED)
 *
 * @param {Object} repository   - createRepository() instance
 * @param {Object} eventBus     - createEventBus() instance
 * @param {Function[]} [customPlugins] - override default plugins (opsional)
 * @returns {{ processAndSave: Function }}
 */
export function createAssetService(repository, eventBus, customPlugins = null) {

    /**
     * Proses Raw Blueprint dari AI dan simpan ke Repository.
     *
     * @param {string} type            - GAME_TYPES
     * @param {string} fatwaId
     * @param {string} category
     * @param {Object} rawBlueprint    - output mentah dari Groq AI
     * @returns {Promise<Object>} GameAsset yang tersimpan
     */
    async function processAndSave(type, fatwaId, category, rawBlueprint) {
        const plugins = customPlugins ?? await loadDefaultPlugins();

        // 1. Jalankan plugin chain (setiap plugin pure: tidak mutate, spread)
        let assetDraft = { id: fatwaId, type, blueprint: rawBlueprint, metadata: {} };
        for (const plugin of plugins) {
            assetDraft = await plugin(assetDraft); // immutable chain (ditambahkan await karena ada async plugin)
        }

        // 1.5. Jalankan migrasi ke versi target (v3) agar format blueprint canonical
        const { migrate } = await import('./migration-service.js?v=16.0');
        const blueprintToMigrate = {
            type,
            fatwaId,
            category,
            ...assetDraft.blueprint
        };
        assetDraft.blueprint = await migrate(blueprintToMigrate, VERSION.schema);

        // 2. Validasi blueprint hasil normalisasi
        assertValidBlueprint(type, assetDraft.blueprint);

        // 3. Enrich metadata
        const now = new Date().toISOString();
        const metadata = {
            createdAt:  now,
            updatedAt:  now,
            category,
            locale:     assetDraft.blueprint.locale ?? 'id',
        };

        // 4. Hitung checksum (di luar plugin, setelah validasi)
        const checksum = await computeChecksum(assetDraft.blueprint, metadata);

        // 5. Buat GameAsset final
        const asset = createGameAsset({
            id:        fatwaId,
            type,
            blueprint: assetDraft.blueprint,
            metadata,
            checksum,
            version:   { ...VERSION },
        });

        // 6. Simpan ke Repository
        await repository.save(asset);

        // 7. Emit event
        eventBus.emit(EVENTS.ASSET_GENERATED, { fatwaId, type, checksum });

        return asset;
    }

    return { processAndSave };
}
