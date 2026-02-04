const fs = require('fs');
const settings = require('../config/settings');

function loadMemory() {
  try {
    const raw = fs.readFileSync(settings.MEMORY_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { contexts: [], lastUpdated: null };
  }
}

function saveMemory(memory) {
  fs.writeFileSync(
    settings.MEMORY_FILE,
    JSON.stringify(memory, null, 2)
  );
}

function addContext(ctx) {
  const memory = loadMemory();

  memory.contexts.push({
    id: ctx.id,
    text: ctx.text,
    timestamp: Date.now()
  });

  // Potong memory agar tidak membesar
  if (memory.contexts.length > settings.MAX_MEMORY_CONTEXT) {
    memory.contexts.shift();
  }

  memory.lastUpdated = Date.now();
  saveMemory(memory);
}

function getRecentContexts() {
  const memory = loadMemory();
  return memory.contexts.map(c => c.text);
}

module.exports = {
  addContext,
  getRecentContexts
};
