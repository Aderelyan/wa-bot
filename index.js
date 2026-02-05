const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
} = require('@whiskeysockets/baileys');
const P = require('pino');
const path = require('path');
require('dotenv').config();

const AUTH_DIR = path.join(__dirname, 'auth');

const OWNER_NUMBER = (process.env.OWNER_NUMBER || '').replace(/\D/g, '');
const TARGET_A_NUMBER = (process.env.TARGET_A_NUMBER || '').replace(/\D/g, '');
const TARGET_B_NUMBER = (process.env.TARGET_B_NUMBER || '').replace(/\D/g, '');

if (!OWNER_NUMBER || !TARGET_A_NUMBER || !TARGET_B_NUMBER) {
  console.error('Missing OWNER_NUMBER or TARGET_A_NUMBER or TARGET_B_NUMBER in .env');
  process.exit(1);
}

const ownerJid = toJid(OWNER_NUMBER);
const targetAJid = toJid(TARGET_A_NUMBER);
const targetBJid = toJid(TARGET_B_NUMBER);

const { generateReply } = require('./llm');

let botEnabled = true;
let botPausedUntil = 0;
let isStarting = false;
let reconnectTimer = null;
let reconnectAttempt = 0;
let loginRetryTimer = null;
let loginRetryCount = 0;

const LOGIN_PHASE = {
  STARTING: 'STARTING',
  WAITING_FOR_QR: 'WAITING_FOR_QR',
  AUTHENTICATED: 'AUTHENTICATED',
};

let loginPhase = LOGIN_PHASE.STARTING;
const MAX_LOGIN_RETRIES = 2;
const LOGIN_RETRY_DELAY_MS = 1500;

const targetState = new Map([
  [targetAJid, createTargetState('A')],
  [targetBJid, createTargetState('B')],
]);

for (const state of targetState.values()) {
  scheduleNextInitiation(state);
}

function toJid(num) {
  return `${num}@s.whatsapp.net`;
}

function nowMs() {
  return Date.now();
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createTargetState(label) {
  return {
    label,
    hasIntroduced: false,
    memory: [],
    lastUserMessageAt: 0,
    lastInitiatedAt: 0,
    nextInitiateAt: 0,
    lastInitiationText: '',
  };
}

function scheduleNextInitiation(state) {
  const now = nowMs();
  const delay = randomInt(2 * 60 * 60 * 1000, 3 * 60 * 60 * 1000); // 2-3 hours
  state.nextInitiateAt = now + delay;
}

function shouldInitiateNow(state) {
  const now = nowMs();
  if (!botEnabled) return false;
  if (!state.lastUserMessageAt) return false;
  if (now - state.lastUserMessageAt > 12 * 60 * 60 * 1000) return false;
  if (!state.nextInitiateAt) scheduleNextInitiation(state);
  if (now < state.nextInitiateAt) return false;
  if (now - state.lastInitiatedAt < 2 * 60 * 60 * 1000) return false;
  return true;
}

function pushMemory(state, role, text) {
  state.memory.push({ role, text });
  if (state.memory.length > 10) {
    state.memory.splice(0, state.memory.length - 10);
  }
}

async function start() {
  if (isStarting) {
    console.log('start() ignored: already starting');
    return;
  }
  isStarting = true;
  loginPhase = LOGIN_PHASE.STARTING;

  let sock = null;
  let state = null;
  let saveCreds = null;

  try {
    const auth = await useMultiFileAuthState(AUTH_DIR);
    state = auth.state;
    saveCreds = auth.saveCreds;

    const version = [2, 3000, 1015901307]; // versi stabil
    console.log('>>> BEFORE makeWASocket');

    sock = makeWASocket({
      version,
      logger: P({ level: 'silent' }),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, P({ level: 'silent' }))
      },
      printQRInTerminal: true,
      browser: ['ChatCompanion', 'Chrome', '1.0.0']
    });
    console.log('>>> AFTER makeWASocket');
  } catch (err) {
    console.error('Failed to start WhatsApp socket:', err?.message || err);
  } finally {
    isStarting = false;
  }

  if (!sock || !state || !saveCreds) return;

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (update.qr) {
      loginPhase = LOGIN_PHASE.WAITING_FOR_QR;
      console.log('QR received. Scan it in WhatsApp.');
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.log('Logged out. Delete auth folder and re-scan QR.');
        return;
      }

      const isLoggedIn = !!state.creds?.registered;
      if (!isLoggedIn) {
        if (loginPhase !== LOGIN_PHASE.AUTHENTICATED && loginRetryCount < MAX_LOGIN_RETRIES) {
          loginRetryCount += 1;
          const delay = LOGIN_RETRY_DELAY_MS;
          if (loginRetryTimer) clearTimeout(loginRetryTimer);
          loginRetryTimer = setTimeout(() => {
            console.log(`Login retry ${loginRetryCount}/${MAX_LOGIN_RETRIES} after ${delay}ms...`);
            start();
          }, delay);
        } else {
          console.log('Connection closed before login completed. Retry limit reached; waiting for manual restart.');
        }
        return;
      }

      reconnectAttempt += 1;
      const delay = Math.min(2000 * reconnectAttempt, 30000);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        console.log(`Reconnecting after ${delay}ms...`);
        start();
      }, delay);
    }
    if (connection === 'open') {
      loginPhase = LOGIN_PHASE.AUTHENTICATED;
      loginRetryCount = 0;
      if (loginRetryTimer) {
        clearTimeout(loginRetryTimer);
        loginRetryTimer = null;
      }
      reconnectAttempt = 0;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      console.log('Connected.');
    }
  });

  sock.ev.on('messages.upsert', async (m) => {
    const msg = m.messages?.[0];
    if (!msg || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const sender = msg.key.participant || from;

    const text = extractText(msg);
    if (!text) return;

    const isOwner = sender === ownerJid;
    const isTarget = sender === targetAJid || sender === targetBJid;

    if (!isOwner && !isTarget) return; // strict filter

    if (isOwner) {
      botPausedUntil = nowMs() + 60 * 1000;
      if (text.trim().toLowerCase() === 'off') {
        botEnabled = false;
      }
      if (text.trim().toLowerCase() === 'on') {
        botEnabled = true;
      }
      return; // never respond to owner
    }

    if (isTarget) {
      const state = targetState.get(sender);
      if (!state) return;
      state.lastUserMessageAt = nowMs();
      pushMemory(state, 'user', text);
    }

    if (!botEnabled) return;
    if (nowMs() < botPausedUntil) return;

    if (text.trim().toLowerCase() === 'on' || text.trim().toLowerCase() === 'off') {
      return; // do not respond to control commands
    }

    const delaySec = randomInt(5, 30);
    const state = targetState.get(sender);
    if (!state) return;
    setTimeout(async () => {
      if (!botEnabled) return;
      if (nowMs() < botPausedUntil) return;
      const response = await generateReply({
        targetLabel: state.label,
        memory: state.memory,
        hasIntroduced: state.hasIntroduced,
      });
      if (!response) return;
      try {
        await sock.sendMessage(from, { text: response });
        state.hasIntroduced = true;
        pushMemory(state, 'assistant', response);
      } catch (err) {
        console.error('Send failed:', err?.message || err);
      }
    }, delaySec * 1000);
  });

  setInterval(async () => {
    for (const [jid, state] of targetState.entries()) {
      if (!shouldInitiateNow(state)) continue;

      const otherState = jid === targetAJid ? targetState.get(targetBJid) : targetState.get(targetAJid);
      const delaySec = randomInt(5, 30);
      setTimeout(async () => {
        if (!botEnabled) return;
        if (nowMs() < botPausedUntil) return;
        let msg = await generateReply({
          targetLabel: state.label,
          memory: state.memory,
          hasIntroduced: state.hasIntroduced,
          mode: 'initiate',
          avoidText: state.lastInitiationText,
          avoidTextGlobal: otherState?.lastInitiationText || '',
        });
        if (!msg) return;

        if (msg === state.lastInitiationText || msg === (otherState?.lastInitiationText || '')) {
          msg = await generateReply({
            targetLabel: state.label,
            memory: state.memory,
            hasIntroduced: state.hasIntroduced,
            mode: 'initiate',
            avoidText: state.lastInitiationText,
            avoidTextGlobal: otherState?.lastInitiationText || '',
            forceDifferent: true,
          });
        }
        if (!msg) return;

        try {
          await sock.sendMessage(jid, { text: msg });
          state.lastInitiationText = msg;
          state.lastInitiatedAt = nowMs();
          scheduleNextInitiation(state);
          state.hasIntroduced = true;
          pushMemory(state, 'assistant', msg);
        } catch (err) {
          console.error('Send failed:', err?.message || err);
        }
      }, delaySec * 1000);
    }
  }, 5 * 60 * 1000);
}

function extractText(msg) {
  return (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption ||
    msg.message?.videoMessage?.caption ||
    ''
  ).trim();
}

start();
