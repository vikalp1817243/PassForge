/* ═══════════════════════════════════════════
   SentinelString Extension — popup.js
   Self-contained generator + checker
   ═══════════════════════════════════════════ */

'use strict';

(function () {

  /* ── Crypto helpers ── */
  const UPPER   = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const LOWER   = 'abcdefghijklmnopqrstuvwxyz';
  const DIGITS  = '0123456789';
  const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?/~';
  const ALL     = UPPER + LOWER + DIGITS + SYMBOLS;

  const CONSONANTS = 'bcdfghjklmnprstvwz';
  const VOWELS     = 'aeiou';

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
  ];

  function secureRandom(max) {
    if (max <= 0) return 0;
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xFFFFFFFF / max) * max;
    let v;
    do { crypto.getRandomValues(arr); v = arr[0]; } while (v >= limit);
    return v % max;
  }

  function randChars(n, set) {
    set = set || ALL;
    let s = '';
    for (let i = 0; i < n; i++) s += set[secureRandom(set.length)];
    return s;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = secureRandom(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function guaranteed() {
    return [
      UPPER[secureRandom(UPPER.length)],
      LOWER[secureRandom(LOWER.length)],
      DIGITS[secureRandom(DIGITS.length)],
      SYMBOLS[secureRandom(SYMBOLS.length)],
    ];
  }

  function syllable() {
    let s = CONSONANTS[secureRandom(CONSONANTS.length)] + VOWELS[secureRandom(VOWELS.length)];
    if (secureRandom(2) === 0) s += CONSONANTS[secureRandom(CONSONANTS.length)];
    return s;
  }

  /* ── Generator modes ── */
  function gen8() {
    const g = guaranteed();
    const e = randChars(4, ALL).split('');
    return shuffle([...g, ...e]).join('');
  }

  function gen12() {
    const g = guaranteed();
    const e = randChars(8, ALL).split('');
    return shuffle([...g, ...e]).join('');
  }

  function gen18() {
    const g = guaranteed();
    let syls = '';
    while (syls.length < 10) syls += syllable();
    syls = syls.slice(0, 10);
    const base = [...syls.split(''), ...g, ...randChars(4, ALL).split('')];
    return shuffle(base).slice(0, 18).join('');
  }

  function gen24() {
    const glue = '!@#$%^&*-_=+.~';
    const words = [];
    const used = new Set();
    while (words.length < 4) {
      const i = secureRandom(WORDLIST.length);
      if (!used.has(i)) { used.add(i); words.push(WORDLIST[i]); }
    }
    const parts = [];
    words.forEach((w, i) => {
      parts.push(w);
      if (i < words.length - 1) parts.push(glue[secureRandom(glue.length)]);
    });
    let r = parts.join('') + DIGITS[secureRandom(DIGITS.length)] + SYMBOLS[secureRandom(SYMBOLS.length)];
    if (r.length < 24) r += randChars(24 - r.length, ALL);
    return r;
  }

  function generate(len) {
    switch (len) {
      case 8:  return gen8();
      case 12: return gen12();
      case 18: return gen18();
      case 24: return gen24();
      default: return gen8();
    }
  }

  /* ── DOM ── */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  let selectedLen = 8;
  let clipTimer = null;
  let currentPass = '';

  const LABELS = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];

  function init() {
    // Tab switching
    $$('.tab').forEach(t => {
      t.addEventListener('click', () => {
        $$('.tab').forEach(x => x.classList.remove('active'));
        $$('.panel').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        $('#panel' + capitalize(t.dataset.tab)).classList.add('active');
      });
    });

    // Length buttons
    $$('.len-btn').forEach(b => {
      b.addEventListener('click', () => {
        $$('.len-btn').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        selectedLen = parseInt(b.dataset.len, 10);
      });
    });

    // Generate
    $('#btnGenerate').addEventListener('click', doGenerate);
    $('#btnRegen').addEventListener('click', doGenerate);
    $('#btnCopy').addEventListener('click', doCopy);

    // Checker
    let debounce = null;
    $('#checkInput').addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(doCheck, 150);
    });

    // Toggle visibility
    $('#btnToggleVis').addEventListener('click', () => {
      const inp = $('#checkInput');
      const isPass = inp.type === 'password';
      inp.type = isPass ? 'text' : 'password';
      $('#btnToggleVis').classList.toggle('vis-on', isPass);
    });
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function doGenerate() {
    currentPass = generate(selectedLen);
    $('#passOut').value = currentPass;
    $('#output').style.display = 'block';
    const pool = (/[a-z]/.test(currentPass) ? 26 : 0) + (/[A-Z]/.test(currentPass) ? 26 : 0)
               + (/[0-9]/.test(currentPass) ? 10 : 0) + (/[^a-zA-Z0-9]/.test(currentPass) ? 32 : 0);
    const bits = Math.floor(Math.log2(Math.pow(pool, currentPass.length)));
    $('#outputMeta').textContent = `~${bits} bits · ${currentPass.length} chars`;
    $('#output').style.animation = 'none';
    $('#output').offsetHeight;
    $('#output').style.animation = 'fadeUp .25s ease';
    toast('🔑 Generated!');
  }

  async function doCopy() {
    if (!currentPass) return;
    try {
      await navigator.clipboard.writeText(currentPass);
      toast('📋 Copied! Clears in 30s');
      clearTimeout(clipTimer);
      clipTimer = setTimeout(async () => {
        try { await navigator.clipboard.writeText(''); } catch (_) {}
        toast('🧹 Clipboard cleared');
      }, 30000);
    } catch (_) {
      $('#passOut').select();
      document.execCommand('copy');
      toast('📋 Copied');
    }
  }

  function doCheck() {
    const pw = $('#checkInput').value;
    if (!pw) { $('#strengthArea').style.display = 'none'; return; }

    if (typeof zxcvbn === 'undefined') {
      setTimeout(doCheck, 200);
      return;
    }

    const r = zxcvbn(pw);
    $('#strengthArea').style.display = 'block';

    $('#strBar').setAttribute('data-s', r.score);
    $('#strLabel').textContent = LABELS[r.score];
    $('#strLabel').setAttribute('data-s', r.score);
    $('#strTime').textContent = '⏱ ' + (r.crack_times_display?.offline_slow_hashing_1e4_per_second || '—');

    const fb = $('#strFeedback');
    fb.innerHTML = '';
    const msgs = [];
    if (r.feedback?.warning) msgs.push(r.feedback.warning);
    if (r.feedback?.suggestions) msgs.push(...r.feedback.suggestions);
    if (msgs.length === 0) msgs.push('No weaknesses detected.');
    msgs.forEach(m => {
      const li = document.createElement('li');
      li.textContent = m;
      fb.appendChild(li);
    });
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* Boot */
  document.addEventListener('DOMContentLoaded', init);
})();
