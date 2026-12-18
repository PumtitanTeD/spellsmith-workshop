/**
 * Local-only opaque identifiers for spellbook entries.
 *
 * `crypto.randomUUID()` is preferred where it exists, but it is missing in
 * some embedded / non-secure-context browsers, so a timestamp + counter +
 * random fallback keeps ids unique enough for a single player's spellbook.
 */

let fallbackCounter = 0;

function fallbackId(): string {
  fallbackCounter = (fallbackCounter + 1) % 0x1000000;
  const time = Date.now().toString(36);
  const counter = fallbackCounter.toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `sp_${time}_${counter}_${random}`;
}

export function createId(): string {
  const maybeCrypto: Crypto | undefined =
    typeof globalThis.crypto === 'undefined' ? undefined : globalThis.crypto;

  if (maybeCrypto && typeof maybeCrypto.randomUUID === 'function') {
    try {
      const id = maybeCrypto.randomUUID();
      if (typeof id === 'string' && id.length > 0) return id;
    } catch {
      /* randomUUID can throw outside a secure context — fall through. */
    }
  }

  return fallbackId();
}
