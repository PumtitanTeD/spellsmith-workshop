import { useId } from 'react';
import type { TargetId, TargetStatus } from '../engine/types';

interface TargetArtProps {
  targetId: TargetId;
  statuses: readonly TargetStatus[];
  reducedMotion?: boolean;
}

/**
 * Hand-drawn (code-drawn) target illustrations. Each is an original
 * illustration built from paths — no emoji, no stock art.
 */
export function TargetArt({ targetId, statuses, reducedMotion = false }: TargetArtProps): React.ReactElement {
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  const has = (status: TargetStatus): boolean => statuses.includes(status);

  const frost = has('frozen') || has('chilled');
  const burnt = has('burning') || has('ignited') || has('melted');
  const wet = has('wet') || has('slick');
  const shocked = has('shocked');
  const crumbled = has('crumbling');
  const dispelled = has('dispelled');

  return (
    <svg
      className="target-art"
      viewBox="0 0 220 250"
      role="img"
      aria-label="เป้าทดสอบ"
      data-target={targetId}
    >
      <defs>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#fff4d0" stopOpacity="0.5" />
          <stop offset="60%" stopColor="#ffcf7a" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`straw-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8c466" />
          <stop offset="55%" stopColor="#c99a3c" />
          <stop offset="100%" stopColor="#8a6423" />
        </linearGradient>
        <linearGradient id={`wood-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a97442" />
          <stop offset="50%" stopColor="#7d5228" />
          <stop offset="100%" stopColor="#4e3117" />
        </linearGradient>
        <linearGradient id={`stone-${uid}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#a9a6b6" />
          <stop offset="55%" stopColor="#767387" />
          <stop offset="100%" stopColor="#474356" />
        </linearGradient>
        <linearGradient id={`water-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8fe6ff" />
          <stop offset="60%" stopColor="#2f9fd8" />
          <stop offset="100%" stopColor="#134a72" />
        </linearGradient>
        <linearGradient id={`ice-${uid}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#f4fdff" />
          <stop offset="45%" stopColor="#b6ecff" />
          <stop offset="100%" stopColor="#5aa9cf" />
        </linearGradient>
        <linearGradient id={`iron-${uid}`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#9aa3b4" />
          <stop offset="45%" stopColor="#5f6778" />
          <stop offset="100%" stopColor="#2d3240" />
        </linearGradient>
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0" />
          <stop offset="82%" stopColor="#ffd98a" stopOpacity="0" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0.55" />
        </radialGradient>
      </defs>

      {/* ambient pedestal glow */}
      <ellipse cx="110" cy="120" rx="104" ry="112" fill={`url(#glow-${uid})`} opacity={0.7} />

      {/* ground */}
      <ellipse cx="110" cy="216" rx="86" ry="15" fill="#0a0712" opacity="0.75" />
      <ellipse cx="110" cy="214" rx="76" ry="11" fill="#1b1230" opacity="0.9" />
      <path
        d="M34 216 Q110 228 186 216"
        fill="none"
        stroke="#3a2a5a"
        strokeWidth="1.4"
        opacity="0.7"
      />

      {/* testing dais — a faint ritual sigil so the stage reads as a place */}
      <g className="target-dais" aria-hidden="true">
        <circle cx="110" cy="126" r="98" fill="none" stroke="#8b6bd6" strokeWidth="0.8" opacity="0.16" />
        <circle
          cx="110"
          cy="126"
          r="84"
          fill="none"
          stroke="#e8c87a"
          strokeWidth="0.8"
          opacity="0.13"
          strokeDasharray="2 14"
        />
        <ellipse cx="110" cy="214" rx="94" ry="21" fill="none" stroke="#7a5fb4" strokeWidth="1" opacity="0.4" strokeDasharray="3 9" />
        <ellipse cx="110" cy="214" rx="72" ry="14" fill="none" stroke="#9d82d6" strokeWidth="0.8" opacity="0.28" />
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          const x1 = 110 + Math.cos(angle) * 94;
          const y1 = 214 + Math.sin(angle) * 21;
          const x2 = 110 + Math.cos(angle) * 84;
          const y2 = 214 + Math.sin(angle) * 18.5;
          return (
            <line
              key={`dais-tick-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#a98bd8"
              strokeWidth={i % 3 === 0 ? 1.6 : 0.9}
              opacity={i % 3 === 0 ? 0.6 : 0.32}
            />
          );
        })}
      </g>

      {renderObject(targetId, uid)}

      {/* ---------------- status overlays ---------------- */}
      {frost && (
        <g opacity="0.9" className={reducedMotion ? '' : 'status-frost'}>
          <path
            d="M52 196 L74 148 L96 176 L118 132 L142 172 L164 146 L182 198 Z"
            fill={`url(#ice-${uid})`}
            opacity="0.42"
            stroke="#d9f7ff"
            strokeWidth="1"
          />
          {[
            [70, 168],
            [104, 140],
            [136, 158],
            [158, 182],
          ].map(([x, y], i) => (
            <g key={`frost-${i}`} transform={`translate(${x} ${y})`} opacity="0.85">
              <path d="M0 -11 V11 M-9 -6 L9 6 M-9 6 L9 -6" stroke="#e8fbff" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}

      {burnt && (
        <g className={reducedMotion ? '' : 'status-burn'}>
          <path
            d="M96 92 C104 76 92 66 100 52 C112 66 118 60 122 48 C134 64 130 78 124 90 Z"
            fill="#ff8a2b"
            opacity="0.85"
          />
          <path
            d="M100 92 C106 82 100 74 106 64 C114 76 116 70 118 62 C124 74 120 86 116 92 Z"
            fill="#ffe066"
            opacity="0.9"
          />
          <path d="M60 120 C66 110 60 104 66 96 C74 106 72 112 70 120 Z" fill="#ff6b2c" opacity="0.5" />
          <path d="M156 118 C162 108 156 102 162 94 C170 104 168 110 166 118 Z" fill="#ff6b2c" opacity="0.45" />
        </g>
      )}

      {wet && (
        <g opacity="0.75">
          {[
            [64, 150],
            [92, 172],
            [128, 150],
            [152, 180],
            [110, 196],
          ].map(([x, y], i) => (
            <path
              key={`drop-${i}`}
              d={`M${x} ${y - 5} q3.5 6 0 9 q-3.5 -3 0 -9 z`}
              fill="#7fdcff"
              opacity={0.55 + (i % 3) * 0.12}
            />
          ))}
        </g>
      )}

      {shocked && (
        <g className={reducedMotion ? '' : 'status-shock'} stroke="#ffe94d" strokeWidth="2" fill="none" opacity="0.9">
          <path d="M58 92 L74 108 L62 122 L80 136" strokeLinejoin="round" />
          <path d="M160 88 L146 106 L160 120 L144 138" strokeLinejoin="round" />
          <path d="M110 60 L104 76 L116 86 L106 102" strokeLinejoin="round" opacity="0.8" />
        </g>
      )}

      {crumbled && (
        <g stroke="#2a2233" strokeWidth="1.6" fill="none" opacity="0.75">
          <path d="M72 130 L88 158 L76 182" />
          <path d="M140 122 L126 152 L142 178" />
          <path d="M104 108 L112 134 L100 160" opacity="0.6" />
        </g>
      )}

      {has('frozen') && (
        <path
          d="M40 210 Q110 196 180 208 L180 212 Q110 202 40 214 Z"
          fill="#bfefff"
          opacity="0.35"
        />
      )}

      {has('shielded') && (
        <ellipse
          cx="110"
          cy="130"
          rx="86"
          ry="98"
          fill="none"
          stroke="#8fd7ff"
          strokeWidth="1.6"
          strokeDasharray="6 8"
          opacity="0.6"
        />
      )}

      {dispelled && (
        <ellipse cx="110" cy="128" rx="70" ry="80" fill={`url(#aura-${uid})`} opacity="0.5" />
      )}

      {has('transmuted') && (
        <g opacity="0.5" fill="none" stroke="#7ee0a1" strokeWidth="1.4">
          <circle cx="110" cy="130" r="66" strokeDasharray="3 9" />
        </g>
      )}

      {has('displaced') && (
        <g opacity="0.6" fill="none" stroke="#8fb4ff" strokeWidth="1.6">
          <path d="M24 200 q26 -14 52 0" strokeDasharray="5 6" />
          <path d="M144 200 q26 -14 52 0" strokeDasharray="5 6" />
        </g>
      )}
    </svg>
  );
}

function renderObject(targetId: TargetId, uid: string): React.ReactElement {
  switch (targetId) {
    case 'training_dummy':
      return (
        <g>
          <rect x="104" y="150" width="12" height="66" rx="5" fill={`url(#wood-${uid})`} />
          <path d="M84 120 h52 v34 q-26 12 -52 0 z" fill={`url(#straw-${uid})`} />
          <path
            d="M84 120 h52 v34 q-26 12 -52 0 z"
            fill="none"
            stroke="#6d4c16"
            strokeWidth="1.4"
          />
          {Array.from({ length: 7 }).map((_, i) => (
            <path
              key={`straw-${i}`}
              d={`M${88 + i * 7} 122 q${i % 2 === 0 ? 3 : -3} 16 ${i % 2 === 0 ? 1 : -1} 30`}
              stroke="#f0d79a"
              strokeWidth="1"
              fill="none"
              opacity="0.55"
            />
          ))}
          <path d="M78 132 h64" stroke="#8a6423" strokeWidth="3" strokeLinecap="round" />
          <path d="M78 148 h64" stroke="#8a6423" strokeWidth="3" strokeLinecap="round" />
          <circle cx="110" cy="98" r="20" fill="#d8b877" />
          <circle cx="110" cy="98" r="20" fill="none" stroke="#8a6423" strokeWidth="1.4" />
          {/* stitched burlap head — deliberately not a face-like emoticon */}
          <path d="M100 93 l5 5 M105 93 l-5 5" stroke="#4a3416" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M115 93 l5 5 M120 93 l-5 5" stroke="#4a3416" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M104 108 h12" stroke="#4a3416" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 2.6" />
          <path d="M92 86 q18 -10 36 0" stroke="#8a6423" strokeWidth="1.2" fill="none" opacity="0.7" />
          <path d="M128 104 l6 6 l-6 6 l-6 -6 z" fill="#b9884a" opacity="0.55" />
          <path d="M84 114 h52" stroke="#6d4c16" strokeWidth="2" strokeLinecap="round" />
          <rect x="86" y="138" width="48" height="6" rx="3" fill="#b8894a" opacity="0.7" />
        </g>
      );
    case 'oak_post':
      return (
        <g>
          <path d="M92 208 L96 62 q14 -8 28 0 L128 208 Z" fill={`url(#wood-${uid})`} />
          <path d="M96 62 q14 -8 28 0" fill="none" stroke="#c08a52" strokeWidth="2" />
          {Array.from({ length: 6 }).map((_, i) => (
            <path
              key={`grain-${i}`}
              d={`M${100 + i * 4} 76 q${i % 2 ? 4 : -4} 60 ${i % 2 ? 1 : -1} 120`}
              stroke="#5a3a1a"
              strokeWidth="1.1"
              fill="none"
              opacity="0.5"
            />
          ))}
          <ellipse cx="110" cy="62" rx="14" ry="6" fill="#c08a52" />
          <ellipse cx="110" cy="62" rx="7" ry="3" fill="#8a5c2a" />
          <path d="M92 150 q18 10 36 0" stroke="#3f2a12" strokeWidth="2" fill="none" opacity="0.7" />
          <path d="M70 196 q10 -16 22 -10" stroke="#4d7a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M150 200 q-8 -18 -20 -12" stroke="#4d7a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="110" cy="207" rx="26" ry="6" fill="#2a1c0e" opacity="0.8" />
        </g>
      );
    case 'granite_slab':
      return (
        <g>
          <path d="M56 196 L70 86 q40 -12 80 0 L164 196 Z" fill={`url(#stone-${uid})`} />
          <path d="M70 86 q40 -12 80 0" fill="none" stroke="#c9c6d6" strokeWidth="2" />
          <path d="M84 96 L92 190 M112 90 L112 194 M140 96 L132 190" stroke="#3f3b4d" strokeWidth="1.3" opacity="0.55" fill="none" />
          <path d="M70 120 L96 128 L78 162" stroke="#2f2b3c" strokeWidth="1.8" fill="none" opacity="0.6" />
          <path d="M126 108 L150 118 L138 168" stroke="#2f2b3c" strokeWidth="1.8" fill="none" opacity="0.55" />
          {[
            [92, 104],
            [128, 96],
            [110, 140],
            [146, 158],
          ].map(([x, y], i) => (
            <circle key={`mineral-${i}`} cx={x} cy={y} r={2.4} fill="#7e7a92" opacity="0.8" />
          ))}
          <ellipse cx="110" cy="196" rx="56" ry="8" fill="#221c30" opacity="0.85" />
        </g>
      );
    case 'water_basin':
      return (
        <g>
          <path d="M52 140 q58 -20 116 0 q-6 58 -58 62 q-52 -4 -58 -62 z" fill={`url(#stone-${uid})`} />
          <path d="M58 146 q52 -16 104 0 q-8 44 -52 48 q-44 -4 -52 -48 z" fill={`url(#water-${uid})`} opacity="0.92" />
          <ellipse cx="110" cy="146" rx="52" ry="12" fill="#a5ecff" opacity="0.55" />
          <ellipse cx="110" cy="146" rx="38" ry="8" fill="none" stroke="#d9f8ff" strokeWidth="1" opacity="0.5" />
          <ellipse cx="110" cy="146" rx="22" ry="4.5" fill="none" stroke="#d9f8ff" strokeWidth="0.9" opacity="0.4" />
          <path d="M52 140 q58 -20 116 0" fill="none" stroke="#b7b3c4" strokeWidth="2.4" />
          <path d="M62 158 q0 24 14 34" stroke="#8f8ba0" strokeWidth="1.2" fill="none" opacity="0.6" />
          <path d="M158 158 q0 24 -14 34" stroke="#8f8ba0" strokeWidth="1.2" fill="none" opacity="0.6" />
          <ellipse cx="110" cy="202" rx="62" ry="9" fill="#1c1630" opacity="0.85" />
        </g>
      );
    case 'frost_block':
      return (
        <g>
          <path d="M68 202 L78 84 L142 76 L154 202 Z" fill={`url(#ice-${uid})`} />
          <path d="M78 84 L110 100 L142 76" fill="none" stroke="#eafcff" strokeWidth="2" />
          <path d="M110 100 L114 202" stroke="#eafcff" strokeWidth="1.6" opacity="0.6" fill="none" />
          <path d="M78 84 L86 202 M142 76 L134 202" stroke="#dff8ff" strokeWidth="1.2" opacity="0.4" fill="none" />
          <path d="M92 140 L104 154 L96 176" stroke="#3f7f9e" strokeWidth="1.4" fill="none" opacity="0.6" />
          <path d="M126 132 L136 156" stroke="#3f7f9e" strokeWidth="1.4" fill="none" opacity="0.55" />
          {[
            [98, 118],
            [128, 118],
            [112, 176],
          ].map(([x, y], i) => (
            <circle key={`bubble-${i}`} cx={x} cy={y} r={2} fill="#ffffff" opacity="0.5" />
          ))}
          <ellipse cx="110" cy="204" rx="52" ry="8" fill="#0f2c3c" opacity="0.8" />
        </g>
      );
    case 'iron_anvil':
      return (
        <g>
          <path d="M58 150 L162 150 L146 178 L74 178 Z" fill={`url(#iron-${uid})`} />
          <path d="M78 178 L80 206 L140 206 L142 178 Z" fill="#3a4052" />
          <path d="M50 140 L170 140 L162 150 L58 150 Z" fill="#7f879b" />
          <path d="M50 140 q-14 -6 -12 -16 q22 0 26 6 z" fill="#9aa3b4" />
          <path d="M170 140 q16 -4 14 -16 q-22 0 -26 8 z" fill="#9aa3b4" />
          <path d="M58 150 L74 178 M162 150 L146 178" stroke="#1d2230" strokeWidth="1.4" opacity="0.7" fill="none" />
          <path d="M84 150 L84 176" stroke="#aeb6c6" strokeWidth="1" opacity="0.35" />
          <path d="M136 150 L136 176" stroke="#aeb6c6" strokeWidth="1" opacity="0.35" />
          <ellipse cx="110" cy="207" rx="40" ry="7" fill="#14101f" opacity="0.9" />
          <path d="M110 118 q18 8 22 22" stroke="#8a93a8" strokeWidth="1.4" fill="none" opacity="0.5" />
        </g>
      );
    default:
      return <g />;
  }
}
