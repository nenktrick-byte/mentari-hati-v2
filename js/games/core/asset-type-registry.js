import { PROMPT_REVISION } from '../constants/quiz-version.js?v=16.0';

export const ASSET_STATUS = {
    MISSING: "missing",
    PENDING: "pending",
    PROCESSING: "processing",
    READY: "ready",
    FAILED: "failed",
    INVALID: "invalid"
};

export const AssetKey = {
    create(assetType, fatwaId) {
        if (assetType === 'material-quiz') {
            return `shared_${fatwaId}_${PROMPT_REVISION}`;
        }
        return `${assetType}::${fatwaId}`;
    }
};

const _registry = {};

export const AssetTypeRegistry = {
    register(type, config) {
        _registry[type] = config;
    },
    get(type) {
        const config = _registry[type];
        if (!config) {
            throw new Error(`AssetType "${type}" tidak terdaftar di AssetTypeRegistry.`);
        }
        return config;
    },
    has(type) {
        return !!_registry[type];
    },
    getAllTypes() {
        return Object.keys(_registry);
    }
};

// Registrasi default untuk Fase 1
AssetTypeRegistry.register('decision', {
    collection: 'game_assets',
    version: '3.0.0',
    repository: 'game',
    validator: 'decision'
});

AssetTypeRegistry.register('flow', {
    collection: 'game_assets',
    version: '3.0.0',
    repository: 'game',
    validator: 'flow'
});

AssetTypeRegistry.register('memory', {
    collection: 'game_assets',
    version: '3.0.0',
    repository: 'game',
    validator: 'memory'
});

AssetTypeRegistry.register('quiz', {
    collection: 'game_assets',
    version: '3.0.0',
    repository: 'game',
    validator: 'quiz'
});

AssetTypeRegistry.register('material-quiz', {
    collection: 'quizzes_v11_0',
    version: '11.0.0',
    repository: 'quiz',
    validator: null
});
