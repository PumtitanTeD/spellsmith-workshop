/**
 * Public API for the spell VFX engine.
 *
 * ```ts
 * const stage = createFxStage(canvas, { reducedMotion });
 * stage.resize(width, height, window.devicePixelRatio);
 * const handle = stage.play(spell.vfx, { from, to, durationMs: 1400 });
 * await handle.finished;
 * ```
 *
 * Everything else under `src/fx/` is an implementation detail.
 */
export type { FxPoint, FxPlayParams, FxPlayHandle, FxStage, FxStageOptions } from './types';
export { createFxStage } from './stage';
export { ARCHETYPE_RENDERERS } from './archetypes';
export type { ArchetypeRenderer } from './archetypes';
