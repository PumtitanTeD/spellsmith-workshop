/**
 * Public contracts for the Canvas 2D spell VFX engine.
 *
 * These types are re-exported from `src/fx/index.ts`, which is the only module
 * the rest of the app should import. Keeping them in a leaf module avoids
 * runtime import cycles between the stage, the particle pool and the
 * archetype renderers.
 */
import type { VfxProfile } from '../engine/types';

/** A point in CSS pixels relative to the canvas. */
export interface FxPoint {
  x: number;
  y: number;
}

export interface FxPlayParams {
  /** Caster origin, in CSS pixels relative to the canvas. */
  from: FxPoint;
  /** Target centre, in CSS pixels relative to the canvas. */
  to: FxPoint;
  /** Total animation budget in ms. Default 1400. */
  durationMs?: number;
}

export interface FxPlayHandle {
  /** Resolves when the whole effect (including aftermath) is done or cancelled. */
  readonly finished: Promise<void>;
  /** Cancel early; the canvas must be left clean. */
  cancel(): void;
}

export interface FxStage {
  play(profile: VfxProfile, params: FxPlayParams): FxPlayHandle;
  /** Draw a static, non-animated "charged" preview of the spell. */
  preview(profile: VfxProfile, params: Omit<FxPlayParams, 'durationMs'>): void;
  /** Cancel everything and clear the canvas. */
  clear(): void;
  /** Resize backing store to match CSS size × devicePixelRatio. */
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  destroy(): void;
  readonly busy: boolean;
}

export interface FxStageOptions {
  /** When true, skip particles/travel: render a short, calm 300ms bloom. */
  reducedMotion?: boolean;
  /** Overrides for tests. */
  now?: () => number;
  requestFrame?: (cb: (t: number) => void) => number;
  cancelFrame?: (id: number) => void;
}

/** The four beats of every effect. */
export type FxPhase = 'charge' | 'travel' | 'impact' | 'aftermath';

/**
 * Normalised phase boundaries for one cast, resolved from the archetype's
 * base timing and the profile's `velocity`.
 */
export interface FxTimeline {
  readonly chargeEnd: number;
  readonly travelEnd: number;
  readonly impactEnd: number;
  /** Normalised time at which `preview()` freezes the effect. */
  readonly previewAt: number;
}

/** CSS-pixel viewport of the stage (backing store is DPR-scaled). */
export interface FxViewport {
  width: number;
  height: number;
}
