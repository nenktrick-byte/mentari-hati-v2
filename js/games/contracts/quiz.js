export const QuizSchema = {
    required: ['schemaVersion', 'type', 'fatwaId', 'category', 'questions', 'passingScore'],
    optional: ['seed', 'locale'],
    questions: {
        required: ['question', 'options', 'answer'],
    },
};
