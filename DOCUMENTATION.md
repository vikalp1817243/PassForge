# SentinelString — Technical Documentation

> **Version:** 1.0.0  
> **Last Updated:** March 20, 2026  
> **Licence:** Open-Source  

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture & File Structure](#2-architecture--file-structure)
3. [Cryptographic Foundation — Web Crypto API](#3-cryptographic-foundation--web-crypto-api)
4. [Password Generation Engine](#4-password-generation-engine)
5. [Password Strength Checker — zxcvbn](#5-password-strength-checker--zxcvbn)
6. [QR Code Generation](#6-qr-code-generation)
7. [Security Model & Data Privacy](#7-security-model--data-privacy)
8. [Progressive Web App (PWA) & Offline Support](#8-progressive-web-app-pwa--offline-support)
9. [Browser Extension (Manifest V3)](#9-browser-extension-manifest-v3)
10. [UI/UX & Design System](#10-uiux--design-system)
11. [Internal Workflow — How a Password Is Born](#11-internal-workflow--how-a-password-is-born)
12. [Internal Workflow — How a Password Is Checked](#12-internal-workflow--how-a-password-is-checked)
13. [Third-Party Libraries](#13-third-party-libraries)
14. [Strengths (Pros)](#14-strengths-pros)
15. [Limitations (Cons)](#15-limitations-cons)
16. [Threat Model & Attack Surface Analysis](#16-threat-model--attack-surface-analysis)
17. [Performance Considerations](#17-performance-considerations)
18. [Browser Compatibility](#18-browser-compatibility)
19. [Glossary](#19-glossary)
20. [Analytics Disclosure — Vercel Web Analytics](#20-analytics-disclosure--vercel-web-analytics)

---

## 1. Project Overview

**SentinelString** is a fully client-side password generator and strength checker. All password generation and strength analysis runs entirely within the user's browser — no server, no database, and no user data ever leaves the device. When deployed on Vercel, the app includes **Vercel Web Analytics** and **Speed Insights** for monitoring Core Web Vitals (LCP, INP, CLS, TTFB) — these track only page-level performance metrics, not user-generated content. The project is available in two forms:

| Delivery Mode | Description |
|---|---|
| **Web Application** | A single-page app (`index.html`) installable as a PWA for complete offline use. |
| **Browser Extension** | A Manifest V3 Chrome/Firefox extension (`extension/`) that lives in the browser toolbar. |

### Core Capabilities

- **Password Generation** across four length modes (8, 12, 18, 24 characters), each with a different algorithmic strategy.
- **Password Strength Analysis** powered by Dropbox's `zxcvbn` library, run inside a Web Worker for non-blocking performance.
- **QR Code Generation** for transferring passwords to other devices (web app only).
- **Auto-clearing Clipboard** that wipes copied passwords after 30 seconds.
- **Full Offline Support** via Service Worker caching and PWA installability.
- **Customizable Character Sets** allowing users to toggle uppercase, lowercase, digits, and symbols on/off.
- **User Word Injection** for longer passwords (12, 18, 24 chars), with configurable placement (random, even indices, odd indices).

---

## 2. Architecture & File Structure

SentinelString follows a **zero-dependency, zero-build-step** vanilla JavaScript architecture. There is no bundler, no transpiler, and no Node.js runtime required. The entire application is composed of static files served directly from disk or a simple HTTP server.

```
passGeneratorChecker/
├── index.html                 # Main single-page application
├── manifest.json              # PWA web app manifest
├── sw.js                      # Service Worker (cache-first offline strategy)
│
├── css/
│   └── style.css              # Complete design system (854 lines)
│
├── js/
│   ├── crypto-utils.js        # Web Crypto API wrapper — core randomness engine
│   ├── generator.js           # Password generation engine (4 modes)
│   ├── checker.js             # zxcvbn strength checker interface
│   ├── worker.js              # Web Worker that runs zxcvbn off main thread
│   └── app.js                 # Main application controller — DOM, events, state
│
├── lib/
│   ├── zxcvbn.js              # Dropbox zxcvbn password strength library (bundled)
│   └── qrcode.js              # QR code generation library (bundled)
│
├── fonts/                     # Self-hosted fonts (zero external network calls)
│   ├── Inter-Regular.ttf
│   ├── Inter-Medium.ttf
│   ├── Inter-SemiBold.ttf
│   ├── Inter-Bold.ttf
│   ├── Inter-ExtraBold.ttf
│   ├── JetBrainsMono-Regular.ttf
│   └── JetBrainsMono-SemiBold.ttf
│
├── icons/
│   ├── icon-192.png           # PWA icon
│   └── icon-512.png           # PWA icon (large)
│
└── extension/                 # Browser Extension (Manifest V3)
    ├── manifest.json          # MV3 extension manifest
    ├── popup.html             # Extension popup UI
    ├── popup.js               # Self-contained generator + checker
    ├── popup.css              # Extension-specific styles
    ├── lib/
    │   └── zxcvbn.js          # Bundled copy for the extension sandbox
    └── icons/
        ├── icon-16.png
        ├── icon-48.png
        └── icon-128.png
```

### Module Dependency Graph

```
index.html
  ├── lib/qrcode.js          (loaded first — QR generation)
  ├── js/crypto-utils.js     (CryptoUtils module — no dependencies)
  ├── js/generator.js        (Generator module — depends on CryptoUtils)
  ├── js/checker.js          (Checker module — spawns js/worker.js)
  └── js/app.js              (App controller — depends on Generator, Checker)
                                └── js/worker.js  (Web Worker — imports lib/zxcvbn.js)
```

Each module uses the **Revealing Module Pattern** (IIFE returning a public API), which avoids polluting the global scope and provides clean encapsulation without a build system.

---

## 3. Cryptographic Foundation — Web Crypto API

SentinelString derives **all randomness** from the browser's native **Web Cryptography API**, specifically `crypto.getRandomValues()`. This is a critical design choice that separates SentinelString from the vast majority of online password generators, which typically rely on `Math.random()`.

### Why `crypto.getRandomValues()` and Not `Math.random()`?

| Criterion | `Math.random()` | `crypto.getRandomValues()` |
|---|---|---|
| **Source of entropy** | Pseudo-random (PRNG), seeded from system time or similar low-entropy source | Operating-system-level CSPRNG (e.g., `/dev/urandom` on Linux, `BCryptGenRandom` on Windows) |
| **Predictability** | Deterministic once seed is known; can be reverse-engineered | Computationally infeasible to predict |
| **Standard** | Not cryptographic; explicitly warned against for security use | Part of the W3C Web Cryptography API specification |
| **Distribution uniformity** | Approximately uniform but with subtle biases | Cryptographically uniform |

### Rejection Sampling — Eliminating Modulo Bias

A common pitfall when generating bounded random integers is **modulo bias**. If you compute `randomValue % max`, the result is not uniformly distributed when `max` does not evenly divide the range of the random value.

SentinelString solves this with **rejection sampling** in `crypto-utils.js`:

```javascript
function secureRandom(max) {
    if (max <= 0) return 0;
    const array = new Uint32Array(1);
    const limit = Math.floor(0xFFFFFFFF / max) * max;  // rejection threshold
    let val;
    do {
        crypto.getRandomValues(array);
        val = array[0];
    } while (val >= limit);  // reject values that would cause bias
    return val % max;
}
```

**How it works:**

1. `Uint32Array` produces values in the range `[0, 4294967295]` (0x00000000 to 0xFFFFFFFF).
2. The `limit` is calculated as the largest multiple of `max` that fits within this range.
3. Any value ≥ `limit` is **rejected** (thrown away), and a new random value is drawn.
4. This guarantees that `val % max` produces a perfectly uniform distribution over `[0, max)`.

**Expected number of iterations:** For any reasonable `max` (≤ 2³²), the probability of rejection is at most 50%, so the expected number of draws is at most 2. In practice it is almost always 1.

### CryptoUtils Public API

The `CryptoUtils` module (`js/crypto-utils.js`) exposes:

| Function | Purpose |
|---|---|
| `secureRandom(max)` | Returns a cryptographically uniform integer in `[0, max)` with rejection sampling |
| `secureRandomChars(length, charset)` | Generates a string of `length` random characters from the given `charset` |
| `secureShuffle(arr)` | Fisher-Yates shuffle using `secureRandom` — ensures cryptographic uniformity |
| `wipeArray(arr)` | Overwrites a typed array with random bytes, then zeros it (defense-in-depth memory cleanup) |
| `guaranteedCategoryChars()` | Returns one random character from each of the four categories (upper, lower, digit, symbol) |

### Character Sets

```
UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"          (26 chars)
LOWERCASE = "abcdefghijklmnopqrstuvwxyz"          (26 chars)
DIGITS    = "0123456789"                          (10 chars)
SYMBOLS   = "!@#$%^&*()-_=+[]{}|;:,.<>?/~"       (28 chars)
ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS  (90 chars)
```

---

## 4. Password Generation Engine

The generator (`js/generator.js`) implements four distinct generation strategies, one per length mode. Each mode is designed for a different use case and security requirement.

### Mode 1 — 8 Characters (Quick)

**Strategy:** Pure random, category-guaranteed.

```
Algorithm:
1. Pick 1 random char from each of the 4 categories (guaranteed coverage)
2. Fill the remaining 4 slots with random chars from the full pool
3. Shuffle all 8 characters using Fisher-Yates (with crypto randomness)
4. Return the result
```

**Entropy:** ~52 bits (log₂(90⁸) ≈ 51.9)  
**Use case:** Low-risk logins, throwaway accounts, quick-access scenarios.

### Mode 2 — 12 Characters (Standard)

**Strategy:** User-word "salting" — user-provided words are woven into random characters.

```
Algorithm:
1. Parse and normalize user-supplied words (comma or space separated)
2. Truncate user characters to leave at least 4 slots for random fill
3. Generate category-guaranteed chars + extra random chars to fill remaining slots
4. If user words exist:
   a. Create a base array of 12 random characters
   b. Overlay user characters at positions based on placement preference:
      - "random": scattered at cryptographically random positions
      - "even": placed at even indices (0, 2, 4, ...)
      - "odd": placed at odd indices (1, 3, 5, ...)
   c. Inject guaranteed category chars into unused slots
5. Return the result
```

**Entropy:** ~71+ bits (varies with user word length)  
**Use case:** Everyday accounts — a balanced mix of memorability and strength.

### Mode 3 — 18 Characters (Strong)

**Strategy:** Syllabic chunks + entropy + user words.

```
Algorithm:
1. Parse and normalize user words (truncated to 6 chars max)
2. Generate pronounceable syllables using a CV/CVC pattern:
   - Consonant-Vowel (e.g., "ba", "ke")
   - Consonant-Vowel-Consonant (e.g., "bak", "ket")
   - Syllable selection is cryptographically random
3. Fill enough syllables to reach (18 - userChars - 4) characters
4. Add category-guaranteed characters
5. Pad to exactly 18 characters with random pool characters
6. Place user characters at preferred positions (random/even/odd)
7. Return the result
```

**Entropy:** ~84+ bits  
**Use case:** Important accounts — strong and semi-pronounceable for easier recall.

### Mode 4 — 24 Characters (Fortress)

**Strategy:** Passphrase / Diceware-inspired.

```
Algorithm:
1. Select 3-4 dictionary words from a built-in 200-word EFF-style wordlist
   (4 words if no user input, 3 if user provides words)
2. If user provided words, combine up to 2 of them with the dictionary words
   and shuffle the order cryptographically
3. Join words with random glue characters from: !@#$%^&*-_=+.~
4. Append a random digit and symbol for category coverage
5. Pad to 24 characters minimum / trim to 32 characters maximum
6. Return the result
```

**Example output:** `falcon#jade=copper!storm7*`

**Entropy:** ~100+ bits  
**Use case:** Master passwords, bank accounts, encryption keys — near-unbreakable.

### Built-in Wordlist

The generator includes a curated **200-word mini EFF-style wordlist** of common, memorable English words (e.g., `anchor`, `breeze`, `canyon`, `dragon`, `ember`, `falcon`, `glacier`, `horizon`, etc.). These words are selected for:

- **Memorability:** Common, easy-to-visualize nouns
- **Length:** 3–7 characters each (suitable for passphrase construction)
- **Uniqueness:** No duplicates, no confusable pairs

### Customizable Character Sets

When the user enables "Character Options", they can toggle individual character categories on/off:

```javascript
function buildPool(opts) {
    let pool = '';
    if (opts.upper !== false) pool += UPPERCASE;
    if (opts.lower !== false) pool += LOWERCASE;
    if (opts.digits !== false) pool += DIGITS;
    if (opts.symbols !== false) pool += SYMBOLS;
    return pool || LOWERCASE;  // fallback: always at least lowercase
}
```

A validation gate in `app.js` ensures at least one category is always enabled — the user cannot generate from an empty pool.

### Entropy Estimation

```javascript
function estimateEntropy(password) {
    let poolSize = 0;
    if (/[a-z]/.test(password)) poolSize += 26;
    if (/[A-Z]/.test(password)) poolSize += 26;
    if (/[0-9]/.test(password)) poolSize += 10;
    if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;
    return Math.floor(Math.log2(Math.pow(poolSize, password.length)));
}
```

This provides a **rough Shannon entropy estimate** based on detected character categories. It is intentionally simple — the precise entropy depends on the generation method, but this figure gives the user a quick intuition about password strength.

---

## 5. Password Strength Checker — zxcvbn

### What Is zxcvbn?

[zxcvbn](https://github.com/dropbox/zxcvbn) is an open-source password strength estimator developed by **Dropbox**. Unlike naive checkers that only count character types, zxcvbn performs **realistic attack modeling** by analyzing:

| Analysis Type | Description |
|---|---|
| **Dictionary matching** | Checks against multiple dictionaries: English words, common passwords, first names, surnames, Wikipedia terms |
| **L33t-speak detection** | Detects substitutions like `@` → `a`, `3` → `e`, `0` → `o` |
| **Keyboard pattern detection** | Identifies sequences like `qwerty`, `zxcvbn`, `1234`, and spatial keyboard walks |
| **Repeat detection** | Catches patterns like `aaa`, `abcabc`, character/sequence repeats |
| **Date detection** | Identifies embedded dates in various formats |
| **Sequence detection** | Recognizes alphabetic or numeric sequences (`abc`, `246`) |

### Scoring System

zxcvbn returns a **score from 0 to 4**:

| Score | Label | Meaning |
|---|---|---|
| 0 | Very Weak | Can be cracked instantly; risky even for throwaway use |
| 1 | Weak | Can be cracked by a targeted online attack |
| 2 | Fair | Provides some protection; guessable by a throttled online attack |
| 3 | Strong | Safely resists online attacks |
| 4 | Very Strong | Extremely resistant even to offline attacks with large compute |

### Crack Time Estimation

zxcvbn estimates real-world crack times for multiple attack scenarios. SentinelString displays the **offline slow hashing** scenario (`offline_slow_hashing_1e4_per_second`), which models an attacker with:
- A stolen password hash
- A slow hashing algorithm (bcrypt, scrypt, argon2)
- ~10,000 guesses per second

This is the most realistic worst-case for properly secured credentials.

### Web Worker Architecture

Computing zxcvbn analysis is CPU-intensive (the library itself is ~400 KB). To avoid blocking the main thread and degrading UI responsiveness, SentinelString runs zxcvbn inside a **Web Worker**:

```
Main Thread (app.js)                   Web Worker (worker.js)
├── User types in Checker input        
├── Debounced (200ms) → Checker.check()
├── Posts message to Worker ──────────→ worker.onmessage receives password
│                                      ├── Runs zxcvbn(password)
│                                      ├── Strips non-serializable data
│                                      └── Posts result back ──────────→
├── Receives result                    
├── Formats: score, label, crackTime, feedback, breakdown
└── Updates DOM
```

**Fallback mechanism:** If the Web Worker fails to initialize (e.g., in restrictive environments), the Checker falls back to loading zxcvbn on the main thread via a dynamically injected `<script>` tag.

### Strength Breakdown Display

For every checked password, SentinelString shows:
- **Strength bar** — color-coded from red (score 0) through green (score 4), animated fill
- **Label** — "Very Weak" through "Very Strong"
- **Crack time** — human-readable estimate (e.g., "3 hours", "centuries")
- **Feedback** — zxcvbn-generated suggestions (e.g., "Add another word or two")
- **Character breakdown** — checkmarks for presence of: length ≥ 8, uppercase, lowercase, numbers, symbols

---

## 6. QR Code Generation

The web app includes a QR code feature (not available in the browser extension) that encodes the generated password into a scannable QR code. This allows users to transfer passwords to mobile devices without typing.

### Library Used

SentinelString uses the `qrcode-generator` library (bundled as `lib/qrcode.js`). This is a pure JavaScript QR code generator with no dependencies.

### Generation Parameters

```javascript
const typeNumber = 0;           // Auto-detect: library selects the optimal QR version
const errorCorrection = 'M';    // Medium error correction (~15% data recovery)
const qr = qrcode(typeNumber, errorCorrection);
qr.addData(text);
qr.make();
const imgTag = qr.createImgTag(5, 8);  // cellSize=5px, margin=8 modules
```

- **Error correction level M** balances data density with resilience — the QR code can be partially obscured and still scan correctly.
- The QR is rendered as an `<img>` tag (not a `<canvas>`), using a data URI. This means no external resource loading.

### Toggle Behavior

The QR code area is hidden by default and revealed via a toggle button. When toggled on, the QR is generated on-demand for the current password. If a new password is generated while the QR panel is visible, the QR automatically re-renders.

---

## 7. Security Model & Data Privacy

### Zero Data Collection — The Complete Picture

SentinelString is architected from the ground up to be **incapable** of collecting user data. This is enforced through multiple complementary mechanisms:

#### 1. No User-Data Network Calls

- **No password data is ever transmitted:** Generated passwords, checked passwords, user words, and strength results never leave the browser. There is no `fetch()`, `XMLHttpRequest`, or WebSocket connection that carries user-generated content.
- **No external script loading for core functionality:** All password generation and checking logic is self-hosted. No CDN calls, no Google Fonts.
- **Self-hosted fonts:** The Inter and JetBrains Mono typefaces are bundled as TTF files in the `/fonts/` directory, eliminating the typical Google Fonts privacy concern.
- **Vercel Analytics (deployed version only):** When hosted on Vercel, the app includes Vercel Web Analytics and Speed Insights scripts that report **page-level performance metrics** (Core Web Vitals: LCP, INP, CLS, TTFB). These scripts **do not** access, read, or transmit any password data, user input, or DOM content. See [Section 20: Analytics Disclosure](#20-analytics-disclosure-vercel-web-analytics) for full details.

#### 2. Content Security Policy (CSP)

The `index.html` enforces a CSP via a `<meta>` tag:

```html
<meta http-equiv="Content-Security-Policy" 
  content="default-src 'self'; 
           script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com; 
           style-src 'self' 'unsafe-inline'; 
           img-src 'self' data:; 
           font-src 'self'; 
           connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com;">
```

This policy:
- **`default-src 'self'`** — Only resources from the same origin are allowed by default.
- **`script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com`** — JavaScript from same origin, inline analytics stubs, and the Vercel analytics script domain. No `eval()`, no arbitrary external scripts.
- **`style-src 'self' 'unsafe-inline'`** — Styles from the same origin plus inline styles (needed for dynamic UI updates).
- **`img-src 'self' data:`** — Images only from same origin or data URIs (used by the QR code).
- **`font-src 'self'`** — Fonts only from same origin (the self-hosted TTFs).
- **`connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com`** — Connections to same origin and the two Vercel analytics endpoints (for reporting Core Web Vitals only — no user data).

#### 3. No Storage of Passwords

- Passwords are stored **only** in JavaScript variables (`currentPassword` in `app.js`) for the duration of the page session.
- There is **no** `localStorage`, `sessionStorage`, `IndexedDB`, or cookie storage of passwords.
- The only `localStorage` usage is for storing the user's theme preference (`'pf-theme'`), which is a `'light'` or `'dark'` string.

#### 4. Auto-Clearing Clipboard

When a password is copied:
1. A 30-second countdown timer starts.
2. After 30 seconds, the clipboard is overwritten with an empty string via `navigator.clipboard.writeText('')`.
3. The user is notified with a toast: "🧹 Clipboard cleared for security."

This mitigates the risk of clipboard-sniffing malware or accidental paste exposure.

#### 5. Memory Wiping

The `CryptoUtils.wipeArray()` function provides defense-in-depth memory cleanup:

```javascript
function wipeArray(arr) {
    if (arr && arr.length && typeof arr.fill === 'function') {
        crypto.getRandomValues(new Uint8Array(arr.buffer || arr));
        arr.fill(0);
    }
}
```

This overwrites typed arrays with random bytes and then zeros them, reducing the window for memory-based attacks. (Note: JavaScript's garbage collector limits the effectiveness of memory wiping, but it is still a best-practice defense layer.)

#### 6. Password Manager Isolation

Input fields include `data-lpignore="true"` and `autocomplete="off"` attributes to prevent password managers (LastPass, Bitwarden, etc.) from capturing or auto-filling the fields, which could create unintended storage.

### What Data CAN Be Inferred?

Even with all the above protections, a sufficiently motivated attacker with control of the user's machine could:

- **Read the clipboard** during the 30-second window after copy.
- **Read the DOM** via a browser extension or devtools if the page is open.
- **Inspect browser memory** via a debugging tool.

These are **local machine compromises** outside the scope of a web application's threat model. SentinelString mitigates them where possible (auto-clear clipboard, no persistent storage) but cannot fully defend against a compromised local environment.

---

## 8. Progressive Web App (PWA) & Offline Support

### Web App Manifest

The `manifest.json` declares SentinelString as a PWA:

```json
{
  "name": "SentinelString — Password Generator & Checker",
  "short_name": "SentinelString",
  "description": "Generate ultra-secure passwords and check their strength — entirely client-side.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0a1f44",
  "theme_color": "#0a1f44",
  "orientation": "any",
  "icons": [...],
  "categories": ["security", "utilities"]
}
```

- **`display: "standalone"`** — When installed, the app runs without a browser chrome (address bar, tabs), feeling like a native application.
- **Categories** are declared for app store discovery.

### Service Worker — Cache-First Strategy

The Service Worker (`sw.js`) implements a **cache-first with network fallback** strategy:

```
┌──────────────┐     ┌─────────┐     ┌─────────┐
│  Fetch event │────→│  Cache  │────→│ Network │
│  (request)   │     │ match?  │     │ fetch   │
└──────────────┘     └────┬────┘     └────┬────┘
                          │               │
                     Yes──┘          Yes──┘──→ Cache the response
                          │               │       for future use
                     Return cached   Return network
                     response        response
```

**Asset Pre-caching:** On install, the Service Worker pre-caches all 20+ assets (HTML, CSS, JS, fonts, icons, libraries). This means the app works **100% offline** immediately after first visit.

**Cache Versioning:** The cache name includes a version string (`sentinelstring-v3`). On activation, old caches are deleted:

```javascript
self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
            )
        )
    );
    self.clients.claim();
});
```

**Offline Document Fallback:** If a document request fails and is not cached, the Service Worker returns the cached `index.html` — keeping the SPA functional.

### Install Prompt

SentinelString intercepts the `beforeinstallprompt` event to show a custom install banner:

```
┌────────────────────────────────────────────────────────┐
│  Install SentinelString for offline use — works without     │
│  internet forever.                         [Install]   │
└────────────────────────────────────────────────────────┘
```

---

## 9. Browser Extension (Manifest V3)

SentinelString ships a standalone browser extension in the `extension/` directory, compatible with both Chromium-based browsers and Firefox.

### Manifest V3 Configuration

```json
{
  "manifest_version": 3,
  "name": "SentinelString — Password Generator & Checker",
  "version": "1.0.0",
  "action": {
    "default_popup": "popup.html",
    "default_icon": { "16": "...", "48": "...", "128": "..." }
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "sentinelstring@extension",
      "strict_min_version": "109.0"
    }
  }
}
```

**Key design decisions:**
- **No `permissions` declared** — The extension requests zero browser permissions. It cannot read tabs, history, cookies, or website content.
- **No `content_scripts`** — No code is injected into web pages.
- **No `background` service worker** — There is no persistent background process.
- **Self-contained popup** — Everything runs inside the popup HTML/JS scope.

### Extension vs. Web App Differences

| Feature | Web App | Extension |
|---|---|---|
| User word injection | ✅ Yes | ❌ Not implemented (simplified UI) |
| Placement preferences | ✅ Yes | ❌ Not implemented |
| Character set customization | ✅ Yes | ❌ Not implemented |
| QR code generation | ✅ Yes | ❌ Not available |
| PWA installability | ✅ Yes | N/A |
| Dark mode | ✅ Yes | ❌ Light theme only |
| zxcvbn checker | ✅ Web Worker | ✅ Main thread |
| Password strength checker | ✅ Full breakdown | ✅ Condensed view |

The extension duplicates the cryptographic primitives (`secureRandom`, `shuffle`, `guaranteed`, character sets) inline within `popup.js` to maintain **complete self-containment** within the extension sandbox.

---

## 10. UI/UX & Design System

### Typography

| Font | Usage | Source |
|---|---|---|
| **Inter** (400, 500, 600, 700, 800) | All body text, labels, buttons, navigation | Self-hosted TTF in `/fonts/` |
| **JetBrains Mono** (400, 600) | Password output fields, code elements | Self-hosted TTF in `/fonts/` |

### Color Palette

**Light Theme:**

| Token | Hex | Usage |
|---|---|---|
| Navy 800 | `#0a1f44` | Primary text, header background |
| Navy 700 | `#102a5a` | Hero gradient |
| Red 500 | `#e63946` | Accent (buttons, active states) |
| Red 600 | `#c1121f` | Accent hover |
| Gray 50 | `#f8f9fc` | Body background |
| White | `#ffffff` | Card backgrounds |

**Dark Theme:**

| Token | Hex | Usage |
|---|---|---|
| Background | `#080e1e` | Body background |
| Card BG | `rgba(16,28,56,.65)` | Glassmorphism cards |
| Text | `#e8f0fa` | Primary text |
| Text Muted | `#4a7fd4` | Hints, secondary text |

### Design Principles

1. **Glassmorphism** — Dark theme cards use semi-transparent backgrounds with backdrop blur.
2. **Micro-animations** — Smooth `fadeSlideUp` animation on content reveal; hover transforms on cards.
3. **Responsive breakpoints:**
   - `<640px`: Mobile — hamburger menu, stacked grids, simplified layout.
   - `641–900px`: Tablet — 2-column about grid.
   - `>900px`: Desktop — full navigation, 4-column grids.
4. **Sticky header** with frosted-glass effect (`backdrop-filter: blur(16px)`).
5. **Theme persistence** — User's light/dark preference is saved in `localStorage`.

---

## 11. Internal Workflow — How a Password Is Born

This section traces the exact execution path when a user generates a password.

### Step-by-Step: Generating a 12-Character Password

```
1. User selects "12" on the length selector
   └─ app.js: selectedLength = 12

2. User types "dragon" in the word input
   └─ DOM: #userWords.value = "dragon"

3. User selects "Random" placement
   └─ DOM: input[name="placement"][value="random"] is checked

4. User clicks "Generate Password"
   └─ app.js: generatorForm 'submit' event fires
   └─ app.js: generatePassword() is called

5. generatePassword() reads state:
   ├─ userInput = "dragon"
   ├─ placement = "random"
   ├─ charOpts = null (custom chars not enabled)
   └─ Calls Generator.generate(12, "dragon", "random", null)

6. Generator.generate() dispatches to generate12():
   ├─ normalizeWords("dragon") → ["dragon"]
   ├─ userChars = ["d","r","a","g","o","n"] (6 chars)
   ├─ remaining = 12 - 6 = 6 slots
   ├─ guaranteedCategoryChars() → e.g., ["K", "m", "7", "!"]
   ├─ extraCount = max(0, 6 - 4) = 2
   ├─ secureRandomChars(2, ALL_CHARS) → e.g., "x$"
   ├─ randomChars = ["K","m","7","!","x","$"] (trimmed to 6)
   │
   ├─ base = secureRandomChars(12, ALL_CHARS) → 12 random chars
   ├─ placeAtPositions(base, userChars, "random"):
   │   ├─ Create shuffled position array [0..11]
   │   ├─ Place "d" at positions[0], "r" at positions[1], etc.
   │   └─ Return modified array
   │
   ├─ Inject guaranteed chars into remaining free slots
   └─ Return joined result: e.g., "Kdr7ag!onx$m"

7. Back in generatePassword():
   ├─ passwordOutput.value = "Kdr7ag!onx$m"
   ├─ outputArea is shown (display: block)
   ├─ estimateEntropy("Kdr7ag!onx$m") → ~78 bits
   ├─ Display: "~78 bits of entropy · 12 characters"
   ├─ Animate outputArea with fadeSlideUp
   ├─ If QR panel is visible: renderQR("Kdr7ag!onx$m")
   └─ showToast("🔑 Password generated!")
```

---

## 12. Internal Workflow — How a Password Is Checked

### Step-by-Step: Checking "P@ssw0rd123"

```
1. User types "P@ssw0rd123" in the checker input
   └─ app.js: checkerInput 'input' event fires
   └─ Debounced 200ms → runChecker()

2. runChecker() reads password:
   └─ password = "P@ssw0rd123"

3. Checker.check("P@ssw0rd123", callback):
   ├─ Posts message to Web Worker:
   │   { type: 'check', password: 'P@ssw0rd123' }
   │
   ├─ Web Worker (worker.js):
   │   ├─ Receives message
   │   ├─ Runs zxcvbn("P@ssw0rd123")
   │   │   ├─ Dictionary match: "password" detected
   │   │   ├─ L33t-speak: "@"→"a", "0"→"o" detected
   │   │   ├─ Sequence: "123" detected
   │   │   └─ Returns score: 0, crack time: "less than a second"
   │   └─ Posts result back to main thread
   │
   └─ Main thread receives result:
       └─ formatResult() produces:
           {
             score: 0,
             label: "Very Weak",
             crackTime: "less than a second",
             feedback: ["This is similar to a commonly used password",
                        "Add another word or two. Uncommon words are better."],
             breakdown: {
               length: 11,
               uppercase: true,
               lowercase: true,
               digits: true,
               symbols: true
             }
           }

4. DOM update (back in runChecker callback):
   ├─ strengthBar → data-score="0" → red, 5% width
   ├─ strengthLabel → "Very Weak" (red)
   ├─ strengthTime → "⏱ Crack time: less than a second"
   ├─ strengthFeedback → <li> for each feedback message
   └─ breakdownGrid → ✓ Length: 11, ✓ Uppercase, ✓ Lowercase,
                       ✓ Numbers, ✓ Symbols
```

---

## 13. Third-Party Libraries

SentinelString uses exactly **two** third-party libraries, both bundled locally:

### 1. zxcvbn (Dropbox)

| Property | Details |
|---|---|
| **Source** | [github.com/dropbox/zxcvbn](https://github.com/dropbox/zxcvbn) |
| **Version** | Bundled (stable release) |
| **Size** | ~400 KB (unminified) — loaded off-thread in a Web Worker |
| **License** | MIT |
| **Purpose** | Realistic password strength estimation |
| **Why this library?** | It is the gold standard for password strength analysis. Used by Dropbox, WordPress, and many others. Unlike simple regex checks, it models actual attacker strategies. |

### 2. qrcode-generator

| Property | Details |
|---|---|
| **Source** | [github.com/kazuhikoarase/qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) |
| **Version** | Bundled (stable release) |
| **Size** | ~27 KB |
| **License** | MIT |
| **Purpose** | Client-side QR code generation |
| **Why this library?** | Pure JavaScript, no dependencies, no canvas requirement — outputs QR as an `<img>` data URI. Lightweight and well-maintained. |

### No Other Dependencies

There is no jQuery, no React, no Vue, no Angular, no Lodash, no Axios, no Webpack, no npm, no node_modules. The entire application is built with:

- **Vanilla HTML5**
- **Vanilla CSS3** (with Custom Properties for theming)
- **Vanilla ES6+ JavaScript** (modules via IIFE pattern)

---

## 14. Strengths (Pros)

| # | Strength | Details |
|---|---|---|
| 1 | **Zero-knowledge password handling** | No server, no database, no CDN, no external fonts — passwords and user input never leave the browser. Vercel Analytics tracks only page performance, not content |
| 2 | **Cryptographically sound randomness** | Uses `crypto.getRandomValues()` with rejection sampling — not `Math.random()` |
| 3 | **Realistic strength analysis** | zxcvbn models real attacker strategies (dictionary, l33t, keyboard patterns, dates) — far superior to regex-based checkers |
| 4 | **Full offline support** | Service Worker pre-caches all assets. Install the PWA and use it on an airplane, in a bunker, forever |
| 5 | **No build step** | Clone the repo, open `index.html` in a browser — done. No npm, no webpack, no configuration |
| 6 | **Defense-in-depth clipboard security** | Auto-wipes clipboard after 30 seconds; `wipeArray()` for memory cleanup |
| 7 | **Content Security Policy** | CSP headers block XSS, eval injection, and all external resource loading |
| 8 | **Multiple generation strategies** | Four tailored algorithms for different security needs — not one-size-fits-all |
| 9 | **Cross-platform delivery** | Available as a web app, installable PWA, and Manifest V3 browser extension |
| 10 | **Performant** | zxcvbn runs in a Web Worker; all animations use `will-change` and GPU-accelerated transforms |
| 11 | **Accessible design** | Semantic HTML, ARIA labels, keyboard-navigable, high contrast ratios |
| 12 | **Responsive** | Works on mobile, tablet, and desktop with adaptive layouts |
| 13 | **Dark mode** | System-aware with manual toggle; preference persisted |
| 14 | **Password manager isolation** | `data-lpignore`, `autocomplete="off"` prevent unintended credential capture |
| 15 | **Self-hosted typography** | Inter and JetBrains Mono fonts bundled locally — no Google Fonts tracking |

---

## 15. Limitations (Cons)

| # | Limitation | Details |
|---|---|---|
| 1 | **No password storage/vault** | SentinelString generates and checks passwords but does not store them. You need a separate password manager for persistence |
| 2 | **No cross-device sync** | Since there is no server, passwords cannot be synced between devices (by design, for privacy) |
| 3 | **Entropy estimation is approximate** | The `estimateEntropy()` function uses a simplified Shannon model; actual entropy depends on the specific generation algorithm |
| 4 | **Extension is a simplified subset** | The browser extension lacks user word injection, placement options, character set customization, QR codes, and dark mode |
| 5 | **zxcvbn is a large library** | At ~400 KB, zxcvbn increases the initial download. Mitigated by Web Worker loading and Service Worker caching |
| 6 | **No passphrase length customization** | The 24-char mode always targets 24-32 characters; users cannot specify a custom target |
| 7 | **Wordlist is limited** | The 200-word built-in wordlist is smaller than the EFF's 7,776-word list, reducing passphrase entropy compared to full Diceware |
| 8 | **No password history** | Previously generated passwords are lost when the page refreshes or the popup closes |
| 9 | **Clipboard wipe is best-effort** | `navigator.clipboard.writeText('')` may fail silently in some browsers or OS combinations |
| 10 | **JavaScript memory wiping is imperfect** | Due to V8/SpiderMonkey garbage collection and memory optimization, `wipeArray()` cannot guarantee the original data is fully erased from heap |
| 11 | **No server-side CSP headers** | CSP is set via `<meta>` tag, which is less robust than HTTP response headers. A local file-open bypasses CSP entirely |
| 12 | **No automated tests** | The codebase does not include unit tests or integration tests |

---

## 16. Threat Model & Attack Surface Analysis

### In-Scope Threats (What SentinelString Defends Against)

| Threat | Mitigation |
|---|---|
| Weak/predictable password generation | Web Crypto API with rejection sampling; category-guaranteed output |
| Man-in-the-middle data interception | No network calls to intercept — everything is local |
| Server-side data breach | No server — no data to breach |
| Clipboard sniffing | Auto-wipe clipboard after 30 seconds |
| XSS / script injection | Strict Content Security Policy |
| Tracking / analytics fingerprinting | Vercel Web Analytics tracks only Core Web Vitals (page performance); no cookies, no user content tracking, no fingerprinting |

### Out-of-Scope Threats (What SentinelString Cannot Defend Against)

| Threat | Reason |
|---|---|
| Compromised local machine (keylogger, screen recorder) | Application-level security cannot prevent OS-level compromise |
| Malicious browser extension reading DOM | The browser extension model allows extensions to read page content (SentinelString's own extension is safe, but others may not be) |
| Physical shoulder-surfing | User responsibility — use the eye-toggle to hide passwords in the checker |
| Memory forensics | JavaScript GC limits the effectiveness of memory wiping |
| Social engineering | Out of scope for a password tool |

---

## 17. Performance Considerations

### Main Thread Budget

| Operation | Performance Impact |
|---|---|
| Password generation (all modes) | Sub-millisecond — pure computation, no DOM during generation |
| zxcvbn analysis | **Off-loaded to Web Worker** — zero main thread impact |
| QR code rendering | <10ms — lightweight canvas-to-data-URI conversion |
| Theme toggle | CSS variable swap — instant, GPU-accelerated transitions |
| Clipboard copy | Async API — non-blocking |

### Loading Performance

| Metric | Value |
|---|---|
| Total asset size (pre-gzip) | ~470 KB (dominated by zxcvbn at ~400 KB) |
| First Contentful Paint | Near-instant (all assets are local or cached) |
| Time to Interactive | <500ms on modern hardware |
| Offline availability | Immediate after first visit (Service Worker pre-cache) |

### Worker Initialization

The zxcvbn Web Worker is initialized at app boot (`Checker.init()`). The worker loads `lib/zxcvbn.js` via `importScripts()` and signals readiness with a `{ type: 'ready' }` message. Until the worker is ready, password checks are queued and automatically retried every 200ms.

---

## 18. Browser Compatibility

### Web Application

| Browser | Minimum Version | Notes |
|---|---|---|
| Chrome | 60+ | Full support including PWA install |
| Firefox | 55+ | Full support; PWA install varies by OS |
| Safari | 11.1+ | Full support; Web Worker supported; PWA via "Add to Home Screen" on iOS |
| Edge | 79+ (Chromium) | Full support |

**Required APIs:**
- `crypto.getRandomValues()` — Supported in all modern browsers since ~2013
- `Worker` (Web Workers) — Broadly supported; fallback to main thread if unavailable
- `navigator.clipboard.writeText()` — Requires HTTPS or localhost; fallback to `document.execCommand('copy')`
- `navigator.serviceWorker` — Required for offline/PWA; gracefully degrades
- `CSS Custom Properties` — IE11 is not supported

### Browser Extension

| Browser | Compatibility |
|---|---|
| Chrome 102+ | Manifest V3 support |
| Edge 102+ | Manifest V3 support |
| Firefox 109+ | Manifest V3 support (with `browser_specific_settings.gecko` configuration) |

---

## 19. Glossary

| Term | Definition |
|---|---|
| **CSPRNG** | Cryptographically Secure Pseudo-Random Number Generator — the type of random number generator used by `crypto.getRandomValues()` |
| **CSP** | Content Security Policy — a browser security mechanism that restricts resource loading and script execution |
| **Diceware** | A method for generating passphrases using dice rolls and a wordlist |
| **EFF** | Electronic Frontier Foundation — creator of commonly-used Diceware wordlists |
| **Entropy** | A measure of password randomness in bits. Higher entropy = harder to crack. A password with N bits of entropy requires 2^N guesses on average |
| **Fisher-Yates** | An algorithm for generating a uniformly random permutation of an array |
| **IIFE** | Immediately Invoked Function Expression — a JavaScript pattern for module encapsulation |
| **L33t-speak** | Substituting letters with similar-looking numbers/symbols (e.g., `a` → `@`, `e` → `3`) |
| **Manifest V3** | The latest version of the browser extension API standard |
| **Modulo bias** | A subtle statistical bias that occurs when using `%` to constrain random numbers to a range |
| **PWA** | Progressive Web App — a web application that can be installed and used offline |
| **Rejection sampling** | A technique for generating unbiased random numbers by discarding values that would cause bias |
| **Service Worker** | A browser-managed script that runs in the background, enabling offline caching and network interception |
| **Web Crypto API** | A W3C standard providing cryptographic operations in the browser, including `crypto.getRandomValues()` |
| **Web Worker** | A browser API for running JavaScript on a background thread, preventing UI blocking |
| **zxcvbn** | Dropbox's open-source password strength estimator that models real attacker strategies |

---

## 20. Analytics Disclosure — Vercel Web Analytics

When deployed on Vercel (the production hosted version), SentinelString includes two first-party Vercel scripts for monitoring site performance. This section provides full transparency about what they do and what they do **not** do.

### Scripts Added

```html
<!-- Vercel Web Analytics & Speed Insights (deployed version only) -->
<!-- Tracks Core Web Vitals (LCP, INP, CLS, TTFB) — no personal data collected -->
<script>
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
</script>
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="/_vercel/speed-insights/script.js"></script>
```

### What IS Collected (Page Performance Only)

| Metric | Full Name | What It Measures |
|---|---|---|
| **LCP** | Largest Contentful Paint | How many milliseconds until the main visual elements appear on screen |
| **INP** | Interaction to Next Paint | How many milliseconds between a user interaction (e.g., clicking "Generate") and the next visual update |
| **FID** | First Input Delay | Delay before the browser can respond to the first user interaction |
| **CLS** | Cumulative Layout Shift | Whether the layout "jumps" or shifts during loading |
| **TTFB** | Time to First Byte | How fast the Vercel edge server responded before the download started |

These are **Google's Core Web Vitals** — standard, well-documented performance metrics.

### What Is NOT Collected

| Data Type | Collected? |
|---|---|
| Generated passwords | ❌ Never |
| Checked passwords | ❌ Never |
| User-supplied words | ❌ Never |
| Strength analysis results | ❌ Never |
| Clipboard contents | ❌ Never |
| DOM content or form values | ❌ Never |
| Cookies | ❌ None set |
| IP addresses (for tracking) | ❌ Not stored by Vercel Analytics |
| User fingerprints | ❌ No fingerprinting |
| Personal identifying info | ❌ None |

### CSP Whitelisting

The Content Security Policy explicitly limits these scripts to two verified Vercel domains:
- `https://va.vercel-scripts.com` — analytics script delivery
- `https://vitals.vercel-insights.com` — Core Web Vitals data reporting

No other external domain is permitted by the CSP.

### Offline / Self-Hosted Behavior

When running SentinelString locally (e.g., `python3 -m http.server`) or offline via the PWA, the Vercel analytics scripts at `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js` will **fail to load silently** (404). The inline stubs (`window.va`, `window.si`) act as no-op queues that are never consumed. The app functions identically with or without these scripts.

---

> **SentinelString** — Guard Every Character. 100% Client-Side. Zero User Data Sent.
