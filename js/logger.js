const DEBUG = true; // Set to false in production to suppress logs

export const logger = {
    info(msg, data = '') {
        if (DEBUG) {
            console.log(`%c[INFO] ${msg}`, 'color: #10B981; font-weight: bold;', data);
        }
    },
    warn(msg, data = '') {
        if (DEBUG) {
            console.warn(`%c[WARN] ${msg}`, 'color: #F59E0B; font-weight: bold;', data);
        }
    },
    error(msg, err = '') {
        if (DEBUG) {
            console.error(`%c[ERROR] ${msg}`, 'color: #EF4444; font-weight: bold;', err);
        }
    }
};
