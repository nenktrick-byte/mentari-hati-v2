import { db } from '../../firebase-config.js?v=16.0';
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { eventBus } from '../core/event-bus.js?v=16.0';
import { EVENTS } from '../constants/events.js?v=16.0';
import { AssetTypeRegistry, AssetKey } from '../core/asset-type-registry.js?v=16.0';
import { generatorRegistry } from '../core/asset-generator-registry.js?v=16.0';
import { createRepository } from '../core/repository.js?v=16.0';
import { storageProvider } from '../providers/storage-provider.js?v=16.0';

export const GenerationPipeline = {
    async execute({ assetType, fatwa, options = {} }) {
        console.log(`[GenerationPipeline] Executing pipeline for "${assetType}" of Materi #${fatwa.id}...`);
        
        try {
            // 1. Dapatkan config metadata & generator
            const config = AssetTypeRegistry.get(assetType);
            const generator = generatorRegistry.get(assetType);
            
            // 2. Jalankan Generator AI (Pure function, returns blueprint/structure)
            const fatwaText = fatwa.text || fatwa.rawText || fatwa.fatwa || "";
            if (!fatwaText) {
                throw new Error(`Teks materi kosong untuk ID #${fatwa.id}`);
            }
            
            const role = options.role || options.userJob || 'umum';
            const rawBlueprint = assetType === 'material-quiz'
                ? await generator(fatwa.id, fatwaText, null)
                : await generator(fatwa.id, fatwaText, role);
            if (!rawBlueprint) {
                throw new Error(`AI Generator mengembalikan hasil kosong.`);
            }
            
            // 3. Simpan berdasarkan repository type dari registry
            if (config.repository === 'game') {
                const repository = createRepository(storageProvider);
                const { createAssetService } = await import(`./asset-service.js?v=${Date.now()}`);
                const assetService = createAssetService(repository, eventBus);
                
                let savedAsset;
                try {
                    // Gunakan assetService untuk memproses, memvalidasi (assertValidBlueprint), enrichment, dan menyimpan
                    savedAsset = await assetService.processAndSave(
                        assetType,
                        String(fatwa.id),
                        rawBlueprint.category || 'amanah',
                        rawBlueprint
                    );
                } catch (saveErr) {
                    throw new Error(`game_assets : ${saveErr.message || String(saveErr)}`);
                }
                
                // Emit event sukses
                eventBus.emit(EVENTS.ASSET_SAVED, {
                    fatwaId: String(fatwa.id),
                    assetType,
                    version: config.version,
                    checksum: savedAsset.checksum
                });
                
                return savedAsset;
            } else if (config.repository === 'quiz') {
                const docId = AssetKey.create(assetType, fatwa.id);
                const docRef = doc(db, config.collection, docId);
                
                try {
                    await setDoc(docRef, {
                        questions: rawBlueprint.questions,
                        materialDNA: rawBlueprint.materialDNA,
                        scenarioDNA: rawBlueprint.scenarioDNA,
                        updatedAt: new Date().toISOString()
                    });
                } catch (saveErr) {
                    throw new Error(`${config.collection} : ${saveErr.message || String(saveErr)}`);
                }
                
                // Emit event sukses
                eventBus.emit(EVENTS.ASSET_SAVED, {
                    fatwaId: String(fatwa.id),
                    assetType,
                    version: config.version,
                    checksum: 'shared-quiz'
                });
                
                return rawBlueprint;
            } else {
                throw new Error(`Repository type "${config.repository}" tidak didukung oleh pipeline.`);
            }
        } catch (error) {
            console.error(`[GenerationPipeline] Gagal memproses "${assetType}" untuk #${fatwa.id}:`, error);
            eventBus.emit(EVENTS.ASSET_FAILED, {
                fatwaId: String(fatwa.id),
                assetType,
                error: error.message || String(error)
            });
            throw error;
        }
    }
};
