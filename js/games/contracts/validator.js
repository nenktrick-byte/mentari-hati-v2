import { DecisionSchema } from './decision.js?v=16.0';
import { FlowSchema }     from './flow.js?v=16.0';
import { QuizSchema }     from './quiz.js?v=16.0';
import { MemorySchema }   from './memory.js?v=16.0';
import { ValidationError } from '../errors/ValidationError.js?v=16.0';

/** @type {Record<string, Object>} */
const SCHEMAS = {
    decision: DecisionSchema,
    flow:     FlowSchema,
    quiz:     QuizSchema,
    memory:   MemorySchema,
};

/**
 * Validasi Canonical Blueprint berdasarkan schema yang terdaftar di contracts/.
 *
 * Ini adalah pure function:
 * - Tidak ada side effect
 * - Tidak ada dependency eksternal selain schema files
 * - Sama input → sama output
 *
 * @param {string} type  - game type ('decision', 'quiz', …)
 * @param {Object} blueprint
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateBlueprint(type, blueprint) {
    const schema = SCHEMAS[type];
    if (!schema) {
        return { valid: false, errors: [`Schema untuk type "${type}" tidak ditemukan.`] };
    }

    const errors = [];

    // Periksa required fields di root
    for (const field of schema.required) {
        if (blueprint[field] === undefined || blueprint[field] === null) {
            errors.push(`Field wajib hilang: "${field}"`);
        }
    }

    // Validasi ringan array items jika schema mendefinisikannya
    if (schema.choices && Array.isArray(blueprint.choices)) {
        blueprint.choices.forEach((c, i) => {
            for (const f of schema.choices.required) {
                if (c[f] === undefined) errors.push(`choices[${i}] – field wajib hilang: "${f}"`);
            }
        });
    }

    if (schema.questions && Array.isArray(blueprint.questions)) {
        blueprint.questions.forEach((q, i) => {
            for (const f of schema.questions.required) {
                if (q[f] === undefined) errors.push(`questions[${i}] – field wajib hilang: "${f}"`);
            }
        });
    }

    if (schema.pairs && Array.isArray(blueprint.pairs)) {
        blueprint.pairs.forEach((p, i) => {
            for (const f of schema.pairs.required) {
                if (p[f] === undefined) errors.push(`pairs[${i}] – field wajib hilang: "${f}"`);
            }
        });
    }

    return { valid: errors.length === 0, errors };
}

/**
 * Versi yang melempar ValidationError jika tidak valid.
 * Berguna di AssetService dan MigrationService.
 *
 * @param {string} type
 * @param {Object} blueprint
 * @throws {ValidationError}
 */
export function assertValidBlueprint(type, blueprint) {
    const { valid, errors } = validateBlueprint(type, blueprint);
    if (!valid) {
        throw new ValidationError(`Blueprint "${type}" tidak valid:\n  - ${errors.join('\n  - ')}`);
    }
}
