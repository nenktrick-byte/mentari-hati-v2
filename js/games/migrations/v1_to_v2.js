/**
 * Migration v1 → v2
 *
 * v1 = output mentah AI (game-generator.js, sebelum arsitektur baru)
 *
 * Struktur v1 per game type:
 *
 *   decision:
 *     { scenario, options: [{text, type:'eksekutif'|'idealis'|'politikus'}],
 *       explanation, meta: {dilemma_type, stakeholder, behavior_gap, material_principle} }
 *
 *   flow:
 *     { scenario, bad_option, good_option, tadabbur_win, tadabbur_lose,
 *       meta: {metaphor, core_concept, behavior_gap} }
 *
 *   memory:
 *     { pairs: [{q, a, meta: {concept, behavior_gap}}] }
 *
 *   quiz:
 *     { questions: [{q, opts:[], ans, type, meta:{}}] }
 *
 * Struktur v2 (intermediate — semua game punya type + fatwaId, tapi
 * field-level belum sepenuhnya bersih):
 *
 *   { schemaVersion: '2.0.0', type, fatwaId, ...payload }
 *
 * Catatan:
 * - Fungsi ini adalah PURE FUNCTION — tidak ada side effect.
 * - Blueprint input tidak dimutasi; selalu return object baru.
 */

/** @type {Record<string, (bp: Object) => Object>} */
const migrators = {

    decision(bp) {
        // Mapping type lama → outcome baru
        const typeToOutcome = {
            eksekutif: 'positive',
            idealis:   'neutral',
            politikus: 'negative',
        };

        const choices = (bp.options ?? []).map((opt, i) => ({
            id:      String.fromCharCode(65 + i),  // A, B, C
            label:   _outcomeLabel(typeToOutcome[opt.type] ?? 'neutral'),
            text:    (opt.text ?? '').trim(),
            outcome: typeToOutcome[opt.type] ?? 'neutral',
        }));

        return {
            schemaVersion: '2.0.0',
            type:          'decision',
            fatwaId:       bp.fatwaId ?? '',
            actor:         bp.meta?.protagonist ?? '',
            environment:   bp.meta?.stakeholder ?? '',
            conflict: {
                description: (bp.scenario ?? '').trim(),
                pressure:    false,
                risk:        false,
            },
            choices,
            lesson:        (bp.explanation ?? '').trim(),
            verse:         null,
            coachTip:      bp.meta?.material_principle ?? null,
        };
    },

    flow(bp) {
        return {
            schemaVersion: '2.0.0',
            type:          'flow',
            fatwaId:       bp.fatwaId ?? '',
            actor:         '',
            metaphor:      bp.meta?.metaphor ?? '',
            goodActions:   [(bp.good_option ?? '').trim()],
            badActions:    [(bp.bad_option  ?? '').trim()],
            reflection:    (bp.tadabbur_win ?? bp.scenario ?? '').trim(),
            verse:         null,
            coachTip:      (bp.tadabbur_lose ?? null),
        };
    },

    memory(bp) {
        const pairs = (bp.pairs ?? []).map((p, i) => ({
            id:       i + 1,
            problem:  (p.q ?? '').trim(),
            solution: (p.a ?? '').trim(),
        }));

        return {
            schemaVersion: '2.0.0',
            type:          'memory',
            fatwaId:       bp.fatwaId ?? '',
            pairs,
        };
    },

    quiz(bp) {
        const questions = (bp.questions ?? []).map((q, i) => ({
            question: (q.q ?? '').trim(),
            options:  q.opts ?? [],
            answer:   q.ans  ?? 0,
        }));

        return {
            schemaVersion: '2.0.0',
            type:          'quiz',
            fatwaId:       bp.fatwaId ?? '',
            questions,
            passingScore:  60,
        };
    },
};

/**
 * Migrasi Blueprint dari schema v1 ke v2.
 *
 * @param {Object} blueprint - Blueprint dengan schemaVersion '1.0.0'
 * @returns {Object} Blueprint dengan schemaVersion '2.0.0'
 */
export function migrate(blueprint) {
    const type = blueprint.type ?? _detectType(blueprint);
    const fn   = migrators[type];

    if (!fn) {
        throw new Error(
            `[v1→v2] Tidak ada migrator untuk type "${type}". ` +
            `Type yang tersedia: ${Object.keys(migrators).join(', ')}`
        );
    }

    return fn(blueprint);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function _outcomeLabel(outcome) {
    return { positive: 'Pilihan Amanah', neutral: 'Pilihan Tengah', negative: 'Pilihan Mudah' }[outcome] ?? outcome;
}

/**
 * Deteksi type berdasarkan struktur blueprint v1.
 * Diperlukan karena blueprint v1 belum punya field `type`.
 */
function _detectType(bp) {
    if (bp.scenario !== undefined && Array.isArray(bp.options)) return 'decision';
    if (bp.good_option  !== undefined || bp.bad_option !== undefined)  return 'flow';
    if (Array.isArray(bp.pairs))     return 'memory';
    if (Array.isArray(bp.questions)) return 'quiz';
    return 'unknown';
}
