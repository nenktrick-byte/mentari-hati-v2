/**
 * bootstrap.js — satu entry point untuk registrasi semua registry.
 *
 * Panggil sekali saat aplikasi dimulai:
 *   import { bootstrap } from './js/games/bootstrap.js?v=16.0';
 *   await bootstrap();
 *
 * Urutan penting: providers dulu, baru engines, baru formatters.
 */
import { registerProviders } from './providers/storage-provider.js?v=16.0';
import { registerEngines }   from './engine/registry.js?v=16.0';
import { registerFormatters } from './formatter/registry.js?v=16.0';
import { initFirestoreProvider } from './providers/firestore-provider.js?v=16.0';
import { db } from '../firebase-config.js?v=16.0';
import { setupCatalogUpdater } from './services/asset-catalog-service.js?v=16.0';

let _initialized = false;

/**
 * Inisialisasi seluruh registry.
 * Idempotent — aman dipanggil lebih dari sekali.
 */
export async function bootstrap(dbInstance = null) {
    if (_initialized) return;
    _initialized = true;

    // Inisialisasi Firestore Database provider
    const activeDb = dbInstance || db;
    if (activeDb) {
        initFirestoreProvider(activeDb);
    }

    registerProviders();
    await registerEngines();
    await registerFormatters();
    setupCatalogUpdater();

    console.debug('[Bootstrap] Selesai. Semua registry siap.');
}
