/**
 * @fileoverview Domain models untuk GameAsset dan GameContext.
 *
 * Tidak ada class — hanya factory functions dan JSDoc typedefs.
 * Plain object mudah di-serialize ke Firestore dan JSON.stringify().
 */

// ─────────────────────────────────────────────
// GameContext
// ─────────────────────────────────────────────

/**
 * Context yang dikirim ke Engine.build() dan dipakai di seluruh pipeline.
 * Semua engine menerima object yang sama — tidak ada parameter acak.
 *
 * @typedef {Object} GameContext
 * @property {{ id: string, title: string, category: string }} fatwa  - Fatwa yang sedang dimainkan
 * @property {string} difficulty  - Nilai dari DIFFICULTY constant
 * @property {string} role        - Nilai dari ROLES constant
 * @property {string} seed        - Hash deterministik dari generateSeedHash()
 * @property {string} [locale]    - Kode bahasa, default 'id'
 * @property {string} [version]   - Versi schema yang diharapkan
 */

/**
 * Factory untuk membuat GameContext yang valid.
 * @param {Partial<GameContext>} data
 * @returns {GameContext}
 */
export function createGameContext(data) {
    return {
        fatwa:      data.fatwa,
        difficulty: data.difficulty,
        role:       data.role,
        seed:       data.seed,
        locale:     data.locale   ?? 'id',
        version:    data.version  ?? '3.0.0',
    };
}

// ─────────────────────────────────────────────
// GameAsset
// ─────────────────────────────────────────────

/**
 * Representasi aset game yang tersimpan di Repository.
 * Mengandung Canonical Blueprint + metadata + checksum + versi.
 * Field tambahan (translation, tts, illustration) bisa ditambah
 * di masa depan tanpa mengubah struktur lama.
 *
 * @typedef {Object} GameAsset
 * @property {string} id          - Fatwa ID
 * @property {string} type        - Nilai dari GAME_TYPES
 * @property {Object} blueprint   - Canonical Blueprint
 * @property {Object} metadata    - { createdAt, updatedAt, tags, locale }
 * @property {string} checksum    - SHA-256 dari blueprint + metadata
 * @property {Object} version     - { schema, engine, content }
 */

/**
 * Factory untuk membuat GameAsset yang valid.
 * @param {Partial<GameAsset>} data
 * @returns {GameAsset}
 */
export function createGameAsset(data) {
    return {
        id:        data.id,
        type:      data.type,
        blueprint: data.blueprint,
        metadata:  data.metadata  ?? {},
        checksum:  data.checksum  ?? '',
        version:   data.version   ?? {},
    };
}
