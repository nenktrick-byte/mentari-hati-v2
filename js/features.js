export const Features = Object.freeze({
    STORE_V2: true,
    EVENT_BUS: true,
    CACHE_PROVIDER: true,
    MATERIAL_CONTROLLER: localStorage.getItem('ff_material_controller') === 'false' ? false : true
});
