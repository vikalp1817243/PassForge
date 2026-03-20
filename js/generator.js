/* ═══════════════════════════════════════════
   generator.js — Password generation engine
   4 modes: 8 / 12 / 18 / 24 characters
   ═══════════════════════════════════════════ */

'use strict';

const Generator = (() => {
  const {
    UPPERCASE, LOWERCASE, DIGITS, SYMBOLS, ALL_CHARS,
    secureRandom, secureRandomChars, secureShuffle, guaranteedCategoryChars,
  } = CryptoUtils;

  /* ── Mini EFF-style wordlist (200 common, memorable words) ── */
  const WORDLIST = [
    'anchor','basket','breeze','bridge','canyon','castle','cipher','cliff',
    'cloud','comet','coral','crane','crest','crown','dagger','dawn',
    'delta','desert','dragon','dream','drift','eagle','ember','falcon',
    'fern','flame','flint','forge','frost','galaxy','garden','glacier',
    'globe','grain','grove','hawk','haven','honey','horizon','island',
    'ivory','jade','java','jewel','jungle','karma','kite','knight',
    'lagoon','lantern','lemon','light','lily','lotus','lunar','maple',
    'marble','meadow','meteor','mist','moon','mosaic','nebula','north',
    'oasis','ocean','olive','onyx','orbit','orchid','otter','palm',
    'pearl','phoenix','pilot','pine','pixel','planet','plume','polar',
    'prism','pulse','quartz','quest','raven','reef','ridge','river',
    'robin','rocket','rose','ruby','sage','sail','salmon','shadow',
    'shield','sierra','silk','silver','solar','spark','spire','spruce',
    'star','steel','stone','storm','summit','swift','thorn','tiger',
    'torch','trail','tulip','turbo','valley','velvet','violet','viper',
    'vivid','walnut','wave','willow','wind','winter','wren','zenith',
    'azure','blaze','bolt','bravo','cedar','chalk','charm','cider',
    'cobalt','copper','daisy','dune','echo','elm','fable','fig',
    'gale','gem','glow','gold','harbor','haze','iris','ivy',
    'jasper','lake','lark','lime','lynx','magnet','nectar','nimbus',
    'nova','oak','opal','peak','plum','rain','reed','ripple',
    'sage','sand','satin','scope','shell','slate','snow','sonic',
    'surf','teal','tempo','terra','tide','timber','tropic','umber',
    'veil','vertex','vine','volt','warp','wheat','wisp','yarn',
    'zeal','zinc','acorn','arrow','birch','bloom','cape','clover',
    'cove','dew','flare','glen','heron','inlet','knoll','lava',
  ];

  /* ── Pronounceable syllable generator ── */
  const CONSONANTS  = 'bcdfghjklmnprstvwz';
  const VOWELS      = 'aeiou';

  function randomSyllable() {
    // CV or CVC pattern
    let syl = CONSONANTS[secureRandom(CONSONANTS.length)]
            + VOWELS[secureRandom(VOWELS.length)];
    if (secureRandom(2) === 0) {
      syl += CONSONANTS[secureRandom(CONSONANTS.length)];
    }
    return syl;
  }

  /* ── Helper: normalize user words ── */
  function normalizeWords(input) {
    if (!input || !input.trim()) return [];
    return input.split(/[,\s]+/)
      .map(w => w.trim().toLowerCase())
      .filter(w => w.length > 0);
  }

  /* ── Helper: place chars at positions based on placement preference ── */
  function placeAtPositions(baseArr, insertChars, placement) {
    const result = [...baseArr];
    const chars  = [...insertChars];

    if (placement === 'even') {
      let ci = 0;
      for (let i = 0; i < result.length && ci < chars.length; i += 2) {
        result[i] = chars[ci++];
      }
    } else if (placement === 'odd') {
      let ci = 0;
      for (let i = 1; i < result.length && ci < chars.length; i += 2) {
        result[i] = chars[ci++];
      }
    } else {
      // random placement
      const positions = [];
      for (let i = 0; i < result.length; i++) positions.push(i);
      secureShuffle(positions);
      for (let ci = 0; ci < chars.length && ci < positions.length; ci++) {
        result[positions[ci]] = chars[ci];
      }
    }
    return result;
  }

  /* ── Build custom char pool from options ── */
  function buildPool(opts) {
    if (!opts) return ALL_CHARS;
    let pool = '';
    if (opts.upper !== false) pool += UPPERCASE;
    if (opts.lower !== false) pool += LOWERCASE;
    if (opts.digits !== false) pool += DIGITS;
    if (opts.symbols !== false) pool += SYMBOLS;
    return pool || LOWERCASE; // fallback to lowercase if all off
  }

  function guaranteedFromOpts(opts) {
    if (!opts) return guaranteedCategoryChars();
    const g = [];
    if (opts.upper !== false) g.push(UPPERCASE[secureRandom(UPPERCASE.length)]);
    if (opts.lower !== false) g.push(LOWERCASE[secureRandom(LOWERCASE.length)]);
    if (opts.digits !== false) g.push(DIGITS[secureRandom(DIGITS.length)]);
    if (opts.symbols !== false) g.push(SYMBOLS[secureRandom(SYMBOLS.length)]);
    return g.length > 0 ? g : [LOWERCASE[secureRandom(LOWERCASE.length)]];
  }

  /* ════════════════════════
     MODE 1 — 8 Characters
     Pure random, category-guaranteed
     ════════════════════════ */
  function generate8(charOpts) {
    const pool = buildPool(charOpts);
    const required = guaranteedFromOpts(charOpts);
    const extra = secureRandomChars(8 - required.length, pool).split('');
    const all = [...required, ...extra];
    secureShuffle(all);
    return all.join('');
  }

  /* ════════════════════════
     MODE 2 — 12 Characters
     User-word "salting"
     ════════════════════════ */
  function generate12(userInput, placement, charOpts) {
    const TARGET = 12;
    const pool   = buildPool(charOpts);
    const words  = normalizeWords(userInput);
    let userChars = words.join('').split('');

    // Truncate user chars if too long (leave room for at least 4 random)
    if (userChars.length > TARGET - 4) {
      userChars = userChars.slice(0, TARGET - 4);
    }

    // Fill remaining slots with random chars (category-guaranteed + random)
    const remaining = TARGET - userChars.length;
    const required  = guaranteedFromOpts(charOpts);
    const extraCount = Math.max(0, remaining - required.length);
    const extra = secureRandomChars(extraCount, pool).split('');
    const randomChars = [...required, ...extra].slice(0, remaining);

    // Build base array of random chars, then place user chars
    if (userChars.length === 0) {
      // No user word — pure random
      const all = [...randomChars, ...secureRandomChars(TARGET - randomChars.length, pool).split('')];
      secureShuffle(all);
      return all.slice(0, TARGET).join('');
    }

    // Start with random fill
    const base = secureRandomChars(TARGET, pool).split('');
    // Overwrite some positions with user chars based on placement
    const result = placeAtPositions(base, userChars, placement);

    // Ensure category coverage: inject guaranteed chars into remaining spots
    const usedPositions = new Set();
    if (placement === 'even') {
      for (let i = 0; i < userChars.length * 2 && i < TARGET; i += 2) usedPositions.add(i);
    } else if (placement === 'odd') {
      for (let i = 1; i < userChars.length * 2 + 1 && i < TARGET; i += 2) usedPositions.add(i);
    }
    const freeSlots = [];
    for (let i = 0; i < TARGET; i++) {
      if (!usedPositions.has(i)) freeSlots.push(i);
    }
    secureShuffle(freeSlots);
    for (let g = 0; g < required.length && g < freeSlots.length; g++) {
      result[freeSlots[g]] = required[g];
    }

    return result.join('');
  }

  /* ════════════════════════
     MODE 3 — 18 Characters
     Syllabic + entropy + user words
     ════════════════════════ */
  function generate18(userInput, placement, charOpts) {
    const TARGET = 18;
    const pool   = buildPool(charOpts);
    const words  = normalizeWords(userInput);
    const userStr = words.join('');
    let userChars = userStr.split('');

    if (userChars.length > 6) userChars = userChars.slice(0, 6);

    // Generate syllabic filling
    let syllables = '';
    while (syllables.length < TARGET - userChars.length - 4) {
      syllables += randomSyllable();
    }
    syllables = syllables.slice(0, TARGET - userChars.length - 4);

    // Add entropy: guaranteed categories
    const required = guaranteedFromOpts(charOpts);
    const base = (syllables + required.join('')).split('');

    // Pad to TARGET length
    while (base.length < TARGET) {
      base.push(pool[secureRandom(pool.length)]);
    }

    // Place user chars
    const result = placeAtPositions(base.slice(0, TARGET), userChars, placement);
    return result.join('');
  }

  /* ════════════════════════
     MODE 4 — 24 Characters
     Passphrase / Diceware
     ════════════════════════ */
  function generate24(userInput, placement, charOpts) {
    const pool  = buildPool(charOpts);
    const words = normalizeWords(userInput);
    const GLUE_CHARS = '!@#$%^&*-_=+.~';

    // Pick 3-4 random dictionary words
    const numDictWords = words.length > 0 ? 3 : 4;
    const dictWords = [];
    const usedIndices = new Set();
    while (dictWords.length < numDictWords) {
      const idx = secureRandom(WORDLIST.length);
      if (!usedIndices.has(idx)) {
        usedIndices.add(idx);
        dictWords.push(WORDLIST[idx]);
      }
    }

    // Weave user words with dict words
    let allWords;
    if (words.length > 0) {
      allWords = [];
      const combined = [...words.slice(0, 2), ...dictWords];
      secureShuffle(combined);
      allWords = combined;
    } else {
      allWords = dictWords;
    }

    // Join with random glue
    const parts = [];
    for (let i = 0; i < allWords.length; i++) {
      parts.push(allWords[i]);
      if (i < allWords.length - 1) {
        parts.push(GLUE_CHARS[secureRandom(GLUE_CHARS.length)]);
      }
    }

    let result = parts.join('');

    // Add a random digit and symbol somewhere for category coverage
    const digit  = DIGITS[secureRandom(DIGITS.length)];
    const symbol = SYMBOLS[secureRandom(SYMBOLS.length)];
    result += digit + symbol;

    // Trim or pad to at least 24 characters
    if (result.length < 24) {
      result += secureRandomChars(24 - result.length, pool);
    }

    // If way too long, trim (keep readable)
    if (result.length > 32) {
      result = result.slice(0, 30);
    }

    return result;
  }

  /* ── Public generate entry point ── */
  function generate(length, userInput, placement, charOpts) {
    switch (length) {
      case 8:  return generate8(charOpts);
      case 12: return generate12(userInput, placement, charOpts);
      case 18: return generate18(userInput, placement, charOpts);
      case 24: return generate24(userInput, placement, charOpts);
      default: return generate8(charOpts);
    }
  }

  /* ── Entropy estimate (rough) ── */
  function estimateEntropy(password) {
    let poolSize = 0;
    if (/[a-z]/.test(password)) poolSize += 26;
    if (/[A-Z]/.test(password)) poolSize += 26;
    if (/[0-9]/.test(password)) poolSize += 10;
    if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;
    return Math.floor(Math.log2(Math.pow(poolSize, password.length)));
  }

  return { generate, estimateEntropy };
})();
