/* ═══════════════════════════════════════════
   crypto-utils.js — Web Crypto API helpers
   ═══════════════════════════════════════════ */

'use strict';

const CryptoUtils = (() => {
  const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
  const DIGITS    = '0123456789';
  const SYMBOLS   = '!@#$%^&*()-_=+[]{}|;:,.<>?/~';
  const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

  /**
   * Cryptographically secure random integer in [0, max).
   * Uses rejection sampling to eliminate modulo bias.
   */
  function secureRandom(max) {
    if (max <= 0) return 0;
    const array = new Uint32Array(1);
    const limit = Math.floor(0xFFFFFFFF / max) * max; // rejection threshold
    let val;
    do {
      crypto.getRandomValues(array);
      val = array[0];
    } while (val >= limit);
    return val % max;
  }

  /**
   * Generate a string of `length` random characters from `charset`.
   */
  function secureRandomChars(length, charset) {
    charset = charset || ALL_CHARS;
    const arr = [];
    for (let i = 0; i < length; i++) {
      arr.push(charset[secureRandom(charset.length)]);
    }
    return arr.join('');
  }

  /**
   * Shuffle an array in-place using Fisher-Yates (with crypto randomness).
   */
  function secureShuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = secureRandom(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /**
   * Overwrite a typed array with random bytes, then zero it.
   */
  function wipeArray(arr) {
    if (arr && arr.length && typeof arr.fill === 'function') {
      crypto.getRandomValues(new Uint8Array(arr.buffer || arr));
      arr.fill(0);
    }
  }

  /**
   * Pick one random char from each required category
   * to guarantee category coverage.
   */
  function guaranteedCategoryChars() {
    return [
      UPPERCASE[secureRandom(UPPERCASE.length)],
      LOWERCASE[secureRandom(LOWERCASE.length)],
      DIGITS[secureRandom(DIGITS.length)],
      SYMBOLS[secureRandom(SYMBOLS.length)],
    ];
  }

  return {
    UPPERCASE, LOWERCASE, DIGITS, SYMBOLS, ALL_CHARS,
    secureRandom,
    secureRandomChars,
    secureShuffle,
    wipeArray,
    guaranteedCategoryChars,
  };
})();
