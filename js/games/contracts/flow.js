export const FlowSchema = {
    required: ['schemaVersion', 'type', 'fatwaId', 'category', 'actor',
               'metaphor', 'goodActions', 'badActions', 'reflection'],
    optional: ['verse', 'coachTip', 'seed', 'locale'],
};
