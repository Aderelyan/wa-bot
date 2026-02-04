const { v4: uuidv4 } = require('uuid');

/**
 * Context Manager
 * - Menggabungkan pesan berurutan jadi satu konteks
 * - Timer reset setiap pesan baru
 * - Emit 1 konteks setelah window habis
 */
class ContextManager {
  constructor(minWindowMs, maxWindowMs) {
    this.minWindowMs = minWindowMs;
    this.maxWindowMs = maxWindowMs;

    this.currentContext = null;
    this.timer = null;
  }

  _randomWindow() {
    return Math.floor(
      Math.random() * (this.maxWindowMs - this.minWindowMs + 1)
    ) + this.minWindowMs;
  }

  addMessage(message, onContextReady) {
    // Buat context baru jika belum ada
    if (!this.currentContext) {
      this.currentContext = {
        id: uuidv4(),
        messages: [],
        startedAt: Date.now()
      };
    }

    // Tambahkan pesan
    this.currentContext.messages.push(message);

    // Reset timer
    if (this.timer) {
      clearTimeout(this.timer);
    }

    const windowMs = this._randomWindow();

    this.timer = setTimeout(() => {
      const finished = this.currentContext;

      // Reset state SEBELUM callback
      this.currentContext = null;
      this.timer = null;

      const combinedText = finished.messages.join(' ');

      onContextReady({
        id: finished.id,
        text: combinedText,
        messageCount: finished.messages.length,
        durationMs: Date.now() - finished.startedAt
      });
    }, windowMs);
  }

  // Untuk panic / reset manual
  reset() {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = null;
    this.currentContext = null;
  }
}

module.exports = ContextManager;
