# 🔐 SentinelString — Secure Password Generator & Checker

> **Generate unbreakable passwords. Check their strength. 100% client-side. Zero data sent. Ever.**

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-1.0.0-brightgreen.svg)
![Build](https://img.shields.io/badge/build_step-none-orange.svg)
![Offline](https://img.shields.io/badge/offline-ready-success.svg)

SentinelString is a privacy-first password tool that runs **entirely in your browser**. No server, no database, no tracking, no network calls — not a single byte ever leaves your device.

---

## ✨ Features

- 🔑 **4 Generation Modes** — 8 (Quick), 12 (Standard), 18 (Strong), 24 (Fortress) characters
- 🛡️ **Strength Checker** — powered by Dropbox's [zxcvbn](https://github.com/dropbox/zxcvbn) with real attack modeling
- 🔐 **Web Crypto API** — all randomness via `crypto.getRandomValues()` with rejection sampling (no `Math.random()`)
- 📱 **QR Code** — transfer passwords to another device by scanning
- ✏️ **Custom Words** — inject your own memorable words into generated passwords
- 🎯 **Placement Control** — choose where your words appear (random, even, or odd positions)
- 🔤 **Character Options** — toggle uppercase, lowercase, numbers, and symbols
- 📋 **Auto-Clear Clipboard** — copied passwords wiped after 30 seconds
- 🌙 **Dark Mode** — system-aware with manual toggle
- 📦 **PWA** — install for full offline use, works without internet forever
- 🧩 **Browser Extension** — Manifest V3 for Chrome, Edge, and Firefox

---

## 🚀 Getting Started

### Web App

No build step, no npm, no dependencies to install.

```bash
# Clone the repo
git clone https://github.com/your-username/passGeneratorChecker.git
cd passGeneratorChecker

# Serve with any static server
python3 -m http.server 8000
# or
npx serve .
```

Open `http://localhost:8000` in your browser. That's it.

> 💡 You can also just open `index.html` directly in your browser — everything works without a server (except the Service Worker, which requires HTTP).

### Browser Extension

1. Open `chrome://extensions` (or `about:debugging` in Firefox)
2. Enable **Developer Mode**
3. Click **Load Unpacked** and select the `extension/` folder
4. SentinelString appears in your toolbar

---

## 🏗️ Project Structure

```
passGeneratorChecker/
├── index.html              # Main single-page app
├── manifest.json           # PWA manifest
├── sw.js                   # Service Worker (cache-first)
├── css/style.css           # Full design system
├── js/
│   ├── crypto-utils.js     # Web Crypto API wrapper
│   ├── generator.js        # 4-mode password engine
│   ├── checker.js          # zxcvbn strength checker
│   ├── worker.js           # Web Worker for zxcvbn
│   └── app.js              # Main app controller
├── lib/
│   ├── zxcvbn.js           # Dropbox zxcvbn (bundled)
│   └── qrcode.js           # QR code generator (bundled)
├── fonts/                  # Self-hosted Inter & JetBrains Mono
├── icons/                  # PWA icons
└── extension/              # Manifest V3 browser extension
    ├── manifest.json
    ├── popup.html / .js / .css
    ├── lib/zxcvbn.js
    └── icons/
```

---

## 🔒 Security & Privacy

| Guarantee | How |
|---|---|
| **Zero password data transmitted** | No `fetch`, no XHR, no WebSocket carrying user content |
| **No password storage** | Passwords exist only in memory during session; only theme preference is saved |
| **Content Security Policy** | CSP restricts scripts, connections, and eval |
| **Clipboard protection** | Auto-wipes after 30 seconds |
| **Self-hosted fonts** | Inter & JetBrains Mono bundled locally — no Google Fonts tracking |
| **No permissions (extension)** | The browser extension requests zero permissions |

> **Analytics note:** When deployed on Vercel, the app includes Vercel Web Analytics for monitoring Core Web Vitals (LCP, INP, CLS, TTFB). These track **page performance only** — no passwords, user input, or personal data. See [DOCUMENTATION.md → Section 20](DOCUMENTATION.md) for details.

---

## 🧠 How It Works

### Password Generation

| Mode | Length | Strategy |
|---|---|---|
| **Quick** | 8 chars | Pure random with category coverage (upper, lower, digit, symbol) |
| **Standard** | 12 chars | User-word salting + cryptographic fill |
| **Strong** | 18 chars | Pronounceable syllables + entropy injection + user words |
| **Fortress** | 24 chars | Diceware-style passphrase with dictionary words + glue characters |

All randomness uses `crypto.getRandomValues()` with **rejection sampling** to eliminate modulo bias.

### Strength Checking

Powered by [zxcvbn](https://github.com/dropbox/zxcvbn), which detects:
- Dictionary words & common passwords
- Keyboard patterns (`qwerty`, `zxcvbn`)
- L33t-speak substitutions (`@` → `a`, `3` → `e`)
- Repeated characters and sequences
- Embedded dates

Analysis runs in a **Web Worker** to keep the UI responsive.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Language** | Vanilla JavaScript (ES6+) |
| **Styling** | Vanilla CSS3 with Custom Properties |
| **Cryptography** | Web Crypto API (`crypto.getRandomValues()`) |
| **Strength Analysis** | zxcvbn (Dropbox) — MIT license |
| **QR Code** | qrcode-generator — MIT license |
| **Offline** | Service Worker + PWA |
| **Extension** | Manifest V3 (Chrome, Edge, Firefox) |
| **Build System** | None |

---

## 🌐 Browser Support

| Browser | Version |
|---|---|
| Chrome | 60+ |
| Firefox | 55+ |
| Safari | 11.1+ |
| Edge (Chromium) | 79+ |

Extension requires: Chrome 102+, Edge 102+, or Firefox 109+.

---

## 📖 Documentation

For comprehensive technical documentation — including internal workflows, cryptographic details, threat model analysis, and the full source code walkthrough — see:

📄 **[DOCUMENTATION.md](DOCUMENTATION.md)**

---

## 📊 Analytics Disclosure

When deployed on Vercel, SentinelString includes **Vercel Web Analytics** and **Speed Insights** for monitoring [Core Web Vitals](https://web.dev/vitals/):

| Metric | Measures |
|---|---|
| **LCP** | Visual loading speed |
| **INP / FID** | JavaScript responsiveness |
| **CLS** | UI layout stability |
| **TTFB** | Edge network speed |

**Not collected:** passwords, user input, DOM content, cookies, fingerprints, or personal data.

When running locally or offline, these scripts silently fail (404) — the app works identically without them.

---

## 📝 License

This project is open-source. See [LICENSE](LICENSE) for details.

---

<p align="center">
  <strong>SentinelString</strong> — 100% Open-Source · Client-Side · Zero Tracking
</p>
