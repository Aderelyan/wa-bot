import readline from 'readline';
import makeWASocket, { useMultiFileAuthState } from '@whiskeysockets/baileys';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

const askNumber = () =>
  new Promise(resolve => rl.question('Masukkan nomor WhatsApp BARU (62xxx): ', resolve));

const waitForConnectionOpen = (sock, timeoutMs = 30000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout menunggu koneksi WhatsApp terbuka'));
    }, timeoutMs);

    const onUpdate = ({ connection, lastDisconnect }) => {
      if (connection === 'open') {
        cleanup();
        resolve();
      }
      if (connection === 'close') {
        const reason = lastDisconnect?.error?.message || 'koneksi tertutup';
        cleanup();
        reject(new Error(`Koneksi terputus sebelum pairing: ${reason}`));
      }
    };

    const cleanup = () => {
      clearTimeout(timer);
      sock.ev.off('connection.update', onUpdate);
    };

    sock.ev.on('connection.update', onUpdate);
  });

async function run() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth');

  const makeSocket = () => {
    const sock = makeWASocket({
      auth: state,
      browser: ['Ubuntu', 'Chrome', '22.04.4'],
      connectTimeoutMs: 30000,
      keepAliveIntervalMs: 15000,
    });
    sock.ev.on('creds.update', saveCreds);
    return sock;
  };

  try {
    let attempt = 0;
    const maxAttempts = 4;
    let sock;

    while (attempt < maxAttempts) {
      attempt += 1;
      if (attempt > 1) {
        console.log(`🔁 Mencoba ulang koneksi... (percobaan ${attempt}/${maxAttempts})`);
      }

      sock = makeSocket();
      try {
        await waitForConnectionOpen(sock);
        break;
      } catch (e) {
        if (sock?.end) sock.end(e);
        if (attempt >= maxAttempts) throw e;
      }
    }

    const number = (await askNumber()).trim();
    rl.close();

    const code = await sock.requestPairingCode(number);
    console.log('\n📲 PAIRING CODE:', code);
    console.log('HP: WhatsApp → Linked Devices → Link with phone number');
  } catch (e) {
    rl.close();
    console.error('Gagal pairing:', e?.message || e);
  }
}

run();
