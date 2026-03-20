/* ═══════════════════════════════════════════
   checker.js — zxcvbn strength checker
   Loads zxcvbn via Web Worker for async init
   ═══════════════════════════════════════════ */

'use strict';

const Checker = (() => {
  let worker      = null;
  let isReady     = false;
  let pendingCb   = null;
  let fallbackLib = null;

  const LABELS = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];

  /**
   * Initialize the checker — try Web Worker, fall back to main-thread.
   */
  function init() {
    try {
      worker = new Worker('js/worker.js');
      worker.onmessage = (e) => {
        if (e.data.type === 'ready') {
          isReady = true;
        } else if (e.data.type === 'result') {
          if (pendingCb) {
            pendingCb(e.data.result);
            pendingCb = null;
          }
        }
      };
      worker.onerror = () => {
        // Fall back to loading zxcvbn on main thread
        loadFallback();
      };
    } catch (_) {
      loadFallback();
    }
  }

  function loadFallback() {
    // zxcvbn script is already loaded synchronously via HTML script tag
    // Or we load it dynamically
    const script = document.createElement('script');
    script.src = 'lib/zxcvbn.js';
    script.onload = () => {
      fallbackLib = window.zxcvbn;
      isReady = true;
    };
    document.head.appendChild(script);
  }

  /**
   * Check password strength.
   * Returns result via callback: { score, crackTime, feedback, breakdown }
   */
  function check(password, callback) {
    if (!password || password.length === 0) {
      callback(null);
      return;
    }

    if (worker && !fallbackLib) {
      pendingCb = (rawResult) => {
        callback(formatResult(rawResult, password));
      };
      worker.postMessage({ type: 'check', password });
    } else if (fallbackLib) {
      const raw = fallbackLib(password);
      callback(formatResult(raw, password));
    } else {
      // Library not yet loaded — retry shortly
      setTimeout(() => check(password, callback), 200);
    }
  }

  function formatResult(raw, password) {
    const score = raw.score; // 0-4
    const crackTime = raw.crack_times_display
      ? raw.crack_times_display.offline_slow_hashing_1e4_per_second
      : 'unknown';

    const feedback = [];
    if (raw.feedback) {
      if (raw.feedback.warning) feedback.push(raw.feedback.warning);
      if (raw.feedback.suggestions) feedback.push(...raw.feedback.suggestions);
    }

    // Build character-type breakdown
    const breakdown = {
      length:     password.length,
      uppercase:  /[A-Z]/.test(password),
      lowercase:  /[a-z]/.test(password),
      digits:     /[0-9]/.test(password),
      symbols:    /[^a-zA-Z0-9]/.test(password),
    };

    return {
      score,
      label: LABELS[score] || 'Unknown',
      crackTime,
      feedback,
      breakdown,
    };
  }

  return { init, check };
})();
