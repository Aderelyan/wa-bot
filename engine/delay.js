/**
 * Burst-aware Delay Engine
 * - Izinkan 2–3 balasan berturut-turut jika pendek
 * - Delay 3–10 detik, diskalakan oleh panjang balasan
 * - Cooldown setelah burst
 */

let lastReplyAt = 0;
let burstCount = 0;
let coolingUntil = 0;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function countWords(text) {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Hitung delay berdasarkan panjang balasan
 * - ≤3 kata   : 3–5 detik
 * - 4–6 kata  : 5–7 detik
 * - 7–12 kata : 7–9 detik
 * - 13–20 kata: 9–10 detik
 */
function delayByLength(words) {
  if (words <= 3) return random(3000, 5000);
  if (words <= 6) return random(5000, 7000);
  if (words <= 12) return random(7000, 9000);
  return random(9000, 10000);
}

function random(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * @param {string} replyText - teks balasan yang AKAN dikirim
 * @returns {number} delay ms
 */
function getReplyDelay(replyText) {
  const now = Date.now();

  // Jika sedang cooldown, paksa delay panjang (diam terasa manusia)
  if (now < coolingUntil) {
    return random(20000, 35000);
  }

  const diff = now - lastReplyAt;
  const words = countWords(replyText);

  // Hitung burst: balasan berdekatan
  if (diff < 20000) burstCount++;
  else burstCount = 0;

  lastReplyAt = now;

  // Izinkan burst hanya jika balasan pendek
  const shortEnough = words <= 6;

  // Jika burst > 3 atau balasan tidak pendek, aktifkan cooldown
  if (burstCount >= 3 || !shortEnough) {
    coolingUntil = now + random(60000, 120000); // 1–2 menit
    burstCount = 0;
    return random(15000, 30000); // penutup yang lebih lama
  }

  // Delay utama (3–10 detik, diskalakan)
  return clamp(delayByLength(words), 3000, 10000);
}

module.exports = getReplyDelay;
