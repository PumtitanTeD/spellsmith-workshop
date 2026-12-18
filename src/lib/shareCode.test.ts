import { describe, expect, it } from 'vitest';

import type { RuneId } from '../engine/types';
import {
  decodeShareCode,
  encodeShareCode,
  type ShareDecodeResult,
  type ShareErrorCode,
} from './shareCode';

/* ------------------------------------------------------------------ */
/* Test-side helpers — deliberately independent of the implementation  */
/* ------------------------------------------------------------------ */

/** Independent FNV-1a 32-bit, first 6 lowercase hex chars. */
function fnv1a6(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(payload: string): string {
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  return new TextDecoder().decode(Uint8Array.from(atob(padded), (char) => char.charCodeAt(0)));
}

/** Build a code with a *valid* checksum for an arbitrary payload JSON. */
function codeFromJson(json: string): string {
  const payload = toBase64Url(json);
  return `SPS1.${payload}.${fnv1a6(payload)}`;
}

function codeFromFields(fields: unknown[]): string {
  return codeFromJson(JSON.stringify(fields));
}

function expectFailure(result: ShareDecodeResult, code: ShareErrorCode): void {
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.code).toBe(code);
  expect(result.messageTH).toMatch(/[\u0E00-\u0E7F]/);
  expect(result.messageTH.length).toBeGreaterThan(6);
}

/* ------------------------------------------------------------------ */
/* Roundtrip                                                           */
/* ------------------------------------------------------------------ */

describe('encodeShareCode / decodeShareCode roundtrip', () => {
  it('preserves rune order, seed and a Thai name', () => {
    const code = encodeShareCode({
      runes: ['orb', 'fire', 'burst'],
      seed: 1234567,
      name: 'เพลิงวายุ',
    });

    const result = decodeShareCode(code);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.payload.runes).toEqual(['orb', 'fire', 'burst']);
    expect(result.payload.seed).toBe(1234567);
    expect(result.payload.name).toBe('เพลิงวายุ');
    expect(result.canonicalId).toBe('orb>fire>burst');
  });

  it('emits the documented grammar and is URL-safe', () => {
    const code = encodeShareCode({ runes: ['water', 'ring'], seed: 0 });
    expect(code).toMatch(/^SPS1\.[A-Za-z0-9_-]+\.[0-9a-f]{6}$/);
    expect(code).not.toContain('=');
    expect(code).not.toContain('+');
    expect(code).not.toContain('/');
  });

  it('omits the name element when there is no name', () => {
    const code = encodeShareCode({ runes: ['ice', 'beam'], seed: 42 });
    const payload = JSON.parse(fromBase64Url(code.split('.')[1])) as unknown[];
    expect(payload).toHaveLength(3);
    expect(decodeShareCode(code)).toMatchObject({
      ok: true,
      payload: { runes: ['ice', 'beam'], seed: 42 },
      canonicalId: 'ice>beam',
    });
  });

  it('trims the name and treats a blank name as absent', () => {
    const named = decodeShareCode(
      encodeShareCode({ runes: ['fire'], seed: 1, name: '   ประทุ   ' }),
    );
    expect(named.ok && named.payload.name).toBe('ประทุ');

    const blank = decodeShareCode(encodeShareCode({ runes: ['fire'], seed: 1, name: '   ' }));
    expect(blank.ok && blank.payload.name).toBeUndefined();
  });

  it('roundtrips a uint32 seed at both ends of the range', () => {
    for (const seed of [0, 1, 4294967295]) {
      const result = decodeShareCode(encodeShareCode({ runes: ['earth', 'spike'], seed }));
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.payload.seed).toBe(seed);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Tolerance                                                           */
/* ------------------------------------------------------------------ */

describe('decodeShareCode tolerance', () => {
  const code = encodeShareCode({ runes: ['orb', 'fire', 'burst'], seed: 99, name: 'ทดสอบ' });

  it('accepts surrounding whitespace and newlines', () => {
    const result = decodeShareCode(`\n   ${code}   \n`);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.runes).toEqual(['orb', 'fire', 'burst']);
  });

  it('accepts a code broken across several lines', () => {
    const broken = `${code.slice(0, 8)}\n${code.slice(8, 20)} \n ${code.slice(20)}`;
    const result = decodeShareCode(broken);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.canonicalId).toBe('orb>fire>burst');
  });

  it('accepts straight and typographic quotes around the code', () => {
    for (const wrapped of [`"${code}"`, `'${code}'`, `“${code}”`, `«${code}»`]) {
      const result = decodeShareCode(wrapped);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.payload.name).toBe('ทดสอบ');
    }
  });

  it('accepts an upper-case prefix', () => {
    const result = decodeShareCode(code.replace(/^SPS1/, 'sps1'));
    expect(result.ok).toBe(true);
  });

  it('does not reject locked runes when `unlocked` is supplied', () => {
    const result = decodeShareCode(code, { unlocked: [] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.runes).toEqual(['orb', 'fire', 'burst']);
  });

  it('clamps an over-long name in the payload instead of failing', () => {
    const longName = 'ก'.repeat(80);
    const result = decodeShareCode(codeFromFields([1, ['fire'], 7, longName]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.name).toHaveLength(60);
  });
});

/* ------------------------------------------------------------------ */
/* Every error code is reachable                                       */
/* ------------------------------------------------------------------ */

describe('decodeShareCode errors', () => {
  const valid = encodeShareCode({ runes: ['fire', 'orb'], seed: 5 });

  it('reports EMPTY for blank input', () => {
    expectFailure(decodeShareCode(''), 'EMPTY');
    expectFailure(decodeShareCode('   \n '), 'EMPTY');
    expectFailure(decodeShareCode('""'), 'EMPTY');
  });

  it('reports TOO_LONG beyond 512 characters', () => {
    expectFailure(decodeShareCode(`SPS1.${'A'.repeat(600)}.abcdef`), 'TOO_LONG');
  });

  it('reports BAD_FORMAT when there are not exactly three parts', () => {
    expectFailure(decodeShareCode('hello there'), 'BAD_FORMAT');
    expectFailure(decodeShareCode('SPS1'), 'BAD_FORMAT');
    expectFailure(decodeShareCode('SPS1.only-payload'), 'BAD_FORMAT');
    expectFailure(decodeShareCode('SPS1.a.b.c'), 'BAD_FORMAT');
  });

  it('reports BAD_VERSION for a non-SPS1 container version', () => {
    expectFailure(decodeShareCode('SPS2.abc.def123'), 'BAD_VERSION');
    expectFailure(decodeShareCode('SPS9.abc.def123'), 'BAD_VERSION');
  });

  it('reports BAD_CHECKSUM for a corrupted or mismatched checksum', () => {
    const flipped = `${valid.slice(0, -1)}${valid.endsWith('0') ? '1' : '0'}`;
    expectFailure(decodeShareCode(flipped), 'BAD_CHECKSUM');
    expectFailure(decodeShareCode(valid.replace(/\.([0-9a-f]{6})$/, '.000000')), 'BAD_CHECKSUM');
    expectFailure(decodeShareCode('SPS1.abc.def'), 'BAD_CHECKSUM');
  });

  it('reports BAD_CHECKSUM when the payload is swapped for another spell', () => {
    // Same container as `valid`, but the payload encodes a different rune
    // list while the old checksum is kept. The checksum must catch it.
    const swappedPayload = toBase64Url(JSON.stringify([1, ['fire', 'orb', 'burst'], 5]));
    const checksum = valid.split('.')[2];
    expectFailure(decodeShareCode(`SPS1.${swappedPayload}.${checksum}`), 'BAD_CHECKSUM');
  });

  it('reports BAD_PAYLOAD for garbage base64url', () => {
    expectFailure(decodeShareCode(`SPS1.@@@.${fnv1a6('@@@')}`), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(`SPS1.====.${fnv1a6('====')}`), 'BAD_PAYLOAD');
  });

  it('reports BAD_PAYLOAD when the decoded JSON is not a valid array', () => {
    expectFailure(decodeShareCode(codeFromJson('not json at all')), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(codeFromJson('hello')), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(codeFromJson('{"runes":["fire"]}')), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(codeFromJson('[2,["fire"],5]')), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(codeFromJson('[1,["fire"],"5"]')), 'BAD_PAYLOAD');
    expectFailure(decodeShareCode(codeFromJson('[1,["fire"],5,42]')), 'BAD_PAYLOAD');
  });

  it('reports EMPTY_RUNES when the payload has no runes', () => {
    expectFailure(decodeShareCode(codeFromFields([1, [], 5])), 'EMPTY_RUNES');
  });

  it('reports TOO_MANY_RUNES when the payload has four runes', () => {
    expectFailure(
      decodeShareCode(codeFromFields([1, ['fire', 'orb', 'burst', 'chain'], 5])),
      'TOO_MANY_RUNES',
    );
  });

  it('reports UNKNOWN_RUNE for a rune id this build does not know', () => {
    expectFailure(decodeShareCode(codeFromFields([1, ['fire', 'zap'], 5])), 'UNKNOWN_RUNE');
    expectFailure(decodeShareCode(codeFromFields([1, ['fire', 7], 5])), 'BAD_PAYLOAD');
  });

  it('reaches all nine declared error codes', () => {
    const samples: Array<[string, ShareErrorCode]> = [
      ['', 'EMPTY'],
      [`SPS1.${'A'.repeat(600)}.abcdef`, 'TOO_LONG'],
      ['SPS1.a.b.c', 'BAD_FORMAT'],
      ['SPS2.a.bcd123', 'BAD_VERSION'],
      ['SPS1.abc.def', 'BAD_CHECKSUM'],
      [codeFromJson('hello'), 'BAD_PAYLOAD'],
      [codeFromFields([1, ['zap'], 1]), 'UNKNOWN_RUNE'],
      [codeFromFields([1, ['fire', 'orb', 'burst', 'chain'], 1]), 'TOO_MANY_RUNES'],
      [codeFromFields([1, [], 1]), 'EMPTY_RUNES'],
    ];

    const seen = new Set<ShareErrorCode>();
    for (const [input, expected] of samples) {
      const result = decodeShareCode(input);
      expectFailure(result, expected);
      seen.add(expected);
    }
    expect(seen.size).toBe(9);
  });
});

/* ------------------------------------------------------------------ */
/* Seed coercion                                                       */
/* ------------------------------------------------------------------ */

describe('decodeShareCode seed handling', () => {
  it('coerces decimals and negatives to uint32', () => {
    const decimal = decodeShareCode(codeFromFields([1, ['fire'], 1234.9]));
    expect(decimal.ok && decimal.payload.seed).toBe(1234);

    const negative = decodeShareCode(codeFromFields([1, ['fire'], -1]));
    expect(negative.ok && negative.payload.seed).toBe(4294967295);
  });
});

/* ------------------------------------------------------------------ */
/* encodeShareCode rejects untrusted input (trusted-data contract)     */
/* ------------------------------------------------------------------ */

describe('encodeShareCode validation', () => {
  it('throws for empty, too many or unknown runes', () => {
    expect(() => encodeShareCode({ runes: [], seed: 1 })).toThrow();
    expect(() =>
      encodeShareCode({ runes: ['fire', 'orb', 'burst', 'chain'], seed: 1 }),
    ).toThrow();
    const unknownRunes = ['fire', 'zap'] as RuneId[];
    expect(() => encodeShareCode({ runes: unknownRunes, seed: 1 })).toThrow();
  });

  it('throws for an over-long name and a non-finite seed', () => {
    expect(() =>
      encodeShareCode({ runes: ['fire'], seed: 1, name: 'ก'.repeat(61) }),
    ).toThrow();
    expect(() => encodeShareCode({ runes: ['fire'], seed: Number.NaN })).toThrow();
    expect(() => encodeShareCode({ runes: ['fire'], seed: Number.POSITIVE_INFINITY })).toThrow();
  });
});

/* ------------------------------------------------------------------ */
/* Fuzz: decoding never throws                                         */
/* ------------------------------------------------------------------ */

describe('decodeShareCode fuzz', () => {
  const MALFORMED = [
    '',
    ' ',
    '\t\n',
    'spellsmith',
    'SPS1',
    'SPS1.',
    'SPS1..',
    'SPS1...',
    'SPS1.a',
    'SPS1.a.b',
    'SPS1.a.b.c',
    'SPS1.a.b.c.d',
    'SPS2.abc.def',
    'sps1.abc.def',
    'SPS1.@@@.abcdef',
    'SPS1.====.123456',
    'SPS1.-_-.-_-',
    'SPS1.abc.def\n',
    'SPS1.abc.def extra',
    '#SPS1.abc.def',
    '“SPS1.abc.def”',
    '{"code":"SPS1.abc.def"}',
    `SPS1.${'A'.repeat(600)}.123456`,
    'รหัสสูตรของฉัน',
  ];

  it('returns a failure result for every malformed string, never throws', () => {
    for (const input of MALFORMED) {
      let result: ShareDecodeResult | undefined;
      expect(() => {
        result = decodeShareCode(input);
      }, input).not.toThrow();

      expect(result?.ok, input).toBe(false);
      if (result && !result.ok) {
        expect(result.messageTH, input).toMatch(/[\u0E00-\u0E7F]/);
      }
    }
  });
});
