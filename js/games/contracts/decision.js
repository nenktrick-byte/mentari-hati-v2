/**
 * Schema Canonical Blueprint untuk Decision Maker.
 * Dipakai oleh contracts/validator.js — bukan hardcode di sana.
 */
export const DecisionSchema = {
    required: ['schemaVersion', 'type', 'fatwaId', 'category', 'actor',
               'environment', 'conflict', 'choices', 'lesson'],
    optional: ['verse', 'coachTip', 'seed', 'locale'],
    choices: {
        required: ['id', 'label', 'text', 'outcome'],
    },
};
