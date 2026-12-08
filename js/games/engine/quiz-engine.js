import { content }      from '../content/index.js?v=16.0';
import difficultyPolicy from '../policies/difficulty-policy.js?v=16.0';
import { DIFFICULTY }   from '../constants/difficulty.js?v=16.0';

/**
 * Quiz Engine — menghasilkan Canonical Blueprint untuk game Kuis.
 *
 * @param {import('../models/asset.js?v=16.0').GameContext} ctx
 * @returns {Object} Canonical Blueprint
 */
export function build(ctx) {
    const policy   = difficultyPolicy[ctx.difficulty] ?? difficultyPolicy[DIFFICULTY.MEDIUM];
    const cat      = content.getCategory(ctx.fatwa.category);
    const allQuiz  = cat?.quiz ?? [];

    // Ambil soal sesuai difficulty; shuffle deterministik berdasarkan seed
    const count    = policy.quizCount ?? 5;
    const questions = shuffleWithSeed(allQuiz, ctx.seed).slice(0, count);

    return {
        schemaVersion: '3.0.0',
        type:          'quiz',
        fatwaId:       ctx.fatwa.id,
        category:      ctx.fatwa.category,
        seed:          ctx.seed,
        locale:        ctx.locale ?? 'id',
        questions,
        passingScore:  policy.passingScore ?? 60,
    };
}

/**
 * Shuffle array secara deterministik berdasarkan seed string.
 * Dipakai agar soal yang sama selalu keluar jika seed sama.
 *
 * @param {Array} arr
 * @param {string} seed
 * @returns {Array}
 */
function shuffleWithSeed(arr, seed) {
    const clone  = [...arr];
    let   hash   = [...seed].reduce((acc, c) => acc + c.charCodeAt(0), 0);
    for (let i = clone.length - 1; i > 0; i--) {
        hash       = (hash * 1664525 + 1013904223) >>> 0;
        const j    = hash % (i + 1);
        [clone[i], clone[j]] = [clone[j], clone[i]];
    }
    return clone;
}
