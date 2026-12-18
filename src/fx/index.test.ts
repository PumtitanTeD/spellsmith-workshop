/**
 * Deterministic tests for the VFX engine.
 *
 * jsdom has no real canvas, so we hand the stage a permissive Proxy-backed 2D
 * context that only counts actual paint operations (`fill`, `stroke`,
 * `fillRect`, `clearRect`, ...). Animation time and frames are driven by an
 * injected clock + frame queue, so the whole suite runs without timers.
 */
import { describe, expect, it } from 'vitest';
import { ARCHETYPE_IDS, type ArchetypeId, type VfxProfile } from '../engine/types';
import { ELEMENT_PALETTES } from '../engine/palettes';
import { ARCHETYPE_RENDERERS, createFxStage } from './index';
import type { FxStage, FxStageOptions } from './types';

/* ------------------------------------------------------------------ */
/* Fake canvas                                                         */
/* ------------------------------------------------------------------ */

interface FakeContext extends CanvasRenderingContext2D {
  /** Number of real paint operations issued so far. */
  readonly ops: number;
  /** Names of every context method called, in order. */
  readonly calls: readonly string[];
  readonly lastClear: readonly number[] | null;
  readonly lastTransform: readonly number[] | null;
}

const DRAW_OPS = new Set([
  'fill',
  'stroke',
  'fillRect',
  'strokeRect',
  'clearRect',
  'fillText',
  'strokeText',
  'drawImage',
  'putImageData',
]);

function createFakeContext(canvas: HTMLCanvasElement): FakeContext {
  let ops = 0;
  let lastClear: number[] | null = null;
  let lastTransform: number[] | null = null;
  const calls: string[] = [];
  const values = new Map<PropertyKey, unknown>();
  const gradient = { addColorStop: (): void => undefined };
  const numbers = (args: unknown[]): number[] =>
    args.filter((value): value is number => typeof value === 'number');
  const noop = (): void => undefined;

  const proxy = new Proxy(
    {},
    {
      get(_target, property) {
        if (property === 'ops') return ops;
        if (property === 'calls') return calls;
        if (property === 'lastClear') return lastClear;
        if (property === 'lastTransform') return lastTransform;
        if (property === 'canvas') return canvas;
        if (typeof property === 'symbol') return undefined;
        if (values.has(property)) return values.get(property);
        if (
          property === 'createLinearGradient' ||
          property === 'createRadialGradient' ||
          property === 'createConicGradient'
        ) {
          return (): typeof gradient => gradient;
        }
        if (property === 'createPattern') return (): null => null;
        if (property === 'measureText') return (): { width: number } => ({ width: 12 });
        if (property === 'getLineDash') return (): number[] => [];
        if (property === 'getTransform') {
          return (): Record<string, number> => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
        }
        if (property === 'save' || property === 'restore') return noop;
        return (...args: unknown[]): void => {
          const name = String(property);
          calls.push(name);
          if (name === 'clearRect') lastClear = numbers(args);
          if (name === 'setTransform') lastTransform = numbers(args);
          if (DRAW_OPS.has(name)) ops += 1;
        };
      },
      set(_target, property, value) {
        values.set(property, value);
        return true;
      },
      has() {
        return true;
      },
    },
  );

  return proxy as unknown as FakeContext;
}

function createFakeCanvas(): { canvas: HTMLCanvasElement; ctx: FakeContext } {
  const holder: { ctx: FakeContext | null } = { ctx: null };
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: (contextId: string): FakeContext | null =>
      contextId === '2d' ? holder.ctx : null,
  } as unknown as HTMLCanvasElement;
  const ctx = createFakeContext(canvas);
  holder.ctx = ctx;
  return { canvas, ctx };
}

/* ------------------------------------------------------------------ */
/* Manual frame pump                                                   */
/* ------------------------------------------------------------------ */

interface Clock {
  now(): number;
  requestFrame(callback: (time: number) => void): number;
  cancelFrame(id: number): void;
  pump(frames: number, stepMs?: number): void;
  pendingCount(): number;
}

function createClock(): Clock {
  let time = 0;
  let nextId = 1;
  const pending = new Map<number, (time: number) => void>();
  return {
    now: () => time,
    requestFrame: (callback) => {
      const id = nextId;
      nextId += 1;
      pending.set(id, callback);
      return id;
    },
    cancelFrame: (id) => {
      pending.delete(id);
    },
    pump: (frames, stepMs = 16) => {
      for (let frame = 0; frame < frames; frame++) {
        time += stepMs;
        // Only run the frames requested before this tick; frames requested
        // during the callbacks belong to the next tick.
        const batch = [...pending.values()];
        pending.clear();
        for (const callback of batch) callback(time);
      }
    },
    pendingCount: () => pending.size,
  };
}

function createTestStage(overrides: Partial<FxStageOptions> = {}): {
  stage: FxStage;
  ctx: FakeContext;
  canvas: HTMLCanvasElement;
  clock: Clock;
} {
  const { canvas, ctx } = createFakeCanvas();
  const clock = createClock();
  const stage = createFxStage(canvas, {
    now: clock.now,
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
    ...overrides,
  });
  stage.resize(640, 360, 2);
  return { stage, ctx, canvas, clock };
}

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const FROM = { x: 90, y: 250 };
const TO = { x: 470, y: 160 };

function profileFor(archetype: ArchetypeId, overrides: Partial<VfxProfile> = {}): VfxProfile {
  return {
    archetype,
    element: 'fire',
    secondaryElement: 'lightning',
    palette: ELEMENT_PALETTES.fire,
    intensity: 0.8,
    scale: 0.65,
    velocity: 0.55,
    count: 7,
    hasTrail: true,
    hasShockwave: true,
    hasAura: true,
    hasDebris: true,
    statuses: ['burning'],
    seed: 0x51ee7,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

describe('ARCHETYPE_RENDERERS', () => {
  it('registers exactly the thirteen archetypes', () => {
    expect(Object.keys(ARCHETYPE_RENDERERS).sort()).toEqual([...ARCHETYPE_IDS].sort());
    for (const id of ARCHETYPE_IDS) {
      expect(typeof ARCHETYPE_RENDERERS[id]).toBe('function');
    }
  });
});

/* ------------------------------------------------------------------ */
/* Per-archetype playback                                              */
/* ------------------------------------------------------------------ */

describe('play() per archetype', () => {
  for (const archetype of ARCHETYPE_IDS) {
    it(`completes and draws for ${archetype}`, async () => {
      const { stage, ctx, clock } = createTestStage();
      const opsBefore = ctx.ops;
      const handle = stage.play(profileFor(archetype), {
        from: FROM,
        to: TO,
        durationMs: 1200,
      });
      expect(stage.busy).toBe(true);
      clock.pump(90, 16);
      await handle.finished;
      expect(ctx.ops - opsBefore).toBeGreaterThan(50);
      expect(stage.busy).toBe(false);
      expect(clock.pendingCount()).toBe(0);
      expect(ctx.lastClear).toEqual([0, 0, 640, 360]);
      stage.destroy();
    });
  }
});

/* ------------------------------------------------------------------ */
/* Cancellation & cleanup                                              */
/* ------------------------------------------------------------------ */

describe('cleanup', () => {
  it('cancel() resolves finished and clears the canvas', async () => {
    const { stage, ctx, clock } = createTestStage();
    const handle = stage.play(profileFor('vortex_field'), {
      from: FROM,
      to: TO,
      durationMs: 5000,
    });
    clock.pump(4);
    expect(stage.busy).toBe(true);
    handle.cancel();
    await handle.finished;
    expect(stage.busy).toBe(false);
    expect(ctx.lastClear).toEqual([0, 0, 640, 360]);
    expect(clock.pendingCount()).toBe(0);
    clock.pump(4);
    expect(clock.pendingCount()).toBe(0);
    stage.destroy();
  });

  it('clear() cancels a running cast and empties the canvas', async () => {
    const { stage, ctx, clock } = createTestStage();
    const handle = stage.play(profileFor('thorn_spike'), {
      from: FROM,
      to: TO,
      durationMs: 5000,
    });
    clock.pump(6);
    stage.clear();
    await handle.finished;
    expect(stage.busy).toBe(false);
    expect(ctx.lastClear).toEqual([0, 0, 640, 360]);
    expect(clock.pendingCount()).toBe(0);
    // Idempotent.
    stage.clear();
    expect(ctx.lastClear).toEqual([0, 0, 640, 360]);
    stage.destroy();
  });

  it('resolves finished exactly once even on repeated cancels', async () => {
    const { stage, clock } = createTestStage();
    const handle = stage.play(profileFor('chain_arc'), {
      from: FROM,
      to: TO,
      durationMs: 4000,
    });
    clock.pump(3);
    let completions = 0;
    void handle.finished.then(() => {
      completions += 1;
    });
    handle.cancel();
    handle.cancel();
    stage.clear();
    await handle.finished;
    await Promise.resolve();
    expect(completions).toBe(1);
    stage.destroy();
  });

  it('destroy() stops the frame loop', async () => {
    const { stage, clock } = createTestStage();
    const handle = stage.play(profileFor('lance_beam'), {
      from: FROM,
      to: TO,
      durationMs: 5000,
    });
    clock.pump(3);
    expect(clock.pendingCount()).toBeGreaterThan(0);
    stage.destroy();
    expect(clock.pendingCount()).toBe(0);
    await handle.finished;
    clock.pump(3);
    expect(clock.pendingCount()).toBe(0);
    expect(stage.busy).toBe(false);
  });

  it('play() supersedes a running cast without leaking loops', async () => {
    const { stage, clock } = createTestStage();
    const first = stage.play(profileFor('ember_orb'), {
      from: FROM,
      to: TO,
      durationMs: 4000,
    });
    clock.pump(3);
    const second = stage.play(profileFor('frost_wave'), {
      from: FROM,
      to: TO,
      durationMs: 1200,
    });
    await first.finished;
    expect(stage.busy).toBe(true);
    clock.pump(90, 16);
    await second.finished;
    expect(stage.busy).toBe(false);
    expect(clock.pendingCount()).toBe(0);
    stage.destroy();
  });
});

/* ------------------------------------------------------------------ */
/* Preview & reduced motion                                            */
/* ------------------------------------------------------------------ */

describe('preview()', () => {
  it('draws a static frame for every archetype and never schedules frames', () => {
    const { stage, ctx, clock } = createTestStage();
    for (const archetype of ARCHETYPE_IDS) {
      const opsBefore = ctx.ops;
      stage.preview(profileFor(archetype), { from: FROM, to: TO });
      expect(clock.pendingCount()).toBe(0);
      expect(stage.busy).toBe(false);
      expect(ctx.ops - opsBefore).toBeGreaterThan(20);
    }
    stage.destroy();
  });

  it('is safe to call repeatedly', () => {
    const { stage, ctx, clock } = createTestStage();
    stage.preview(profileFor('sigil_ring'), { from: FROM, to: TO });
    const afterFirst = ctx.ops;
    stage.preview(profileFor('sigil_ring'), { from: FROM, to: TO });
    expect(clock.pendingCount()).toBe(0);
    expect(ctx.ops).toBeGreaterThan(afterFirst);
    stage.destroy();
  });
});

describe('reducedMotion', () => {
  it('finishes within the short calm bloom and still draws', async () => {
    const { stage, ctx, clock } = createTestStage({ reducedMotion: true });
    const opsBefore = ctx.ops;
    const handle = stage.play(profileFor('rupture_burst'), {
      from: FROM,
      to: TO,
      durationMs: 1400,
    });
    clock.pump(22, 16); // 352 ms — comfortably past the 300 ms bloom
    expect(stage.busy).toBe(false);
    await handle.finished;
    expect(ctx.ops - opsBefore).toBeGreaterThan(5);
    expect(clock.pendingCount()).toBe(0);
    stage.destroy();
  });
});

/* ------------------------------------------------------------------ */
/* Sizing                                                              */
/* ------------------------------------------------------------------ */

describe('resize()', () => {
  it('scales the backing store by DPR and resets the transform', () => {
    const { stage, canvas, ctx } = createTestStage();
    stage.resize(300, 150, 2);
    expect(canvas.width).toBe(600);
    expect(canvas.height).toBe(300);
    expect(ctx.lastTransform).toEqual([2, 0, 0, 2, 0, 0]);
    stage.destroy();
  });
});
