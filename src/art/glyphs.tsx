import { useId } from 'react';
import type { ReactElement } from 'react';

/**
 * Hand-inked rune glyphs for Spellsmith Workshop.
 *
 * Every mark below is original geometry drawn for this project — no icon font,
 * no emoji, no unicode art. Each glyph is composed of a primary silhouette,
 * one or two supporting strokes and (at full detail) a few filigree accents,
 * so it still reads at 40 px on a rune card and rewards a closer look at 96 px
 * in the detail panel.
 */

export interface RuneGlyphProps {
  /** One of GLYPH_KEYS. Unknown keys must render a graceful fallback, never throw. */
  glyph: string;
  /** Rendered pixel size (square). Default 48. */
  size?: number;
  className?: string;
  /** Main ink colour. Default 'currentColor'. */
  color?: string;
  /** Secondary/highlight colour used for glow strokes. Default '#ffe9b0'. */
  accent?: string;
  /** 0..1 extra decoration (fine filigree, sparkles). Default 1. */
  detail?: number;
}

/** Canonical order of the forge's rune marks. */
export const GLYPH_KEYS = [
  'flame',
  'drop',
  'frost',
  'bolt',
  'gust',
  'mountain',
  'orb',
  'beam',
  'wave',
  'ward',
  'ring',
  'spire',
  'burst',
  'chain',
  'orbit',
  'pierce',
  'seek',
  'pulse',
  'amplify',
  'expand',
  'swift',
  'linger',
  'split',
  'anchor',
  'gravity',
  'chronos',
  'mirror',
  'void',
  'echo',
  'transmute',
] as const;

type GlyphKey = (typeof GLYPH_KEYS)[number];

interface RenderProps {
  color: string;
  accent: string;
  detail: number;
  uid: string;
}

type GlyphFn = (props: RenderProps) => ReactElement;

/** Primary silhouette ink. */
const MAIN = 2.2;
/** Secondary / highlight ink. */
const FINE = 1.2;
/** Filigree hairline. */
const HAIR = 0.9;

/**
 * Common ink attributes. `vector-effect` is not inherited in SVG, so it has to
 * live on each stroked element; spreading this keeps every line a non-scaling
 * stroke, which keeps the glyph crisp from 40 px to 96 px.
 */
function ink(stroke: string, width: number = MAIN) {
  return {
    fill: 'none',
    stroke,
    strokeWidth: width,
    vectorEffect: 'non-scaling-stroke' as const,
  };
}

/** A four-point star, drawn as a concave quadratic diamond. */
function sparkle(cx: number, cy: number, r: number, fill: string, opacity = 0.9): ReactElement {
  return (
    <path
      d={`M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`}
      fill={fill}
      opacity={opacity}
      stroke="none"
    />
  );
}

/** A tiny solid mote of light. */
function mote(cx: number, cy: number, r: number, fill: string, opacity = 0.85): ReactElement {
  return <circle cx={cx} cy={cy} r={r} fill={fill} opacity={opacity} stroke="none" />;
}

/** Builds a star polygon path with alternating outer/inner radii. */
function starPath(
  cx: number,
  cy: number,
  spikes: number,
  outer: number,
  inner: number,
  rotation = -Math.PI / 2,
): string {
  const points: string[] = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / spikes;
    points.push(
      `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return `M${points.join('L')}Z`;
}

/* ------------------------------------------------------------------ */
/* Elements: fire, water, ice, lightning, wind, earth                  */
/* ------------------------------------------------------------------ */

const flame: GlyphFn = ({ color, accent, detail, uid }) => {
  const body =
    'M35 6C37 13 40 18 44 23C48 28 49 35 47 41C45 48 38 54 30 54C22 54 16 48 17 40C18 33 22 28 26 23C27 30 29 33 31 34C30 26 31 14 35 6Z';
  return (
    <>
      <defs>
        <radialGradient id={`${uid}-ember`} cx="50%" cy="72%" r="55%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
          <stop offset="55%" stopColor={accent} stopOpacity="0.1" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={body} fill={`url(#${uid}-ember)`} stroke="none" />
      <path d={body} {...ink(color)} fill={color} fillOpacity={0.04} />
      <path d="M17 40C14 34 15 26 19 21C19 27 22 31 25 34" {...ink(accent, 1.35)} opacity={0.8} />
      <path
        d="M32 19C35 25 38 30 38 36C38 42 35 46 31 46C27 46 24 42 24 37C24 33 26 30 28 27C28 32 30 34 31 34C30 28 30 23 32 19Z"
        {...ink(accent, 1.5)}
        opacity={0.95}
      />
      <path d="M31 35V41" {...ink(accent, 1.05)} opacity={0.75} />
      {detail >= 0.5 && (
        <>
          {mote(24, 45, 1.3, accent, 0.75)}
          {mote(40, 43, 1.1, accent, 0.6)}
        </>
      )}
      {detail >= 0.85 && (
        <>
          {sparkle(46, 17, 2.4, accent, 0.85)}
          {sparkle(18, 16, 1.7, accent, 0.7)}
          {sparkle(50, 33, 1.4, accent, 0.6)}
        </>
      )}
    </>
  );
};

const drop: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M32 8C32 8 46 26 46 36C46 45 40 52 32 52C24 52 18 45 18 36C18 26 32 8 32 8Z"
      {...ink(color)}
      fill={color}
      fillOpacity={0.07}
    />
    <path d="M24 37C24 43 27 47 32 47" {...ink(accent, 1.55)} opacity={0.9} />
    <path d="M33 29C36 33 37 36 36 40" {...ink(accent, HAIR)} opacity={0.5} />
    <path d="M18 55C24 58 40 58 46 55" {...ink(accent, 1.15)} opacity={0.55} />
    <path d="M25 56.5C29 58 35 58 39 56.5" {...ink(accent, HAIR)} opacity={0.4} />
    {detail >= 0.5 && (
      <>
        {mote(27, 43, 1.2, accent, 0.7)}
        {mote(36, 38, 1.6, accent, 0.55)}
        {mote(30, 33, 0.9, accent, 0.6)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(47, 14, 2.2, accent, 0.8)}
        {sparkle(15, 46, 1.5, accent, 0.6)}
      </>
    )}
  </>
);

const frost: GlyphFn = ({ color, accent, detail }) => {
  const spokes = [0, 60, 120, 180, 240, 300];
  return (
    <>
      {spokes.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>
          <line x1="32" y1="11" x2="32" y2="32" {...ink(color)} />
          <path d="M32 18L27 13.5M32 18L37 13.5" {...ink(color, 1.7)} />
          {detail >= 0.55 && (
            <path d="M32 24.5L28.5 21M32 24.5L35.5 21" {...ink(accent, 1.05)} opacity={0.75} />
          )}
        </g>
      ))}
      <polygon
        points="36.2,32 34.1,35.64 29.9,35.64 27.8,32 29.9,28.36 34.1,28.36"
        {...ink(accent, 1.25)}
        opacity={0.9}
      />
      {mote(32, 32, 1.5, accent, 0.9)}
      {detail >= 0.85 && (
        <>
          {sparkle(51, 11, 2.1, accent, 0.8)}
          {sparkle(12, 51, 1.6, accent, 0.65)}
        </>
      )}
    </>
  );
};

const bolt: GlyphFn = ({ color, accent, detail }) => {
  const shape = 'M37 6L18 34H29L25 58L47 27H35L40 6Z';
  return (
    <>
      <path d={shape} {...ink(accent, 5.4)} opacity={0.13} />
      <path d={shape} {...ink(color)} fill={color} fillOpacity={0.1} />
      <path d="M33 16L26.5 30H32L30 45" {...ink(accent, 1.5)} opacity={0.95} />
      {detail >= 0.5 && (
        <>
          <path d="M18 34C14.5 30 14.5 26 17 23" {...ink(accent, 1.05)} opacity={0.6} />
          <path d="M47 27C50.5 31 50.5 35 48 38" {...ink(accent, 1.05)} opacity={0.6} />
        </>
      )}
      {detail >= 0.85 && (
        <>
          {sparkle(50, 12, 2.2, accent, 0.85)}
          {sparkle(15, 47, 1.6, accent, 0.6)}
        </>
      )}
    </>
  );
};

const gust: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M8 33H44C52 33 55 40 51 45C47 50 40 48.5 39.5 43.5" {...ink(accent, 4.8)} opacity={0.1} />
    <path d="M10 22H33C39 22 42 17.5 40 13.5C38 9.5 32 10.5 31 15.5" {...ink(color)} />
    <path d="M8 33H44C52 33 55 40 51 45C47 50 40 48.5 39.5 43.5" {...ink(color)} />
    <path d="M14 45H29C34 45 36 49.5 33.5 52.5" {...ink(color)} />
    {detail >= 0.5 && (
      <>
        <path d="M11 27.5H19" {...ink(accent, 1.05)} opacity={0.6} />
        <path d="M16 39H23" {...ink(accent, 1.05)} opacity={0.5} />
        {mote(43, 37, 1.1, accent, 0.55)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(48, 12, 2.2, accent, 0.8)}
        {sparkle(12, 50, 1.6, accent, 0.6)}
      </>
    )}
  </>
);

const mountain: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M7 51L23 17L33 35L40 24L57 51Z"
      {...ink(color)}
      fill={color}
      fillOpacity={0.06}
    />
    <path d="M18.5 26L23 17L27.5 26L24.8 23.6L23 26L21.2 23.6Z" fill={accent} opacity={0.55} stroke="none" />
    <path d="M23 17L29.5 30L26 33" {...ink(accent, FINE)} opacity={0.7} />
    <path d="M40 24L35.5 32L38 35" {...ink(color, 1.2)} opacity={0.7} />
    <path d="M10 54H54" {...ink(color, 1.6)} />
    {detail >= 0.5 && (
      <>
        <path d="M13 54V57M20 54V56.5M44 54V56.5M51 54V57" {...ink(accent, 1.05)} opacity={0.55} />
        {mote(33, 41, 1.2, accent, 0.5)}
      </>
    )}
    {detail >= 0.85 && sparkle(49, 16, 2.2, accent, 0.8)}
  </>
);

/* ------------------------------------------------------------------ */
/* Arcana: orb, beam, wave, ward, ring, spire                          */
/* ------------------------------------------------------------------ */

const orb: GlyphFn = ({ color, accent, detail, uid }) => (
  <>
    <defs>
      <radialGradient id={`${uid}-sphere`} cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor={accent} stopOpacity="0.55" />
        <stop offset="50%" stopColor={accent} stopOpacity="0.1" />
        <stop offset="100%" stopColor={accent} stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="21" fill={`url(#${uid}-sphere)`} stroke="none" />
    <circle cx="32" cy="32" r="21" {...ink(color)} />
    <path d="M45 22C48.5 28 48.5 37 44 43" {...ink(color, 1.3)} opacity={0.4} />
    <circle
      cx="32"
      cy="32"
      r="8.5"
      fill={accent}
      fillOpacity={0.24}
      stroke={color}
      strokeWidth={1.9}
      vectorEffect="non-scaling-stroke"
    />
    {mote(32, 32, 2.2, accent, 1)}
    <path d="M15 40C19 47 27 51 35 49.5" {...ink(accent, 1.35)} opacity={0.65} />
    <path d="M18 20.5C21.5 16.5 26.5 13.5 31 12.5" {...ink(accent, HAIR)} opacity={0.5} />
    {detail >= 0.5 && (
      <circle cx="32" cy="32" r="14.5" {...ink(accent, 0.9)} opacity={0.28} strokeDasharray="2 4" />
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(47, 15, 2.3, accent, 0.85)}
        {sparkle(14, 45, 1.6, accent, 0.6)}
      </>
    )}
  </>
);

const beam: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M13 49L43 7L57 27Z"
      fill={accent}
      fillOpacity={0.16}
      stroke={color}
      strokeWidth={1.2}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
    <path d="M43 7A52 52 0 0 1 57 27" {...ink(accent, 2)} opacity={0.85} />
    <path d="M13 49L50 17" {...ink(accent, 2.4)} opacity={0.9} />
    <path d="M23.5 34.4A18 18 0 0 1 29.1 41" {...ink(accent, 1.1)} opacity={0.55} />
    <path d="M30.4 24.6A30 30 0 0 1 39.8 35.6" {...ink(accent, 1.1)} opacity={0.45} />
    <circle
      cx="13"
      cy="49"
      r="4.2"
      fill={accent}
      fillOpacity={0.14}
      stroke={color}
      strokeWidth={1.8}
      vectorEffect="non-scaling-stroke"
    />
    <path d="M50 12L55 17L50 22L45 17Z" fill={accent} fillOpacity={0.4} stroke={accent} strokeWidth={1} vectorEffect="non-scaling-stroke" />
    {sparkle(50, 17, 2, accent, 0.95)}
    {mote(13, 49, 1.5, accent, 0.9)}
    {detail >= 0.5 && (
      <>
        {mote(31, 34, 1.2, accent, 0.55)}
        {mote(40, 24, 1.1, accent, 0.5)}
      </>
    )}
    {detail >= 0.85 && sparkle(45, 40, 1.7, accent, 0.6)}
  </>
);

const wave: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M7 44C12 32 20 26 28 27C37 28 40 36 35 40C30 44 25 39 27 35"
      {...ink(color, 2.35)}
    />
    <path d="M9 52C17 46 25 45 33 48C41 51 48 50 56 45" {...ink(color)} />
    <path d="M11 41C16 34 22 31 28 32" {...ink(accent, FINE)} opacity={0.6} />
    <path d="M16 57C22 54 28 54 34 56" {...ink(accent, 1.1)} opacity={0.55} />
    {detail >= 0.5 && (
      <>
        {mote(36, 24, 1.4, accent, 0.75)}
        {mote(40, 27, 1, accent, 0.6)}
      </>
    )}
    {detail >= 0.85 && sparkle(50, 17, 2.2, accent, 0.8)}
  </>
);

const ward: GlyphFn = ({ color, accent, detail }) => {
  const body = 'M32 7L53 14V31C53 44 44 52 32 57C20 52 11 44 11 31V14Z';
  return (
    <>
      <path d={body} {...ink(color)} fill={color} fillOpacity={0.07} />
      <path
        d="M32 13L47 18V31C47 40 41 47 32 51C23 47 17 40 17 31V18Z"
        {...ink(accent, 1.2)}
        opacity={0.7}
      />
      <path d="M32 21V43" {...ink(color, 1.8)} />
      <path d="M25 27H39" {...ink(color, 1.8)} />
      <path d="M32 28L35.5 32L32 36L28.5 32Z" fill={accent} opacity={0.9} stroke="none" />
      {detail >= 0.5 && (
        <>
          {mote(19.5, 17, 1.1, accent, 0.7)}
          {mote(32, 14, 1.1, accent, 0.7)}
          {mote(44.5, 17, 1.1, accent, 0.7)}
        </>
      )}
      {detail >= 0.85 && sparkle(48, 43, 2, accent, 0.75)}
    </>
  );
};

const ring: GlyphFn = ({ color, accent, detail }) => {
  const cardinal = [0, 90, 180, 270];
  const diagonal = [45, 135, 225, 315];
  return (
    <>
      <circle cx="32" cy="32" r="22" {...ink(color, 2.35)} />
      <circle cx="32" cy="32" r="18" {...ink(accent, 1.15)} opacity={0.65} strokeDasharray="2 4" />
      <circle cx="32" cy="32" r="12.5" {...ink(color, 1.4)} />
      {cardinal.map((angle) => (
        <line
          key={angle}
          x1="32"
          y1="10.4"
          x2="32"
          y2="14"
          transform={`rotate(${angle} 32 32)`}
          {...ink(accent, 1.4)}
          opacity={0.85}
        />
      ))}
      {detail >= 0.5 &&
        diagonal.map((angle) => (
          <line
            key={angle}
            x1="32"
            y1="10.4"
            x2="32"
            y2="13.6"
            transform={`rotate(${angle} 32 32)`}
            {...ink(accent, 1.15)}
            opacity={0.55}
          />
        ))}
      {mote(32, 32, 2.1, accent, 0.95)}
      {detail >= 0.85 &&
        diagonal.map((angle) => {
          const rad = (angle * Math.PI) / 180;
          return (
            <circle
              key={`mote-${angle}`}
              cx={32 + 15.2 * Math.cos(rad)}
              cy={32 + 15.2 * Math.sin(rad)}
              r={1.2}
              fill={accent}
              opacity={0.65}
              stroke="none"
            />
          );
        })}
    </>
  );
};

const spire: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M32 6L38 50H26Z" {...ink(color)} fill={color} fillOpacity={0.09} />
    <path d="M17 20L25 50H11Z" {...ink(color)} fill={color} fillOpacity={0.06} />
    <path d="M47 20L53 50H39Z" {...ink(color)} fill={color} fillOpacity={0.06} />
    <path d="M32 15V44" {...ink(accent, 1.15)} opacity={0.7} />
    <line x1="9" y1="53" x2="55" y2="53" {...ink(color, 1.7)} />
    {detail >= 0.5 && (
      <>
        <path d="M20 30L23 46" {...ink(accent, HAIR)} opacity={0.5} />
        <path d="M44 30L41 46" {...ink(accent, HAIR)} opacity={0.5} />
        {mote(32, 49, 1.2, accent, 0.6)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(12, 22, 2, accent, 0.75)}
        {sparkle(52, 22, 2, accent, 0.75)}
      </>
    )}
  </>
);

/* ------------------------------------------------------------------ */
/* Dynamism: burst, chain, orbit, pierce, seek, pulse                  */
/* ------------------------------------------------------------------ */

const burst: GlyphFn = ({ color, accent, detail }) => {
  const outerStar = starPath(32, 32, 8, 24, 9.5);
  const innerStar = starPath(32, 32, 8, 18.5, 7, -Math.PI / 2 + Math.PI / 8);
  const specks = [
    [44.5, 32, 1.2],
    [32, 44.5, 1.2],
    [19.5, 32, 1.2],
    [32, 19.5, 1.2],
  ];
  return (
    <>
      <path d={outerStar} {...ink(color)} fill={color} fillOpacity={0.08} />
      {detail >= 0.55 && <path d={innerStar} {...ink(accent, 1)} opacity={0.5} />}
      <circle
        cx="32"
        cy="32"
        r="6.5"
        fill={accent}
        fillOpacity={0.28}
        stroke={color}
        strokeWidth={1.6}
        vectorEffect="non-scaling-stroke"
      />
      {mote(32, 32, 2.2, accent)}
      {detail >= 0.85 &&
        specks.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={accent} opacity={0.7} stroke="none" />)}
    </>
  );
};

const chain: GlyphFn = ({ color, accent, detail }) => (
  <>
    <ellipse cx="21" cy="24" rx="11.5" ry="7.5" transform="rotate(38 21 24)" {...ink(color)} />
    <ellipse cx="43" cy="40" rx="11.5" ry="7.5" transform="rotate(38 43 40)" {...ink(color)} />
    <ellipse
      cx="32"
      cy="32"
      rx="11.5"
      ry="7.5"
      transform="rotate(-52 32 32)"
      {...ink(accent, 1.7)}
      opacity={0.9}
    />
    {detail >= 0.5 && (
      <>
        {mote(25.6, 28.1, 1.3, accent, 0.8)}
        {mote(38.4, 35.9, 1.3, accent, 0.8)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(51, 14, 2, accent, 0.75)}
        {sparkle(13, 50, 2, accent, 0.75)}
      </>
    )}
  </>
);

const orbit: GlyphFn = ({ color, accent, detail }) => (
  <>
    <g transform="rotate(-24 32 32)">
      <ellipse cx="32" cy="32" rx="24" ry="8.6" {...ink(color, 1.45)} />
    </g>
    <g transform="rotate(34 32 32)">
      <ellipse cx="32" cy="32" rx="24" ry="8.6" {...ink(accent, 1.15)} opacity={0.65} />
      {detail >= 0.55 && <circle cx="15" cy="38" r="2" fill={accent} opacity={0.7} stroke="none" />}
    </g>
    <circle cx="49" cy="26" r="2.6" fill={accent} opacity={0.9} stroke="none" />
    <circle
      cx="32"
      cy="32"
      r="6.4"
      fill={accent}
      fillOpacity={0.3}
      stroke={color}
      strokeWidth={1.8}
      vectorEffect="non-scaling-stroke"
    />
    {mote(32, 32, 1.9, accent)}
    {detail >= 0.85 && (
      <>
        {sparkle(52, 18, 2, accent, 0.75)}
        {sparkle(12, 44, 1.6, accent, 0.6)}
      </>
    )}
  </>
);

const pierce: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M45 42.9A17 17 0 1 1 45 21.1" {...ink(color)} />
    <path d="M41.9 40.3A13 13 0 1 1 41.9 23.7" {...ink(accent, 1.1)} opacity={0.6} />
    <path d="M9 32H55" {...ink(color, 2.3)} />
    <path
      d="M45 25L56 32L45 39Z"
      {...ink(color, 2.1)}
      fill={color}
      fillOpacity={0.12}
    />
    <path d="M9 32L16.5 25.5M9 32L16.5 38.5" {...ink(color, 1.6)} />
    <path d="M17.5 32L23 26.6M17.5 32L23 37.4" {...ink(accent, 1.1)} opacity={0.6} />
    {detail >= 0.5 && (
      <>
        <path d="M42 18L46 14" {...ink(accent, 1.05)} opacity={0.5} />
        <path d="M42 46L46 50" {...ink(accent, 1.05)} opacity={0.5} />
      </>
    )}
    {detail >= 0.85 && sparkle(49, 48, 2.2, accent, 0.8)}
  </>
);

const seek: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M12 26C19 16 45 16 52 26C45 36 19 36 12 26Z"
      {...ink(color)}
      fill={color}
      fillOpacity={0.06}
    />
    <circle
      cx="32"
      cy="26"
      r="6"
      fill={accent}
      fillOpacity={0.25}
      stroke={accent}
      strokeWidth={1.5}
      vectorEffect="non-scaling-stroke"
    />
    <circle cx="32" cy="26" r="2.3" fill={color} stroke="none" />
    <path d="M13 44C20 54.5 40 55.5 49 46" {...ink(accent, 4.4)} opacity={0.1} />
    <path d="M13 44C20 54.5 40 55.5 49 46" {...ink(color, 1.8)} />
    <path d="M49 46L42 45.5M49 46L45 51.5" {...ink(color, 1.6)} />
    {detail >= 0.5 && (
      <>
        <path d="M18 10L20 13" {...ink(accent, 1.05)} opacity={0.55} />
        <path d="M32 7V10" {...ink(accent, 1.05)} opacity={0.55} />
        <path d="M46 10L44 13" {...ink(accent, 1.05)} opacity={0.55} />
        {mote(13, 44, 1.5, accent, 0.8)}
      </>
    )}
    {detail >= 0.85 && sparkle(52, 14, 2, accent, 0.75)}
  </>
);

const pulse: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M7 34H18L24 18L30 46L36 28H40" {...ink(accent, 5)} opacity={0.12} />
    <path d="M7 34H18L24 18L30 46L36 28H40" {...ink(color, 2.4)} />
    <circle cx="47" cy="32" r="6.2" {...ink(color, 1.9)} />
    <circle cx="47" cy="32" r="2.2" fill={accent} stroke="none" />
    {detail >= 0.55 && (
      <circle cx="47" cy="32" r="9.2" {...ink(accent, 1)} opacity={0.45} strokeDasharray="2 3" />
    )}
    {detail >= 0.85 && sparkle(15, 18, 2.2, accent, 0.75)}
  </>
);

/* ------------------------------------------------------------------ */
/* Technique: amplify, expand, swift, linger, split, anchor            */
/* ------------------------------------------------------------------ */

const amplify: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M13 31L32 11L51 31" {...ink(color, 2.5)} />
    <path d="M19 39L32 25L45 39" {...ink(color, 2.1)} />
    <path d="M25 46L32 38.5L39 46" {...ink(accent, 1.55)} opacity={0.9} />
    {mote(32, 52, 2.1, accent, 0.9)}
    {detail >= 0.5 && <path d="M32 52V56" {...ink(accent, 1.1)} opacity={0.6} />}
    {detail >= 0.85 && (
      <>
        {sparkle(50, 14, 2, accent, 0.75)}
        {sparkle(14, 14, 2, accent, 0.75)}
      </>
    )}
  </>
);

const expand: GlyphFn = ({ color, accent, detail }) => {
  const arrows = [0, 90, 180, 270];
  return (
    <>
      <circle cx="32" cy="32" r="5.4" {...ink(color, 1.9)} />
      {arrows.map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>
          <path d="M32 22V10" {...ink(color, 2.3)} />
          <path d="M27 15L32 10L37 15" {...ink(color, 2.1)} />
        </g>
      ))}
      {detail >= 0.55 && (
        <circle cx="32" cy="32" r="9" {...ink(accent, 1)} opacity={0.4} strokeDasharray="2 4" />
      )}
      {detail >= 0.85 && (
        <>
          {sparkle(44, 20, 1.9, accent, 0.7)}
          {sparkle(20, 44, 1.9, accent, 0.7)}
        </>
      )}
    </>
  );
};

const swift: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M8 34H48" {...ink(color, 2.4)} />
    <path d="M41 24L54 34L41 44Z" {...ink(color, 2.2)} fill={color} fillOpacity={0.12} />
    <path d="M42.5 27L50.5 34L42.5 41" {...ink(accent, 1.1)} opacity={0.5} />
    <path d="M10 24H30" {...ink(accent, 1.2)} opacity={0.5} />
    <path d="M8 44H26" {...ink(accent, 1.2)} opacity={0.45} />
    {mote(11, 34, 1.2, accent, 0.6)}
    {detail >= 0.5 && (
      <>
        <path d="M18 19H33" {...ink(accent, 1)} opacity={0.35} />
        <path d="M15 49H28" {...ink(accent, 1)} opacity={0.3} />
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(48, 19, 1.9, accent, 0.7)}
        {sparkle(14, 53, 1.6, accent, 0.55)}
      </>
    )}
  </>
);

const linger: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M21 8H43L34 32L43 56H21L30 32Z" {...ink(color)} fill={color} fillOpacity={0.05} />
    <line x1="18" y1="8" x2="46" y2="8" {...ink(color, 2.4)} />
    <line x1="18" y1="56" x2="46" y2="56" {...ink(color, 2.4)} />
    <ellipse cx="32" cy="48.5" rx="7.6" ry="2.4" {...ink(accent, 1.15)} opacity={0.75} />
    <path d="M29 47C30.5 44.5 33.5 44.5 35 47Z" fill={accent} opacity={0.45} stroke="none" />
    {mote(30, 17, 1.1, accent, 0.7)}
    {mote(34, 21, 1.2, accent, 0.75)}
    {mote(31, 25.5, 1.1, accent, 0.6)}
    {detail >= 0.5 && mote(32, 37, 1.3, accent, 0.8)}
    {detail >= 0.85 && sparkle(48, 16, 2.2, accent, 0.75)}
  </>
);

const split: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M32 56V37" {...ink(color, 2.5)} />
    <path d="M32 37L17 22M32 37V14M32 37L47 22" {...ink(color, 2.2)} />
    <circle
      cx="17"
      cy="22"
      r="3.1"
      fill={accent}
      fillOpacity={0.35}
      stroke={color}
      strokeWidth={1.8}
      vectorEffect="non-scaling-stroke"
    />
    <circle
      cx="47"
      cy="22"
      r="3.1"
      fill={accent}
      fillOpacity={0.35}
      stroke={color}
      strokeWidth={1.8}
      vectorEffect="non-scaling-stroke"
    />
    <circle
      cx="32"
      cy="13.5"
      r="3.4"
      fill={accent}
      fillOpacity={0.4}
      stroke={color}
      strokeWidth={1.8}
      vectorEffect="non-scaling-stroke"
    />
    <path d="M27 56H37" {...ink(color, 1.5)} />
    {detail >= 0.5 && (
      <>
        {mote(24.5, 29.5, 1.2, accent, 0.6)}
        {mote(39.5, 29.5, 1.2, accent, 0.6)}
        {mote(32, 25, 1.1, accent, 0.6)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(24, 14, 1.8, accent, 0.7)}
        {sparkle(40, 14, 1.8, accent, 0.7)}
      </>
    )}
  </>
);

const anchor: GlyphFn = ({ color, accent, detail }) => (
  <>
    <circle cx="32" cy="11.5" r="4.2" {...ink(color, 2.1)} />
    <path d="M32 16V50" {...ink(color, 2.5)} />
    <path d="M21 23H43" {...ink(color, 2.2)} />
    <path d="M13 37C13 52 51 52 51 37" {...ink(color, 2.4)} />
    <path
      d="M8 30L13 38L18 30Z"
      {...ink(accent, 1.3)}
      fill={accent}
      fillOpacity={0.3}
    />
    <path
      d="M46 30L51 38L56 30Z"
      {...ink(accent, 1.3)}
      fill={accent}
      fillOpacity={0.3}
    />
    {mote(32, 32, 1.5, accent, 0.8)}
    {detail >= 0.55 && (
      <>
        <path d="M27 30L37 34M27 34L37 30" {...ink(accent, 1.05)} opacity={0.6} />
        <path d="M26 52L22 56.5M38 52L42 56.5M32 51V56.5" {...ink(accent, 1)} opacity={0.5} />
      </>
    )}
    {detail >= 0.85 && sparkle(48, 20, 2, accent, 0.75)}
  </>
);

/* ------------------------------------------------------------------ */
/* Cosmic: gravity, chronos, mirror, void, echo, transmute             */
/* ------------------------------------------------------------------ */

const gravity: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M9 8C15 21 23 31 32 37" {...ink(color, 2.1)} />
    <path d="M55 8C49 21 41 31 32 37" {...ink(color, 2.1)} />
    <ellipse cx="32" cy="39" rx="18" ry="4.6" {...ink(color, 2)} />
    <ellipse cx="32" cy="44.5" rx="11.5" ry="3" {...ink(accent, 1.2)} opacity={0.78} />
    <circle
      cx="32"
      cy="37.5"
      r="2.2"
      fill={accent}
      fillOpacity={0.25}
      stroke={accent}
      strokeWidth={1.1}
      vectorEffect="non-scaling-stroke"
    />
    {mote(24, 18, 2, accent, 0.85)}
    {mote(35, 23, 1.6, accent, 0.7)}
    {mote(29, 30, 2.2, accent, 0.9)}
    {mote(42, 16, 1.2, accent, 0.6)}
    {detail >= 0.5 && (
      <>
        <path d="M24 12V15" {...ink(accent, 1.1)} opacity={0.5} />
        <path d="M35 17.5V20.5" {...ink(accent, 1.1)} opacity={0.45} />
        <path d="M29 23.5V27" {...ink(accent, 1.1)} opacity={0.4} />
        <path d="M19 42C24 44.5 40 44.5 45 42" {...ink(accent, HAIR)} opacity={0.35} />
      </>
    )}
    {detail >= 0.85 && sparkle(49, 14, 2.2, accent, 0.8)}
  </>
);

const chronos: GlyphFn = ({ color, accent, detail }) => {
  const cardinal = [0, 90, 180, 270];
  const minor = [30, 60, 120, 150, 210, 240, 300, 330];
  return (
    <>
      <circle cx="32" cy="32" r="20" {...ink(color)} />
      <circle cx="32" cy="32" r="16" {...ink(accent, 1)} opacity={0.55} strokeDasharray="1.5 3" />
      {cardinal.map((angle) => (
        <line
          key={angle}
          x1="32"
          y1="12.5"
          x2="32"
          y2="16.5"
          transform={`rotate(${angle} 32 32)`}
          {...ink(color, 2.1)}
        />
      ))}
      {detail >= 0.5 &&
        minor.map((angle) => (
          <line
            key={angle}
            x1="32"
            y1="13.5"
            x2="32"
            y2="16.5"
            transform={`rotate(${angle} 32 32)`}
            {...ink(accent, 1)}
            opacity={0.6}
          />
        ))}
      <path d="M32 32V18" {...ink(color, 2.3)} />
      <path
        d="M32 32L39 36C41.5 37.6 40.5 41 37.3 41C34.1 41 33 37.8 35.2 35.6"
        {...ink(accent, 1.5)}
        opacity={0.95}
      />
      {mote(32, 32, 2.2, accent)}
      {detail >= 0.85 && sparkle(50, 15, 2, accent, 0.75)}
    </>
  );
};

const mirror: GlyphFn = ({ color, accent, detail, uid }) => (
  <>
    <defs>
      <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
        <stop offset="45%" stopColor={accent} stopOpacity="0.04" />
        <stop offset="100%" stopColor={accent} stopOpacity="0.14" />
      </linearGradient>
    </defs>
    <path
      d="M30 11.1A21 21 0 0 0 30 52.9Z"
      {...ink(color, 2.2)}
      fill={`url(#${uid}-glass)`}
    />
    <path
      d="M34 11.1A21 21 0 0 1 34 52.9Z"
      {...ink(color, 2.2)}
      fill={`url(#${uid}-glass)`}
    />
    <path d="M23 16C18 22 17 27 17 32C17 37 18 42 23 48" {...ink(accent, 1.05)} opacity={0.5} />
    <path d="M41 16C46 22 47 27 47 32C47 37 46 42 41 48" {...ink(accent, 1.05)} opacity={0.5} />
    <path d="M23 18L16 30" {...ink(accent, 1.3)} opacity={0.4} />
    <path d="M41 18L48 30" {...ink(accent, 1.3)} opacity={0.4} />
    <path
      d="M32 7C29 17 35 25 32 34C29 43 35 51 32 57"
      {...ink(accent, 1.2)}
      opacity={0.7}
      strokeDasharray="4 3"
    />
    {sparkle(32, 32, 2.6, accent, 0.9)}
    {detail >= 0.5 && (
      <>
        {mote(24, 25, 1.2, accent, 0.6)}
        {mote(40, 39, 1.2, accent, 0.6)}
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(47, 12, 2, accent, 0.7)}
        {sparkle(17, 52, 1.6, accent, 0.6)}
      </>
    )}
  </>
);

const voidGlyph: GlyphFn = ({ color, accent, detail, uid }) => {
  const claw =
    'M32 12.5C39 15 43.5 20.5 43.5 27C43.5 30.6 41.2 32.6 38.4 31.6C36 30.7 35.2 27.6 37.2 25.4';
  return (
    <>
      <defs>
        <radialGradient id={`${uid}-maw`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor={accent} stopOpacity="0" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="21" fill={`url(#${uid}-maw)`} stroke="none" />
      <circle cx="32" cy="32" r="21" {...ink(color, 2.5)} />
      <circle
        cx="32"
        cy="32"
        r="16.5"
        {...ink(accent, 1.15)}
        opacity={0.55}
        strokeDasharray="9 7"
      />
      {[0, 120, 240].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 32 32)`}>
          <path d={claw} {...ink(accent, 1.5)} opacity={0.95} />
        </g>
      ))}
      <circle
        cx="32"
        cy="32"
        r="3.2"
        fill={accent}
        fillOpacity={0.18}
        stroke={accent}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      {mote(32, 32, 1.3, accent, 0.9)}
      {detail >= 0.5 && (
        <>
          <path d="M32 8A24 24 0 0 1 53.6 18.4" {...ink(accent, 1)} opacity={0.45} />
          {mote(39, 21, 1, accent, 0.5)}
          {mote(23, 41, 0.9, accent, 0.5)}
        </>
      )}
      {detail >= 0.85 && (
        <>
          {sparkle(48, 47, 1.8, accent, 0.6)}
          {mote(43, 31, 1, accent, 0.45)}
        </>
      )}
    </>
  );
};

const echo: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path d="M26 29A9 9 0 0 1 35 38" {...ink(color, 2.2)} />
    <path d="M26 23A15 15 0 0 1 41 38" {...ink(color, 2.2)} />
    <path d="M26 17A21 21 0 0 1 47 38" {...ink(color, 2.2)} />
    <circle
      cx="26"
      cy="38"
      r="3.4"
      fill={accent}
      fillOpacity={0.4}
      stroke={color}
      strokeWidth={1.6}
      vectorEffect="non-scaling-stroke"
    />
    {mote(31.5, 33.5, 1.4, accent, 0.7)}
    {detail >= 0.55 && (
      <>
        <path d="M26 34A4 4 0 0 1 30 38" {...ink(accent, 1)} opacity={0.5} />
        <path d="M26 20.5A17.5 17.5 0 0 1 43.5 38" {...ink(accent, 0.9)} opacity={0.35} strokeDasharray="2 3" />
      </>
    )}
    {detail >= 0.85 && (
      <>
        {sparkle(49, 17, 2.1, accent, 0.8)}
        {mote(44, 26, 1.2, accent, 0.55)}
      </>
    )}
  </>
);

const transmute: GlyphFn = ({ color, accent, detail }) => (
  <>
    <path
      d="M32 8L52 47H12Z"
      {...ink(color, 2.3)}
      fill={color}
      fillOpacity={0.06}
    />
    <path d="M32 38L39.5 25H24.5Z" {...ink(accent, 1.4)} opacity={0.85} />
    {mote(32, 31, 1.8, accent, 0.9)}
    <path d="M10 53H27" {...ink(color, 1.8)} />
    <path d="M22.5 50L27 53L22.5 56" {...ink(accent, 1.5)} opacity={0.9} />
    <path d="M54 53H37" {...ink(color, 1.8)} />
    <path d="M41.5 50L37 53L41.5 56" {...ink(accent, 1.5)} opacity={0.9} />
    {detail >= 0.5 && (
      <>
        <path d="M32 41V44" {...ink(accent, 1)} opacity={0.5} />
        {mote(20, 53, 1.1, accent, 0.55)}
        {mote(44, 53, 1.1, accent, 0.55)}
      </>
    )}
    {detail >= 0.85 && sparkle(52, 24, 2, accent, 0.75)}
  </>
);

/* ------------------------------------------------------------------ */
/* Fallback                                                            */
/* ------------------------------------------------------------------ */

const drawFallback: GlyphFn = ({ color, accent, detail }) => (
  <>
    <circle cx="32" cy="32" r="21" {...ink(color, 2.3)} />
    <path d="M32 17L43 32L32 47L21 32Z" {...ink(accent, 1.2)} opacity={0.8} />
    <path d="M32 23V41M26 32H38" {...ink(color, 1.6)} />
    {detail >= 0.6 && (
      <circle cx="32" cy="32" r="13" {...ink(accent, 1)} opacity={0.35} strokeDasharray="2 4" />
    )}
    {detail >= 0.85 && sparkle(46, 18, 2, accent, 0.7)}
  </>
);

/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

const GLYPHS: Record<GlyphKey, GlyphFn> = {
  flame,
  drop,
  frost,
  bolt,
  gust,
  mountain,
  orb,
  beam,
  wave,
  ward,
  ring,
  spire,
  burst,
  chain,
  orbit,
  pierce,
  seek,
  pulse,
  amplify,
  expand,
  swift,
  linger,
  split,
  anchor,
  gravity,
  chronos,
  mirror,
  void: voidGlyph,
  echo,
  transmute,
};

function resolveGlyph(key: string): GlyphFn {
  if (Object.prototype.hasOwnProperty.call(GLYPHS, key)) {
    return GLYPHS[key as GlyphKey];
  }
  return drawFallback;
}

export function RuneGlyph({
  glyph,
  size = 48,
  className,
  color = 'currentColor',
  accent = '#ffe9b0',
  detail = 1,
}: RuneGlyphProps): ReactElement {
  // One id namespace per mounted instance; the glyph key keeps it readable and
  // guarantees gradient ids never collide when a page shows many glyphs.
  const reactId = useId();
  const key = typeof glyph === 'string' ? glyph : '';
  const known = Object.prototype.hasOwnProperty.call(GLYPHS, key);
  const draw = resolveGlyph(key);

  const px = typeof size === 'number' && Number.isFinite(size) ? Math.max(8, size) : 48;
  const amount =
    typeof detail === 'number' && Number.isFinite(detail)
      ? Math.min(1, Math.max(0, detail))
      : 1;
  const uid = `rune${reactId.replace(/[^a-zA-Z0-9]/g, '')}${(known ? key : 'fallback').replace(
    /[^a-zA-Z0-9]/g,
    '',
  )}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={px}
      height={px}
      className={className}
      fill="none"
      stroke={color}
      strokeWidth={MAIN}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block' }}
    >
      {draw({ color, accent, detail: amount, uid })}
    </svg>
  );
}
