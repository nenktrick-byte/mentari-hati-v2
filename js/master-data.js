/**
 * ============================================================
 * Master Data Service — Mentari Hati
 * ============================================================
 * Menyediakan akses caching (in-memory) untuk data master:
 * Region, BKMZ, Majelis Zikir (MZ), Peranan (Role), Pekerjaan (Job)
 */

import { db } from './firebase-config.js?v=16.0';
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const CACHE_DURATION = 5 * 60 * 1000; // 5 Menit Cache

// Cache Store
const cache = {
    regions: { data: null, expiresAt: 0 },
    bkmzs: { data: null, expiresAt: 0 },
    mzs: { data: null, expiresAt: 0 },
    roles: { data: null, expiresAt: 0 },
    jobs: { data: null, expiresAt: 0 }
};

/**
 * Helper: Ambil data koleksi secara umum dengan mekanisme cache
 */
async function fetchCollectionWithCache(cacheKey, collectionName) {
    const now = Date.now();
    
    // Gunakan cache jika masih valid
    if (cache[cacheKey].data && cache[cacheKey].expiresAt > now) {
        return cache[cacheKey].data;
    }

    if (!db) {
        console.warn(`[MasterData] Firestore DB tidak terinisialisasi. Gagal memuat ${collectionName}.`);
        return [];
    }

    try {
        const querySnapshot = await getDocs(collection(db, collectionName));
        const items = [];
        querySnapshot.forEach((doc) => {
            items.push({ id: doc.id, ...doc.data() });
        });

        // Simpan ke cache
        cache[cacheKey].data = items;
        cache[cacheKey].expiresAt = now + CACHE_DURATION;
        return items;
    } catch (error) {
        console.error(`[MasterData] Gagal memuat koleksi ${collectionName}:`, error);
        // Jika error, return cache lama sebagai fallback (jika ada)
        return cache[cacheKey].data || [];
    }
}

export const MasterDataService = {
    /**
     * Mengosongkan seluruh cache memori master data
     */
    clearCache() {
        Object.keys(cache).forEach(key => {
            cache[key].data = null;
            cache[key].expiresAt = 0;
        });
        console.log("[MasterData] Cache master data dibersihkan.");
    },

    /**
     * Memuat semua wilayah negara (Region)
     */
    async getRegions() {
        return fetchCollectionWithCache('regions', 'master_region');
    },

    /**
     * Memuat semua BKMZ
     */
    async getBkmzs() {
        return fetchCollectionWithCache('bkmzs', 'master_bkmz');
    },

    /**
     * Memuat semua Majelis Zikir (MZ)
     */
    async getMzs() {
        return fetchCollectionWithCache('mzs', 'master_mz');
    },

    /**
     * Memuat semua Peranan (Role)
     */
    async getRoles() {
        const roles = await fetchCollectionWithCache('roles', 'master_role');
        // Urutkan berdasarkan level terkecil ke terbesar
        return roles.sort((a, b) => (a.level || 0) - (b.level || 0));
    },

    /**
     * Memuat semua kategori Pekerjaan (Job)
     */
    async getJobs() {
        return fetchCollectionWithCache('jobs', 'master_job');
    },

    /**
     * Mendapatkan BKMZ terfilter berdasarkan Region
     */
    async getBkmzsByRegion(regionId) {
        const bkmzs = await this.getBkmzs();
        return bkmzs.filter(b => b.regionId === regionId && b.status === 'active');
    },

    /**
     * Mendapatkan MZ terfilter berdasarkan BKMZ
     */
    async getMzByBkmz(bkmzId) {
        const mzs = await this.getMzs();
        return mzs.filter(m => m.bkmzId === bkmzId && m.status === 'active');
    }
};
