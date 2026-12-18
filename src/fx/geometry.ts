/**
 * Small Canvas 2D drawing helpers shared by the archetype renderers.
 *
 * Everything draws in CSS pixels and never touches engine state. Helpers that
 * are meant to glow set `globalCompositeOperation = 'lighter'` locally and
 * always restore the context afterwards, so callers can compose freely.
 *
 * `shadowBlur` is deliberately rare: only `shadeFlash` in `archetypes.ts` uses
 * it, with a hard cap, because it is one of the most expensive canvas state
 * changes on low-end GPUs.
 */
import type { FxPoint } from './types';

export const TAU = Math.PI * 2;
export const WHITE = '#ffffff';
/** Transparent stop for gradients (black at zero alpha). */
export const CLEAR = 'rgba(0,0,0,0)';

export interface GradientStop {
  readonly at: number;
  readonly color: string;
}

/* ------------------------------------------------------------------ */
/* Scalar helpers                                                      */
/* ------------------------------------------------------------------ */

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function fract(value: number): number {
  return value - Math.floor(value);
}

export function polarPoint(cx: number, cy: number, radius: number, angle: number): FxPoint {
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
}

export function mixPoint(a: FxPoint, b: FxPoint, t: number): FxPoint {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** Quadratic Bézier sample — used by the homing projectiles and swarm. */
export function quadraticPoint(a: FxPoint, control: FxPoint, b: FxPoint, t: number): FxPoint {
  const inv = 1 - t;
  return {
    x: inv * inv * a.x + 2 * inv * t * control.x + t * t * b.x,
    y: inv * inv * a.y + 2 * inv * t * control.y + t * t * b.y,
  };
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) ** 3;
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

export function easeOutQuint(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) ** 5;
}

/** Slight overshoot; used for shields and spikes popping into place. */
export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}

/** One smooth up-and-down arc over 0..1 (never stroboscopic). */
export function pulse(t: number): number {
  return Math.sin(Math.PI * clamp01(t));
}

/* ------------------------------------------------------------------ */
/* Soft fills and additive strokes                                     */
/* ------------------------------------------------------------------ */

/** Radial fill with an additive blend; `stops` must be ordered by `at`. */
export function radialFill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  stops: readonly GradientStop[],
  alpha: number,
): void {
  if (radius <= 0.01 || alpha <= 0.005) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const stop of stops) gradient.addColorStop(stop.at, stop.color);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Glowing sphere: soft outer bloom, brighter body, white-hot pin. */
export function drawOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  core: string,
  glow: string,
  alpha: number,
): void {
  if (radius <= 0.05) return;
  radialFill(
    ctx,
    x,
    y,
    radius,
    [
      { at: 0, color: core },
      { at: 0.28, color: glow },
      { at: 0.62, color: glow },
      { at: 1, color: CLEAR },
    ],
    alpha,
  );
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.32, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = clamp01(alpha * 0.9);
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.14, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw a path several times with widening, dimming additive strokes. Layer 0
 * is the crisp line, later layers are the bloom around it.
 */
export function glowStroke(
  ctx: CanvasRenderingContext2D,
  buildPath: (target: CanvasRenderingContext2D) => void,
  color: string,
  width: number,
  alpha: number,
  layers = 3,
): void {
  if (width <= 0 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let layer = layers - 1; layer >= 0; layer--) {
    ctx.globalAlpha = clamp01(layer === 0 ? alpha : alpha * (0.26 / layer));
    ctx.lineWidth = layer === 0 ? width : width * (1 + layer * 2.4);
    ctx.strokeStyle = color;
    ctx.beginPath();
    buildPath(ctx);
    ctx.stroke();
  }
  ctx.restore();
}

/** Additive polyline with bloom. */
export function strokePolyline(
  ctx: CanvasRenderingContext2D,
  points: readonly FxPoint[],
  color: string,
  width: number,
  alpha: number,
  layers = 3,
): void {
  if (points.length < 2) return;
  glowStroke(
    ctx,
    (target) => {
      target.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) target.lineTo(points[i].x, points[i].y);
    },
    color,
    width,
    alpha,
    layers,
  );
}

/** Filled tapered ribbon along a polyline (comet tails, orbit trails). */
export function fillRibbon(
  ctx: CanvasRenderingContext2D,
  points: readonly FxPoint[],
  widthStart: number,
  widthEnd: number,
  color: string,
  alpha: number,
): void {
  const count = points.length;
  if (count < 2 || alpha <= 0.005) return;
  const left: FxPoint[] = [];
  const right: FxPoint[] = [];
  for (let i = 0; i < count; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(count - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const length = Math.hypot(tx, ty) || 1;
    const nx = -ty / length;
    const ny = tx / length;
    const width = lerp(widthStart, widthEnd, i / (count - 1));
    left.push({ x: points[i].x + nx * width, y: points[i].y + ny * width });
    right.push({ x: points[i].x - nx * width, y: points[i].y - ny * width });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < count; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = count - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Additive ellipse ring (the workhorse for shockwaves and fields). */
export function strokeRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  start: number,
  end: number,
  color: string,
  width: number,
  alpha: number,
): void {
  if (rx <= 0.05 || ry <= 0.05) return;
  glowStroke(
    ctx,
    (target) => target.ellipse(cx, cy, rx, ry, rotation, start, end),
    color,
    width,
    alpha,
    2,
  );
}

/* ------------------------------------------------------------------ */
/* Magic-circle furniture                                              */
/* ------------------------------------------------------------------ */

export interface RuneRingOptions {
  readonly ticks?: number;
  readonly tickLength?: number;
  readonly innerRatio?: number;
  /** Number of inscribed polygons (0–3). */
  readonly polygons?: number;
}

/** A rotating magic circle: rim, inner rim, ticks and inscribed polygons. */
export function drawRuneRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  color: string,
  alpha: number,
  options: RuneRingOptions = {},
): void {
  if (radius <= 1 || alpha <= 0.005) return;
  const ticks = Math.max(4, Math.round(options.ticks ?? 16));
  const tickLength = options.tickLength ?? Math.max(3, radius * 0.08);
  const innerRatio = options.innerRatio ?? 0.56;
  const polygons = Math.max(0, Math.round(options.polygons ?? 2));

  glowStroke(
    ctx,
    (target) => target.arc(cx, cy, radius, 0, TAU),
    color,
    Math.max(1, radius * 0.022),
    alpha,
    2,
  );
  glowStroke(
    ctx,
    (target) => target.arc(cx, cy, radius * innerRatio, 0, TAU),
    color,
    Math.max(0.8, radius * 0.012),
    alpha * 0.65,
    2,
  );

  // Radial ticks, batched into a single path for speed.
  glowStroke(
    ctx,
    (target) => {
      for (let i = 0; i < ticks; i++) {
        const angle = rotation + (i / ticks) * TAU;
        const inner = radius * (i % 4 === 0 ? 0.9 : 0.945);
        const outer = radius + (i % 4 === 0 ? tickLength : tickLength * 0.55);
        target.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        target.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      }
    },
    color,
    1,
    alpha * 0.85,
    2,
  );

  for (let p = 0; p < polygons; p++) {
    const sides = 3 + (p % 3);
    const polyRadius = radius * innerRatio * (0.92 - p * 0.16);
    const spin = rotation * (p % 2 === 0 ? -1.35 : 1.7) + p * 0.4;
    glowStroke(
      ctx,
      (target) => {
        for (let i = 0; i <= sides; i++) {
          const angle = spin + (i / sides) * TAU;
          const x = cx + Math.cos(angle) * polyRadius;
          const y = cy + Math.sin(angle) * polyRadius;
          if (i === 0) target.moveTo(x, y);
          else target.lineTo(x, y);
        }
      },
      color,
      1,
      alpha * 0.5,
      2,
    );
  }

  // Four diamond glyphs on the cardinal points.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    const angle = rotation + (i / 4) * TAU;
    const x = cx + Math.cos(angle) * radius * 0.78;
    const y = cy + Math.sin(angle) * radius * 0.78;
    const s = Math.max(1.5, radius * 0.035);
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Projected hex-panel dome clipped to its upper half (ward shield). */
export function drawHexDome(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  color: string,
  alpha: number,
  panelAlpha: number,
): void {
  if (rx <= 1 || ry <= 1) return;
  const size = Math.max(9, rx * 0.24);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.globalCompositeOperation = 'lighter';
  const stepX = size * 1.5;
  const stepY = size * Math.sqrt(3);
  const cols = Math.ceil(rx / stepX) + 2;
  const rows = Math.ceil(ry / stepY) + 2;

  for (let row = -rows; row <= rows; row++) {
    for (let col = -cols; col <= cols; col++) {
      const hx = col * stepX;
      const hy = row * stepY + (col % 2 === 0 ? 0 : stepY / 2);
      if (hx * hx + hy * hy > rx * rx * 1.15) continue;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * TAU;
        const x = hx + Math.cos(angle) * size * 0.82;
        const y = hy + Math.sin(angle) * size * 0.82;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if ((row + col) % 3 === 0) {
        ctx.globalAlpha = clamp01(panelAlpha);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.globalAlpha = clamp01(alpha * 0.7);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();

  // Rim + ground footprint of the dome.
  glowStroke(
    ctx,
    (target) => target.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU),
    color,
    Math.max(1.6, rx * 0.016),
    alpha * 1.45,
    2,
  );
  strokeRing(ctx, cx, cy, rx, ry * 0.2, 0, 0, TAU, color, 1.2, alpha * 0.7);
  glowStroke(
    ctx,
    (target) => {
      target.moveTo(cx - rx * 0.5, cy - ry * 0.72);
      target.quadraticCurveTo(cx, cy - ry * 1.08, cx + rx * 0.5, cy - ry * 0.72);
    },
    color,
    1,
    alpha * 0.4,
    2,
  );
}

/**
 * Ground-hugging crescent band, drawn in whatever transform the caller set.
 * Used by frost_wave for its sweeping front.
 */
export function drawCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thickness: number,
  rotation: number,
  start: number,
  end: number,
  color: string,
  alpha: number,
): void {
  if (rx <= 1 || ry <= 1 || alpha <= 0.005) return;
  const innerRx = Math.max(0.5, rx - thickness);
  const innerRy = Math.max(0.5, ry - thickness);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rotation, start, end);
  ctx.ellipse(cx, cy, innerRx, innerRy, rotation, end, start, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  glowStroke(
    ctx,
    (target) => target.ellipse(cx, cy, rx, ry, rotation, start, end),
    color,
    Math.max(1, thickness * 0.18),
    alpha * 0.9,
    2,
  );
}

/* ------------------------------------------------------------------ */
/* Ground plane                                                        */
/* ------------------------------------------------------------------ */

/** Soft elliptical contact shadow in `palette.ground`, with a feathered rim. */
export function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
): void {
  if (rx <= 1 || alpha <= 0.005) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.55, color);
  gradient.addColorStop(1, CLEAR);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Scorched, blotchy ground stain left by an impact. */
export function drawScorch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
  rng: () => number,
): void {
  if (rx <= 1 || alpha <= 0.005) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.55, color);
  gradient.addColorStop(1, CLEAR);
  ctx.globalAlpha = clamp01(alpha * 0.7);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  for (let i = 0; i < 7; i++) {
    const angle = rng() * TAU;
    const distance = rx * (0.15 + rng() * 0.6);
    const blob = rx * (0.1 + rng() * 0.18);
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * distance, Math.sin(angle) * distance, blob, blob * 0.55, angle, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Lightning, beams, columns                                           */
/* ------------------------------------------------------------------ */

/** Midpoint-jittered polyline between two points. */
export function jaggedPath(
  a: FxPoint,
  b: FxPoint,
  rng: () => number,
  segments: number,
  jitter: number,
): FxPoint[] {
  const points: FxPoint[] = [a];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const steps = Math.max(2, Math.round(segments));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const offset = (rng() * 2 - 1) * jitter * Math.sin(t * Math.PI);
    points.push({ x: a.x + dx * t + nx * offset, y: a.y + dy * t + ny * offset });
  }
  points.push(b);
  return points;
}

export interface BoltStyle {
  readonly segments: number;
  readonly jitter: number;
  readonly color: string;
  readonly coreColor: string;
  readonly width: number;
  readonly alpha: number;
  readonly branches?: number;
}

/** Crackling bolt with a white core and optional side forks. */
export function drawBolt(
  ctx: CanvasRenderingContext2D,
  a: FxPoint,
  b: FxPoint,
  rng: () => number,
  style: BoltStyle,
): FxPoint[] {
  const path = jaggedPath(a, b, rng, style.segments, style.jitter);
  strokePolyline(ctx, path, style.color, style.width * 2.4, style.alpha * 0.55, 2);
  strokePolyline(ctx, path, style.color, style.width, style.alpha, 2);
  strokePolyline(ctx, path, style.coreColor, Math.max(0.7, style.width * 0.45), style.alpha * 0.95, 1);

  const branches = Math.max(0, Math.round(style.branches ?? 0));
  for (let i = 0; i < branches; i++) {
    const anchor = path[1 + Math.floor(rng() * Math.max(1, path.length - 3))];
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.9);
    const reach = Math.hypot(b.x - a.x, b.y - a.y) * (0.12 + rng() * 0.22);
    const tip: FxPoint = {
      x: anchor.x + Math.cos(angle) * reach,
      y: anchor.y + Math.sin(angle) * reach,
    };
    const fork = jaggedPath(anchor, tip, rng, 3, style.jitter * 0.5);
    strokePolyline(ctx, fork, style.color, style.width * 0.7, style.alpha * 0.55, 2);
  }
  return path;
}

/** Vertical light column with a soft additive falloff on both sides. */
export function drawColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
  halfWidth: number,
  core: string,
  glow: string,
  alpha: number,
): void {
  const height = bottom - top;
  if (height <= 0.5 || halfWidth <= 0.5 || alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const outer = ctx.createLinearGradient(x - halfWidth * 2.4, 0, x + halfWidth * 2.4, 0);
  outer.addColorStop(0, CLEAR);
  outer.addColorStop(0.5, glow);
  outer.addColorStop(1, CLEAR);
  ctx.globalAlpha = clamp01(alpha * 0.6);
  ctx.fillStyle = outer;
  ctx.fillRect(x - halfWidth * 2.4, top, halfWidth * 4.8, height);

  const inner = ctx.createLinearGradient(x - halfWidth * 0.55, 0, x + halfWidth * 0.55, 0);
  inner.addColorStop(0, CLEAR);
  inner.addColorStop(0.35, core);
  inner.addColorStop(0.5, WHITE);
  inner.addColorStop(0.65, core);
  inner.addColorStop(1, CLEAR);
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = inner;
  ctx.fillRect(x - halfWidth * 0.55, top, halfWidth * 1.1, height);
  ctx.restore();
}

/** Gear silhouette (temporal_field). */
export function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  teeth: number,
  rotation: number,
  color: string,
  width: number,
  alpha: number,
): void {
  if (outerRadius <= 1 || alpha <= 0.005) return;
  const count = Math.max(6, Math.round(teeth)) * 4;
  glowStroke(
    ctx,
    (target) => {
      for (let i = 0; i <= count; i++) {
        const angle = rotation + (i / count) * TAU;
        const phase = i % 4;
        const radius = phase === 0 || phase === 1 ? outerRadius : innerRadius;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        if (i === 0) target.moveTo(x, y);
        else target.lineTo(x, y);
      }
    },
    color,
    width,
    alpha,
    2,
  );
  glowStroke(
    ctx,
    (target) => target.arc(cx, cy, innerRadius * 0.42, 0, TAU),
    color,
    width * 0.7,
    alpha * 0.7,
    1,
  );
  glowStroke(
    ctx,
    (target) => target.arc(cx, cy, outerRadius * 1.12, 0, TAU),
    color,
    width * 0.5,
    alpha * 0.35,
    1,
  );
}

/** Clock hand with an arrow head. */
export function drawClockHand(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  length: number,
  color: string,
  width: number,
  alpha: number,
): void {
  const tipX = cx + Math.cos(angle) * length;
  const tipY = cy + Math.sin(angle) * length;
  glowStroke(
    ctx,
    (target) => {
      target.moveTo(cx - Math.cos(angle) * length * 0.18, cy - Math.sin(angle) * length * 0.18);
      target.lineTo(tipX, tipY);
    },
    color,
    width,
    alpha,
    2,
  );
  const head = Math.max(3, length * 0.12);
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(angle) * head, tipY + Math.sin(angle) * head);
  ctx.lineTo(tipX + perpX * head * 0.45, tipY + perpY * head * 0.45);
  ctx.lineTo(tipX - perpX * head * 0.45, tipY - perpY * head * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Curved radial wedge used by rupture_burst and sigil impacts. */
export function drawWedge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  innerRadius: number,
  outerRadius: number,
  spread: number,
  color: string,
  alpha: number,
): void {
  if (outerRadius <= innerRadius || alpha <= 0.005) return;
  const start = angle - spread / 2;
  const end = angle + spread / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(start) * innerRadius, cy + Math.sin(start) * innerRadius);
  ctx.lineTo(cx + Math.cos(start) * outerRadius, cy + Math.sin(start) * outerRadius);
  ctx.arc(cx, cy, outerRadius, start, end);
  ctx.lineTo(cx + Math.cos(end) * innerRadius, cy + Math.sin(end) * innerRadius);
  ctx.arc(cx, cy, innerRadius, end, start, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
