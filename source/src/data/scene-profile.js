// The developer build keeps the previous desktop and co-op for local testing.
export const legacyScenes = typeof __LEGACY_SCENES__ !== 'undefined' && __LEGACY_SCENES__;
export const fortressFacilities = Object.freeze(['portal']);
export const isFortressRun = config => !!config && !config.coop && config.biome === 'forest' &&
  (!config.mode || config.mode === 'standard');
