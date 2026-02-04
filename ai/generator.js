const { exec } = require('child_process');
const fs = require('fs');

const style = JSON.parse(
  fs.readFileSync('./ai/styleProfile.json', 'utf8')
);

// helper hitung kata
function countWords(text) {
  return text.trim().split(/\s+/).length;
}

// potong ke maxWords
function trimToMaxWords(text, maxWords) {
  const words = text.trim().split(/\s+/);
  return words.slice(0, maxWords).join(' ');
}

async function generateReply(contextText) {
  const prompt = `
ATURAN KERAS (TIDAK BOLEH DILANGGAR):
- Balasan MAKSIMAL 20 kata
- Ideal 3 sampai 10 kata
- 1 kalimat saja
- Nada santai
- Tidak berjanji
- Tidak menjelaskan panjang

Gaya:
${JSON.stringify(style)}

Pesan:
"${contextText}"

Balasan:
`;

  return new Promise((resolve) => {
    exec(
      `ollama run tinyllama "${prompt.replace(/"/g, '\\"')}"`,
      (err, stdout) => {
        if (err || !stdout) {
          return resolve("bentar ya");
        }

        let reply = stdout.trim();

        // LAPIS 2 — HARD LIMIT (POST-PROCESS)
        if (countWords(reply) > 20) {
          reply = trimToMaxWords(reply, 20);
        }

        // LAPIS 3 — FAILSAFE
        if (reply.length === 0 || countWords(reply) === 0) {
          reply = "bentar ya";
        }

        resolve(reply);
      }
    );
  });
}

module.exports = generateReply;
