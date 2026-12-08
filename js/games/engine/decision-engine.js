import { content }         from '../content/index.js?v=16.0';
import { DIFFICULTY }      from '../constants/difficulty.js?v=16.0';
import { ROLES }           from '../constants/roles.js?v=16.0';
import difficultyPolicy    from '../policies/difficulty-policy.js?v=16.0';

/**
 * Decision Engine — menghasilkan Canonical Blueprint untuk game Decision Maker.
 *
 * @param {import('../models/asset.js?v=16.0').GameContext} ctx
 * @returns {Object} Canonical Blueprint (bukan ViewModel, bukan HTML)
 */
export function build(ctx) {
    const cat    = content.getCategory(ctx.fatwa.category);
    const policy = difficultyPolicy[ctx.difficulty] ?? difficultyPolicy[DIFFICULTY.MEDIUM];

    const actor       = content.randomActor(ctx.fatwa.category) ?? 'Pegawai';
    const environment = (ctx.fatwa.title && ctx.fatwa.title.trim()) ? ctx.fatwa.title.trim() : 'Tempat Kerja';
    const verse       = content.randomVerse(ctx.fatwa.category);
    const coach       = content.randomCoach(ctx.fatwa.category);

    const localDilemma = content.randomDilemma(ctx.fatwa.category, ctx.seed);

    // Konflik dasar
    const conflict = {
        description: localDilemma 
            ? `${actor} ${localDilemma.scenario}`
            : `${actor} menghadapi tekanan untuk ${policy.emotion ? 'menyembunyikan kebenaran' : 'mengambil jalan pintas'}`,
        pressure:    policy.pressure,
        risk:        policy.risk,
    };

    // Pilihan: gunakan dari content pack jika ada, fallback ke default template
    let choices = [];
    if (localDilemma && Array.isArray(localDilemma.choices) && localDilemma.choices.length > 0) {
        choices = localDilemma.choices.map(c => ({
            id:       c.id,
            label:    c.label,
            text:     c.text,
            outcome:  c.outcome,
            lesson:   c.outcome === 'positive' 
                        ? (verse?.text ?? 'Kejujuran adalah kunci kepercayaan.')
                        : (c.outcome === 'neutral' ? 'Konsultasi adalah tanda kedewasaan.' : 'Penghindaran hanya menunda konsekuensi.'),
        }));
    } else {
        choices = [
            {
                id:       'A',
                label:    'Pilihan Amanah',
                text:     `Melaporkan situasi sesuai aturan`,
                outcome:  'positive',
                lesson:   verse?.text ?? 'Kejujuran adalah kunci kepercayaan.',
            },
            {
                id:       'B',
                label:    'Pilihan Mudah',
                text:     `Mengabaikan masalah sementara`,
                outcome:  'negative',
                lesson:   'Penghindaran hanya menunda konsekuensi.',
            },
        ];

        if (policy.maxConflict >= 2) {
            choices.push({
                id:      'C',
                label:   'Pilihan Tengah',
                text:    `Meminta pendapat atasan terlebih dahulu`,
                outcome: 'neutral',
                lesson:  'Konsultasi adalah tanda kedewasaan.',
            });
        }
    }

    return {
        schemaVersion: '3.0.0',
        type:          'decision',
        fatwaId:       ctx.fatwa.id,
        category:      ctx.fatwa.category,
        seed:          ctx.seed,
        locale:        ctx.locale ?? 'id',
        actor,
        environment,
        conflict,
        choices,
        lesson:        verse?.text ?? coach ?? 'Amanah adalah fondasi kepercayaan.',
        verse:         verse ?? null,
        coachTip:      coach ?? null,
    };
}
