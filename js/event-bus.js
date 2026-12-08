import { logger } from './logger.js?v=16.0';

const DEBUG_EVENT_BUS = true;

class SimpleEventBus {
    constructor() {
        this.listeners = {};
    }
    
    subscribe(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
        
        if (DEBUG_EVENT_BUS) {
            logger.info(`EventBus: Subscribed to '${event}'`);
        }
        
        // Return unsubscribe function
        return () => {
            this.unsubscribe(event, callback);
        };
    }
    
    once(event, callback) {
        const tempWrapper = (payload) => {
            callback(payload);
            this.unsubscribe(event, tempWrapper);
        };
        return this.subscribe(event, tempWrapper);
    }
    
    unsubscribe(event, callback) {
        if (!this.listeners[event]) return;
        this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
        
        if (DEBUG_EVENT_BUS) {
            logger.info(`EventBus: Unsubscribed from '${event}'`);
        }
    }
    
    emit(event, payload) {
        if (DEBUG_EVENT_BUS) {
            logger.info(`EventBus: Emitting '${event}' with payload:`, payload);
        }
        
        if (!this.listeners[event]) return;
        this.listeners[event].forEach(cb => {
            try {
                cb(payload);
            } catch (err) {
                logger.error(`EventBus: Error in listener for event '${event}':`, err);
            }
        });
    }
}

export const eventBus = new SimpleEventBus();
