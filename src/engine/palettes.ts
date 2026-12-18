import type { ElementId, VfxPalette } from './types';

/** Hand-tuned palettes — every element must read differently at a glance. */
export const ELEMENT_PALETTES: Readonly<Record<ElementId, VfxPalette>> = {
  fire: {
    core: '#fff1c9',
    glow: '#ff8a3d',
    trail: '#ff4d21',
    accent: '#ffe066',
    ground: '#5c1f10',
  },
  water: {
    core: '#e6fbff',
    glow: '#39b6ff',
    trail: '#0a72d0',
    accent: '#8ef2ff',
    ground: '#0c2f4d',
  },
  ice: {
    core: '#f4feff',
    glow: '#8fdcff',
    trail: '#3c9fd8',
    accent: '#d4f7ff',
    ground: '#163e58',
  },
  lightning: {
    core: '#fffde0',
    glow: '#ffe94d',
    trail: '#9a86ff',
    accent: '#ffffff',
    ground: '#292243',
  },
  wind: {
    core: '#f0fff7',
    glow: '#7ce8b6',
    trail: '#2faa7c',
    accent: '#c9ffe8',
    ground: '#123a2b',
  },
  earth: {
    core: '#f5e8c8',
    glow: '#c8904d',
    trail: '#7d5528',
    accent: '#f0d9a8',
    ground: '#2e2115',
  },
};
