import { useCallback, useEffect, useId, useRef, useState } from 'react';

interface MagicCircleProps {
  onCast: () => void;
  disabled: boolean;
  reducedMotion: boolean;
  hasRunes: boolean;
  castKey: number;
}

const BINS = 48;
const COMPLETE_AT = 0.8;

interface Point {
  x: number;
  y: number;
}

/**
 * Draw-to-cast. The gesture is *performative only* — it never changes the
 * spell maths, so the same runes always produce the same result whether the
 * player draws the circle or presses the accessible cast button.
 */
export function MagicCircle({
  onCast,
  disabled,
  reducedMotion,
  hasRunes,
  castKey,
}: MagicCircleProps): React.ReactElement {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<Point[]>([]);
  const binsRef = useRef<Set<number>>(new Set());
  const drawingRef = useRef(false);
  const completedRef = useRef(false);
  const [coverage, setCoverage] = useState(0);
  const [hint, setHint] = useState<'idle' | 'drawing' | 'incomplete'>('idle');

  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, []);

  useEffect(() => {
    resize();
    const observer = new ResizeObserver(() => resize());
    const canvas = canvasRef.current;
    if (canvas) observer.observe(canvas);
    return () => observer.disconnect();
  }, [resize]);

  const paintTrace = useCallback(
    (fade = 1) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const points = pointsRef.current;
      if (points.length < 2) return;

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';

      const draw = (width: number, color: string, blur: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.shadowColor = color;
        ctx.shadowBlur = reducedMotion ? 0 : blur;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();
      };

      draw(12, 'rgba(255, 190, 90, 0.16)', 26);
      draw(5, 'rgba(255, 225, 150, 0.55)', 14);
      draw(1.8, 'rgba(255, 252, 235, 0.95)', 6);
      ctx.restore();
    },
    [reducedMotion],
  );

  const clearTrace = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    pointsRef.current = [];
    binsRef.current = new Set();
    setCoverage(0);
  }, []);

  /* visually "pulse" the circle after each cast */
  useEffect(() => {
    if (castKey === 0) return;
    clearTrace();
    setHint('idle');
  }, [castKey, clearTrace]);

  const registerPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      const radius = Math.hypot(dx, dy);
      const outer = Math.min(rect.width, rect.height) / 2;

      // Only record strokes inside the ring band, so scribbling in the
      // middle does not count as drawing the circle.
      if (radius < outer * 0.42 || radius > outer * 0.96) return;

      pointsRef.current.push({ x, y });
      if (pointsRef.current.length > 900) pointsRef.current.shift();

      const angle = Math.atan2(dy, dx);
      const bin = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * BINS) % BINS;
      binsRef.current.add(bin);
      const nextCoverage = binsRef.current.size / BINS;
      setCoverage(nextCoverage);
      paintTrace();

      // Fire the moment the ring closes — waiting for pointerup feels dead.
      if (nextCoverage >= COMPLETE_AT && !completedRef.current) {
        completedRef.current = true;
        drawingRef.current = false;
        setHint('idle');
        onCast();
      }
    },
    [paintTrace, onCast],
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drawingRef.current = true;
      completedRef.current = false;
      setHint('drawing');
      pointsRef.current = [];
      binsRef.current = new Set();
      registerPoint(event.clientX, event.clientY);
    },
    [disabled, registerPoint],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current || disabled) return;
      registerPoint(event.clientX, event.clientY);
    },
    [disabled, registerPoint],
  );

  const finishStroke = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* pointer may already be released */
      }

      // Already cast mid-stroke; the castKey effect clears the trace.
      if (completedRef.current) {
        completedRef.current = false;
        return;
      }
      if (!drawingRef.current) return;
      drawingRef.current = false;

      if (binsRef.current.size / BINS >= COMPLETE_AT) {
        setHint('idle');
        onCast();
      } else {
        setHint('incomplete');
        window.setTimeout(() => {
          clearTrace();
          setHint('idle');
        }, 520);
      }
    },
    [onCast, clearTrace],
  );

  const complete = coverage >= COMPLETE_AT;
  const hintText = !hasRunes
    ? 'ลากรูนลงช่องก่อน แล้วจึงวาดวงเวท'
    : hint === 'incomplete'
      ? 'วงเวทยังไม่ครบรอบ — วาดให้รอบวงอีกครั้ง'
      : hint === 'drawing'
        ? `วาดต่อ… ${Math.round(coverage * 100)}%`
        : 'กดค้างแล้วลากเป็นวงรอบวงเวทเพื่อร่าย';

  return (
    <div className={`magic-circle ${complete ? 'is-complete' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <svg className="magic-circle__backdrop" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <radialGradient id={`core-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe9a8" stopOpacity="0.30" />
            <stop offset="55%" stopColor="#c98bff" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#3b1f66" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`rim-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffe6a6" />
            <stop offset="45%" stopColor="#b98bff" />
            <stop offset="100%" stopColor="#ffe6a6" />
          </linearGradient>
        </defs>
        <circle cx="120" cy="120" r="112" fill={`url(#core-${uid})`} />
        <g className="magic-circle__spin-slow" style={{ transformOrigin: '120px 120px' }}>
          <circle cx="120" cy="120" r="104" fill="none" stroke={`url(#rim-${uid})`} strokeWidth="1.1" opacity="0.55" />
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i / 24) * Math.PI * 2;
            const x1 = 120 + Math.cos(angle) * 104;
            const y1 = 120 + Math.sin(angle) * 104;
            const x2 = 120 + Math.cos(angle) * 96;
            const y2 = 120 + Math.sin(angle) * 96;
            return (
              <line
                key={`tick-${i}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#ffe6a6"
                strokeWidth={i % 6 === 0 ? 2 : 0.9}
                opacity={i % 6 === 0 ? 0.8 : 0.4}
              />
            );
          })}
        </g>
        <g className="magic-circle__spin-fast" style={{ transformOrigin: '120px 120px' }}>
          <circle
            cx="120"
            cy="120"
            r="84"
            fill="none"
            stroke="#c9a4ff"
            strokeWidth="1.4"
            strokeDasharray="3 14"
            opacity="0.65"
          />
        </g>
        <circle cx="120" cy="120" r="62" fill="none" stroke="#8b6bd6" strokeWidth="0.9" opacity="0.5" />
        <path
          d="M120 58 L182 120 L120 182 L58 120 Z"
          fill="none"
          stroke="#ffd98a"
          strokeWidth="1.2"
          opacity="0.5"
        />
        <path
          d="M76 76 L164 76 L164 164 L76 164 Z"
          fill="none"
          stroke="#ffd98a"
          strokeWidth="1.2"
          opacity="0.34"
        />
        <circle cx="120" cy="58" r="2.6" fill="#ffe6a6" opacity="0.7" />
        <circle cx="182" cy="120" r="2.6" fill="#ffe6a6" opacity="0.7" />
        <circle cx="120" cy="182" r="2.6" fill="#ffe6a6" opacity="0.7" />
        <circle cx="58" cy="120" r="2.6" fill="#ffe6a6" opacity="0.7" />
        <circle cx="120" cy="120" r="18" fill="none" stroke="#ffe6a6" strokeWidth="1.6" opacity="0.8" />
        <circle cx="120" cy="120" r="4" fill="#fff6da" opacity="0.9" />
      </svg>

      <canvas
        ref={canvasRef}
        className="magic-circle__trace"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={finishStroke}
        aria-hidden="true"
      />

      <div className="magic-circle__progress" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.round(coverage * 100))}%` }} />
      </div>

      <p className="magic-circle__hint" aria-live="polite">
        {hintText}
      </p>

      <button
        type="button"
        className="btn btn--ghost btn--small magic-circle__fast-cast"
        onClick={onCast}
        disabled={disabled || !hasRunes}
      >
        ร่ายทันที <span className="kbd">Enter</span>
      </button>
    </div>
  );
}
