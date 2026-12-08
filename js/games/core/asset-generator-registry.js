const _registry = {};

export const generatorRegistry = {
    register(type, generatorFn) {
        _registry[type] = generatorFn;
    },
    get(type) {
        const generator = _registry[type];
        if (!generator) {
            throw new Error(`Generator untuk "${type}" tidak terdaftar di generatorRegistry.`);
        }
        return generator;
    },
    has(type) {
        return !!_registry[type];
    }
};

export async function registerGenerators() {
    const { generateDecisionMaker, generateFlowWisdom, generateWisdomMatch, generateQuiz } = await import('../../game-generator.js?v=16.0');
    const { preGenerateFullSharedQuiz } = await import('../../quiz-generator.js?v=16.0');

    generatorRegistry.register('decision', generateDecisionMaker);
    generatorRegistry.register('flow', generateFlowWisdom);
    generatorRegistry.register('memory', generateWisdomMatch);
    generatorRegistry.register('quiz', generateQuiz);
    generatorRegistry.register('material-quiz', preGenerateFullSharedQuiz);
    console.debug('[AssetGeneratorRegistry] Generators registered successfully.');
}
