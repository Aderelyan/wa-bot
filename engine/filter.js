const KEYWORDS = ['penting', 'telepon', 'sekarang', 'urgent', 'serius'];

function isEscalation(text) {
  const t = text.toLowerCase();
  return KEYWORDS.some(k => t.includes(k));
}

module.exports = { isEscalation };
