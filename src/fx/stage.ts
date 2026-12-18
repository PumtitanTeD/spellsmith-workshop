/**
 * Canvas lifecycle, the single requestAnimationFrame loop, and the public
 * stage API.
 *
 * Design notes:
 * - One loop drives every active cast. `play()` supersedes whatever is running
 *   (the brief allows queue-or-supersede; superseding keeps a single effect on
 *   screen and guarantees no orphan loops).
 * - Completion, cancellation and `clear()` all funnel through `settle()`, so a
 *   `finished` promise resolves exactly once and the canvas is wiped.
 * - Time comes from the injectable `now()`; frames from the injectable
 *   `requestFrame`. Tests pump frames manually with no timers.
 */
import type { VfxProfile } from '../engine/types';
import { clamp, hashString, mulberry32 } from '../engine/rng';
import {
  ARCHETYPE_RENDERERS,
  drawReducedBloom,
  footprintOf,
  phaseAt,
  resolveTimeline,
  type FxFrame,
} from './archetypes';
import { drawGroundShadow } from './geometry';
import { ParticlePool } from './particles';
import type {
  FxPlayHandle,
  FxPlayParams,
  FxPoint,
  FxStage,
  FxStageOptions,
  FxTimeline,
  FxViewport,
} from './types';

const DEFAULT_DURATION_MS = 1400;
const REDUCED_MOTION_DURATION_MS = 300;
const PREVIEW_DURATION_MS = 1400;
const PREVIEW_STEP_MS = 1000 / 60;
const MIN_DURATION_MS = 120;
const MAX_DURATION_MS = 30000;
/** Ignore huge frame gaps (tab switches, breakpoints) instead of teleporting. */
const MAX_DT_SECONDS = 0.05;

interface Cast {
  readonly profile: VfxProfile;
  readonly from: FxPoint;
  readonly to: FxPoint;
  readonly duration: number;
  readonly timeline: FxTimeline;
  readonly rng: () => number;
  readonly fired: Set<string>;
  readonly reducedMotion: boolean;
  startedAt: number;
  lastElapsed: number;
  frameIndex: number;
  settled: boolean;
  readonly resolve: () => void;
  readonly finished: Promise<void>;
}

function makePromise(): { readonly promise: Promise<void>; readonly resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

export function createFxStage(canvas: HTMLCanvasElement, options: FxStageOptions = {}): FxStage {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('createFxStage: a 2D canvas context is required');
  const ctx: CanvasRenderingContext2D = context;

  const reducedMotion = options.reducedMotion ?? false;
  const now = options.now ?? ((): number => performance.now());
  const requestFrame =
    options.requestFrame ?? ((callback: (time: number) => void): number => requestAnimationFrame(callback));
  const cancelFrame = options.cancelFrame ?? ((id: number): void => cancelAnimationFrame(id));

  const pool = new ParticlePool();
  const viewport: FxViewport = { width: 0, height: 0 };
  const casts: Cast[] = [];
  let dpr = 1;
  let destroyed = false;
  let loopActive = false;
  let frameId = 0;
  let hiddenAt = 0;

  function clearCanvas(): void {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, viewport.width, viewport.height);
    ctx.restore();
  }

  function settle(cast: Cast): void {
    if (cast.settled) return;
    cast.settled = true;
    const index = casts.indexOf(cast);
    if (index !== -1) casts.splice(index, 1);
    cast.resolve();
  }

  function stopLoop(): void {
    if (frameId !== 0) {
      cancelFrame(frameId);
      frameId = 0;
    }
    loopActive = false;
  }

  function ensureLoop(): void {
    if (destroyed || loopActive || casts.length === 0) return;
    loopActive = true;
    frameId = requestFrame(onFrame);
  }

  function onFrame(): void {
    frameId = 0;
    loopActive = false;
    if (destroyed) return;
    const time = now();
    for (const cast of casts.slice()) {
      if (!cast.settled) advance(cast, time - cast.startedAt);
    }
    if (destroyed) return;
    if (casts.length === 0) {
      clearCanvas();
      return;
    }
    ensureLoop();
  }

  function paint(cast: Cast, frame: FxFrame): void {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, viewport.width, viewport.height);

    // Ground plane: a soft contact shadow that grows as the spell arrives and
    // fades with the aftermath.
    const groundFade = frame.phase === 'aftermath' ? 1 - frame.phaseT : 1;
    const approach = frame.phase === 'charge' ? 0.35 : frame.phase === 'travel' ? 0.7 : 1;
    if (groundFade > 0.01) {
      const footprint = footprintOf(cast.profile);
      drawGroundShadow(
        ctx,
        cast.to.x,
        cast.to.y + footprint * 0.04,
        footprint * 0.85,
        footprint * 0.24,
        cast.profile.palette.ground,
        0.26 * cast.profile.intensity * groundFade * approach,
      );
    }

    if (cast.reducedMotion) drawReducedBloom(frame);
    else ARCHETYPE_RENDERERS[cast.profile.archetype](frame);

    // Particles are always the topmost layer.
    pool.draw(ctx);
    ctx.restore();
  }

  function advance(cast: Cast, elapsedRaw: number): void {
    const elapsed = Math.min(cast.duration, Math.max(0, elapsedRaw));
    const dt = Math.min(MAX_DT_SECONDS, Math.max(0, (elapsed - cast.lastElapsed) / 1000));
    cast.lastElapsed = elapsed;

    const t = clamp(elapsed / cast.duration, 0, 1);
    const { phase, phaseT } = phaseAt(cast.timeline, t);
    pool.update(dt);

    const frame: FxFrame = {
      ctx,
      profile: cast.profile,
      from: cast.from,
      to: cast.to,
      elapsed,
      duration: cast.duration,
      t,
      phase,
      phaseT,
      dt,
      frameIndex: cast.frameIndex,
      timeline: cast.timeline,
      particles: pool,
      rng: cast.rng,
      viewport,
      reducedMotion: cast.reducedMotion,
      once: (key: string): boolean => {
        if (cast.fired.has(key)) return false;
        cast.fired.add(key);
        return true;
      },
    };

    paint(cast, frame);
    cast.frameIndex += 1;
    if (elapsed >= cast.duration) settle(cast);
  }

  function makeCast(
    profile: VfxProfile,
    params: Omit<FxPlayParams, 'durationMs'>,
    duration: number,
    useReducedMotion: boolean,
  ): Cast {
    const { promise, resolve } = makePromise();
    pool.configure(profile);
    pool.reset();
    return {
      profile,
      from: { x: params.from.x, y: params.from.y },
      to: { x: params.to.x, y: params.to.y },
      duration,
      timeline: resolveTimeline(profile),
      rng: mulberry32((profile.seed ^ hashString(profile.archetype)) >>> 0),
      fired: new Set<string>(),
      reducedMotion: useReducedMotion,
      startedAt: now(),
      lastElapsed: 0,
      frameIndex: 0,
      settled: false,
      resolve,
      finished: promise,
    };
  }

  function cancelEverything(): void {
    for (const cast of casts.slice()) settle(cast);
    casts.length = 0;
    stopLoop();
    clearCanvas();
  }

  function play(profile: VfxProfile, params: FxPlayParams): FxPlayHandle {
    if (destroyed) {
      return { finished: Promise.resolve(), cancel: (): void => undefined };
    }
    cancelEverything();
    const requested = params.durationMs ?? DEFAULT_DURATION_MS;
    const budget = clamp(
      Number.isFinite(requested) ? requested : DEFAULT_DURATION_MS,
      MIN_DURATION_MS,
      MAX_DURATION_MS,
    );
    const duration = reducedMotion ? Math.min(REDUCED_MOTION_DURATION_MS, budget) : budget;
    const cast = makeCast(profile, params, duration, reducedMotion);
    casts.push(cast);
    ensureLoop();
    return {
      finished: cast.finished,
      cancel: (): void => {
        if (cast.settled) return;
        settle(cast);
        stopLoop();
        clearCanvas();
      },
    };
  }

  function preview(profile: VfxProfile, params: Omit<FxPlayParams, 'durationMs'>): void {
    if (destroyed) return;
    cancelEverything();
    // Fast-forward the real renderer at a fixed 60 Hz step, then leave the
    // impact pose on screen. No frames are scheduled and no state is retained.
    const cast = makeCast(profile, params, PREVIEW_DURATION_MS, false);
    const target = clamp(
      cast.timeline.previewAt * PREVIEW_DURATION_MS,
      PREVIEW_STEP_MS,
      PREVIEW_DURATION_MS - 1,
    );
    for (let elapsed = PREVIEW_STEP_MS; elapsed < target; elapsed += PREVIEW_STEP_MS) {
      advance(cast, elapsed);
    }
    advance(cast, target);
  }

  function clear(): void {
    if (destroyed) {
      clearCanvas();
      return;
    }
    cancelEverything();
  }

  function resize(cssWidth: number, cssHeight: number, requestedDpr: number): void {
    const width = Math.max(0, Math.round(cssWidth));
    const height = Math.max(0, Math.round(cssHeight));
    dpr = Number.isFinite(requestedDpr) && requestedDpr > 0 ? requestedDpr : 1;
    viewport.width = width;
    viewport.height = height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function onVisibility(): void {
    if (destroyed) return;
    if (document.hidden) {
      if (casts.length > 0) {
        hiddenAt = now();
        stopLoop();
      }
      return;
    }
    if (hiddenAt !== 0) {
      // Pause the clock while the tab was hidden instead of fast-forwarding.
      const pause = Math.max(0, now() - hiddenAt);
      for (const cast of casts) cast.startedAt += pause;
      hiddenAt = 0;
      ensureLoop();
    }
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    for (const cast of casts.slice()) settle(cast);
    casts.length = 0;
    stopLoop();
    clearCanvas();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }

  return {
    play,
    preview,
    clear,
    resize,
    destroy,
    get busy(): boolean {
      return casts.length > 0;
    },
  };
}
