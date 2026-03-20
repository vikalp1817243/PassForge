/* ═══════════════════════════════════════════
   app.js — Main application controller
   ═══════════════════════════════════════════ */

'use strict';

(function () {

  /* ── DOM refs ── */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    // Header
    themeToggle: $('#themeToggle'),
    hamburgerBtn: $('#hamburgerBtn'),
    mainNav: $('#mainNav'),
    navLinks: $$('.nav-link'),

    // Generator
    generatorForm: $('#generatorForm'),
    lengthBtns: $$('.length-btn'),
    lengthHint: $('#lengthHint'),
    userWords: $('#userWords'),
    userWordGroup: $('#userWordGroup'),
    placementGroup: $('#placementGroup'),
    generateBtn: $('#generateBtn'),
    outputArea: $('#outputArea'),
    passwordOutput: $('#passwordOutput'),
    copyBtn: $('#copyBtn'),
    refreshBtn: $('#refreshBtn'),
    metaEntropy: $('#metaEntropy'),
    metaTimer: $('#metaTimer'),
    clipTimer: $('#clipTimer'),

    // Character options
    toggleCustomChars: $('#toggleCustomChars'),
    charOptions: $('#charOptions'),
    optUppercase: $('#optUppercase'),
    optLowercase: $('#optLowercase'),
    optNumbers: $('#optNumbers'),
    optSymbols: $('#optSymbols'),

    // QR code
    qrArea: $('#qrArea'),
    qrToggle: $('#qrToggle'),
    qrCanvas: $('#qrCanvas'),

    // Checker
    checkerInput: $('#checkerInput'),
    toggleVis: $('#toggleVis'),
    strengthResults: $('#strengthResults'),
    strengthBar: $('#strengthBar'),
    strengthLabel: $('#strengthLabel'),
    strengthTime: $('#strengthTime'),
    strengthFeedback: $('#strengthFeedback'),
    breakdownGrid: $('#breakdownGrid'),

    // PWA
    pwaInstallBanner: $('#pwaInstallBanner'),
    pwaInstallBtn: $('#pwaInstallBtn'),

    // Toast
    toast: $('#toast'),
  };

  /* ── State ── */
  let selectedLength = 8;
  let clipboardTimer = null;
  let clipCountdown = null;
  let currentPassword = '';
  let deferredPrompt = null;

  const HINTS = {
    8: 'Purely random characters — fast for low-risk logins.',
    12: 'Your words mixed with cryptographic salt — great balance.',
    18: 'Syllabic chunks + entropy — strong and semi-pronounceable.',
    24: 'Passphrase mode — near-unbreakable fortress.',
  };

  /* ════════════════════════
     INITIALIZATION
     ════════════════════════ */
  function init() {
    // Init checker (loads zxcvbn in Web Worker)
    Checker.init();

    // Load saved theme
    const saved = localStorage.getItem('pf-theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }

    bindEvents();
    updateLengthUI();
    registerServiceWorker();
  }

  /* ════════════════════════
     EVENT BINDINGS
     ════════════════════════ */
  function bindEvents() {
    // Theme toggle
    dom.themeToggle.addEventListener('click', toggleTheme);

    // Hamburger
    dom.hamburgerBtn.addEventListener('click', () => {
      dom.mainNav.classList.toggle('open');
    });

    // Nav links — smooth scroll & highlight
    dom.navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        dom.navLinks.forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        const target = document.getElementById(link.dataset.tab);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        dom.mainNav.classList.remove('open');
      });
    });

    // Length buttons
    dom.lengthBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        dom.lengthBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedLength = parseInt(btn.dataset.length, 10);
        updateLengthUI();
      });
    });

    // Generate form
    dom.generatorForm.addEventListener('submit', (e) => {
      e.preventDefault();
      generatePassword();
    });

    // Copy
    dom.copyBtn.addEventListener('click', copyToClipboard);

    // Refresh
    dom.refreshBtn.addEventListener('click', generatePassword);

    // Character options toggle
    dom.toggleCustomChars.addEventListener('change', () => {
      dom.charOptions.style.display = dom.toggleCustomChars.checked ? 'block' : 'none';
    });

    // QR toggle
    dom.qrToggle.addEventListener('click', () => {
      const canvas = dom.qrCanvas;
      const isVisible = canvas.style.display !== 'none';
      canvas.style.display = isVisible ? 'none' : 'flex';
      if (!isVisible && currentPassword) renderQR(currentPassword);
    });

    // Checker input
    let debounce = null;
    dom.checkerInput.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(runChecker, 200);
    });

    // Toggle password visibility for checker
    dom.toggleVis.addEventListener('click', () => {
      const isPassword = dom.checkerInput.type === 'password';
      dom.checkerInput.type = isPassword ? 'text' : 'password';
      dom.toggleVis.classList.toggle('active', isPassword);
    });

    // PWA install
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      dom.pwaInstallBanner.style.display = 'flex';
    });

    if (dom.pwaInstallBtn) {
      dom.pwaInstallBtn.addEventListener('click', () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(() => {
            deferredPrompt = null;
            dom.pwaInstallBanner.style.display = 'none';
          });
        }
      });
    }
  }

  /* ════════════════════════
     THEME
     ════════════════════════ */
  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('pf-theme', next);
  }

  /* ════════════════════════
     LENGTH UI UPDATES
     ════════════════════════ */
  function updateLengthUI() {
    dom.lengthHint.textContent = HINTS[selectedLength] || '';

    // Show/hide user word and placement groups
    const showWordOptions = selectedLength > 8;
    dom.userWordGroup.style.display = showWordOptions ? 'block' : 'none';
    dom.placementGroup.style.display = showWordOptions ? 'block' : 'none';
  }

  /* ════════════════════════
     PASSWORD GENERATION
     ════════════════════════ */
  function generatePassword() {
    const userInput = dom.userWords.value;
    const placement = document.querySelector('input[name="placement"]:checked')?.value || 'random';

    // Build char options if custom chars enabled
    let charOpts = null;
    if (dom.toggleCustomChars.checked) {
      charOpts = {
        upper: dom.optUppercase.checked,
        lower: dom.optLowercase.checked,
        digits: dom.optNumbers.checked,
        symbols: dom.optSymbols.checked,
      };
      // Ensure at least one is on
      if (!charOpts.upper && !charOpts.lower && !charOpts.digits && !charOpts.symbols) {
        showToast('⚠️ Enable at least one character type!');
        return;
      }
    }

    currentPassword = Generator.generate(selectedLength, userInput, placement, charOpts);

    // Display
    dom.passwordOutput.value = currentPassword;
    dom.outputArea.style.display = 'block';

    // Entropy estimate
    const entropy = Generator.estimateEntropy(currentPassword);
    dom.metaEntropy.textContent = `~${entropy} bits of entropy · ${currentPassword.length} characters`;

    // Animate the output area
    dom.outputArea.style.animation = 'none';
    dom.outputArea.offsetHeight; // trigger reflow
    dom.outputArea.style.animation = 'fadeSlideUp .35s var(--ease-out)';

    // Render QR if visible
    if (dom.qrCanvas.style.display !== 'none') {
      renderQR(currentPassword);
    }

    // Clear any running clipboard timer
    clearClipTimers();

    showToast('🔑 Password generated!');
  }

  /* ════════════════════════
     QR CODE GENERATION
     ════════════════════════ */
  function renderQR(text) {
    dom.qrCanvas.innerHTML = '';
    if (!text || typeof qrcode === 'undefined') return;

    try {
      const typeNumber = 0; // auto-detect
      const errorCorrection = 'M';
      const qr = qrcode(typeNumber, errorCorrection);
      qr.addData(text);
      qr.make();

      // Create image
      const imgTag = qr.createImgTag(5, 8); // cellSize=5, margin=8
      dom.qrCanvas.innerHTML = imgTag;
      dom.qrCanvas.style.display = 'flex';
    } catch (e) {
      const errMsg = document.createElement('p');
      errMsg.style.cssText = 'color:var(--text-muted);font-size:.8rem;';
      errMsg.textContent = 'Could not generate QR code';
      dom.qrCanvas.appendChild(errMsg);
    }
  }

  /* ════════════════════════
     CLIPBOARD
     ════════════════════════ */
  async function copyToClipboard() {
    if (!currentPassword) return;

    try {
      await navigator.clipboard.writeText(currentPassword);
      showToast('📋 Copied! Auto-clears in 30 seconds.');

      // Start 30-second countdown
      clearClipTimers();
      let seconds = 30;
      dom.metaTimer.style.display = 'inline';
      dom.clipTimer.textContent = seconds;

      clipCountdown = setInterval(() => {
        seconds--;
        dom.clipTimer.textContent = seconds;
        if (seconds <= 0) clearClipTimers();
      }, 1000);

      clipboardTimer = setTimeout(async () => {
        try {
          await navigator.clipboard.writeText('');
          showToast('🧹 Clipboard cleared for security.');
        } catch (_) { /* ignore */ }
        dom.metaTimer.style.display = 'none';
      }, 30000);
    } catch (err) {
      // Fallback: select text for manual copy
      dom.passwordOutput.select();
      document.execCommand('copy');
      showToast('📋 Copied (fallback method).');
    }
  }

  function clearClipTimers() {
    clearTimeout(clipboardTimer);
    clearInterval(clipCountdown);
    clipboardTimer = null;
    clipCountdown = null;
    dom.metaTimer.style.display = 'none';
  }

  /* ════════════════════════
     STRENGTH CHECKER
     ════════════════════════ */
  function runChecker() {
    const password = dom.checkerInput.value;

    if (!password || password.length === 0) {
      dom.strengthResults.style.display = 'none';
      return;
    }

    Checker.check(password, (result) => {
      if (!result) {
        dom.strengthResults.style.display = 'none';
        return;
      }

      dom.strengthResults.style.display = 'block';

      // Score bar
      dom.strengthBar.setAttribute('data-score', result.score);

      // Label
      dom.strengthLabel.textContent = result.label;
      dom.strengthLabel.setAttribute('data-score', result.score);

      // Crack time
      dom.strengthTime.textContent = `⏱ Crack time: ${result.crackTime}`;

      // Feedback
      dom.strengthFeedback.innerHTML = '';
      if (result.feedback.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'Looking good — no specific weaknesses detected.';
        dom.strengthFeedback.appendChild(li);
      } else {
        result.feedback.forEach(msg => {
          const li = document.createElement('li');
          li.textContent = msg;
          dom.strengthFeedback.appendChild(li);
        });
      }

      // Breakdown grid
      dom.breakdownGrid.innerHTML = '';
      const checks = [
        ['Length: ' + result.breakdown.length, result.breakdown.length >= 8],
        ['Uppercase', result.breakdown.uppercase],
        ['Lowercase', result.breakdown.lowercase],
        ['Numbers', result.breakdown.digits],
        ['Symbols', result.breakdown.symbols],
      ];
      checks.forEach(([label, pass]) => {
        const div = document.createElement('div');
        div.className = 'breakdown-item';
        const icon = document.createElement('span');
        icon.className = pass ? 'breakdown-check' : 'breakdown-cross';
        icon.textContent = pass ? '✓' : '✗';
        div.appendChild(icon);
        div.append(' ' + label);
        dom.breakdownGrid.appendChild(div);
      });
    });
  }

  /* ════════════════════════
     TOAST
     ════════════════════════ */
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    setTimeout(() => dom.toast.classList.remove('show'), 2800);
  }

  /* ════════════════════════
     SERVICE WORKER
     ════════════════════════ */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {
        // SW registration failed — app still works, just no offline support
      });
    }
  }

  /* ── Boot ── */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
