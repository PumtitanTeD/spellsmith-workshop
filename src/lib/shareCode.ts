/**
 * Human-copyable, fully offline share codes.
 *
 * Grammar (single line, URL-safe, no backend):
 *
 *   code    = "SPS1" "." payload "." checksum
 *   payload = base64url( UTF-8( JSON array ) )        (RFC 4648 §5, no padding)
 *   value   = [ schemaVersion, runes, seed, name? ]
 *   checksum= first 6 lowercase hex chars of FNV-1a 32-bit over `payload`
 *
 * `runes` is the ordered rune list (1–3 ids), `seed` is a uint32 and the
 * optional `name` is a trimmed 1–60 character spell name. The version in
 * `SPS1` versions the *code format*; `schemaVersion` inside the payload
 * versions the array layout, so the two can move independently.
 *
 * Nothing here touches the network, `eval` or `Function`. Decoding is
 * total: it always returns a result object and never throws.
 */

import { isRuneId } from '../data/runes';
import { MAX_RUNES, type RuneId } from '../engine/types';
import { MAX_SPELL_NAME_LENGTH } from '../state/types';

export interface SharePayload {
  runes: RuneId[];
  seed: number;
  name?: string;
}

export type ShareDecodeResult =
  | { ok: true; payload: SharePayload; canonicalId: string }
  | { ok: false; code: ShareErrorCode; messageTH: string };

export type ShareErrorCode =
  | 'EMPTY'
  | 'BAD_FORMAT'
  | 'BAD_VERSION'
  | 'BAD_CHECKSUM'
  | 'BAD_PAYLOAD'
  | 'UNKNOWN_RUNE'
  | 'TOO_MANY_RUNES'
  | 'EMPTY_RUNES'
  | 'TOO_LONG';

export interface ShareDecodeOptions {
  /**
   * Runes the player has actually unlocked. The decoder deliberately does
   * **not** reject locked runes — the caller decides what to show — but the
   * option is part of the contract so callers can pass it today.
   */
  unlocked?: readonly RuneId[];
}

/** Literal prefix; bump only when the *container* format changes. */
const CODE_PREFIX = 'SPS1';
const PAYLOAD_SCHEMA_VERSION = 1;
const MAX_CODE_LENGTH = 512;
const CHECKSUM_LENGTH = 6;
const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const MESSAGES_TH: Readonly<Record<ShareErrorCode, string>> = {
  EMPTY: 'ยังไม่มีรหัสสูตร กรุณาวางรหัสแล้วลองอีกครั้ง',
  BAD_FORMAT: 'รูปแบบรหัสสูตรไม่ถูกต้อง ควรมีลักษณะเป็น SPS1.xxxx.yyyyyy',
  BAD_VERSION: 'รหัสสูตรนี้เป็นเวอร์ชันที่ยังไม่รองรับ กรุณาขอรหัสใหม่จากผู้เล่นอีกฝ่าย',
  BAD_CHECKSUM: 'รหัสสูตรนี้ถูกแก้ไขหรือไม่ครบถ้วน กรุณาคัดลอกมาทั้งบรรทัด',
  BAD_PAYLOAD: 'อ่านข้อมูลในรหัสสูตรไม่ได้ ข้อมูลอาจเสียหายระหว่างการส่ง',
  UNKNOWN_RUNE: 'รหัสสูตรมีรูนที่ไม่รู้จักในเวอร์ชันนี้',
  TOO_MANY_RUNES: `รหัสสูตรมีรูนเกิน ${MAX_RUNES} ช่อง ซึ่งเกินขีดจำกัดของโต๊ะเวท`,
  EMPTY_RUNES: 'รหัสสูตรนี้ไม่มีรูนอยู่เลย กรุณาใส่รูนอย่างน้อยหนึ่งรูน',
  TOO_LONG: 'รหัสสูตรยาวเกินไป กรุณาตรวจสอบว่าคัดลอกมาถูกต้อง',
};

function fail(code: ShareErrorCode): ShareDecodeResult {
  return { ok: false, code, messageTH: MESSAGES_TH[code] };
}

/* ------------------------------------------------------------------ */
/* Checksum (FNV-1a 32-bit)                                            */
/* ------------------------------------------------------------------ */

/** `payload` is base64url ASCII, so charCodeAt() is the byte value. */
function checksumOf(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0).toString(16).padStart(8, '0')).slice(0, CHECKSUM_LENGTH);
}

/* ------------------------------------------------------------------ */
/* Base64url — Uint8Array + TextEncoder, works in browser and Node     */
/* ------------------------------------------------------------------ */

function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  let index = 0;

  for (; index + 2 < bytes.length; index += 3) {
    const chunk = (bytes[index] << 16) | (bytes[index + 1] << 8) | bytes[index + 2];
    out +=
      BASE64URL_ALPHABET[(chunk >> 18) & 0x3f] +
      BASE64URL_ALPHABET[(chunk >> 12) & 0x3f] +
      BASE64URL_ALPHABET[(chunk >> 6) & 0x3f] +
      BASE64URL_ALPHABET[chunk & 0x3f];
  }

  const remaining = bytes.length - index;
  if (remaining === 1) {
    const chunk = bytes[index] << 16;
    out += BASE64URL_ALPHABET[(chunk >> 18) & 0x3f] + BASE64URL_ALPHABET[(chunk >> 12) & 0x3f];
  } else if (remaining === 2) {
    const chunk = (bytes[index] << 16) | (bytes[index + 1] << 8);
    out +=
      BASE64URL_ALPHABET[(chunk >> 18) & 0x3f] +
      BASE64URL_ALPHABET[(chunk >> 12) & 0x3f] +
      BASE64URL_ALPHABET[(chunk >> 6) & 0x3f];
  }

  return out;
}

function base64urlValue(char: string): number {
  const index = BASE64URL_ALPHABET.indexOf(char);
  if (index >= 0) return index;
  // Be forgiving with codes that were re-encoded by a standard base64 tool.
  if (char === '+') return 62;
  if (char === '/') return 63;
  return -1;
}

/** Returns `null` for anything that is not decodable base64url. */
function decodeBase64Url(input: string): Uint8Array | null {
  let text = input;
  while (text.endsWith('=')) text = text.slice(0, -1);
  if (text.length === 0) return null;
  if (text.length % 4 === 1) return null;

  const bytes: number[] = [];
  let buffer = 0;
  let bitCount = 0;

  for (let i = 0; i < text.length; i += 1) {
    const value = base64urlValue(text[i]);
    if (value < 0) return null;

    buffer = ((buffer << 6) | value) & 0xffffff;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push((buffer >> bitCount) & 0xff);
    }
  }

  return new Uint8Array(bytes);
}

function toUint32(value: number): number {
  return Math.trunc(value) >>> 0;
}

/* ------------------------------------------------------------------ */
/* Encoding                                                            */
/* ------------------------------------------------------------------ */

function assertRunes(runes: readonly RuneId[]): RuneId[] {
  if (!Array.isArray(runes) || runes.length === 0) {
    throw new Error('ต้องมีรูนอย่างน้อย 1 รูนก่อนสร้างรหัสสูตร');
  }
  if (runes.length > MAX_RUNES) {
    throw new Error(`ใส่รูนได้สูงสุด ${MAX_RUNES} ช่อง`);
  }
  for (const rune of runes) {
    if (!isRuneId(rune)) throw new Error(`ไม่รู้จักรูน "${String(rune)}"`);
  }
  return [...runes];
}

function normaliseName(name: string | undefined): string | undefined {
  if (name === undefined) return undefined;
  if (typeof name !== 'string') throw new Error('ชื่อคาถาต้องเป็นข้อความ');
  const trimmed = name.trim();
  if (trimmed.length === 0) return undefined;
  if (trimmed.length > MAX_SPELL_NAME_LENGTH) {
    throw new Error(`ชื่อคาถายาวเกิน ${MAX_SPELL_NAME_LENGTH} ตัวอักษร`);
  }
  return trimmed;
}

/**
 * Build a share code. Throws on invalid input: this is called with trusted,
 * already-validated data from the spellbook.
 */
export function encodeShareCode(input: SharePayload): string {
  if (!input || typeof input !== 'object') {
    throw new Error('ข้อมูลสำหรับสร้างรหัสสูตรไม่ถูกต้อง');
  }

  const runes = assertRunes(input.runes);

  if (typeof input.seed !== 'number' || !Number.isFinite(input.seed)) {
    throw new Error('ค่า seed ของคาถาไม่ถูกต้อง');
  }
  const seed = toUint32(input.seed);

  const name = normaliseName(input.name);

  const fields: unknown[] = [PAYLOAD_SCHEMA_VERSION, runes, seed];
  if (name !== undefined) fields.push(name);

  const bytes = new TextEncoder().encode(JSON.stringify(fields));
  const payload = encodeBase64Url(bytes);

  return `${CODE_PREFIX}.${payload}.${checksumOf(payload)}`;
}

/* ------------------------------------------------------------------ */
/* Decoding                                                            */
/* ------------------------------------------------------------------ */

const OPENING_QUOTES = new Set(['"', "'", '`', '“', '‘', '«', '„']);
const CLOSING_QUOTES = new Set(['"', "'", '`', '”', '’', '»', '“']);

/**
 * Players paste codes from chat apps, so be generous: strip wrapping quotes,
 * outer whitespace and any whitespace/newlines inside the code.
 */
function normaliseCode(raw: string): string {
  if (typeof raw !== 'string') return '';

  let text = raw.trim();
  while (
    text.length >= 2 &&
    OPENING_QUOTES.has(text[0]) &&
    CLOSING_QUOTES.has(text[text.length - 1])
  ) {
    text = text.slice(1, -1).trim();
  }

  return text.replace(/\s+/g, '');
}

function readRunes(raw: unknown): ShareDecodeResult | RuneId[] {
  if (!Array.isArray(raw)) return fail('BAD_PAYLOAD');

  const runes: RuneId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') return fail('BAD_PAYLOAD');
    if (!isRuneId(item)) return fail('UNKNOWN_RUNE');
    runes.push(item);
  }

  if (runes.length === 0) return fail('EMPTY_RUNES');
  if (runes.length > MAX_RUNES) return fail('TOO_MANY_RUNES');

  return runes;
}

function isDecodeFailure(value: ShareDecodeResult | RuneId[]): value is ShareDecodeResult {
  return !Array.isArray(value);
}

/**
 * Decode a share code. Never throws — every failure becomes a Thai message.
 *
 * Validation order: normalise → length → 3 parts → prefix/version → checksum
 * → base64url → JSON → shape → rune allowlist → rune count → seed coercion.
 */
export function decodeShareCode(
  raw: string,
  options?: ShareDecodeOptions,
): ShareDecodeResult {
  // Locked runes never invalidate a code; the caller owns that decision.
  // The option is read so the contract is explicit rather than silently ignored.
  void options?.unlocked;

  const text = normaliseCode(raw);
  if (text.length === 0) return fail('EMPTY');
  if (text.length > MAX_CODE_LENGTH) return fail('TOO_LONG');

  const parts = text.split('.');
  if (parts.length !== 3) return fail('BAD_FORMAT');

  const [prefixRaw, payload, checksumRaw] = parts;

  const prefix = prefixRaw.toUpperCase();
  if (prefix !== CODE_PREFIX) {
    return /^SPS\d+$/.test(prefix) ? fail('BAD_VERSION') : fail('BAD_FORMAT');
  }

  if (
    checksumRaw.length !== CHECKSUM_LENGTH ||
    !/^[0-9a-f]+$/i.test(checksumRaw) ||
    checksumOf(payload) !== checksumRaw.toLowerCase()
  ) {
    return fail('BAD_CHECKSUM');
  }

  const bytes = decodeBase64Url(payload);
  if (bytes === null) return fail('BAD_PAYLOAD');

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return fail('BAD_PAYLOAD');
  }

  if (!Array.isArray(parsed)) return fail('BAD_PAYLOAD');
  if (parsed[0] !== PAYLOAD_SCHEMA_VERSION) return fail('BAD_PAYLOAD');

  const rawSeed: unknown = parsed[2];
  if (typeof rawSeed !== 'number' || !Number.isFinite(rawSeed)) return fail('BAD_PAYLOAD');

  const rawName: unknown = parsed.length > 3 ? parsed[3] : undefined;
  if (rawName !== undefined && typeof rawName !== 'string') return fail('BAD_PAYLOAD');

  const runeResult = readRunes(parsed[1]);
  if (isDecodeFailure(runeResult)) return runeResult;

  const payloadOut: SharePayload = {
    runes: runeResult,
    seed: toUint32(rawSeed),
  };

  const name = rawName === undefined ? undefined : rawName.trim().slice(0, MAX_SPELL_NAME_LENGTH);
  if (name !== undefined && name.length > 0) payloadOut.name = name;

  return {
    ok: true,
    payload: payloadOut,
    canonicalId: runeResult.join('>'),
  };
}
