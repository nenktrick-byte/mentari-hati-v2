import { store, AuthState, DataState } from './store.js?v=16.0';
import { logger } from './logger.js?v=16.0';
import { eventBus } from './event-bus.js?v=16.0';
import { FatwaService } from './fatwa-service.js?v=16.0';
import { renderPage } from './materi-renderer.js?v=16.0';
import { Features } from './features.js?v=16.0';

let localPageState = null;
let unsubscribes = [];
let _initialized = false; // Guard: prevent multiple init() calls

export function queueRender() {
    if (!localPageState) return;
    
    localPageState.ui.dirty = true;
    if (localPageState.ui.renderPending) return;
    
    localPageState.ui.renderPending = true;
    requestAnimationFrame(() => {
        if (!localPageState) return;
        localPageState.ui.renderPending = false;
        
        if (localPageState.ui.dirty) {
            localPageState.ui.dirty = false;
            logger.info("[RENDER] Rendering page view with state:", localPageState);
            const start = performance.now();
            
            renderPage(localPageState);
            
            const end = performance.now();
            logger.info(`[RENDER] Completed in ${(end - start).toFixed(2)}ms`);
        }
    });
}

export function init() {
    if (_initialized) {
        logger.warn("MateriController: init() called while already active. Skipping.");
        return;
    }
    _initialized = true;
    logger.info("MateriController: Initializing...");
    
    const urlParams = new URLSearchParams(window.location.search);
    const fatwaId = urlParams.get('id');
    
    if (!fatwaId) {
        logger.warn("MateriController: No fatwa ID found in URL parameters.");
        const mount = document.getElementById('contentMount');
        if (mount) {
            mount.innerHTML = `<div class="empty-state"><h3>Materi tidak ditemukan</h3></div>`;
        }
        return;
    }
    
    // Initialize pageState mapping
    localPageState = {
        fatwa: null,
        auth: { state: AuthState.LOADING, user: null },
        data: { state: DataState.EMPTY },
        network: { online: navigator.onLine },
        ui: { dirty: false, renderPending: false }
    };
    
    // 1. Load cached fatwa instantly (synchronous)
    try {
        const cached = FatwaService.getCachedById(fatwaId);
        if (cached) {
            logger.info("MateriController: Loaded fatwa instantly from cache.");
            localPageState.fatwa = cached;
            localPageState.data.state = DataState.CACHE;
            queueRender();
        }
    } catch (err) {
        logger.error("MateriController: Failed to read from cache:", err);
    }
    
    // 2. Subscribe to store changes to keep localPageState reactive
    const unsubAuth = store.subscribe('auth', (authState) => {
        if (!localPageState) return;
        // Only re-render if auth state actually changed
        if (localPageState.auth.state === authState.state && localPageState.auth.user === authState.user) return;
        localPageState.auth = authState;
        queueRender();
    });
    unsubscribes.push(unsubAuth);
    
    const unsubData = store.subscribe('data', (dataState) => {
        if (!localPageState) return;
        // Only re-render if data state or fatwa count actually changed
        if (localPageState.data.state === dataState.state && localPageState.data.fatwas?.length === dataState.fatwas?.length) return;
        localPageState.data = dataState;
        
        // Find fatwa in updated store list
        const updatedFatwa = store.getFatwaById(fatwaId);
        if (updatedFatwa) {
            localPageState.fatwa = updatedFatwa;
        }
        queueRender();
    });
    unsubscribes.push(unsubData);
    
    // 3. Setup window event listeners for lifecycle
    const onOnline = () => {
        if (!localPageState) return;
        localPageState.network.online = true;
        store.updateState('network', { online: true });
        logger.info("Lifecycle: Device is online.");
        fetchFresh(fatwaId);
        queueRender();
    };
    
    const onOffline = () => {
        if (!localPageState) return;
        localPageState.network.online = false;
        store.updateState('network', { online: false });
        logger.info("Lifecycle: Device is offline.");
        queueRender();
    };
    
    const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            logger.info("Lifecycle: Visibility changed to visible. Fetching updates.");
            fetchFresh(fatwaId);
        }
    };
    
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    
    // Unsubscribe helper for browser cleanup
    unsubscribes.push(() => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        document.removeEventListener('visibilitychange', onVisibilityChange);
    });
    
    // 4. Fetch fresh data in the background
    fetchFresh(fatwaId);
}

// Background fetching helper
function fetchFresh(id) {
    if (!navigator.onLine) {
        logger.info("fetchFresh: Skipping background query because device is offline.");
        return;
    }
    
    FatwaService.getFreshById(id).then((freshFatwa) => {
        if (!localPageState) return;
        logger.info("fetchFresh: Background fetch completed successfully.");
        localPageState.fatwa = freshFatwa;
        localPageState.data.state = DataState.NETWORK;
        queueRender();
    }).catch((err) => {
        logger.warn("fetchFresh: Background fetch failed. Error: ", err);
        if (localPageState) {
            if (!localPageState.fatwa) {
                localPageState.data.state = DataState.ERROR;
            }
            queueRender();
        }
    });
}

export function destroy() {
    logger.info("MateriController: Destroying listener subscriptions...");
    unsubscribes.forEach(unsub => unsub());
    unsubscribes = [];
    localPageState = null;
    _initialized = false;
}
