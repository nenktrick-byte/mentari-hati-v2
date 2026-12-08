/**
 * EventBus sederhana berbasis string.
 * Selalu gunakan konstanta dari constants/events.js sebagai nama event.
 *
 * @returns {{ on: Function, off: Function, emit: Function }}
 */
export function createEventBus() {
    /** @type {Map<string, Set<Function>>} */
    const listeners = new Map();

    return {
        /**
         * Daftar listener untuk sebuah event.
         * @param {string} event
         * @param {Function} handler
         */
        on(event, handler) {
            if (!listeners.has(event)) listeners.set(event, new Set());
            listeners.get(event).add(handler);
        },

        /**
         * Hapus listener.
         * @param {string} event
         * @param {Function} handler
         */
        off(event, handler) {
            listeners.get(event)?.delete(handler);
        },

        /**
         * Pancarkan event dengan payload.
         * @param {string} event
         * @param {*} [payload]
         */
        emit(event, payload) {
            listeners.get(event)?.forEach(h => {
                try { h(payload); }
                catch (err) { console.error(`[EventBus] Error di handler "${event}":`, err); }
            });
        },
    };
}

/** Instance default (singleton untuk app, bisa diganti inject untuk testing). */
export const eventBus = createEventBus();
