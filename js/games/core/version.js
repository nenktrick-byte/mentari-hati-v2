/**
 * Versi semantic untuk tiga dimensi sistem:
 * - schema  : versi struktur Canonical Blueprint
 * - engine  : versi logika Engine
 * - content : versi data content pack
 *
 * Naikkan MAJOR bila ada breaking change,
 * MINOR bila ada fitur baru backward-compatible,
 * PATCH untuk bugfix.
 */
export const VERSION = Object.freeze({
    schema:  '3.0.0',
    engine:  '2.0.0',
    content: '5.1.0',
});

/**
 * Metadata build — diisi pipeline CI/CD saat deploy.
 * Pisah dari VERSION agar tidak mencemari semantic version.
 */
export const BUILD = Object.freeze({
    id:     '2026-06-28',
    commit: '',           // diisi oleh pipeline: git rev-parse --short HEAD
});
