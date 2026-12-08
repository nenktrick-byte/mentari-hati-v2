export const MemorySchema = {
    required: ['schemaVersion', 'type', 'fatwaId', 'category', 'pairs'],
    optional: ['seed', 'locale'],
    pairs: {
        required: ['id', 'problem', 'solution'],
    },
};
