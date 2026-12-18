/**
 * Pre-allocated particle pool and emitters.
 *
 * The pool owns a fixed array of particles, so a cast never allocates during
 * the animation loop. Cosmetic randomness is always supplied by the caller's
 * seeded generator (`mulberry32(seed ^ salt)`); the pool itself is stateless
 * about seeds.
 *
 * Colours are resolved from `profile.palette` when a particle spawns. A
 * secondary element, when present, is mixed into up to 25% of particles as an
 * accent, per the design brief.
 */
import type { VfxProfile } from '../engine/types';
import { ELEMENT_PALETTES } from '../engine/palettes';
import { clamp } from '../engine/rng';
import type { FxPoint } from './types';
import { clamp01 } from './geometry';

/** Hard cap on live particles per stage. */
export const MAX_PARTICLES = 700;

const WHITE_FALLBACK = '#ffffff';

export type ParticleShape = 'ember' | 'mote' | 'spark' | 'streak' | 'shard' | 'smoke';

/** Semantic colour slot, resolved against the profile palette. */
export type ParticleRole = 'core' | 'glow' | 'trail' | 'accent' | 'ground' | 'secondary';

export interface ParticleSpec {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Lifetime in seconds. */
  readonly life: number;
  readonly size: number;
  readonly endSize?: number;
  /** Downward acceleration in px/s²; negative values drift upward. */
  readonly gravity?: number;
  /** Exponential velocity decay per second (0 = none). */
  readonly drag?: number;
  readonly alpha?: number;
  readonly role?: ParticleRole;
  readonly shape?: ParticleShape;
  /** Length multiplier for line-shaped particles. */
  readonly streak?: number;
  readonly rot?: number;
  readonly spin?: number;
}

export interface BurstOptions {
  readonly count: number;
  readonly speedMin: number;
  readonly speedMax: number;
  readonly lifeMin: number;
  readonly lifeMax: number;
  readonly sizeMin: number;
  readonly sizeMax: number;
  readonly sizeEnd?: number;
  /** Centre direction of the cone, radians. `0` points right. */
  readonly angle?: number;
  /** Cone width in radians; `TAU` emits a full ring. */
  readonly spread?: number;
  readonly gravity?: number;
  readonly drag?: number;
  readonly alpha?: number;
  readonly role?: ParticleRole;
  readonly shape?: ParticleShape;
  readonly streak?: number;
  /** Positional scatter around the origin, px. */
  readonly jitter?: number;
  /** Fraction of particles tinted with the secondary element. */
  readonly secondaryRatio?: number;
  readonly spin?: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  endSize: number;
  gravity: number;
  drag: number;
  alpha: number;
  color: string;
  shape: ParticleShape;
  streak: number;
  rot: number;
  spin: number;
}

function makeParticle(): Particle {
  return {
    active: false,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 1,
    endSize: 0,
    gravity: 0,
    drag: 0,
    alpha: 1,
    color: '#ffffff',
    shape: 'ember',
    streak: 6,
    rot: 0,
    spin: 0,
  };
}

export class ParticlePool {
  private readonly items: Particle[];
  private readonly capacity: number;
  private cursor = 0;
  private live = 0;
  private palette: VfxProfile['palette'] | null = null;
  private secondaryColor: string | null = null;
  private intensity = 0.5;

  constructor(capacity = MAX_PARTICLES) {
    this.capacity = Math.max(1, Math.floor(capacity));
    this.items = Array.from({ length: this.capacity }, makeParticle);
  }

  get liveCount(): number {
    return this.live;
  }

  get hasSecondary(): boolean {
    return this.secondaryColor !== null;
  }

  /** Bind the palette and intensity used for subsequent spawns. */
  configure(profile: VfxProfile): void {
    this.palette = profile.palette;
    this.secondaryColor =
      profile.secondaryElement === null ? null : ELEMENT_PALETTES[profile.secondaryElement].accent;
    this.intensity = clamp(profile.intensity, 0, 1);
  }

  /** Emission multiplier so a weak spell emits a thinner stream. */
  get countScale(): number {
    return 0.55 + 0.9 * this.intensity;
  }

  /** Deactivate every particle, keeping the allocation. */
  reset(): void {
    for (const particle of this.items) particle.active = false;
    this.live = 0;
    this.cursor = 0;
  }

  spawn(spec: ParticleSpec): boolean {
    if (this.live >= this.capacity) return false;
    let index = this.cursor;
    const start = index;
    // Scan for a free slot, wrapping once.
    do {
      if (!this.items[index].active) break;
      index = (index + 1) % this.capacity;
    } while (index !== start);
    if (this.items[index].active) return false;

    const particle = this.items[index];
    this.cursor = (index + 1) % this.capacity;
    this.live += 1;

    const life = Math.max(0.03, spec.life);
    particle.active = true;
    particle.x = spec.x;
    particle.y = spec.y;
    particle.px = spec.x;
    particle.py = spec.y;
    particle.vx = spec.vx;
    particle.vy = spec.vy;
    particle.life = life;
    particle.maxLife = life;
    particle.size = Math.max(0.2, spec.size);
    particle.endSize = spec.endSize ?? 0;
    particle.gravity = spec.gravity ?? 0;
    particle.drag = spec.drag ?? 0;
    particle.alpha = clamp(spec.alpha ?? 1, 0, 1);
    particle.color = this.resolveColor(spec.role ?? 'glow');
    particle.shape = spec.shape ?? 'ember';
    particle.streak = spec.streak ?? 6;
    particle.rot = spec.rot ?? 0;
    particle.spin = spec.spin ?? 0;
    return true;
  }

  update(dt: number): void {
    if (this.live === 0 || dt <= 0) return;
    const step = Math.min(dt, 0.1);
    for (const particle of this.items) {
      if (!particle.active) continue;
      particle.life -= step;
      if (particle.life <= 0) {
        particle.active = false;
        this.live -= 1;
        continue;
      }
      particle.px = particle.x;
      particle.py = particle.y;
      particle.vy += particle.gravity * step;
      const decay = clamp(1 - particle.drag * step, 0, 1);
      particle.vx *= decay;
      particle.vy *= decay;
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.rot += particle.spin * step;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.live === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of this.items) {
      if (!particle.active) continue;
      const lifeT = particle.life / particle.maxLife;
      // Fade in over the first ~8% of life, out over the last third.
      const fadeIn = Math.min(1, (1 - lifeT) * 14);
      const fadeOut = Math.min(1, lifeT * 3);
      const alpha = particle.alpha * fadeIn * fadeOut;
      if (alpha <= 0.012) continue;
      const size = particle.endSize + (particle.size - particle.endSize) * lifeT;
      if (size <= 0.08) continue;
      ctx.globalAlpha = clamp01(alpha);
      ctx.fillStyle = particle.color;
      ctx.strokeStyle = particle.color;

      if (particle.shape === 'spark' || particle.shape === 'streak') {
        const speed = Math.hypot(particle.vx, particle.vy) || 1;
        const length = particle.streak * (2.5 + speed * 0.04);
        ctx.lineWidth = Math.max(0.6, size);
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(
          particle.x - (particle.vx / speed) * length,
          particle.y - (particle.vy / speed) * length,
        );
        ctx.stroke();
      } else if (particle.shape === 'shard') {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rot);
        ctx.fillRect(-size * 0.5, -size * 0.2, size, size * 0.4);
        ctx.restore();
      } else if (particle.shape === 'smoke') {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size * 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private resolveColor(role: ParticleRole): string {
    if (role === 'secondary' && this.secondaryColor !== null) return this.secondaryColor;
    const palette = this.palette;
    if (palette === null) return WHITE_FALLBACK;
    return palette[role === 'secondary' ? 'accent' : role];
  }
}

function randomRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/**
 * Emit a cone or full ring of particles. The requested count is scaled by the
 * profile's intensity. Returns the number actually spawned (the pool may be
 * full).
 */
export function emitBurst(
  pool: ParticlePool,
  rng: () => number,
  origin: FxPoint,
  options: BurstOptions,
): number {
  const count = Math.max(0, Math.round(options.count * pool.countScale));
  if (count === 0) return 0;
  const spread = options.spread ?? Math.PI * 2;
  const baseAngle = options.angle ?? 0;
  const secondaryRatio =
    options.secondaryRatio ?? (pool.hasSecondary ? 0.25 : 0);
  const jitter = options.jitter ?? 0;
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (rng() - 0.5) * spread;
    const speed = randomRange(rng, options.speedMin, options.speedMax);
    const role: ParticleRole =
      secondaryRatio > 0 && rng() < secondaryRatio ? 'secondary' : options.role ?? 'glow';
    const ok = pool.spawn({
      x: origin.x + (rng() * 2 - 1) * jitter,
      y: origin.y + (rng() * 2 - 1) * jitter,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: randomRange(rng, options.lifeMin, options.lifeMax),
      size: randomRange(rng, options.sizeMin, options.sizeMax),
      endSize: options.sizeEnd ?? 0,
      gravity: options.gravity ?? 0,
      drag: options.drag ?? 0,
      alpha: options.alpha ?? 1,
      role,
      shape: options.shape ?? 'ember',
      streak: options.streak ?? 6,
      rot: rng() * Math.PI * 2,
      spin: (rng() * 2 - 1) * (options.spin ?? 0),
    });
    if (ok) spawned += 1;
  }
  return spawned;
}
