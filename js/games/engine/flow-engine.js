import { content }      from '../content/index.js?v=16.0';
import difficultyPolicy from '../policies/difficulty-policy.js?v=16.0';
import { DIFFICULTY }   from '../constants/difficulty.js?v=16.0';

/**
 * Flow Engine — menghasilkan Canonical Blueprint untuk game Flow of Wisdom.
 * Sebuah alur cerita bercabang yang menggambarkan perjalanan nilai moral.
 *
 * @param {import('../models/asset.js?v=16.0').GameContext} ctx
 * @returns {Object} Canonical Blueprint
 */
export function build(ctx) {
    const policy = difficultyPolicy[ctx.difficulty] ?? difficultyPolicy[DIFFICULTY.MEDIUM];
    const actor  = content.randomActor(ctx.fatwa.category) ?? 'Pegawai';
    const verse  = content.randomVerse(ctx.fatwa.category);
    const coach  = content.randomCoach(ctx.fatwa.category);

    const goodActions = [
        `${actor} melaporkan temuan kepada atasan`,
        `${actor} mendokumentasikan proses dengan jujur`,
    ];

    const badActions = [
        `${actor} mengabaikan aturan demi kepraktisan`,
        `${actor} menyembunyikan informasi penting`,
    ];

    if (policy.maxConflict >= 2) {
        goodActions.push(`${actor} mengajak rekan kerja berdiskusi`);
        badActions.push(`${actor} menyalahkan orang lain`);
    }

    return {
        schemaVersion: '3.0.0',
        type:          'flow',
        fatwaId:       ctx.fatwa.id,
        category:      ctx.fatwa.category,
        seed:          ctx.seed,
        locale:        ctx.locale ?? 'id',
        actor,
        metaphor:      `Perjalanan ${actor} menemukan makna amanah`,
        goodActions,
        badActions,
        reflection:    verse?.text ?? coach ?? 'Setiap pilihan membawa konsekuensi.',
        verse:         verse ?? null,
        coachTip:      coach ?? null,
    };
}
