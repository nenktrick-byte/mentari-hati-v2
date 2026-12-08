/**
 * Migration v2 → v3
 *
 * v2 = blueprint intermediate — punya schemaVersion:'2.0.0', type, fatwaId,
 *      tapi beberapa field masih belum bersih atau berbeda nama.
 *
 * Perbedaan v2 vs v3:
 *
 *   decision:
 *     v2: actor bisa kosong, environment isinya stakeholder (bukan tempat)
 *     v3: actor wajib ada, environment wajib ada, choices harus punya id/label/text/outcome,
 *         conflict harus punya { description, pressure, risk }
 *
 *   flow:
 *     v2: goodActions/badActions hanya 1 item, reflection dari tadabbur_win saja
 *     v3: boleh lebih dari 1, schemaVersion naik ke 3.0.0
 *
 *   memory:
 *     v2: pairs bisa tidak punya id
 *     v3: pairs wajib punya { id, problem, solution }
 *
 *   quiz:
 *     v2: questions belum punya passingScore di root, atau passingScore = 0
 *     v3: passingScore default 60, questions wajib punya { question, options, answer }
 *
 * Catatan:
 * - PURE FUNCTION — tidak ada side effect, tidak mutasi input.
 */

/** @type {Record<string, (bp: Object) => Object>} */
const migrators = {

    decision(bp) {
        const choices = (bp.choices ?? []).map((c, i) => ({
            id:      c.id      ?? String.fromCharCode(65 + i),
            label:   c.label   ?? _outcomeLabel(c.outcome ?? 'neutral'),
            text:    (c.text   ?? '').trim(),
            outcome: c.outcome ?? 'neutral',
        }));

        return {
            schemaVersion: '3.0.0',
            type:          'decision',
            fatwaId:       bp.fatwaId   ?? '',
            category:      bp.category  ?? '',
            seed:          bp.seed      ?? '',
            locale:        bp.locale    ?? 'id',
            actor:         (bp.actor    ?? 'Pegawai').trim() || 'Pegawai',
            environment:   (bp.environment ?? bp.category ?? '').trim() || 'Tempat Kerja',
            conflict: {
                description: bp.conflict?.description ?? (bp.lesson ?? '').trim(),
                pressure:    bp.conflict?.pressure    ?? false,
                risk:        bp.conflict?.risk        ?? false,
            },
            choices,
            lesson:        (bp.lesson   ?? '').trim() || 'Kejujuran adalah kunci kepercayaan.',
            verse:         bp.verse     ?? null,
            coachTip:      bp.coachTip  ?? null,
        };
    },

    flow(bp) {
        return {
            schemaVersion: '3.0.0',
            type:          'flow',
            fatwaId:       bp.fatwaId  ?? '',
            category:      bp.category ?? '',
            seed:          bp.seed     ?? '',
            locale:        bp.locale   ?? 'id',
            actor:         (bp.actor   ?? 'Staf').trim() || 'Staf',
            metaphor:      (bp.metaphor ?? '').trim() || 'Perjalanan Menuju Kebijaksanaan',
            goodActions:   Array.isArray(bp.goodActions) ? bp.goodActions : [bp.goodActions ?? ''],
            badActions:    Array.isArray(bp.badActions)  ? bp.badActions  : [bp.badActions  ?? ''],
            reflection:    (bp.reflection ?? '').trim() || 'Setiap pilihan membawa konsekuensi.',
            verse:         bp.verse    ?? null,
            coachTip:      bp.coachTip ?? null,
        };
    },

    memory(bp) {
        const pairs = (bp.pairs ?? []).map((p, i) => ({
            id:       p.id       ?? (i + 1),
            problem:  (p.problem  ?? p.q ?? '').trim(),
            solution: (p.solution ?? p.a ?? '').trim(),
        }));

        return {
            schemaVersion: '3.0.0',
            type:          'memory',
            fatwaId:       bp.fatwaId  ?? '',
            category:      bp.category ?? '',
            seed:          bp.seed     ?? '',
            locale:        bp.locale   ?? 'id',
            pairs,
        };
    },

    quiz(bp) {
        const questions = (bp.questions ?? []).map(q => ({
            question: (q.question ?? q.q ?? '').trim(),
            options:  q.options  ?? q.opts ?? [],
            answer:   q.answer   ?? q.ans  ?? 0,
        }));

        return {
            schemaVersion: '3.0.0',
            type:          'quiz',
            fatwaId:       bp.fatwaId    ?? '',
            category:      bp.category   ?? '',
            seed:          bp.seed       ?? '',
            locale:        bp.locale     ?? 'id',
            questions,
            passingScore:  bp.passingScore > 0 ? bp.passingScore : 60,
        };
    },
};

/**
 * Migrasi Blueprint dari schema v2 ke v3.
 *
 * @param {Object} blueprint - Blueprint dengan schemaVersion '2.0.0'
 * @returns {Object} Blueprint dengan schemaVersion '3.0.0'
 */
export function migrate(blueprint) {
    const type = blueprint.type;
    const fn   = migrators[type];

    if (!fn) {
        throw new Error(
            `[v2→v3] Tidak ada migrator untuk type "${type}". ` +
            `Type yang tersedia: ${Object.keys(migrators).join(', ')}`
        );
    }

    return fn(blueprint);
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function _outcomeLabel(outcome) {
    return {
        positive: 'Pilihan Amanah',
        neutral:  'Pilihan Tengah',
        negative: 'Pilihan Mudah',
    }[outcome] ?? outcome;
}
