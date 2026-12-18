import { describe, expect, it } from 'vitest';
import { ALL_RUNE_IDS, MAX_RUNES, RUNE_CATEGORIES } from './types';
import {
  ELEMENT_IDS,
  FORM_IDS,
  PROPERTY_IDS,
  type SpellResult,
  type SpellSuccess,
} from './types';
import { RUNES, getRune } from '../data/runes';
import { castSpell } from './engine';
import { detectResonance } from './resonance';
import { detectCombo } from './combos';

const ok = (result: SpellResult): SpellSuccess => {
  if (!result.ok) {
    throw new Error(`expected success for ${result.canonicalId}: ${result.failure.code}`);
  }
  return result;
};

const ids = (list: readonly { id: string }[]): string[] => list.map((r) => r.id);

describe('rune catalogue', () => {
  it('ships exactly 30 runes across the 5 categories', () => {
    expect(RUNES).toHaveLength(30);
    for (const category of RUNE_CATEGORIES) {
      expect(RUNES.filter((r) => r.category === category)).toHaveLength(6);
    }
  });

  it('has unique ids that match the engine allowlist', () => {
    const seen = new Set<string>();
    for (const rune of RUNES) {
      expect(seen.has(rune.id)).toBe(false);
      seen.add(rune.id);
      expect(ALL_RUNE_IDS).toContain(rune.id);
    }
    expect(ids(RUNES).sort()).toEqual([...ALL_RUNE_IDS].sort());
  });

  it('gives every rune real descriptive content and an unlock rule', () => {
    for (const rune of RUNES) {
      expect(rune.nameTH.length).toBeGreaterThan(0);
      expect(rune.nameEN.length).toBeGreaterThan(0);
      expect(rune.summaryTH.length).toBeGreaterThan(5);
      expect(rune.descriptionTH.length).toBeGreaterThan(30);
      expect(rune.glyph.length).toBeGreaterThan(0);
      expect(rune.loreTH.length).toBeGreaterThan(5);
      expect(rune.tags.length).toBeGreaterThan(0);
      expect(rune.unlock.kind).toBeTruthy();
      if (rune.unlock.kind !== 'always') {
        expect(rune.hintTH.length).toBeGreaterThan(5);
      }
    }
  });

  it('keeps at least 20 runes available from the start', () => {
    expect(RUNES.filter((r) => r.unlock.kind === 'always').length).toBeGreaterThanOrEqual(20);
  });

  it('gives every rune its own glyph', () => {
    const glyphs = RUNES.map((r) => r.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});

describe('determinism', () => {
  it('returns an identical result for the same ordered runes', () => {
    const a = ok(castSpell(['fire', 'orb', 'burst']));
    const b = ok(castSpell(['fire', 'orb', 'burst']));
    expect(a).toEqual(b);
  });

  it('derives a stable seed from the canonical id', () => {
    const a = ok(castSpell(['ice', 'wave']));
    const b = ok(castSpell(['ice', 'wave']));
    expect(a.seed).toBe(b.seed);
    expect(a.vfx.seed).toBe(b.vfx.seed);
  });

  it('honours an explicit seed without changing stats', () => {
    const a = ok(castSpell(['fire', 'orb'], { seed: 1 }));
    const b = ok(castSpell(['fire', 'orb'], { seed: 999_999 }));
    expect(a.stats).toEqual(b.stats);
    expect(a.seed).not.toBe(b.seed);
    expect(b.vfx.seed).toBe(999_999);
  });
});

describe('slot order matters', () => {
  it('produces different stats for fire>orb>burst vs orb>fire>burst', () => {
    const a = ok(castSpell(['fire', 'orb', 'burst']));
    const b = ok(castSpell(['orb', 'fire', 'burst']));
    expect(a.canonicalId).not.toBe(b.canonicalId);
    expect(a.stats).not.toEqual(b.stats);
  });

  it('never sorts the runes it was given', () => {
    const runes = ['burst', 'fire', 'orb'];
    const result = ok(castSpell(runes));
    expect(result.canonicalId).toBe('burst>fire>orb');
    expect(result.contributions.map((c) => c.runeId)).toEqual(['burst', 'fire', 'orb']);
    expect(result.contributions.map((c) => c.slot)).toEqual([0, 1, 2]);
  });

  it('changes the form when the form rune moves', () => {
    const a = ok(castSpell(['fire', 'orb']));
    const b = ok(castSpell(['orb', 'fire']));
    expect(a.form).toBe('orb');
    expect(b.form).toBe('orb');
    // Same form, different numbers: position still matters.
    expect(a.stats).not.toEqual(b.stats);
  });
});

describe('resonance', () => {
  it('detects a duet for two identical runes', () => {
    const outcome = detectResonance(['fire', 'fire']);
    expect(outcome.result?.id).toBe('duet');
    expect(outcome.powerMult).toBeGreaterThan(1);
  });

  it('detects a chorus for three identical runes', () => {
    const outcome = detectResonance(['fire', 'fire', 'fire']);
    expect(outcome.result?.id).toBe('chorus');
    expect(outcome.powerMult).toBeGreaterThan(1.5);
  });

  it('makes three identical runes stronger than two', () => {
    const two = ok(castSpell(['fire', 'fire']));
    const three = ok(castSpell(['fire', 'fire', 'fire']));
    expect(three.stats.power).toBeGreaterThan(two.stats.power);
    expect(three.resonance?.id).toBe('chorus');
  });

  it('detects elemental affinity pairs', () => {
    expect(detectResonance(['water', 'lightning', 'orb']).result?.id).toBe('storm_conduit');
    expect(detectResonance(['fire', 'wind', 'orb']).result?.id).toBe('ember_gale');
  });

  it('detects an elemental trinity', () => {
    expect(detectResonance(['fire', 'water', 'ice']).result?.id).toBe('elemental_trinity');
  });
});

describe('failure paths', () => {
  it('rejects an empty slot set', () => {
    const result = castSpell([]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('EMPTY');
  });

  it('rejects more than three runes', () => {
    const result = castSpell(['fire', 'orb', 'burst', 'wind']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('TOO_MANY_RUNES');
  });

  it('rejects unknown rune ids without throwing', () => {
    const result = castSpell(['fire', 'orb', 'nonsense']);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failure.code).toBe('UNKNOWN_RUNE');
      expect(result.failure.messageTH.length).toBeGreaterThan(0);
    }
  });

  it('rejects locked runes when an unlock list is supplied', () => {
    const result = castSpell(['fire', 'void', 'stabilize'], { unlocked: ['fire', 'stabilize'] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('LOCKED_RUNE');
  });

  it('rejects a spell with no elemental essence', () => {
    const result = castSpell(['orb', 'burst']);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failure.code).toBe('NO_ESSENCE');
      expect(result.failure.hintTH.length).toBeGreaterThan(0);
    }
  });

  it('rejects fire + ice discord with an actionable hint', () => {
    const result = castSpell(['fire', 'ice']);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failure.code).toBe('ELEMENTAL_DISCORD');
      expect(result.failure.hintTH).toContain('สถิต');
    }
  });

  it('lets stabilise mediate fire + ice', () => {
    const result = castSpell(['fire', 'ice', 'stabilize']);
    expect(result.ok).toBe(true);
  });

  it('rejects void without a stabiliser', () => {
    const result = castSpell(['void', 'fire']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('VOID_CONSUMPTION');
  });

  it('allows void with a stabiliser', () => {
    expect(castSpell(['void', 'fire', 'stabilize']).ok).toBe(true);
  });

  it('rejects stacked mirrors', () => {
    const result = castSpell(['fire', 'mirror', 'mirror']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('MIRROR_FEEDBACK');
  });

  it('rejects stacked time runes', () => {
    const result = castSpell(['fire', 'time', 'time']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('TEMPORAL_LOOP');
  });

  it('reports every failure with a Thai message and hint', () => {
    const samples: string[][] = [
      [],
      ['orb', 'burst'],
      ['fire', 'ice'],
      ['void', 'fire'],
      ['fire', 'mirror', 'mirror'],
      ['a', 'b'],
    ];
    for (const runes of samples) {
      const result = castSpell(runes);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.failure.messageTH.length).toBeGreaterThan(5);
        expect(result.failure.hintTH.length).toBeGreaterThan(5);
      }
    }
  });
});

describe('stats stay inside their bounds', () => {
  it('clamps every stat to 1..100 for all 1- and 2-rune combinations', () => {
    const pairs: string[][] = [];
    for (const a of ALL_RUNE_IDS) {
      pairs.push([a]);
      for (const b of ALL_RUNE_IDS) pairs.push([a, b]);
    }
    for (const runes of pairs) {
      const result = castSpell(runes);
      if (!result.ok) continue;
      for (const value of Object.values(result.stats)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(1);
        expect(value).toBeLessThanOrEqual(100);
      }
    }
  });

  it('clamps every stat for a full sweep of three-rune spells', () => {
    let successes = 0;
    for (const a of ALL_RUNE_IDS) {
      for (const b of ALL_RUNE_IDS) {
        for (const c of ALL_RUNE_IDS) {
          const result = castSpell([a, b, c]);
          if (!result.ok) {
            expect(result.failure.code).toBeTruthy();
            continue;
          }
          successes += 1;
          for (const value of Object.values(result.stats)) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(1);
            expect(value).toBeLessThanOrEqual(100);
          }
          expect(result.stats.stability).toBeGreaterThanOrEqual(22);
        }
      }
    }
    expect(successes).toBeGreaterThan(10_000);
  }, 60_000);

  it('produces a usable VFX profile for every success', () => {
    for (const a of ELEMENT_IDS) {
      for (const f of FORM_IDS) {
        const result = ok(castSpell([a, f]));
        expect(result.vfx.intensity).toBeGreaterThan(0);
        expect(result.vfx.intensity).toBeLessThanOrEqual(1);
        expect(result.vfx.count).toBeGreaterThanOrEqual(1);
        expect(result.vfx.palette.core).toMatch(/^#/);
        expect(result.vfx.statuses.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('content depth', () => {
  const SAMPLE_RECIPES: string[][] = [
    ['fire', 'orb', 'burst'],
    ['ice', 'wave', 'expand'],
    ['water', 'lightning', 'chain'],
    ['fire', 'fire', 'fire'],
    ['orb', 'fire', 'burst'],
    ['earth', 'shield', 'stabilize'],
    ['wind', 'ring', 'orbit'],
    ['lightning', 'beam', 'pierce'],
    ['ice', 'spike', 'pierce'],
    ['water', 'wave', 'linger'],
    ['earth', 'spike', 'burst'],
    ['wind', 'wave', 'expand'],
    ['fire', 'beam', 'swift'],
    ['water', 'orb', 'seek'],
    ['ice', 'ring', 'pulse'],
    ['fire', 'shield', 'linger'],
    ['lightning', 'ring', 'chain'],
    ['earth', 'orb', 'amplify'],
    ['water', 'lightning'],
    ['fire', 'wind', 'burst'],
    ['ice', 'time', 'stabilize'],
    ['gravity', 'fire', 'orbit'],
    ['echo', 'fire', 'pulse'],
    ['transmute', 'earth', 'wave'],
    ['split', 'water', 'orb'],
  ];

  it('resolves at least 20 hand-written example recipes to successes', () => {
    const successful = SAMPLE_RECIPES.filter((runes) => castSpell(runes).ok);
    expect(successful.length).toBeGreaterThanOrEqual(20);
  });

  it('only lists runes that actually exist in the sample recipes', () => {
    for (const rune of SAMPLE_RECIPES.flat()) {
      expect(getRune(rune)).toBeDefined();
    }
  });

  it('reaches at least 8 distinct archetypes from simple recipes', () => {
    const archetypes = new Set<string>();
    for (const element of ELEMENT_IDS) {
      for (const form of FORM_IDS) archetypes.add(ok(castSpell([element, form])).archetype);
    }
    for (const behavior of ['burst', 'chain', 'orbit', 'pierce', 'seek', 'pulse'] as const) {
      archetypes.add(ok(castSpell(['fire', behavior])).archetype);
    }
    for (const special of ['gravity', 'time', 'echo'] as const) {
      archetypes.add(ok(castSpell(['fire', special])).archetype);
    }
    expect(archetypes.size).toBeGreaterThanOrEqual(8);
  });

  it('reaches at least 5 special interactions from natural recipes', () => {
    const combos = new Set<string>();
    for (const runes of [
      ['fire', 'water'],
      ['water', 'lightning', 'chain'],
      ['fire', 'wind', 'burst'],
      ['time', 'echo', 'ice'],
      ['gravity', 'orbit', 'earth'],
      ['transmute', 'earth'],
      ['mirror', 'void', 'stabilize'],
      ['ice', 'time'],
    ]) {
      const result = castSpell(runes);
      if (result.ok && result.combo) combos.add(result.combo.id);
    }
    expect(combos.size).toBeGreaterThanOrEqual(5);
  });

  it('lets every property rune change at least one stat', () => {
    const baseline = ok(castSpell(['fire', 'orb'])).stats;
    for (const property of PROPERTY_IDS) {
      const withProperty = ok(castSpell(['fire', 'orb', property])).stats;
      const changed = (Object.keys(baseline) as (keyof typeof baseline)[]).some(
        (key) => withProperty[key] !== baseline[key],
      );
      expect(changed).toBe(true);
    }
  });

  it('lets every special rune change the result', () => {
    const baseline = ok(castSpell(['fire', 'stabilize']));
    for (const special of ['gravity', 'time', 'mirror', 'echo', 'transmute', 'void'] as const) {
      const result = castSpell(['fire', special, 'stabilize']);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.canonicalId).not.toBe(baseline.canonicalId);
      expect(result.statuses.length).toBeGreaterThanOrEqual(baseline.statuses.length);
    }
  });

  it('caps the slot count at three', () => {
    expect(MAX_RUNES).toBe(3);
  });
});

describe('combos', () => {
  it('awards steam veil for fire + water', () => {
    const result = ok(castSpell(['fire', 'water']));
    expect(result.combo?.id).toBe('steam_veil');
  });

  it('awards storm cascade for water + lightning + chain', () => {
    const result = ok(castSpell(['water', 'lightning', 'chain']));
    expect(result.combo?.id).toBe('storm_cascade');
  });

  it('detects hollow mirror for mirror + void', () => {
    const outcome = detectCombo({
      elements: new Set(['fire']),
      forms: new Set(),
      behaviors: new Set(),
      properties: new Set(),
      specials: new Set(['mirror', 'void']),
      runeCount: 3,
    });
    expect(outcome.result?.id).toBe('hollow_mirror');
  });
});
