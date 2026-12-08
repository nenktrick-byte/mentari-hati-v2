import { db } from '../../firebase-config.js?v=16.0';
import { doc, getDoc, getDocs, setDoc, collection } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { eventBus } from '../core/event-bus.js?v=16.0';
import { ASSET_STATUS, AssetTypeRegistry } from '../core/asset-type-registry.js?v=16.0';

export const AssetCatalogService = {
    async getCatalog(fatwaId) {
        if (!db) return this.getDefaultCatalog(fatwaId);
        try {
            const docRef = doc(db, 'asset_catalog', String(fatwaId));
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                const data = snap.data();
                if (!data.assets) data.assets = {};
                // Normalisasi flat keys HANYA jika belum ada di nested map.
                // Nested map (ditulis belakangan) SELALU lebih diprioritaskan dari flat key lama.
                for (const [key, value] of Object.entries(data)) {
                    if (key.startsWith('assets.')) {
                        const type = key.split('.')[1];
                        if (!data.assets[type]) {
                            data.assets[type] = value;
                        }
                    }
                }
                // Pastikan tipe aset terdaftar memiliki setidaknya status missing
                for (const type of AssetTypeRegistry.getAllTypes()) {
                    if (!data.assets[type]) {
                        data.assets[type] = { status: ASSET_STATUS.MISSING };
                    }
                }
                return data;
            }
        } catch (e) {
            console.warn(`[AssetCatalogService] Failed to get catalog for #${fatwaId}:`, e);
        }
        return this.getDefaultCatalog(fatwaId);
    },

    getDefaultCatalog(fatwaId) {
        const assets = {};
        for (const type of AssetTypeRegistry.getAllTypes()) {
            assets[type] = { status: ASSET_STATUS.MISSING };
        }
        return {
            fatwaId: String(fatwaId),
            catalogVersion: "1.0",
            updatedAt: new Date().toISOString(),
            assets
        };
    },

    async requestAsset({ assetType, fatwaId }) {
        if (!db) return;
        console.log(`[AssetCatalogService] Requesting generation for "${assetType}" of Materi #${fatwaId}...`);
        
        try {
            const docRef = doc(db, 'asset_catalog', String(fatwaId));
            const now = new Date().toISOString();
            
            const updatePayload = {
                fatwaId: String(fatwaId),
                catalogVersion: "1.0",
                updatedAt: now,
                assets: {
                    [assetType]: {
                        status: ASSET_STATUS.PENDING,
                        requestedAt: now,
                        updatedAt: now
                    }
                }
            };
            
            await setDoc(docRef, updatePayload, { merge: true });
            
            // Emit ke event bus agar QueueRunner lokal bisa menangkap di memori
            eventBus.emit('request.created', { assetType, fatwaId });
        } catch (e) {
            console.error(`[AssetCatalogService] Failed to request asset "${assetType}" for #${fatwaId}:`, e);
            throw e;
        }
    },

    async updateAssetStatus(fatwaId, assetType, statusData) {
        if (!db) return;
        try {
            const docRef = doc(db, 'asset_catalog', String(fatwaId));
            const now = new Date().toISOString();
            
            const updatePayload = {
                updatedAt: now,
                assets: {
                    [assetType]: {
                        ...statusData,
                        updatedAt: now
                    }
                }
            };
            
            await setDoc(docRef, updatePayload, { merge: true });
        } catch (e) {
            console.error(`[AssetCatalogService] Failed to update catalog status for "${assetType}" of #${fatwaId}:`, e);
        }
    },

    async getPending() {
        if (!db) return [];
        const pendingTasks = [];
        try {
            const colRef = collection(db, 'asset_catalog');
            const snap = await getDocs(colRef);
            snap.forEach(docSnap => {
                const data = docSnap.data();
                const fatwaId = docSnap.id;
                
                const assets = { ...(data.assets || {}) };
                // Normalisasi flat keys HANYA jika belum ada di nested map.
                for (const [key, value] of Object.entries(data)) {
                    if (key.startsWith('assets.')) {
                        const type = key.split('.')[1];
                        if (!assets[type]) {
                            assets[type] = value;
                        }
                    }
                }
                
                for (const [assetType, info] of Object.entries(assets)) {
                    // Tampilkan pending, failed, DAN invalid agar admin bisa memonitor dan mencoba ulang
                    if (info && (info.status === ASSET_STATUS.PENDING || info.status === ASSET_STATUS.FAILED || info.status === ASSET_STATUS.INVALID)) {
                        pendingTasks.push({
                            assetType,
                            fatwaId,
                            status: info.status,
                            requestedAt: info.requestedAt || null,
                            updatedAt: info.updatedAt || null,
                            lastError: info.lastError || null
                        });
                    }
                }
            });
        } catch (e) {
            console.warn(`[AssetCatalogService] Failed to fetch pending tasks:`, e);
        }
        return pendingTasks;
    },

    // Reset status 'failed' / 'invalid' kembali ke 'pending' agar bisa dicoba ulang
    async resetFailedToRetry(fatwaId, assetType) {
        if (!db) return;
        const now = new Date().toISOString();
        try {
            const docRef = doc(db, 'asset_catalog', String(fatwaId));
            await setDoc(docRef, {
                updatedAt: now,
                assets: {
                    [assetType]: {
                        status: ASSET_STATUS.PENDING,
                        requestedAt: now,
                        updatedAt: now,
                        lastError: null
                    }
                }
            }, { merge: true });
            console.log(`[AssetCatalogService] Reset "${assetType}" #${fatwaId} dari failed/invalid → pending.`);
        } catch (e) {
            console.error(`[AssetCatalogService] Failed to reset ${assetType} #${fatwaId}:`, e);
        }
    },

    async getAllCatalogs() {
        const catalogs = {};
        if (!db) return catalogs;
        try {
            const colRef = collection(db, 'asset_catalog');
            const snap = await getDocs(colRef);
            snap.forEach(docSnap => {
                const data = docSnap.data();
                if (!data.assets) data.assets = {};
                // Normalisasi flat keys HANYA jika belum ada di nested map.
                for (const [key, value] of Object.entries(data)) {
                    if (key.startsWith('assets.')) {
                        const type = key.split('.')[1];
                        if (!data.assets[type]) {
                            data.assets[type] = value;
                        }
                    }
                }
                catalogs[docSnap.id] = data;
            });
        } catch (e) {
            console.warn(`[AssetCatalogService] Failed to fetch all catalogs:`, e);
        }
        return catalogs;
    },

    async acquireLock(fatwaId, assetType, lockOwner) {
        if (!db) return true; // Bypass untuk pengujian offline
        try {
            const docRef = doc(db, 'asset_catalog', String(fatwaId));
            const snap = await getDoc(docRef);
            const now = new Date();
            
            if (snap.exists()) {
                const data = snap.data();
                const assets = data.assets || {};
                // Normalisasi flat keys
                for (const [key, value] of Object.entries(data)) {
                    if (key.startsWith('assets.')) {
                        const type = key.split('.')[1];
                        assets[type] = value;
                    }
                }
                const asset = assets[assetType];
                if (asset && asset.status === ASSET_STATUS.PROCESSING) {
                    const updatedAt = asset.updatedAt ? new Date(asset.updatedAt) : new Date(0);
                    const leaseDuration = 5 * 60 * 1000; // 5 menit lease
                    if (now - updatedAt < leaseDuration) {
                        // Lock masih aktif oleh pemilik lain
                        return false;
                    }
                }
            }
            
            // Set status menjadi processing dengan lockOwner
            const updatePayload = {
                updatedAt: now.toISOString(),
                assets: {
                    [assetType]: {
                        status: ASSET_STATUS.PROCESSING,
                        lockedBy: lockOwner,
                        updatedAt: now.toISOString()
                    }
                }
            };
            await setDoc(docRef, updatePayload, { merge: true });
            return true;
        } catch (e) {
            console.error(`[AssetCatalogService] Failed to acquire lock for ${assetType} of #${fatwaId}:`, e);
            return false;
        }
    }
};

export function setupCatalogUpdater() {
    eventBus.on('asset.saved', async ({ fatwaId, assetType, version, checksum }) => {
        console.log(`[CatalogUpdater] Asset "${assetType}" saved for #${fatwaId}. Updating catalog status to ready.`);
            try {
              await AssetCatalogService.updateAssetStatus(fatwaId, assetType, {
                status: ASSET_STATUS.READY,
                version: assetType === 'material-quiz' ? '11.0.0' : '3.0.0'
              });
              // Segarkan tabel pending setelah sukses generate
              if (typeof loadPendingRequests === 'function') loadPendingRequests();
            } catch (catErr) {
              console.warn("Gagal memperbarui status katalog:", catErr);
            }
    });

    eventBus.on('asset.failed', async ({ fatwaId, assetType, error }) => {
        const isValidationError = error && (
            error.includes('ValidationError') || 
            error.includes('tidak valid') || 
            error.includes('Blueprint') ||
            error.includes('wajib hilang')
        );
        const status = isValidationError ? ASSET_STATUS.INVALID : ASSET_STATUS.FAILED;
        
        console.warn(`[CatalogUpdater] Asset "${assetType}" generation failed for #${fatwaId}. Updating catalog status to ${status}.`);
        await AssetCatalogService.updateAssetStatus(fatwaId, assetType, {
            status: status,
            lastError: error
        });
        
        // Segarkan tabel pending setelah update status
        if (typeof loadPendingRequests === 'function') loadPendingRequests();
    });
}
