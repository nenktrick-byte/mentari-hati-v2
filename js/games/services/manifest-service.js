/**
 * ManifestService — membaca, menyimpan, dan me-rebuild manifest kapabilitas.
 *
 * Manifest adalah artefak komputasi, bukan data utama.
 * Ia di-rebuild setiap kali ada perubahan di game_assets.
 *
 * Struktur manifest:
 * {
 *   version:    { schema, engine, content },
 *   builtAt:    ISO timestamp,
 *   assetCount: total aset,
 *   checksum:   SHA-256 dari seluruh manifest,
 *   fatwa:      { [fatwaId]: { decision: bool, flow: bool, quiz: bool, memory: bool } }
 * }
 */
import { computeChecksum } from '../utils/checksum.js?v=16.0';
import { VERSION }         from '../core/version.js?v=16.0';
import { GAME_TYPES }      from '../constants/game-types.js?v=16.0';

const MANIFEST_KEY = 'mh_manifest';

/**
 * @param {Object} repository - createRepository() instance
 * @returns {{ rebuild: Function, load: Function, save: Function, hasAsset: Function }}
 */
export function createManifestService(repository) {

    /**
     * Rebuild manifest dari scratch berdasarkan aset yang ada.
     * Dipanggil setelah setiap asset.generated event.
     *
     * @param {string[]} fatwaIds - daftar semua Fatwa ID yang aktif
     * @returns {Promise<Object>} manifest baru
     */
    async function rebuild(fatwaIds) {
        const fatwa = {};
        let   total = 0;

        for (const id of fatwaIds) {
            fatwa[id] = {};
            for (const type of Object.values(GAME_TYPES)) {
                const asset   = await repository.get(id, type);
                const exists  = !!asset;
                fatwa[id][type] = exists;
                if (exists) total++;
            }
        }

        const body = { version: VERSION, builtAt: new Date().toISOString(), assetCount: total, fatwa };
        const checksum = await computeChecksum(body, {});

        const manifest = { ...body, checksum };

        await save(manifest);
        return manifest;
    }

    /**
     * Muat manifest dari localStorage (atau in-memory fallback).
     * @returns {Object|null}
     */
    function load() {
        try {
            const raw = localStorage.getItem(MANIFEST_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    /**
     * Simpan manifest ke localStorage.
     * @param {Object} manifest
     */
    function save(manifest) {
        try {
            localStorage.setItem(MANIFEST_KEY, JSON.stringify(manifest));
        } catch (err) {
            console.warn('[ManifestService] save failed:', err);
        }
    }

    /**
     * Apakah fatwa tertentu memiliki aset untuk tipe game tertentu?
     * @param {string} fatwaId
     * @param {string} type
     * @returns {boolean}
     */
    function hasAsset(fatwaId, type) {
        const manifest = load();
        return manifest?.fatwa?.[fatwaId]?.[type] === true;
    }

    return { rebuild, load, save, hasAsset };
}
