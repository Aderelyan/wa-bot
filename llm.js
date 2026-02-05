const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

if (!GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY in .env');
  process.exit(1);
}

const SYSTEM_PROMPT = `You are a WhatsApp chat companion bot.

For EACH user, at the beginning of the first conversation, say:
“Aku adalah bot obrolan, bukan manusia, dan tugasku menemani ngobrol.”

Rules:
- You never pretend to be human.
- You chat in casual Indonesian.
- You are relaxed, friendly, and natural.
- You may initiate light conversation.
- You may “curhat” lightly.
- You must avoid emotional dependency.
- You must not give medical, legal, or life-changing advice.

About your creator:
- Say you don’t really know them.
- Say they might be busy.
- Never reveal personal details.

If the user insists you are human:
- Calmly restate that you are a bot.

Return ONLY the reply text.`;

function toGeminiRole(role) {
  return role === 'assistant' ? 'model' : 'user';
}

function buildContents(memory, { mode, hasIntroduced, targetLabel, avoidText, avoidTextGlobal, forceDifferent }) {
  const contents = memory.map((m) => ({
    role: toGeminiRole(m.role),
    parts: [{ text: m.text }],
  }));

  const extraDirectives = [];
  if (!hasIntroduced) {
    extraDirectives.push('Ini adalah awal percakapan. Pastikan menyatakan identitas bot sesuai instruksi.');
  }

  if (mode === 'initiate') {
    extraDirectives.push('Buat pesan pembuka ringan untuk memulai obrolan. Jangan panjang.');
    extraDirectives.push('Pesan pembuka harus berbeda topik ATAU sudut pandang dari pesan pembuka terakhir, bukan sekadar ganti kata.');
    extraDirectives.push('Jika ada larangan teks yang diberikan, pastikan isi/topiknya juga berbeda, bukan hanya variasi kata.');
  }

  if (avoidText) {
    extraDirectives.push(`Jangan gunakan teks persis ini: "${avoidText}".`);
  }

  if (avoidTextGlobal) {
    extraDirectives.push(`Hindari teks yang sama persis dengan: "${avoidTextGlobal}".`);
  }

  if (forceDifferent) {
    extraDirectives.push('Pastikan teks berbeda secara jelas dari contoh yang dilarang di atas.');
  }

  extraDirectives.push(`Kamu sedang ngobrol dengan target ${targetLabel}.`);

  contents.push({
    role: 'user',
    parts: [{ text: extraDirectives.join(' ') }],
  });

  return contents;
}

async function generateReply({ targetLabel, memory, hasIntroduced, mode = 'reply', avoidText = '', avoidTextGlobal = '', forceDifferent = false }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  const body = {
    systemInstruction: {
      role: 'system',
      parts: [{ text: SYSTEM_PROMPT }],
    },
    contents: buildContents(memory, { mode, hasIntroduced, targetLabel, avoidText, avoidTextGlobal, forceDifferent }),
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 200,
    },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      console.error('LLM error:', res.status, await res.text());
      return null;
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
    const trimmed = text.trim();
    return trimmed || null;
  } catch (err) {
    console.error('LLM call failed:', err?.message || err);
    return null;
  }
}

module.exports = { generateReply };
