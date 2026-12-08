/**
 * Nama event yang beredar di EventBus.
 * Selalu gunakan konstanta ini — jangan emit string literal.
 *
 * @readonly
 * @enum {string}
 */
export const EVENTS = Object.freeze({
    ASSET_GENERATED:    'asset.generated',
    ASSET_DELETED:      'asset.deleted',
    CACHE_INVALIDATED:  'cache.invalidated',
    MANIFEST_REBUILT:   'manifest.rebuilt',
    GAME_LOADED:        'game.loaded',
    GAME_ERROR:         'game.error',
    MIGRATION_DONE:     'migration.done',
    REQUEST_CREATED:    'request.created',
    ASSET_SAVED:        'asset.saved',
    ASSET_FAILED:       'asset.failed'
});
