import { logger } from './logger.js?v=16.0';
import { eventBus } from './event-bus.js?v=16.0';

export const AuthState = Object.freeze({
    LOADING: 0,
    GUEST: 1,
    LOGIN: 2
});

export const DataState = Object.freeze({
    EMPTY: 0,
    CACHE: 1,
    NETWORK: 2,
    ERROR: 3
});

export const PremiumState = Object.freeze({
    UNKNOWN: 0,
    CHECKING: 1,
    FREE: 2,
    PREMIUM: 3,
    ADMIN: 4
});

const AppState = {
    auth: { state: AuthState.LOADING, user: null },
    data: { state: DataState.EMPTY, fatwas: [], lastRequestId: 0 },
    premium: { state: PremiumState.UNKNOWN },
    network: { online: navigator.onLine }
};

const subscriptions = {
    auth: [],
    data: [],
    premium: [],
    network: []
};

export const store = {
    // Read state snapshot
    getState() {
        return JSON.parse(JSON.stringify(AppState));
    },
    
    // Selectors
    getAuth() {
        return { ...AppState.auth };
    },
    
    getPremiumState() {
        return AppState.premium.state;
    },
    
    getFatwas() {
        return [...AppState.data.fatwas];
    },
    
    getFatwaById(id) {
        return AppState.data.fatwas.find(f => String(f.id) === String(id)) || null;
    },
    
    isLoggedIn() {
        return AppState.auth.state === AuthState.LOGIN;
    },
    
    isOnline() {
        return AppState.network.online;
    },
    
    // Mutations (Immutable update)
    updateState(domain, payload) {
        if (AppState[domain] === undefined) {
            logger.warn(`Store: Invalid domain update requested: '${domain}'`);
            return;
        }
        
        // Shallow copy values to enforce state immutability
        AppState[domain] = { ...AppState[domain], ...payload };
        
        logger.info(`[STORE] Domain updated: ${domain.toUpperCase()}`, AppState[domain]);
        
        // Trigger domain subscriptions
        if (subscriptions[domain]) {
            subscriptions[domain].forEach(cb => {
                try {
                    cb(AppState[domain]);
                } catch (e) {
                    logger.error(`Store: Subscription error in domain '${domain}':`, e);
                }
            });
        }
        
        // Emit cross-domain events to Event Bus
        if (domain === 'auth') {
            eventBus.emit('authChanged', { state: AppState.auth.state, user: AppState.auth.user });
        } else if (domain === 'data') {
            eventBus.emit('dataUpdated', { state: AppState.data.state, count: AppState.data.fatwas.length });
        } else if (domain === 'network') {
            eventBus.emit('networkChanged', { online: AppState.network.online });
        }
    },
    
    // Subscribe to domain changes
    subscribe(domain, callback) {
        if (!subscriptions[domain]) {
            logger.warn(`Store: Subscription failed. Invalid domain '${domain}'`);
            return () => {};
        }
        subscriptions[domain].push(callback);
        
        // Invoke callback immediately with current state
        callback(AppState[domain]);
        
        // Unsubscribe function
        return () => {
            subscriptions[domain] = subscriptions[domain].filter(cb => cb !== callback);
        };
    }
};

// Global singleton cache to prevent state duplication across module version query strings
if (typeof window !== 'undefined') {
    if (window.__appStore) {
        // Shared existing instance
    } else {
        window.__appStore = store;
    }
}

