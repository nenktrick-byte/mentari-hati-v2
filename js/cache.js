import { logger } from './logger.js?v=16.0';

class LocalStorageCache {
    set(key, val, ttlMs = 0) {
        try {
            const item = {
                val: val,
                expiry: ttlMs > 0 ? Date.now() + ttlMs : 0
            };
            localStorage.setItem(key, JSON.stringify(item));
            return true;
        } catch (e) {
            logger.warn(`Cache: Failed to write to localStorage for key '${key}':`, e);
            return false;
        }
    }
    
    get(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return null;
            
            // Backwards compatibility: If the cache wasn't stored in our wrapper format, return parsed JSON
            if (!raw.trim().startsWith('{') || !raw.includes('"val"')) {
                try {
                    return JSON.parse(raw);
                } catch(e) {
                    return raw;
                }
            }
            
            const item = JSON.parse(raw);
            if (item.expiry > 0 && Date.now() > item.expiry) {
                this.remove(key);
                return null;
            }
            return item.val;
        } catch (e) {
            logger.warn(`Cache: Failed to read key '${key}' from localStorage:`, e);
            return null;
        }
    }
    
    expired(key) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return true;
            
            if (!raw.trim().startsWith('{') || !raw.includes('"val"')) {
                // If it is raw format, we cannot check expiry cleanly here. Assume not expired.
                return false;
            }
            
            const item = JSON.parse(raw);
            return item.expiry > 0 && Date.now() > item.expiry;
        } catch (e) {
            return true;
        }
    }
    
    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (e) {
            return false;
        }
    }
    
    clear() {
        try {
            localStorage.clear();
            return true;
        } catch (e) {
            return false;
        }
    }
}

export const cache = new LocalStorageCache();
