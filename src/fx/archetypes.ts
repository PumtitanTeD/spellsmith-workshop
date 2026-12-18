/**
 * One visually distinct renderer per spell archetype.
 *
 * Renderers are stateless: every frame is a pure function of the `FxFrame`
 * context (time, timeline, profile, particles, rng). That makes them cheap to
 * reason about, lets `preview()` fast-forward the exact same code path, and
 * keeps the whole effect independent of frame rate.
 *
 * Static geometry (spike rings, chain bounce points, swarm orbits, debris
 * blotches) is derived from `mulberry32(seed ^ salt)` on every frame, so the
 * same spell always produces the same silhouette. Per-frame jitter (lightning
 * forks, filament direction, particle spread) uses the cast's `frame.rng`,
 * which is seeded the same way.
 */
import type { ArchetypeId, VfxProfile } from '../engine/types';
import { clamp, mulberry32 } from '../engine/rng';
import type { ParticlePool } from './particles';
import { emitBurst } from './particles';
import type { FxPhase, FxPoint, FxTimeline, FxViewport } from './types';
import {
  CLEAR,
  TAU,
  WHITE,
  clamp01,
  drawBolt,
  drawClockHand,
  drawColumn,
  drawCrescent,
  drawGear,
  drawHexDome,
  drawOrb,
  drawRuneRing,
  drawScorch,
  drawWedge,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutQuint,
  fillRibbon,
  fract,
  glowStroke,
  jaggedPath,
  lerp,
  mixPoint,
  polarPoint,
  pulse,
  quadraticPoint,
  radialFill,
  strokePolyline,
  strokeRing,
} from './geometry';

/* ------------------------------------------------------------------ */
/* Frame context & renderer contract                                   */
/* ------------------------------------------------------------------ */

export interface FxFrame {
  readonly ctx: CanvasRenderingContext2D;
  readonly profile: VfxProfile;
  readonly from: FxPoint;
  readonly to: FxPoint;
  /** Milliseconds since the cast started. */
  readonly elapsed: number;
  readonly duration: number;
  /** Normalised elapsed time, 0..1. */
  readonly t: number;
  readonly phase: FxPhase;
  /** Normalised progress inside the current phase, 0..1. */
  readonly phaseT: number;
  /** Seconds since the previous frame, clamped to 50 ms. */
  readonly dt: number;
  readonly frameIndex: number;
  readonly timeline: FxTimeline;
  readonly particles: ParticlePool;
  /** Cosmetic stream seeded from `seed ^ archetype salt`. */
  readonly rng: () => number;
  readonly viewport: FxViewport;
  readonly reducedMotion: boolean;
  /** One-shot latch per cast: true only the first time `key` is asked for. */
  once(key: string): boolean;
}

/**
 * A per-archetype draw function: paints one animation frame and may emit
 * particles. It must not schedule frames or keep state between calls — every
 * input comes from the `FxFrame`.
 */
export type ArchetypeRenderer = (frame: FxFrame) => void;

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

interface TimelineBase {
  readonly charge: number;
  readonly travel: number;
  readonly impact: number;
  /** Where inside the impact phase `preview()` freezes, 0..1. */
  readonly preview: number;
}

/**
 * Base phase lengths (fractions of the cast). Travel is scaled by
 * `profile.velocity`; static archetypes keep a token travel beat so the
 * timeline still reads charge → travel → impact → aftermath.
 */
export const ARCHETYPE_TIMELINES: Record<ArchetypeId, TimelineBase> = {
  ember_orb: { charge: 0.1, travel: 0.34, impact: 0.24, preview: 0.28 },
  lance_beam: { charge: 0.13, travel: 0.05, impact: 0.24, preview: 0.22 },
  frost_wave: { charge: 0.1, travel: 0.3, impact: 0.26, preview: 0.42 },
  ward_shield: { charge: 0.2, travel: 0.02, impact: 0.24, preview: 0.85 },
  sigil_ring: { charge: 0.26, travel: 0.1, impact: 0.22, preview: 0.55 },
  thorn_spike: { charge: 0.17, travel: 0.03, impact: 0.3, preview: 0.5 },
  chain_arc: { charge: 0.09, travel: 0.18, impact: 0.26, preview: 0.4 },
  orbit_swarm: { charge: 0.08, travel: 0.2, impact: 0.3, preview: 0.95 },
  seeker_volley: { charge: 0.12, travel: 0.32, impact: 0.24, preview: 0.35 },
  vortex_field: { charge: 0.16, travel: 0.04, impact: 0.32, preview: 0.7 },
  temporal_field: { charge: 0.18, travel: 0.03, impact: 0.32, preview: 0.7 },
  resonant_chorus: { charge: 0.12, travel: 0.03, impact: 0.38, preview: 0.6 },
  rupture_burst: { charge: 0.12, travel: 0.03, impact: 0.3, preview: 0.32 },
};

/** Resolve the profile's phase boundaries. High velocity shortens travel. */
export function resolveTimeline(profile: VfxProfile): FxTimeline {
  const base = ARCHETYPE_TIMELINES[profile.archetype];
  const speedScale = clamp(1.3 - 0.9 * profile.velocity, 0.42, 1.3);
  let charge = base.charge;
  let travel = base.travel * speedScale;
  let impact = base.impact;
  const total = charge + travel + impact;
  if (total > 0.86) {
    const scale = 0.86 / total;
    charge *= scale;
    travel *= scale;
    impact *= scale;
  }
  const previewAt = clamp(charge + travel + impact * base.preview, 0.03, 0.97);
  return {
    chargeEnd: charge,
    travelEnd: charge + travel,
    impactEnd: charge + travel + impact,
    previewAt,
  };
}

export interface PhaseSample {
  readonly phase: FxPhase;
  readonly phaseT: number;
}

export function phaseAt(timeline: FxTimeline, t: number): PhaseSample {
  if (t < timeline.chargeEnd) {
    return { phase: 'charge', phaseT: clamp01(t / Math.max(1e-4, timeline.chargeEnd)) };
  }
  if (t < timeline.travelEnd) {
    return {
      phase: 'travel',
      phaseT: clamp01((t - timeline.chargeEnd) / Math.max(1e-4, timeline.travelEnd - timeline.chargeEnd)),
    };
  }
  if (t < timeline.impactEnd) {
    return {
      phase: 'impact',
      phaseT: clamp01((t - timeline.travelEnd) / Math.max(1e-4, timeline.impactEnd - timeline.travelEnd)),
    };
  }
  return {
    phase: 'aftermath',
    phaseT: clamp01((t - timeline.impactEnd) / Math.max(1e-4, 1 - timeline.impactEnd)),
  };
}

/** Attack footprint in CSS pixels, shared by every archetype. */
export function footprintOf(profile: VfxProfile): number {
  return (38 + 120 * profile.scale) * (0.65 + 0.55 * profile.intensity);
}

function seeded(profile: VfxProfile, salt: number): () => number {
  return mulberry32((profile.seed ^ salt) >>> 0);
}

function travelProgress(fx: FxFrame): number {
  const { chargeEnd, travelEnd } = fx.timeline;
  return clamp01((fx.t - chargeEnd) / Math.max(1e-4, travelEnd - chargeEnd));
}

/** 0 at the start of impact, 1 at the very end of the cast. */
function impactProgress(fx: FxFrame): number {
  return clamp01((fx.t - fx.timeline.travelEnd) / Math.max(1e-4, 1 - fx.timeline.travelEnd));
}

/** Fade multiplier for whatever survives into the aftermath. */
function tailFade(fx: FxFrame): number {
  return fx.phase === 'aftermath' ? 1 - easeInCubic(fx.phaseT) : 1;
}

/** dt-normalised emission count so framerate does not change density. */
function perFrame(fx: FxFrame, rate: number): number {
  return Math.max(0, Math.round(rate * Math.min(3, Math.max(0, fx.dt * 60))));
}

const SALT = {
  frost: 0x2f6b1d3,
  thorn: 0x51a7c3d,
  chain: 0x7c3e9a1,
  orbit: 0x3d81f2b,
  seeker: 0x6b24e8c,
  vortex: 0x19cf4a7,
  rupture: 0x4e8d2b6,
  chorus: 0x30b9d15,
  sigil: 0x5f1d8e2,
} as const;

/** Hot impact flash. The *only* user of `shadowBlur`, capped at 18 px. */
function shadeFlash(fx: FxFrame, age: number, radius: number): void {
  const flash = Math.max(0, 1 - age * 4);
  if (flash <= 0.02) return;
  const { ctx } = fx;
  const { palette } = fx.profile;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowBlur = Math.min(18, 10 + 8 * fx.profile.intensity);
  ctx.shadowColor = palette.core;
  drawOrb(ctx, fx.to.x, fx.to.y, radius * (0.45 + flash), palette.core, palette.glow, flash);
  ctx.restore();
}

function drawSpike(
  ctx: CanvasRenderingContext2D,
  base: FxPoint,
  tip: FxPoint,
  halfWidth: number,
  fill: string,
  edge: string,
  glow: string,
  alpha: number,
): void {
  const dx = tip.x - base.x;
  const dy = tip.y - base.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(base.x + nx * halfWidth, base.y + ny * halfWidth);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(base.x - nx * halfWidth, base.y - ny * halfWidth);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha * 0.85);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(base.x + nx * halfWidth * 0.7, base.y + ny * halfWidth * 0.7);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.restore();
  drawOrb(ctx, tip.x, tip.y, Math.max(1.6, halfWidth * 0.55), glow, glow, alpha * 0.7);
}

/* ------------------------------------------------------------------ */
/* 1. ember_orb                                                        */
/* ------------------------------------------------------------------ */

function emberPosition(fx: FxFrame, progress: number): FxPoint {
  const t = clamp01(progress);
  const dx = fx.to.x - fx.from.x;
  const dy = fx.to.y - fx.from.y;
  const distance = Math.hypot(dx, dy);
  const lift = Math.sin(t * Math.PI) * Math.min(48, distance * 0.16);
  return { x: fx.from.x + dx * t, y: fx.from.y + dy * t - lift };
}

function drawEmberOrb(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const power = 0.5 + profile.intensity;
  const radius = (9 + 17 * profile.scale) * power;
  const footprint = footprintOf(profile);
  const travel = travelProgress(fx);

  if (fx.phase === 'charge') {
    const open = easeOutCubic(fx.phaseT);
    for (let i = 0; i < 3; i++) {
      const angle = fx.t * TAU * 1.5 + (i * TAU) / 3;
      const arcRadius = radius * (3.1 - open * 1.5);
      glowStroke(
        ctx,
        (target) => target.arc(from.x, from.y, arcRadius, angle, angle + 1.15),
        i === 1 ? palette.accent : palette.glow,
        1.5,
        0.5 * open,
        2,
      );
      const tip = polarPoint(from.x, from.y, arcRadius, angle);
      drawOrb(ctx, tip.x, tip.y, 2.4 * power, palette.core, palette.glow, 0.85 * open);
    }
    drawOrb(
      ctx,
      from.x,
      from.y - Math.sin(fx.phaseT * Math.PI) * 4,
      radius * (0.5 + open * 0.45),
      palette.core,
      palette.glow,
      0.95,
    );
    // `count` drives a halo of discrete ember satellites.
    const satellites = Math.max(1, Math.min(12, Math.round(profile.count)));
    for (let i = 0; i < satellites; i++) {
      const angle = fx.t * TAU * 1.2 + (i / satellites) * TAU;
      const distance = radius * (2.1 - open * 0.6);
      const orbit = polarPoint(from.x, from.y, distance, angle);
      drawOrb(ctx, orbit.x, orbit.y, 1.6 + profile.intensity * 1.6, palette.core, palette.accent, 0.7 * open);
    }
    const motes = perFrame(fx, 3);
    if (motes > 0) {
      emitBurst(particles, rng, from, {
        count: motes,
        speedMin: 14,
        speedMax: 46,
        lifeMin: 0.24,
        lifeMax: 0.5,
        sizeMin: 1,
        sizeMax: 2.4,
        shape: 'mote',
        drag: 1.4,
        alpha: 0.55,
      });
    }
    return;
  }

  if (fx.phase === 'travel') {
    const head = emberPosition(fx, travel);
    const previous = emberPosition(fx, Math.max(0, travel - 0.14));
    if (profile.hasTrail) {
      const ghosts: FxPoint[] = [];
      for (let i = 6; i >= 0; i--) ghosts.push(emberPosition(fx, travel - i * 0.045));
      fillRibbon(ctx, ghosts, radius * 0.65, radius * 0.04, palette.trail, 0.22);
      fillRibbon(ctx, ghosts, radius * 0.28, radius * 0.02, palette.glow, 0.2);
    }
    for (let i = 1; i <= 3; i++) {
      const ghost = emberPosition(fx, travel - i * 0.06);
      drawOrb(ctx, ghost.x, ghost.y, radius * (1 - i * 0.2), palette.glow, palette.trail, 0.24);
    }
    drawOrb(ctx, head.x, head.y, radius, palette.core, palette.glow, 1);
    const satellites = Math.max(1, Math.min(12, Math.round(profile.count)));
    for (let i = 0; i < satellites; i++) {
      const angle = fx.t * TAU * 2 + (i / satellites) * TAU;
      const orbit = polarPoint(head.x, head.y, radius * 1.65, angle);
      drawOrb(ctx, orbit.x, orbit.y, 1.4 + profile.intensity * 1.4, palette.core, palette.accent, 0.6);
    }
    const trail = perFrame(fx, profile.hasTrail ? 4 : 1.5);
    if (trail > 0) {
      const direction = Math.atan2(head.y - previous.y, head.x - previous.x);
      emitBurst(particles, rng, head, {
        count: trail,
        angle: direction + Math.PI,
        spread: 0.9,
        speedMin: 6,
        speedMax: 46,
        lifeMin: 0.22,
        lifeMax: 0.6,
        sizeMin: 1,
        sizeMax: 2.8,
        gravity: -14,
        drag: 2,
        shape: 'ember',
        alpha: 0.7,
      });
    }
    return;
  }

  const age = impactProgress(fx);
  if (fx.once('ember-impact')) {
    emitBurst(particles, rng, to, {
      count: 26 + Math.round(profile.count * 2.5),
      speedMin: 50,
      speedMax: 230,
      lifeMin: 0.3,
      lifeMax: 0.95,
      sizeMin: 1.2,
      sizeMax: 3.6,
      gravity: 90,
      drag: 1.3,
      shape: 'ember',
      alpha: 0.9,
    });
    emitBurst(particles, rng, to, {
      count: 8,
      speedMin: 8,
      speedMax: 50,
      lifeMin: 0.5,
      lifeMax: 1.1,
      sizeMin: 6,
      sizeMax: 12,
      gravity: -8,
      drag: 2.4,
      shape: 'smoke',
      role: 'ground',
      alpha: 0.16,
      secondaryRatio: 0,
    });
  }
  shadeFlash(fx, age, radius * 1.6);
  const grow = easeOutCubic(age);
  const ringRadius = radius * 1.1 + grow * footprint * 0.55;
  strokeRing(ctx, to.x, to.y, ringRadius, ringRadius * 0.42, 0, 0, TAU, palette.glow, 2.4, (1 - age) * 0.7);
  if (profile.hasShockwave) {
    const shock = radius * 1.3 + grow * footprint * 1.05;
    strokeRing(ctx, to.x, to.y, shock, shock * 0.35, 0, 0, TAU, palette.accent, 1.6, (1 - age) * 0.45);
  }
  drawOrb(
    ctx,
    to.x,
    to.y - 4,
    radius * (1.2 + grow * 1.6) * (1 - age * 0.55),
    palette.core,
    palette.glow,
    (1 - age) * 0.9,
  );
  const embers = perFrame(fx, 2.2);
  if (embers > 0) {
    emitBurst(particles, rng, to, {
      count: embers,
      speedMin: 10,
      speedMax: 70,
      lifeMin: 0.3,
      lifeMax: 0.8,
      sizeMin: 1,
      sizeMax: 2.6,
      gravity: 60,
      drag: 1.2,
      shape: 'ember',
      alpha: 0.75,
    });
  }
}

/* ------------------------------------------------------------------ */
/* 2. lance_beam                                                       */
/* ------------------------------------------------------------------ */

function drawLanceBeam(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const travel = travelProgress(fx);

  if (fx.phase === 'charge') {
    const charge = easeOutCubic(fx.phaseT);
    drawOrb(
      ctx,
      from.x,
      from.y,
      (7 + 8 * profile.scale) * power * (0.55 + charge * 0.6),
      palette.core,
      palette.glow,
      0.9,
    );
    for (let i = 0; i < 4; i++) {
      const angle = -Math.PI / 2 + (i / 4) * TAU + fx.t * 1.3;
      const reach = 24 * (1.2 - charge * 0.4);
      strokePolyline(
        ctx,
        [polarPoint(from.x, from.y, reach, angle), polarPoint(from.x, from.y, reach * 0.35, angle)],
        i % 2 === 0 ? palette.accent : palette.glow,
        1.4,
        0.55 * charge,
        2,
      );
    }
    const motes = perFrame(fx, 2.5);
    if (motes > 0) {
      emitBurst(particles, rng, from, {
        count: motes,
        speedMin: 10,
        speedMax: 40,
        lifeMin: 0.2,
        lifeMax: 0.45,
        sizeMin: 1,
        sizeMax: 2.2,
        shape: 'mote',
        drag: 1.5,
        alpha: 0.5,
      });
    }
    return;
  }

  const reach = fx.phase === 'travel' ? easeOutQuint(travel) : 1;
  const end = mixPoint(from, to, reach);
  const age = impactProgress(fx);
  const fade = tailFade(fx) * (fx.phase === 'impact' ? 1 - age * 0.35 : 1);

  glowStroke(
    ctx,
    (target) => {
      target.moveTo(from.x, from.y);
      target.lineTo(end.x, end.y);
    },
    palette.glow,
    10 * power,
    0.32 * fade,
    3,
  );
  glowStroke(
    ctx,
    (target) => {
      target.moveTo(from.x, from.y);
      target.lineTo(end.x, end.y);
    },
    palette.core,
    2.4,
    0.85 * fade,
    2,
  );
  glowStroke(
    ctx,
    (target) => {
      target.moveTo(from.x, from.y);
      target.lineTo(end.x, end.y);
    },
    WHITE,
    0.9,
    0.9 * fade,
    1,
  );

  // Side filaments crackle perpendicular to the beam.
  const baseAngle = Math.atan2(to.y - from.y, to.x - from.x);
  const normal = baseAngle + Math.PI / 2;
  const filaments = 5 + Math.round(profile.count * 0.8);
  for (let i = 0; i < filaments; i++) {
    const anchor = mixPoint(from, end, 0.12 + (i / filaments) * 0.78);
    const side = i % 2 === 0 ? 1 : -1;
    const length = footprint * (0.06 + rng() * 0.16);
    const tip: FxPoint = {
      x: anchor.x + Math.cos(normal) * length * side + (rng() * 2 - 1) * length * 0.4,
      y: anchor.y + Math.sin(normal) * length * side + (rng() * 2 - 1) * length * 0.4,
    };
    strokePolyline(ctx, jaggedPath(anchor, tip, rng, 4, length * 0.3), palette.accent, 0.9, 0.5 * fade, 2);
  }

  const sparks = perFrame(fx, 3);
  if (sparks > 0) {
    const sparkOrigin = mixPoint(from, end, 0.3 + rng() * 0.65);
    emitBurst(particles, rng, sparkOrigin, {
      count: sparks,
      spread: TAU,
      speedMin: 20,
      speedMax: 90,
      lifeMin: 0.2,
      lifeMax: 0.55,
      sizeMin: 0.8,
      sizeMax: 2.2,
      gravity: 40,
      drag: 1.4,
      shape: 'spark',
      alpha: 0.75,
    });
  }

  if (fx.phase !== 'travel') {
    if (fx.phase === 'impact' && fx.once('lance-impact')) {
      emitBurst(particles, rng, to, {
        count: 24 + profile.count * 2,
        speedMin: 40,
        speedMax: 210,
        lifeMin: 0.25,
        lifeMax: 0.8,
        sizeMin: 1,
        sizeMax: 3.4,
        gravity: 70,
        drag: 1.2,
        shape: 'spark',
        alpha: 0.9,
      });
    }
    shadeFlash(fx, age, footprint * 0.3);
    for (let i = 0; i < 8; i++) {
      const angle = baseAngle + (i / 8) * TAU;
      const inner = footprint * 0.05;
      const outer = footprint * (0.18 + 0.25 * (1 - age)) * (0.6 + rng() * 0.6);
      strokePolyline(
        ctx,
        [polarPoint(to.x, to.y, inner, angle), polarPoint(to.x, to.y, outer, angle)],
        i % 2 === 0 ? palette.accent : palette.glow,
        1.6,
        (1 - age) * 0.7,
        2,
      );
    }
    const ring = footprint * (0.12 + easeOutCubic(age) * 0.5);
    strokeRing(ctx, to.x, to.y, ring, ring * 0.5, 0, 0, TAU, palette.accent, 1.8, (1 - age) * 0.6);
  }
}

/* ------------------------------------------------------------------ */
/* 3. frost_wave                                                       */
/* ------------------------------------------------------------------ */

function drawFrostWave(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const geom = seeded(profile, SALT.frost);
  const travel = travelProgress(fx);
  const age = impactProgress(fx);
  const faceAngle = Math.atan2(to.y - from.y, to.x - from.x);

  if (fx.phase === 'charge') {
    const open = easeOutCubic(fx.phaseT);
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.scale(1, 0.42);
    const ring = footprint * (0.1 + 0.2 * open);
    strokeRing(ctx, 0, 0, ring, ring, 0, 0, TAU, palette.glow, 2, 0.5);
    ctx.restore();
    drawOrb(ctx, from.x, from.y, (6 + 8 * profile.scale) * power, palette.core, palette.glow, 0.8);
    const motes = perFrame(fx, 3);
    if (motes > 0) {
      emitBurst(particles, rng, from, {
        count: motes,
        spread: TAU,
        speedMin: 10,
        speedMax: 40,
        lifeMin: 0.3,
        lifeMax: 0.7,
        sizeMin: 1,
        sizeMax: 2.2,
        gravity: -16,
        drag: 1.2,
        shape: 'mote',
        alpha: 0.55,
      });
    }
    return;
  }

  // The wall expands outward from the caster; at impact its radius has reached
  // (and slightly passed) the target, so the target sits inside the crescent.
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const reach = fx.phase === 'travel' ? easeInOutCubic(travel) : 1;
  const radius =
    footprint * 0.16 +
    (distance + footprint * 0.3) * easeInCubic(reach) +
    age * footprint * 0.12;
  const centre = from;
  const fade = tailFade(fx) * (fx.phase === 'impact' ? 1 - age * 0.5 : 1);
  const thickness = (12 + 18 * power) * (1 - age * 0.35);
  const arcStart = faceAngle - 0.95;
  const arcEnd = faceAngle + 0.95;

  // Trailing wall just behind the crest so the front reads as thick and moving.
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.scale(1, 0.42);
  drawCrescent(
    ctx,
    0,
    0,
    radius * 0.84,
    radius * 0.84,
    thickness * 0.6,
    0,
    arcStart + 0.2,
    arcEnd - 0.2,
    palette.trail,
    0.28 * fade,
  );
  ctx.restore();

  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.scale(1, 0.42);
  drawCrescent(ctx, 0, 0, radius, radius, thickness, 0, arcStart, arcEnd, palette.glow, 0.55 * fade);
  drawCrescent(
    ctx,
    0,
    0,
    radius * 0.82,
    radius * 0.82,
    thickness * 0.55,
    0,
    arcStart + 0.12,
    arcEnd - 0.12,
    palette.accent,
    0.4 * fade,
  );
  strokeRing(ctx, 0, 0, radius * 1.05, radius * 1.05, 0, arcStart, arcEnd, palette.trail, 1.6, 0.35 * fade);
  ctx.restore();

  if (fx.phase === 'travel') {
    const motes = perFrame(fx, 5);
    for (let i = 0; i < motes; i++) {
      const angle = arcStart + rng() * (arcEnd - arcStart);
      const origin = {
        x: centre.x + Math.cos(angle) * radius,
        y: centre.y + Math.sin(angle) * radius * 0.42,
      };
      emitBurst(particles, rng, origin, {
        count: 1,
        angle,
        spread: 0.9,
        speedMin: 20,
        speedMax: 70,
        lifeMin: 0.25,
        lifeMax: 0.6,
        sizeMin: 1,
        sizeMax: 2.6,
        gravity: -20,
        drag: 1.6,
        shape: 'mote',
        alpha: 0.7,
      });
    }
  }

  if (fx.phase !== 'travel') {
    if (fx.phase === 'impact' && fx.once('frost-impact')) {
      emitBurst(particles, rng, to, {
        count: 20,
        spread: TAU,
        speedMin: 30,
        speedMax: 140,
        lifeMin: 0.4,
        lifeMax: 1,
        sizeMin: 2,
        sizeMax: 5,
        gravity: 220,
        drag: 0.5,
        shape: 'shard',
        role: 'accent',
        alpha: 0.8,
        spin: 5,
      });
    }
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU + geom() * 0.25;
      const inner = footprint * 0.18;
      const outer = footprint * (0.26 + geom() * 0.18) * (0.5 + age * 0.7);
      strokePolyline(
        ctx,
        [
          polarPoint(to.x, to.y + footprint * 0.05, inner, angle),
          polarPoint(to.x, to.y + footprint * 0.05, outer, angle),
        ],
        palette.accent,
        1.4,
        (1 - age) * 0.6,
        2,
      );
    }
    drawScorch(
      ctx,
      to.x,
      to.y + footprint * 0.08,
      footprint * 0.55,
      footprint * 0.2,
      palette.ground,
      0.35 * (1 - age * 0.4),
      geom,
    );
    ctx.save();
    ctx.translate(to.x, to.y + footprint * 0.06);
    ctx.scale(1, 0.4);
    const outer = footprint * (0.3 + age * 0.9);
    const inner = footprint * (0.18 + age * 0.6);
    strokeRing(ctx, 0, 0, outer, outer, 0, 0, TAU, palette.glow, 2, (1 - age) * 0.55);
    strokeRing(ctx, 0, 0, inner, inner, 0, 0, TAU, palette.accent, 1.2, (1 - age) * 0.4);
    ctx.restore();
    const motes = perFrame(fx, 2);
    if (motes > 0) {
      emitBurst(particles, rng, to, {
        count: motes,
        spread: TAU,
        speedMin: 6,
        speedMax: 40,
        lifeMin: 0.4,
        lifeMax: 0.9,
        sizeMin: 1,
        sizeMax: 2.4,
        gravity: -14,
        drag: 1,
        shape: 'mote',
        alpha: 0.45,
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* 4. ward_shield                                                      */
/* ------------------------------------------------------------------ */

function drawWardShield(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const swell = fx.phase === 'charge' ? easeOutBack(fx.phaseT) : 1;
  const fade = tailFade(fx);
  const rx = footprint * (0.6 + 0.08 * power) * (0.12 + 0.88 * swell);
  const ry = rx * (0.92 + 0.16 * power);
  const cy = to.y + footprint * 0.05;
  const shimmer = Math.sin(fx.t * TAU * 1.4) * 0.03;
  const alpha = clamp01((0.45 + 0.35 * power) * fade);

  drawHexDome(ctx, to.x, cy, rx, ry, shimmer, palette.glow, alpha * 0.7, alpha * 0.3);

  for (let i = 0; i < 3; i++) {
    const scale = 0.45 + i * 0.22;
    glowStroke(
      ctx,
      (target) => target.ellipse(to.x, cy, rx * scale, ry, 0, Math.PI, TAU),
      palette.accent,
      1,
      alpha * 0.35,
      2,
    );
  }
  glowStroke(
    ctx,
    (target) => target.ellipse(to.x, cy, rx, ry, 0, Math.PI, TAU),
    palette.core,
    1.6,
    alpha * 0.7,
    2,
  );
  drawOrb(ctx, to.x, cy, rx * 0.16, palette.core, palette.glow, alpha * 0.5);

  ctx.save();
  ctx.translate(to.x, cy);
  ctx.scale(1, 0.2);
  strokeRing(ctx, 0, 0, rx * 1.06, rx * 1.06, 0, 0, TAU, palette.accent, 2, alpha * 0.5);
  ctx.restore();

  if (fx.phase === 'impact' && fx.once('ward-settle')) {
    emitBurst(particles, rng, { x: to.x, y: cy }, {
      count: 12,
      spread: TAU,
      speedMin: 20,
      speedMax: 80,
      lifeMin: 0.3,
      lifeMax: 0.7,
      sizeMin: 1,
      sizeMax: 2,
      alpha: 0.5,
      role: 'accent',
      drag: 2,
    });
  }

  const motes = perFrame(fx, 1.6);
  for (let i = 0; i < motes; i++) {
    const angle = rng() * TAU;
    const radius = Math.sqrt(rng()) * rx;
    emitBurst(
      particles,
      rng,
      { x: to.x + Math.cos(angle) * radius, y: cy - Math.sin(rng() * Math.PI) * ry * 0.7 },
      {
        count: 1,
        speedMin: 2,
        speedMax: 14,
        lifeMin: 0.5,
        lifeMax: 1.1,
        sizeMin: 0.8,
        sizeMax: 1.8,
        gravity: -8,
        drag: 1,
        shape: 'mote',
        alpha: 0.45,
      },
    );
  }
}

/* ------------------------------------------------------------------ */
/* 5. sigil_ring                                                       */
/* ------------------------------------------------------------------ */

function drawSigilRing(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.55 + profile.intensity * 0.6;
  const open = fx.phase === 'charge' ? easeOutCubic(fx.phaseT) : 1;
  const fade = tailFade(fx);
  const geom = seeded(profile, SALT.sigil);
  const radius = footprint * 0.55 * (0.15 + 0.85 * open);
  const rotation = fx.t * 2.2;
  const alpha = (0.6 + 0.25 * power) * fade;

  drawRuneRing(ctx, to.x, to.y, radius, rotation, palette.glow, alpha * open, {
    ticks: 20,
    tickLength: 8,
    innerRatio: 0.55,
    polygons: 2,
  });
  drawRuneRing(ctx, to.x, to.y, radius * 0.62, -rotation * 1.7, palette.accent, alpha * 0.7 * open, {
    ticks: 12,
    tickLength: 4,
    innerRatio: 0.5,
    polygons: 1,
  });
  drawOrb(ctx, to.x, to.y, (6 + 7 * profile.scale) * power * open, palette.core, palette.glow, 0.75 * alpha);

  if (fx.phase !== 'charge') {
    const drop = fx.phase === 'travel' ? easeInCubic(fx.phaseT) : 1;
    // Start the column at the top edge of the canvas so the drop is always
    // visible, whatever the target's height.
    const top = -24;
    const head = lerp(top, to.y, drop);
    drawColumn(ctx, to.x, top, head, footprint * 0.18, palette.core, palette.glow, 0.65 * fade);
    drawOrb(ctx, to.x, head, footprint * 0.12 * power, palette.core, palette.glow, 0.95 * fade);
    glowStroke(
      ctx,
      (target) => {
        target.moveTo(to.x - radius, to.y);
        target.lineTo(to.x + radius, to.y);
      },
      palette.accent,
      1,
      0.3 * fade,
      2,
    );
    const motes = perFrame(fx, 3);
    if (motes > 0) {
      emitBurst(
        particles,
        rng,
        { x: to.x + (geom() * 2 - 1) * radius * 0.8, y: to.y },
        {
          count: motes,
          angle: -Math.PI / 2,
          spread: 0.6,
          speedMin: 20,
          speedMax: 80,
          lifeMin: 0.4,
          lifeMax: 0.9,
          sizeMin: 1,
          sizeMax: 2.4,
          gravity: -40,
          drag: 1,
          shape: 'mote',
          alpha: 0.6,
        },
      );
    }
  }

  if (fx.phase === 'impact' && fx.once('sigil-impact')) {
    emitBurst(particles, rng, to, {
      count: 24,
      spread: TAU,
      speedMin: 30,
      speedMax: 150,
      lifeMin: 0.3,
      lifeMax: 0.8,
      sizeMin: 1,
      sizeMax: 2.8,
      gravity: 50,
      drag: 1.2,
      shape: 'ember',
      alpha: 0.8,
    });
  }
}

/* ------------------------------------------------------------------ */
/* 6. thorn_spike                                                      */
/* ------------------------------------------------------------------ */

function drawThornSpike(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const geom = seeded(profile, SALT.thorn);
  const age = impactProgress(fx);
  const fade = tailFade(fx);
  const groundY = to.y + footprint * 0.05;

  if (fx.phase === 'charge') {
    const rumble = fx.phaseT;
    for (let i = 0; i < 3; i++) {
      const step = fract(rumble + i / 3);
      ctx.save();
      ctx.translate(to.x, groundY);
      ctx.scale(1, 0.32);
      const radius = footprint * (0.15 + 0.5 * step);
      strokeRing(ctx, 0, 0, radius, radius, 0, 0, TAU, palette.ground, 1.5, (1 - step) * 0.5);
      ctx.restore();
    }
    for (let i = 0; i < 7; i++) {
      const angle = geom() * TAU;
      const length = footprint * (0.2 + geom() * 0.5);
      const start = polarPoint(to.x, groundY, footprint * 0.05, angle);
      const end = polarPoint(to.x, groundY, length, angle);
      strokePolyline(ctx, jaggedPath(start, end, rng, 4, 4), palette.accent, 1, 0.4 * fx.phaseT, 1);
    }
    const motes = perFrame(fx, 2);
    if (motes > 0) {
      emitBurst(particles, rng, { x: to.x, y: groundY }, {
        count: motes,
        spread: TAU,
        speedMin: 6,
        speedMax: 30,
        lifeMin: 0.3,
        lifeMax: 0.7,
        sizeMin: 1,
        sizeMax: 2.4,
        gravity: -10,
        shape: 'mote',
        role: 'ground',
        alpha: 0.35,
        secondaryRatio: 0,
      });
    }
    return;
  }

  if (fx.phase === 'impact' && fx.once('thorn-impact')) {
    emitBurst(particles, rng, { x: to.x, y: groundY }, {
      count: 18,
      spread: TAU,
      speedMin: 40,
      speedMax: 160,
      lifeMin: 0.4,
      lifeMax: 1,
      sizeMin: 2,
      sizeMax: 5,
      gravity: 320,
      drag: 0.4,
      shape: 'shard',
      role: 'ground',
      alpha: 0.9,
      secondaryRatio: 0,
      spin: 5,
    });
    emitBurst(particles, rng, { x: to.x, y: groundY }, {
      count: 16,
      spread: TAU,
      speedMin: 40,
      speedMax: 120,
      lifeMin: 0.3,
      lifeMax: 0.7,
      sizeMin: 1,
      sizeMax: 3,
      gravity: 120,
      drag: 1,
      shape: 'spark',
      alpha: 0.8,
    });
  }

  interface SpikeShape {
    x: number;
    y: number;
    angle: number;
    height: number;
    width: number;
    appear: number;
  }
  const spikes: SpikeShape[] = [];
  const total = Math.round(7 + profile.count * 1.4);
  for (let i = 0; i < total; i++) {
    const angle = (i / total) * TAU + geom() * 0.4;
    const ring = footprint * (0.3 + geom() * 0.35);
    const x = to.x + Math.cos(angle) * ring;
    const y = groundY + Math.sin(angle) * ring * 0.35;
    const appear = clamp01((age - i * 0.018) / 0.28);
    if (appear <= 0) continue;
    spikes.push({
      x,
      y,
      angle,
      height: footprint * (0.28 + geom() * 0.45) * (0.6 + power * 0.5),
      width: 7 + geom() * 7,
      appear,
    });
  }
  spikes.sort((a, b) => a.y - b.y);
  const retract = fx.phase === 'aftermath' ? easeInCubic(fx.phaseT) * 0.8 : 0;
  for (const spike of spikes) {
    const growth = easeOutQuint(spike.appear) * (1 - retract);
    if (growth <= 0.02) continue;
    drawSpike(
      ctx,
      { x: spike.x, y: spike.y },
      {
        x: spike.x + Math.cos(spike.angle) * spike.height * 0.12,
        y: spike.y - spike.height * growth,
      },
      spike.width * (0.65 + growth * 0.85),
      palette.trail,
      palette.accent,
      palette.glow,
      0.9 * fade,
    );
  }

  ctx.save();
  ctx.translate(to.x, groundY);
  ctx.scale(1, 0.34);
  const shock = footprint * (0.35 + age * 1.1);
  strokeRing(ctx, 0, 0, shock, shock, 0, 0, TAU, palette.glow, 2.2, (1 - age) * 0.55);
  if (profile.hasShockwave) {
    const second = footprint * (0.2 + age * 0.7);
    strokeRing(ctx, 0, 0, second, second, 0, 0, TAU, palette.accent, 1.2, (1 - age) * 0.35);
  }
  ctx.restore();
  drawScorch(ctx, to.x, groundY, footprint * 0.5, footprint * 0.2, palette.ground, 0.35 * fade, geom);
}

/* ------------------------------------------------------------------ */
/* 7. chain_arc                                                        */
/* ------------------------------------------------------------------ */

function drawChainArc(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const geom = seeded(profile, SALT.chain);
  const bounces = 3 + Math.floor(geom() * 2);
  const nodes: FxPoint[] = [from];
  for (let i = 0; i < bounces; i++) {
    const angle = geom() * TAU;
    const distance = footprint * (0.3 + geom() * 0.45);
    nodes.push({ x: to.x + Math.cos(angle) * distance, y: to.y + Math.sin(angle) * distance });
  }
  nodes.push(to);
  const progress = fx.phase === 'charge' ? 0 : fx.phase === 'travel' ? fx.phaseT : 1;
  const fade = tailFade(fx);

  if (fx.phase === 'charge') {
    drawOrb(ctx, from.x, from.y, (6 + 8 * profile.scale) * (0.5 + profile.intensity), palette.core, palette.glow, 0.85);
    for (let i = 0; i < 3; i++) {
      const angle = fx.t * TAU * 2 + i * 2.1;
      const tip = polarPoint(from.x, from.y, 14 + rng() * 20, angle);
      strokePolyline(ctx, jaggedPath(from, tip, rng, 3, 5), palette.accent, 0.8, 0.5, 1);
    }
    return;
  }

  const segments = nodes.length - 1;
  const active = progress * segments;
  for (let s = 0; s < segments; s++) {
    const local = clamp01(active - s);
    if (local <= 0) break;
    const start = nodes[s];
    const target = nodes[s + 1];
    const end = mixPoint(start, target, local);
    drawBolt(ctx, start, end, rng, {
      segments: 7,
      jitter: 14,
      color: palette.glow,
      coreColor: palette.core,
      width: 2,
      alpha: 0.8 * fade,
      branches: 1,
    });
    if (local >= 1) {
      drawOrb(ctx, target.x, target.y, 3 + profile.intensity * 4, palette.core, palette.glow, 0.7 * fade);
      if (fx.once(`chain-node-${s}`)) {
        emitBurst(particles, rng, target, {
          count: 6,
          spread: TAU,
          speedMin: 20,
          speedMax: 90,
          lifeMin: 0.2,
          lifeMax: 0.5,
          sizeMin: 0.8,
          sizeMax: 2,
          shape: 'spark',
          alpha: 0.8,
          drag: 2,
        });
      }
    }
  }

  if (fx.phase !== 'travel') {
    const age = impactProgress(fx);
    if (fx.phase === 'impact' && fx.once('chain-impact')) {
      emitBurst(particles, rng, to, {
        count: 20,
        spread: TAU,
        speedMin: 40,
        speedMax: 180,
        lifeMin: 0.25,
        lifeMax: 0.7,
        sizeMin: 1,
        sizeMax: 2.8,
        gravity: 50,
        drag: 1.4,
        shape: 'spark',
        alpha: 0.85,
      });
    }
    shadeFlash(fx, age, footprint * 0.3);
    const radius = footprint * (0.12 + easeOutCubic(age) * 0.55);
    strokeRing(ctx, to.x, to.y, radius, radius * 0.7, 0, 0, TAU, palette.accent, 1.8, (1 - age) * 0.5);
    for (let i = 0; i < 3; i++) {
      const angle = rng() * TAU;
      const tip = polarPoint(to.x, to.y, radius * (1.2 + rng()), angle);
      strokePolyline(ctx, jaggedPath(to, tip, rng, 4, 8), palette.glow, 1, 0.35 * fade, 2);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 8. orbit_swarm                                                      */
/* ------------------------------------------------------------------ */

interface SwarmMote {
  readonly entryAngle: number;
  readonly rx: number;
  readonly ry: number;
  readonly tilt: number;
  readonly speed: number;
  readonly delay: number;
  readonly size: number;
  readonly accent: boolean;
}

function orbitPoint(to: FxPoint, rx: number, ry: number, tilt: number, angle: number): FxPoint {
  const x = Math.cos(angle) * rx;
  const y = Math.sin(angle) * ry;
  return {
    x: to.x + x * Math.cos(tilt) - y * Math.sin(tilt),
    y: to.y + x * Math.sin(tilt) + y * Math.cos(tilt),
  };
}

function drawOrbitSwarm(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const geom = seeded(profile, SALT.orbit);
  const count = Math.max(3, Math.min(12, Math.round(profile.count)));
  const motes: SwarmMote[] = [];
  for (let i = 0; i < count; i++) {
    const rx = footprint * (0.42 + geom() * 0.28);
    motes.push({
      entryAngle: geom() * TAU,
      rx,
      ry: rx * (0.32 + geom() * 0.3),
      tilt: (geom() * 2 - 1) * 0.9,
      speed: 1.4 + geom() * 1.2,
      delay: (i / count) * 0.35,
      size: 2.6 + geom() * 2.6,
      accent: geom() < 0.3,
    });
  }
  const fade = tailFade(fx);
  const travel = travelProgress(fx);
  const orbitTime = fx.elapsed / 1000;

  if (fx.phase === 'charge') {
    const gather = easeOutCubic(fx.phaseT);
    for (let i = 0; i < count; i++) {
      const angle = fx.t * TAU * 1.5 + (i / count) * TAU;
      const radius = 30 * (1.2 - gather * 0.8);
      const pos = polarPoint(from.x, from.y, radius, angle);
      drawOrb(ctx, pos.x, pos.y, 2 + profile.intensity * 2, palette.core, palette.accent, 0.7);
    }
    const sparks = perFrame(fx, 2);
    if (sparks > 0) {
      emitBurst(particles, rng, from, {
        count: sparks,
        spread: TAU,
        speedMin: 4,
        speedMax: 24,
        lifeMin: 0.2,
        lifeMax: 0.5,
        sizeMin: 0.8,
        sizeMax: 2,
        shape: 'mote',
        alpha: 0.5,
      });
    }
    return;
  }

  for (const mote of motes) {
    strokeRing(ctx, to.x, to.y, mote.rx, mote.ry, mote.tilt, 0, TAU, palette.trail, 0.7, 0.09 * fade);
  }

  for (let i = 0; i < motes.length; i++) {
    const mote = motes[i];
    const angle = mote.entryAngle + orbitTime * mote.speed;
    const target = orbitPoint(to, mote.rx, mote.ry, mote.tilt, angle);
    const local = clamp01((travel - mote.delay) / Math.max(0.01, 1 - mote.delay));
    if (local < 1) {
      const dx = target.x - from.x;
      const dy = target.y - from.y;
      const length = Math.hypot(dx, dy) || 1;
      const side = i % 2 === 0 ? 1 : -1;
      const control: FxPoint = {
        x: (from.x + target.x) / 2 - (dy / length) * 70 * side,
        y: (from.y + target.y) / 2 + (dx / length) * 70 * side,
      };
      const eased = easeInOutCubic(local);
      const pos = quadraticPoint(from, control, target, eased);
      const trailPoints: FxPoint[] = [];
      for (let k = 5; k >= 0; k--) {
        trailPoints.push(quadraticPoint(from, control, target, Math.max(0, eased - k * 0.035)));
      }
      fillRibbon(ctx, trailPoints, mote.size * 1.15, 0.2, palette.trail, 0.26 * fade);
      strokePolyline(ctx, trailPoints, palette.glow, 1.1, 0.38 * fade, 2);
      drawOrb(ctx, pos.x, pos.y, mote.size, palette.core, mote.accent ? palette.accent : palette.glow, 0.9);
    } else {
      const trailPoints: FxPoint[] = [];
      for (let k = 6; k >= 0; k--) {
        trailPoints.push(orbitPoint(to, mote.rx, mote.ry, mote.tilt, angle - k * 0.08));
      }
      fillRibbon(ctx, trailPoints, mote.size * 1.3, mote.size * 0.12, palette.trail, 0.3 * fade);
      strokePolyline(ctx, trailPoints, palette.glow, 1.2, 0.5 * fade, 2);
      drawOrb(
        ctx,
        target.x,
        target.y,
        mote.size * (0.85 + 0.15 * Math.sin(fx.elapsed * 0.01 + i)),
        palette.core,
        mote.accent ? palette.accent : palette.glow,
        0.95 * fade,
      );
      if (rng() < fx.dt * 14) {
        emitBurst(particles, rng, target, {
          count: 1,
          angle: angle + Math.PI / 2,
          spread: 0.8,
          speedMin: 4,
          speedMax: 24,
          lifeMin: 0.3,
          lifeMax: 0.7,
          sizeMin: 0.8,
          sizeMax: 2,
          drag: 1.5,
          shape: 'mote',
          alpha: 0.5,
        });
      }
    }
  }
  drawOrb(ctx, to.x, to.y, footprint * 0.14, palette.core, palette.accent, 0.35 * fade);
}

/* ------------------------------------------------------------------ */
/* 9. seeker_volley                                                    */
/* ------------------------------------------------------------------ */

interface Seeker {
  readonly control: FxPoint;
  readonly delay: number;
  readonly size: number;
  readonly accent: boolean;
}

function drawSeekerVolley(fx: FxFrame): void {
  const { ctx, profile, from, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const geom = seeded(profile, SALT.seeker);
  const count = Math.max(2, Math.min(12, Math.round(profile.count)));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const mid = mixPoint(from, to, 0.5);
  const seekers: Seeker[] = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const spread = (0.22 + geom() * 0.38) * side * (1 + i * 0.08);
    seekers.push({
      control: { x: mid.x - (dy / length) * spread * length, y: mid.y + (dx / length) * spread * length },
      delay: (i / count) * 0.28,
      size: 3 + geom() * 2.4,
      accent: geom() < 0.3,
    });
  }
  const fade = tailFade(fx);
  const travel = travelProgress(fx);

  if (fx.phase === 'charge') {
    const charge = easeOutCubic(fx.phaseT);
    for (let i = 0; i < count; i++) {
      const angle = fx.t * TAU * 1.2 + (i / count) * TAU;
      const radius = footprint * 0.18 * (1.2 - charge * 0.35);
      const pos = polarPoint(from.x, from.y, radius, angle);
      drawOrb(ctx, pos.x, pos.y, 1.8 + profile.intensity * 1.6, palette.core, palette.glow, 0.7);
    }
    drawOrb(ctx, from.x, from.y, 5 + 6 * profile.intensity, palette.core, palette.glow, 0.6);
    const sparks = perFrame(fx, 2.5);
    if (sparks > 0) {
      emitBurst(particles, rng, from, {
        count: sparks,
        spread: TAU,
        speedMin: 6,
        speedMax: 30,
        lifeMin: 0.2,
        lifeMax: 0.45,
        sizeMin: 0.8,
        sizeMax: 2,
        shape: 'mote',
        alpha: 0.5,
      });
    }
    return;
  }

  // The projectiles are spent at impact; their bodies and trails dissolve
  // quickly so the converging streaks do not read as a permanent flower.
  const bodyFade = fx.phase === 'travel' ? 1 : Math.max(0, 1 - impactProgress(fx) * 5);
  for (let i = 0; i < seekers.length; i++) {
    const seeker = seekers[i];
    const local = clamp01((travel - seeker.delay) / Math.max(0.01, 1 - seeker.delay));
    if (local <= 0 || bodyFade <= 0.01) continue;
    const eased = easeInOutCubic(local);
    const pos = quadraticPoint(from, seeker.control, to, eased);
    const trailPoints: FxPoint[] = [];
    for (let k = 6; k >= 0; k--) {
      trailPoints.push(quadraticPoint(from, seeker.control, to, Math.max(0, eased - k * 0.04)));
    }
    fillRibbon(ctx, trailPoints, seeker.size * 1.8, 0.2, palette.trail, 0.4 * fade * bodyFade);
    drawOrb(
      ctx,
      pos.x,
      pos.y,
      seeker.size,
      palette.core,
      seeker.accent ? palette.accent : palette.glow,
      0.95 * bodyFade,
    );
    if (fx.phase === 'travel' && fx.once(`seeker-launch-${i}`) && local > 0.02) {
      emitBurst(particles, rng, pos, {
        count: 3,
        speedMin: 6,
        speedMax: 40,
        lifeMin: 0.2,
        lifeMax: 0.45,
        sizeMin: 0.8,
        sizeMax: 2,
        drag: 1.5,
        shape: 'mote',
        alpha: 0.55,
      });
    }
  }

  if (fx.phase !== 'travel') {
    const age = impactProgress(fx);
    if (fx.phase === 'impact' && fx.once('seeker-impact')) {
      emitBurst(particles, rng, to, {
        count: 22 + count * 2,
        spread: TAU,
        speedMin: 40,
        speedMax: 190,
        lifeMin: 0.25,
        lifeMax: 0.8,
        sizeMin: 1,
        sizeMax: 3,
        gravity: 80,
        drag: 1.2,
        shape: 'spark',
        alpha: 0.85,
      });
    }
    const grow = easeOutCubic(age);
    const ring = footprint * (0.12 + grow * 0.6);
    strokeRing(ctx, to.x, to.y, ring, ring * 0.55, 0, 0, TAU, palette.accent, 2, (1 - age) * 0.6);
    if (profile.hasShockwave) {
      const shock = footprint * (0.2 + grow * 0.9);
      strokeRing(ctx, to.x, to.y, shock, shock * 0.45, 0, 0, TAU, palette.glow, 1.4, (1 - age) * 0.4);
    }
    for (let i = 0; i < 5; i++) {
      const angle = geom() * TAU;
      const inner = polarPoint(to.x, to.y, footprint * 0.08, angle);
      const outer = polarPoint(to.x, to.y, footprint * (0.2 + geom() * 0.2) * (1 - age * 0.5), angle);
      strokePolyline(ctx, [inner, outer], palette.glow, 1, (1 - age) * 0.5, 2);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 10. vortex_field                                                    */
/* ------------------------------------------------------------------ */

function drawVortexField(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const fade = tailFade(fx);
  const open = fx.phase === 'charge' ? easeOutCubic(fx.phaseT) : 1;
  const collapse = fx.phase === 'aftermath' ? 1 - fx.phaseT * 0.7 : 1;
  const disc = footprint * (0.28 + 0.5 * open) * collapse;
  const spin = (fx.elapsed / 1000) * 1.4;
  const squash = 0.55;

  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.scale(1, squash);
  radialFill(
    ctx,
    0,
    0,
    disc * 1.25,
    [
      { at: 0, color: palette.glow },
      { at: 0.5, color: palette.glow },
      { at: 1, color: CLEAR },
    ],
    0.16 * open * fade,
  );
  ctx.restore();

  for (let arm = 0; arm < 3; arm++) {
    const points: FxPoint[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const theta = spin * (1 - u * 0.2) + (arm * TAU) / 3 + u * 2.4 * TAU;
      const radius = disc * (0.12 + u * 0.95);
      points.push({
        x: to.x + Math.cos(theta) * radius,
        y: to.y + Math.sin(theta) * radius * squash,
      });
    }
    strokePolyline(ctx, points, arm === 0 ? palette.accent : palette.trail, 2.2, 0.45 * open * fade, 2);
  }

  // Dark core drawn normally, then a hot rim so the hole reads as a void.
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = clamp01(0.9 * open * fade);
  ctx.fillStyle = palette.ground;
  ctx.beginPath();
  ctx.arc(to.x, to.y, disc * 0.24, 0, TAU);
  ctx.fill();
  ctx.restore();
  strokeRing(ctx, to.x, to.y, disc * 0.3, disc * 0.3 * squash, 0, 0, TAU, palette.core, 1.6, 0.7 * open * fade);
  strokeRing(ctx, to.x, to.y, disc, disc * squash, 0, 0, TAU, palette.glow, 1.4, 0.35 * fade);

  if (fx.phase !== 'charge') {
    const streaks = perFrame(fx, 5);
    for (let i = 0; i < streaks; i++) {
      const angle = rng() * TAU;
      const startRadius = disc * (1.05 + rng() * 0.3);
      const origin = {
        x: to.x + Math.cos(angle) * startRadius,
        y: to.y + Math.sin(angle) * startRadius * squash,
      };
      const inward = Math.atan2(to.y - origin.y, to.x - origin.x);
      emitBurst(particles, rng, origin, {
        count: 1,
        angle: inward + 0.5,
        spread: 0.45,
        speedMin: 50,
        speedMax: 120,
        lifeMin: 0.35,
        lifeMax: 0.8,
        sizeMin: 1,
        sizeMax: 2.4,
        drag: 0.6,
        shape: 'streak',
        streak: 5,
        alpha: 0.6,
      });
    }
  }

  if (fx.phase === 'impact' && fx.once('vortex-form')) {
    emitBurst(particles, rng, to, {
      count: 18,
      spread: TAU,
      speedMin: 30,
      speedMax: 120,
      lifeMin: 0.3,
      lifeMax: 0.8,
      sizeMin: 1,
      sizeMax: 2.6,
      drag: 1,
      shape: 'mote',
      alpha: 0.5,
      secondaryRatio: 0.2,
    });
  }
  if (profile.hasShockwave && fx.phase === 'aftermath') {
    const radius = disc * (1.1 + fx.phaseT * 0.6);
    strokeRing(ctx, to.x, to.y, radius, radius * squash, 0, 0, TAU, palette.accent, 1.4, (1 - fx.phaseT) * 0.35);
  }
  drawOrb(ctx, to.x, to.y, disc * 0.05 * power, palette.core, palette.accent, 0.5 * fade);
}

/* ------------------------------------------------------------------ */
/* 11. temporal_field                                                  */
/* ------------------------------------------------------------------ */

function drawTemporalField(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const open = fx.phase === 'charge' ? easeOutCubic(fx.phaseT) : 1;
  const fade = tailFade(fx);
  const spin = fx.elapsed / 1000;
  const rings = 3 + Math.round(profile.count * 0.3);

  for (let i = 0; i < rings; i++) {
    const offset = fract(spin * 0.14 + i / rings);
    const radius = footprint * (0.18 + offset * 0.75) * open;
    const alpha = (1 - offset) * 0.34 * fade * open;
    strokeRing(ctx, to.x, to.y, radius, radius * 0.92, 0, 0, TAU, palette.glow, 1.2, alpha);
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * TAU + spin * 0.05;
      strokePolyline(
        ctx,
        [polarPoint(to.x, to.y, radius * 0.97, angle), polarPoint(to.x, to.y, radius * 1.05, angle)],
        palette.accent,
        0.8,
        alpha * 0.8,
        1,
      );
    }
  }

  drawGear(
    ctx,
    to.x,
    to.y,
    footprint * 0.34 * open,
    footprint * 0.27 * open,
    12,
    spin * 0.25,
    palette.glow,
    2,
    0.45 * fade * open,
  );
  drawGear(
    ctx,
    to.x,
    to.y,
    footprint * 0.17 * open,
    footprint * 0.13 * open,
    8,
    -spin * 0.4,
    palette.accent,
    1.2,
    0.35 * fade * open,
  );
  drawClockHand(ctx, to.x, to.y, spin * 0.9 - Math.PI / 2, footprint * 0.3 * open, palette.core, 2, 0.75 * fade * open);
  drawOrb(ctx, to.x, to.y, footprint * 0.06 * open, palette.core, palette.glow, 0.65 * fade * open);

  if (fx.phase !== 'charge' && fx.once('temporal-freeze')) {
    emitBurst(particles, rng, to, {
      count: 18,
      spread: TAU,
      speedMin: 3,
      speedMax: 18,
      lifeMin: 1.2,
      lifeMax: 2.2,
      sizeMin: 0.8,
      sizeMax: 2,
      drag: 1.4,
      shape: 'streak',
      streak: 12,
      gravity: -2,
      alpha: 0.5,
    });
  }
  const drift = perFrame(fx, 1);
  if (drift > 0) {
    emitBurst(particles, rng, { x: to.x, y: to.y - footprint * 0.1 }, {
      count: drift,
      spread: TAU,
      speedMin: 1,
      speedMax: 8,
      lifeMin: 0.9,
      lifeMax: 1.6,
      sizeMin: 0.8,
      sizeMax: 1.6,
      drag: 2,
      shape: 'mote',
      alpha: 0.35,
    });
  }
}

/* ------------------------------------------------------------------ */
/* 12. resonant_chorus                                                 */
/* ------------------------------------------------------------------ */

function drawResonantChorus(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.55 + profile.intensity * 0.7;
  const count = Math.max(2, Math.min(12, Math.round(profile.count)));
  const open = fx.phase === 'charge' ? easeOutCubic(fx.phaseT) : 1;
  const fade = tailFade(fx);
  const geom = seeded(profile, SALT.chorus);
  const cycles = 1.1 + count * 0.06;
  const squash = 0.58;

  for (let i = 0; i < count; i++) {
    const progress = fract(fx.t * cycles + i / count);
    const radius = footprint * (0.1 + progress) * (0.4 + 0.6 * open);
    const alpha = Math.sin(Math.PI * progress) * (0.18 + 0.4 * profile.intensity) * fade * open;
    if (alpha <= 0.005) continue;
    ctx.save();
    ctx.translate(to.x, to.y);
    ctx.scale(1, squash);
    strokeRing(
      ctx,
      0,
      0,
      radius,
      radius,
      0,
      0,
      TAU,
      i % 3 === 0 ? palette.accent : palette.glow,
      1.4 + profile.intensity * 1.6,
      alpha,
    );
    strokeRing(ctx, 0, 0, radius * 0.62, radius * 0.62, 0, 0, TAU, palette.trail, 1, alpha * 0.6);
    strokeRing(ctx, 0, 0, radius * 1.36, radius * 1.36, 0, 0, TAU, palette.glow, 0.8, alpha * 0.28);
    ctx.restore();

    if (fx.phase !== 'charge' && rng() < fx.dt * 10) {
      const angle = rng() * TAU;
      emitBurst(
        particles,
        rng,
        { x: to.x + Math.cos(angle) * radius, y: to.y + Math.sin(angle) * radius * squash },
        {
          count: 1,
          angle,
          spread: 0.6,
          speedMin: 6,
          speedMax: 30,
          lifeMin: 0.3,
          lifeMax: 0.7,
          sizeMin: 0.8,
          sizeMax: 2,
          gravity: -6,
          drag: 1.4,
          shape: 'mote',
          alpha: 0.5,
        },
      );
    }
  }

  const beat = 0.5 + 0.5 * Math.sin(fx.elapsed * 0.011);
  drawOrb(
    ctx,
    to.x,
    to.y,
    (6 + 8 * profile.scale) * power * (0.75 + beat * 0.35) * open,
    palette.core,
    palette.accent,
    0.7 * fade,
  );

  if (fx.phase === 'impact' && fx.once('chorus-hit')) {
    emitBurst(particles, rng, to, {
      count: 26,
      spread: TAU,
      speedMin: 20,
      speedMax: 130,
      lifeMin: 0.35,
      lifeMax: 0.9,
      sizeMin: 1,
      sizeMax: 2.6,
      gravity: -20,
      drag: 1.1,
      shape: 'ember',
      alpha: 0.7,
      secondaryRatio: 0.3,
    });
  }
  for (let i = 0; i < 3; i++) {
    const angle = geom() * TAU;
    glowStroke(
      ctx,
      (target) => target.arc(to.x, to.y, footprint * (0.15 + i * 0.12), angle, angle + 0.6),
      i === 0 ? palette.accent : palette.glow,
      1.2,
      0.3 * fade,
      2,
    );
  }
}

/* ------------------------------------------------------------------ */
/* 13. rupture_burst                                                   */
/* ------------------------------------------------------------------ */

function drawRuptureBurst(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const power = 0.5 + profile.intensity;
  const geom = seeded(profile, SALT.rupture);
  const age = impactProgress(fx);

  if (fx.phase === 'charge') {
    const compress = fx.phaseT;
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * TAU + compress * 0.4;
      const outer = polarPoint(to.x, to.y, footprint * (0.5 - compress * 0.28), angle);
      const inner = polarPoint(to.x, to.y, footprint * 0.05, angle);
      strokePolyline(ctx, [outer, mixPoint(outer, inner, compress * 0.6)], palette.accent, 1.2, 0.5 * compress, 2);
    }
    ctx.save();
    ctx.translate(to.x, to.y);
    ctx.scale(1, 0.4);
    const ring = footprint * (0.4 - compress * 0.25);
    strokeRing(ctx, 0, 0, ring, ring, 0, 0, TAU, palette.glow, 2, 0.5);
    ctx.restore();
    drawOrb(ctx, to.x, to.y, footprint * 0.05 * (1 + compress), palette.core, palette.glow, 0.8);
    const motes = perFrame(fx, 4);
    for (let i = 0; i < motes; i++) {
      const angle = rng() * TAU;
      const origin = polarPoint(to.x, to.y, footprint * 0.45, angle);
      emitBurst(particles, rng, origin, {
        count: 1,
        angle: angle + Math.PI,
        spread: 0.25,
        speedMin: 50,
        speedMax: 120,
        lifeMin: 0.25,
        lifeMax: 0.5,
        sizeMin: 1,
        sizeMax: 2.2,
        shape: 'streak',
        streak: 3,
        alpha: 0.6,
      });
    }
    return;
  }

  if (fx.phase === 'impact' && fx.once('rupture-impact')) {
    emitBurst(particles, rng, to, {
      count: 34 + Math.round(profile.count * 3),
      spread: TAU,
      speedMin: 60,
      speedMax: 280,
      lifeMin: 0.3,
      lifeMax: 0.95,
      sizeMin: 1.2,
      sizeMax: 4,
      gravity: 110,
      drag: 1.1,
      shape: 'ember',
      alpha: 0.95,
    });
    emitBurst(particles, rng, to, {
      count: 18,
      spread: TAU,
      speedMin: 30,
      speedMax: 120,
      lifeMin: 0.5,
      lifeMax: 1.1,
      sizeMin: 5,
      sizeMax: 12,
      gravity: -10,
      drag: 2.2,
      shape: 'smoke',
      role: 'ground',
      alpha: 0.16,
      secondaryRatio: 0,
    });
    if (profile.hasDebris) {
      emitBurst(particles, rng, to, {
        count: 14,
        spread: TAU,
        speedMin: 70,
        speedMax: 230,
        lifeMin: 0.5,
        lifeMax: 1.2,
        sizeMin: 2.5,
        sizeMax: 6,
        gravity: 360,
        drag: 0.25,
        shape: 'shard',
        role: 'ground',
        alpha: 0.95,
        secondaryRatio: 0,
        spin: 6,
      });
    }
  }

  shadeFlash(fx, age, footprint * 0.45);
  const grow = easeOutQuint(age);
  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.scale(1, 0.45);
  const shock = footprint * (0.08 + grow * 1.25);
  strokeRing(ctx, 0, 0, shock, shock, 0, 0, TAU, palette.glow, 3.2 * (1 - age) + 0.6, (1 - age) * 0.8);
  if (profile.hasShockwave) {
    const second = footprint * (0.04 + grow * 0.85);
    strokeRing(ctx, 0, 0, second, second, 0, 0, TAU, palette.accent, 2, (1 - age) * 0.55);
  }
  ctx.restore();

  const wedges = 12 + Math.round(profile.count * 1.2);
  for (let i = 0; i < wedges; i++) {
    const angle = (i / wedges) * TAU + age * 0.3 + geom() * 0.1;
    drawWedge(
      ctx,
      to.x,
      to.y,
      angle,
      footprint * 0.1,
      footprint * (0.3 + grow * 0.9) * (0.8 + geom() * 0.4),
      0.09,
      i % 2 === 0 ? palette.accent : palette.core,
      (1 - age) * 0.35,
    );
  }

  drawScorch(
    ctx,
    to.x,
    to.y + footprint * 0.06,
    footprint * 0.7,
    footprint * 0.26,
    palette.ground,
    0.55 * (1 - age * 0.3),
    geom,
  );
  const embers = perFrame(fx, 3);
  if (embers > 0) {
    emitBurst(particles, rng, to, {
      count: embers,
      spread: TAU,
      speedMin: 20,
      speedMax: 120,
      lifeMin: 0.35,
      lifeMax: 0.9,
      sizeMin: 1,
      sizeMax: 3,
      gravity: 140,
      drag: 0.9,
      shape: 'ember',
      alpha: 0.8,
    });
  }
  drawOrb(ctx, to.x, to.y, footprint * 0.16 * power * (1 - age * 0.7), palette.core, palette.glow, (1 - age) * 0.7);
}

/* ------------------------------------------------------------------ */
/* Reduced motion                                                      */
/* ------------------------------------------------------------------ */

/**
 * A single calm bloom for `reducedMotion` users: no travel, no strobe, a
 * handful of slow motes. Alpha follows one smooth 300 ms arc (~1.7 Hz), below
 * the flashing threshold.
 */
export function drawReducedBloom(fx: FxFrame): void {
  const { ctx, profile, to, particles, rng } = fx;
  const palette = profile.palette;
  const footprint = footprintOf(profile);
  const bloom = pulse(fx.t);
  if (bloom <= 0.01) return;
  const radius = footprint * (0.18 + 0.14 * bloom);

  radialFill(
    ctx,
    to.x,
    to.y,
    radius * 1.9,
    [
      { at: 0, color: palette.core },
      { at: 0.4, color: palette.glow },
      { at: 1, color: CLEAR },
    ],
    0.22 * bloom,
  );
  drawOrb(ctx, to.x, to.y, radius * 0.5, palette.core, palette.glow, 0.55 * bloom);
  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.scale(1, 0.5);
  const ring = radius * (0.9 + bloom * 0.2);
  strokeRing(ctx, 0, 0, ring, ring, 0, 0, TAU, palette.accent, 1.4, 0.4 * bloom);
  ctx.restore();

  if (fx.once('reduced-bloom') && bloom > 0.2) {
    emitBurst(particles, rng, to, {
      count: 8,
      spread: TAU,
      speedMin: 6,
      speedMax: 24,
      lifeMin: 0.15,
      lifeMax: 0.3,
      sizeMin: 1,
      sizeMax: 2,
      gravity: -6,
      drag: 1,
      alpha: 0.4,
      shape: 'mote',
    });
  }
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

/** Every archetype has its own dedicated renderer. */
export const ARCHETYPE_RENDERERS: Record<ArchetypeId, ArchetypeRenderer> = {
  ember_orb: drawEmberOrb,
  lance_beam: drawLanceBeam,
  frost_wave: drawFrostWave,
  ward_shield: drawWardShield,
  sigil_ring: drawSigilRing,
  thorn_spike: drawThornSpike,
  chain_arc: drawChainArc,
  orbit_swarm: drawOrbitSwarm,
  seeker_volley: drawSeekerVolley,
  vortex_field: drawVortexField,
  temporal_field: drawTemporalField,
  resonant_chorus: drawResonantChorus,
  rupture_burst: drawRuptureBurst,
};
