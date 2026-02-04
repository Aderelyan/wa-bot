// ================== IMPORT ==================
const ContextManager = require('./engine/context');
const getReplyDelay = require('./engine/delay');
const generateReply = require('./ai/generator');
const { isEscalation } = require('./engine/filter');
const { addContext, getRecentContexts } = require('./engine/memory');
const settings = require('./config/settings');

// ================== INIT ==================
const context = new ContextManager(
  settings.CONTEXT_WINDOW_MS.MIN,
  settings.CONTEXT_WINDOW_MS.MAX
);

let silentUntil = 0;

console.log('=== BOT FULL SIMULATION STARTED ===\n');

// ================== SILENT MODE ==================
function activateSilentMode(ms = 60000) {
  silentUntil = Date.now() + ms;
  console.log(`[SILENT ] Bot diam ${ms / 1000} detik`);
}

function isSilentMode() {
  return Date.now() < silentUntil;
}

// ================== CORE HANDLER ==================
async function handleContext(ctx) {
  console.log('[CTX TEXT ]', ctx.text);
  console.log('[CTX COUNT]', ctx.messageCount);

  // 🔕 Silent mode (user sedang aktif)
  if (isSilentMode()) {
    console.log('[SILENT ] Aktif → konteks diabaikan\n');
    return;
  }

  // 🚨 Eskalasi check
  if (isEscalation(ctx.text)) {
    console.log('[ESCALATE] Terdeteksi → bot DIAM\n');
    return;
  }

  // 🧠 Simpan ke memory
  addContext(ctx);

  // 🧠 Ambil memory ringan
  const recentContexts = getRecentContexts();
  const memoryPrompt =
    recentContexts.length > 0
      ? `Konteks sebelumnya: ${recentContexts.join(' | ')}\n`
      : '';

  // 🤖 Generate AI reply
  const reply = await generateReply(
    `${memoryPrompt}Pesan terbaru: ${ctx.text}`
  );

  const words = reply.trim().split(/\s+/).length;

  // 🛑 Hard safety
  if (words === 0 || words > settings.MAX_WORDS) {
    console.log('[BLOCK ] Reply tidak valid → dibatalkan\n');
    return;
  }

  // ⏱ Hitung delay berbasis panjang balasan
  const delay = getReplyDelay(reply);

  console.log('[REPLY  ]', reply);
  console.log('[WORDS  ]', words);
  console.log('[DELAY  ]', delay, 'ms');

  // 📤 Simulasi kirim
  setTimeout(() => {
    console.log('[SEND   ]', reply);
    console.log('-------------------------------\n');
  }, delay);
}

// ================== MESSAGE INGRESS ==================
function incomingMessage(text) {
  console.log('[IN     ]', text);
  context.addMessage(text, handleContext);
}

// ================== USER ACTIVITY (ONLINE) ==================
function userSentMessage(text) {
  console.log('[YOU    ]', text);
  activateSilentMode(60000); // 1 menit bot diam
}

// ================== SIMULATION SCENARIOS ==================

// === Skenario 1: 1 konteks, banyak pesan ===
incomingMessage('kamu lagi apa?');
setTimeout(() => incomingMessage('kok lama'), 3000);
setTimeout(() => incomingMessage('oh iya'), 7000);

// === Skenario 2: burst pendek (2–3 balasan) ===
setTimeout(() => {
  incomingMessage('iya');
  setTimeout(() => incomingMessage('bentar'), 2000);
  setTimeout(() => incomingMessage('ntar'), 4500);
}, 30000);

// === Skenario 3: eskalasi (HARUS DIAM) ===
setTimeout(() => {
  incomingMessage('ini penting, telepon sekarang');
}, 60000);

// === Skenario 4: kamu online (bot HARUS DIAM 1 menit) ===
setTimeout(() => {
  userSentMessage('aku lagi online');
  incomingMessage('halo?');
  setTimeout(() => incomingMessage('kok ga dibales'), 5000);
}, 90000);
