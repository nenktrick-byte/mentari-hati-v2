/**
 * Role / jabatan pengguna.
 * Digunakan untuk menyesuaikan difficulty dan konten game.
 *
 * @readonly
 * @enum {string}
 */
export const ROLES = Object.freeze({
    BEGINNER:   'beginner',
    EMPLOYEE:   'employee',
    SUPERVISOR: 'supervisor',
    MANAGER:    'manager',
    EXECUTIVE:  'executive',
});

/** Role default jika belum diset. */
export const DEFAULT_ROLE = ROLES.EMPLOYEE;
