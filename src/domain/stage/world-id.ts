export const WORLD_IDS = ['card', 'axonia', 'gemumasuta', 'claude-plus', 'dustythready', 'drop'] as const;

export type WorldId = (typeof WORLD_IDS)[number];
