// pair.js (ESM, pairing code only)
import makeWASocket, { useMultiFileAuthState } from '@whiskeysockets/baileys';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function run() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth');

  const sock = makeWASocket({
    auth: state,
    browser: ['Ubuntu', 'Chrome', '22.04.4'],
  });

  sock.ev.on('creds.update', saveCreds);

  if (!state.creds.registered) {
    rl.question('Masukkan nomor WhatsApp BARU (format 62xxxx): ', async (number) => {
      try {
        const code = await sock.requestPairingCode(number.trim());
        console.log('\n📲 PAIRING CODE:', code);
        console.log('HP: WhatsApp → Linked Devices → Link with phone number');
        rl.close();
      } catch (e) {
        console.error('Gagal minta pairing code:', e?.message || e);
        rl.close();
      }
    });
  }

  sock.ev.on('connection.update', ({ connection }) => {
    if (connection === 'open') {
      console.log('✅ LOGIN SUKSES');
    }
  });
}

run();
