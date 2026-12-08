import { content }      from '../content/index.js?v=16.0';
import difficultyPolicy from '../policies/difficulty-policy.js?v=16.0';
import { DIFFICULTY }   from '../constants/difficulty.js?v=16.0';

/**
 * Memory Engine — menghasilkan Canonical Blueprint untuk game Wisdom Match.
 * Menghasilkan pasangan kartu (masalah ↔ solusi / konsep ↔ definisi).
 *
 * @param {import('../models/asset.js?v=16.0').GameContext} ctx
 * @returns {Object} Canonical Blueprint
 */
export function build(ctx) {
    const policy = difficultyPolicy[ctx.difficulty] ?? difficultyPolicy[DIFFICULTY.MEDIUM];
    const cat    = content.getCategory(ctx.fatwa.category);

    const pairCount = policy.memoryPairs ?? 6;

    // Buat pasangan dari quotes + coach (selalu tersedia di setiap kategori)
    const quotes = [...(cat?.quotes ?? [])];
    const coach  = [...(cat?.coach  ?? [])];

    const pairs = [];
    for (let i = 0; i < Math.min(pairCount, quotes.length, coach.length); i++) {
        pairs.push({
            id:       i + 1,
            problem:  coach[i],   // sisi masalah / pertanyaan
            solution: quotes[i],  // sisi solusi / jawaban
        });
    }

    return {
        schemaVersion: '3.0.0',
        type:          'memory',
        fatwaId:       ctx.fatwa.id,
        category:      ctx.fatwa.category,
        seed:          ctx.seed,
        locale:        ctx.locale ?? 'id',
        pairs,
    };
}
