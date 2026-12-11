// The illustrated arena uses a deeper floor than its shallow camera alone.
// Keep floor effects in one visual plane, with a readable ~0.61 screen aspect.
export const groundEffectDepth=terrain=>terrain?.fortress?1.5:1;
export const groundEffectOrder=.6;
