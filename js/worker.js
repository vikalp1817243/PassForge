/* ═══════════════════════════════════════════
   worker.js — Web Worker for zxcvbn
   ═══════════════════════════════════════════ */

'use strict';

// Load zxcvbn inside the worker scope
importScripts('../lib/zxcvbn.js');

// Notify main thread we're ready
self.postMessage({ type: 'ready' });

// Listen for check requests
self.onmessage = function (e) {
  if (e.data.type === 'check') {
    const result = zxcvbn(e.data.password);
    // Only send serializable parts (strip functions, circular refs)
    self.postMessage({
      type: 'result',
      result: {
        score: result.score,
        crack_times_display: result.crack_times_display,
        feedback: result.feedback,
      },
    });
  }
};
