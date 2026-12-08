import { loadFatwaData, getCachedFatwaById, getFatwaById } from './data.js?v=16.0';
import { logger } from './logger.js?v=16.0';
import { store, DataState } from './store.js?v=16.0';

export const FatwaService = {
    // Synchronously retrieves a fatwa from local cache
    getCachedById(id) {
        logger.info(`FatwaService: Fetching cached fatwa for ID ${id}`);
        return getCachedFatwaById(id);
    },
    
    // Asynchronously retrieves a fatwa from network/CSV with exponential backoff
    async getFreshById(id) {
        logger.info(`FatwaService: Fetching fresh fatwa for ID ${id}`);
        
        let attempts = 0;
        const maxAttempts = 2; // Reduced from 3 — prevents render storm on Firestore timeout
        let delay = 800;
        
        while (attempts < maxAttempts) {
            try {
                // If offline, do not attempt retries
                if (!navigator.onLine) {
                    throw new Error("Device is offline. Skipping network queries.");
                }
                
                attempts++;
                const data = await loadFatwaData(true); // Force fetch from Firestore/CSV
                const fatwa = getFatwaById(id);
                if (!fatwa) {
                    throw new Error(`Materi dengan ID ${id} tidak ditemukan.`);
                }
                return fatwa;
            } catch (err) {
                logger.warn(`FatwaService: Fetch attempt #${attempts} failed. Error: ${err.message}`);
                
                // Fail immediately for specific non-retriable exceptions (like Not Found)
                if (err.message.includes("tidak ditemukan") || !navigator.onLine) {
                    throw err;
                }
                
                if (attempts >= maxAttempts) {
                    throw new Error("Gagal menyinkronkan data terbaru. Periksa koneksi internet Anda.");
                }
                
                logger.info(`FatwaService: Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2; // Exponential delay increment
            }
        }
    }
};
