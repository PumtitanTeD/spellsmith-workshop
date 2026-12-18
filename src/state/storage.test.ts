import { beforeEach, describe, expect, it, vi } from 'vitest';

import { STARTER_RUNE_IDS } from '../data/runes';
import { emptyDiscovery } from '../engine/discovery';
import { castSpell } from '../engine/engine';
import type { RuneId } from '../engine/types';
import {
  clearState,
  exportStateJson,
  importStateJson,
  loadState,
  saveState,
} from './storage';
import {
  SAVE_VERSION,
  STORAGE_KEY,
  createDefaultSettings,
  createDefaultState,
  type PersistedState,
  type SpellbookEntry,
} from './types';

const FIXTURE_SEED = 123456789;

function makeEntry(overrides: Partial<SpellbookEntry> = {}): SpellbookEntry {
  const runes: RuneId[] = overrides.runes ?? ['fire', 'orb', 'burst'];
  const seed = overrides.seed ?? FIXTURE_SEED;
  const spell = castSpell(runes, { seed });
  if (!spell.ok) throw new Error('fixture spell must cast successfully');

  return {
    id: 'spell-1',
    name: 'เพลิงดวงประทุ',
    runes,
    seed,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_500_000,
    snapshot: {
      nameTH: spell.nameTH,
      archetype: spell.archetype,
      element: spell.element,
      form: spell.form,
      stats: { ...spell.stats },
      statuses: [...spell.statuses],
      tags: [...spell.tags],
    },
    ...overrides,
  };
}

function makeState(spellbook: SpellbookEntry[] = []): PersistedState {
  return {
    ...createDefaultState(),
    spellbook,
    discovery: { ...emptyDiscovery(), savedSpells: spellbook.length },
  };
}

function expectThai(message: string | null): void {
  expect(message).not.toBeNull();
  if (message === null) return;
  expect(message).toMatch(/[\u0E00-\u0E7F]/);
  expect(message.length).toBeGreaterThan(6);
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

/* ------------------------------------------------------------------ */
/* Defaults & roundtrip                                                */
/* ------------------------------------------------------------------ */

describe('loadState', () => {
  it('returns defaults when storage is empty', () => {
    const result = loadState();

    expect(result.recovered).toBe(false);
    expect(result.error).toBeNull();
    expect(result.state).toEqual(createDefaultState());
    expect(result.state.unlocked).toEqual([...STARTER_RUNE_IDS]);
    expect(result.state.settings).toEqual(createDefaultSettings());
  });

  it('saves and loads a spellbook entry unchanged', () => {
    const state = makeState([makeEntry()]);

    expect(saveState(state)).toEqual({ ok: true, error: null });

    const loaded = loadState();
    expect(loaded.recovered).toBe(false);
    expect(loaded.error).toBeNull();
    expect(loaded.state).toEqual(state);
  });

  it('roundtrips a spellbook with several entries in order', () => {
    const first = makeEntry();
    const second = makeEntry({
      id: 'spell-2',
      name: 'วายุรัศมี',
      runes: ['burst', 'orb', 'fire'],
      createdAt: 1_700_001_000_000,
      updatedAt: 1_700_001_000_000,
    });
    const state = makeState([first, second]);

    saveState(state);
    const loaded = loadState();

    expect(loaded.state.spellbook.map((entry) => entry.id)).toEqual(['spell-1', 'spell-2']);
    expect(loaded.state.spellbook[1].runes).toEqual(['burst', 'orb', 'fire']);
  });
});

/* ------------------------------------------------------------------ */
/* Corrupt storage                                                     */
/* ------------------------------------------------------------------ */

describe('loadState recovery', () => {
  it('falls back to defaults when the stored JSON is corrupt, without throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{"spellbook": [1, 2');

    expect(() => loadState()).not.toThrow();

    const result = loadState();
    expect(result.recovered).toBe(true);
    expectThai(result.error);
    expect(result.state).toEqual(createDefaultState());
  });

  it('salvages good entries when one spellbook entry is corrupt', () => {
    const good = makeEntry();
    const stored = {
      ...makeState([good]),
      spellbook: [good, { id: 'broken', name: 'ยังไม่มีรูน' }, null, 'nope', { junk: true }],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    const result = loadState();

    expect(result.recovered).toBe(true);
    expect(result.error).toBeNull();
    expect(result.state.spellbook).toHaveLength(1);
    expect(result.state.spellbook[0]).toEqual(good);
  });

  it('repairs an entry containing an unknown rune instead of losing the save', () => {
    const base = makeEntry();
    const stored = {
      ...makeState([]),
      spellbook: [{ ...base, runes: ['fire', 'not-a-rune'] }],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    const result = loadState();

    expect(result.recovered).toBe(true);
    expect(result.state.spellbook).toHaveLength(1);
    expect(result.state.spellbook[0].runes).toEqual(['fire']);
    // the stored snapshot described the old rune list, so it is regenerated
    expect(result.state.spellbook[0].snapshot.nameTH.length).toBeGreaterThan(0);
  });

  it('clamps out-of-range values instead of failing', () => {
    const base = makeEntry();
    const stored = {
      ...makeState([]),
      spellbook: [
        {
          ...base,
          name: `  ${'ก'.repeat(80)}  `,
          seed: -5,
          runes: ['fire', 'orb', 'burst', 'chain'],
          snapshot: { ...base.snapshot, stats: { ...base.snapshot.stats, power: 500 } },
        },
      ],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    const result = loadState();
    expect(result.recovered).toBe(true);
    expect(result.state.spellbook).toHaveLength(1);

    const entry = result.state.spellbook[0];
    expect(entry.name).toHaveLength(60);
    expect(entry.runes).toEqual(['fire', 'orb', 'burst']);
    expect(entry.seed).toBe(4294967291);
    expect(entry.snapshot.stats.power).toBeLessThanOrEqual(100);
  });

  it('migrates an older save version and reports recovery', () => {
    const entry = makeEntry();
    const legacy = {
      version: 1,
      spellbook: [entry],
      discovery: { totalCasts: 7 },
      unlocked: ['fire', 'water'],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy));

    const result = loadState();

    expect(result.recovered).toBe(true);
    expect(result.error).toBeNull();
    expect(result.state.version).toBe(SAVE_VERSION);
    expect(result.state.spellbook).toHaveLength(1);
    expect(result.state.discovery.totalCasts).toBe(7);
    expect(result.state.discovery.savedSpells).toBe(1);
    expect(result.state.settings).toEqual(createDefaultSettings());
    expect(result.state.unlocked).toEqual(
      expect.arrayContaining(['fire', 'water', ...STARTER_RUNE_IDS]),
    );
  });

  it('self-heals `unlocked` so the starter runes are always owned', () => {
    const state = makeState([]);
    state.unlocked = [];
    saveState(state);

    const result = loadState();

    expect(result.state.unlocked).toEqual([...STARTER_RUNE_IDS]);
    expect(result.recovered).toBe(true);
  });

  it('drops unknown rune ids from `unlocked`', () => {
    const state = makeState([]);
    state.unlocked = ['orb', 'zap'] as RuneId[];
    saveState(state);

    const result = loadState();

    expect(result.state.unlocked).not.toContain('zap');
    expect(result.state.unlocked).toContain('orb');
    expect(result.state.unlocked).toEqual(expect.arrayContaining([...STARTER_RUNE_IDS]));
  });

  it('repairs invalid settings and target ids', () => {
    const stored = {
      ...makeState([]),
      settings: { motion: 'turbo', seenIntro: 'yes', libraryCategory: 'nope', targetId: 'moon' },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

    const result = loadState();

    expect(result.recovered).toBe(true);
    expect(result.state.settings).toEqual(createDefaultSettings());
  });

  it('keeps valid settings, including a null library category', () => {
    const settings = {
      motion: 'on',
      seenIntro: true,
      libraryCategory: null,
      targetId: 'iron_anvil',
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...makeState([]), settings }));

    const result = loadState();

    expect(result.recovered).toBe(false);
    expect(result.state.settings).toEqual(settings);
  });
});

/* ------------------------------------------------------------------ */
/* Saving                                                              */
/* ------------------------------------------------------------------ */

describe('saveState', () => {
  it('reports a Thai quota message when storage is full', () => {
    const quotaError = Object.assign(new Error('quota exceeded'), {
      name: 'QuotaExceededError',
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quotaError;
    });

    const result = saveState(makeState([makeEntry()]));

    expect(result.ok).toBe(false);
    expectThai(result.error);
    expect(result.error).toMatch(/เต็ม/);
  });

  it('never throws when storage access fails for another reason', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => saveState(makeState([]))).not.toThrow();
    expect(saveState(makeState([])).ok).toBe(false);
  });

  it('clears the saved state', () => {
    saveState(makeState([makeEntry()]));
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    expect(() => clearState()).not.toThrow();

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadState().state).toEqual(createDefaultState());
  });
});

/* ------------------------------------------------------------------ */
/* Import / export                                                     */
/* ------------------------------------------------------------------ */

describe('importStateJson', () => {
  it('roundtrips an exported backup', () => {
    const state = makeState([makeEntry()]);
    const imported = importStateJson(exportStateJson(state));

    expect(imported.ok).toBe(true);
    if (imported.ok) expect(imported.state).toEqual(state);
  });

  it('rejects garbage with a Thai message and never throws', () => {
    const garbage = [
      '',
      '   ',
      '{not json',
      '[]',
      '"hello"',
      'null',
      '42',
      '{"foo":1}',
      '{"spellbook":',
    ];

    for (const raw of garbage) {
      let result: ReturnType<typeof importStateJson> | undefined;
      expect(() => {
        result = importStateJson(raw);
      }, raw).not.toThrow();

      expect(result?.ok, raw).toBe(false);
      if (result && !result.ok) expectThai(result.messageTH);
    }
  });

  it('repairs the same fields as a normal load', () => {
    const state = makeState([makeEntry()]);
    const raw = JSON.stringify({
      ...state,
      settings: { motion: 'off', seenIntro: false, libraryCategory: 'element', targetId: 'moon' },
      unlocked: [],
    });

    const imported = importStateJson(raw);

    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.state.settings.targetId).toBe('training_dummy');
    expect(imported.state.settings.libraryCategory).toBe('element');
    expect(imported.state.unlocked).toEqual([...STARTER_RUNE_IDS]);
  });
});
