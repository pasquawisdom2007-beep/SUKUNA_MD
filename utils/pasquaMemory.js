'use strict';

const MAX_MESSAGES = 80;
const MAX_FACTS = 40;
const MAX_COMMAND_LESSONS = 60;
const MAX_FAILURES = 30;
const MAX_TEXT = 700;
const SECRET_PATTERN = /(api[_ -]?key|token|password|secret|session[_ -]?id|authorization|bearer|private[_ -]?key)/i;

function cleanText(value, max = MAX_TEXT) {
    return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function safeText(value, max = MAX_TEXT) {
    const text = cleanText(value, max);
    return SECRET_PATTERN.test(text) ? '' : text;
}

function keyFor(chatId) {
    return String(chatId || '').trim();
}

function ensureStore(database, chatId) {
    const key = keyFor(chatId);
    if (!key || !database) return null;
    if (!database.data) database.data = {};
    if (!database.data.chatMemory) database.data.chatMemory = {};
    if (!database.data.chatMemory[key]) {
        database.data.chatMemory[key] = { enabled: true, messages: [], facts: [], commandLessons: [], failures: [], updatedAt: 0 };
    }
    const store = database.data.chatMemory[key];
    if (!Array.isArray(store.messages)) store.messages = [];
    if (!Array.isArray(store.facts)) store.facts = [];
    if (!Array.isArray(store.commandLessons)) store.commandLessons = [];
    if (!Array.isArray(store.failures)) store.failures = [];
    return store;
}

function isEnabled(database, chatId) {
    return ensureStore(database, chatId)?.enabled !== false;
}

function extractFacts(text, senderLabel = 'User') {
    const input = safeText(text);
    const found = [];
    const patterns = [
        [/\bmy name is ([^.!?]{1,80})/i, 'name'],
        [/\bcall me ([^.!?]{1,80})/i, 'preferred name'],
        [/\bi am from ([^.!?]{1,80})/i, 'location'],
        [/\bi live in ([^.!?]{1,80})/i, 'location'],
        [/\bi work as ([^.!?]{1,80})/i, 'work'],
        [/\bi am a[n]? ([^.!?]{1,80})/i, 'identity'],
        [/\bmy goal is ([^.!?]{1,120})/i, 'goal'],
        [/\bremember that ([^.!?]{1,160})/i, 'note'],
    ];
    for (const [pattern, type] of patterns) {
        const match = input.match(pattern);
        if (match?.[1]) found.push({ type, text: `${type}: ${match[1].trim()}`, source: cleanText(senderLabel, 80) });
    }
    return found;
}

function atmosphere(messages) {
    const text = messages.map(item => item.text).join(' ').toLowerCase();
    const scores = {
        positive: (text.match(/\b(good|great|happy|love|fun|thanks|excited|lol|haha|congrats)\b/g) || []).length,
        tense: (text.match(/\b(angry|mad|annoyed|fight|urgent|problem|hate|stressed|serious)\b/g) || []).length,
        sad: (text.match(/\b(sad|sorry|tired|hurt|cry|lost|alone|depressed)\b/g) || []).length,
        busy: (text.match(/\b(now|quick|asap|deadline|work|meeting|help)\b/g) || []).length,
    };
    const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
    return { label: !top || top[1] === 0 ? 'neutral / unclear' : top[0], scores };
}

function save(database) {
    if (typeof database?.save === 'function') database.save('chatMemory');
}

function remember(database, chatId, { sender, senderLabel, text, fromMe = false } = {}) {
    const store = ensureStore(database, chatId);
    const clean = safeText(text);
    if (!store || !clean || !store.enabled) return;
    store.messages.push({ sender: String(sender || ''), senderLabel: cleanText(senderLabel || sender || 'User', 80), text: clean, fromMe: !!fromMe, at: Date.now() });
    store.messages = store.messages.slice(-MAX_MESSAGES);
    for (const fact of extractFacts(clean, senderLabel || sender || 'User')) {
        if (!store.facts.some(item => item.text.toLowerCase() === fact.text.toLowerCase())) store.facts.push({ ...fact, at: Date.now() });
    }
    store.facts = store.facts.slice(-MAX_FACTS);
    store.updatedAt = Date.now();
    save(database);
}

function rememberCommand(database, chatId, { request, commandName, args = [], success = true } = {}) {
    const store = ensureStore(database, chatId);
    const prompt = safeText(request, 260);
    const command = cleanText(commandName, 80).toLowerCase();
    if (!store || !store.enabled || !prompt || !command || SECRET_PATTERN.test(command)) return;
    const lesson = { request: prompt, commandName: command, args: Array.isArray(args) ? args.map(item => safeText(item, 100)).filter(Boolean).slice(0, 8) : [], success: success === true, at: Date.now() };
    const duplicate = store.commandLessons.find(item => item.request.toLowerCase() === prompt.toLowerCase() && item.commandName === command);
    if (duplicate) Object.assign(duplicate, lesson);
    else store.commandLessons.push(lesson);
    store.commandLessons = store.commandLessons.slice(-MAX_COMMAND_LESSONS);
    store.updatedAt = Date.now();
    save(database);
}

function recordFailure(database, chatId, { commandName, request, error } = {}) {
    const store = ensureStore(database, chatId);
    const message = safeText(error, 240);
    if (!store || !store.enabled || !message) return;
    store.failures.push({ commandName: cleanText(commandName, 80).toLowerCase(), request: safeText(request, 260), error: message, at: Date.now() });
    store.failures = store.failures.slice(-MAX_FAILURES);
    store.updatedAt = Date.now();
    save(database);
}

function getContext(database, chatId, limit = 24) {
    const store = ensureStore(database, chatId);
    if (!store || store.enabled === false) return { messages: [], facts: [], commandLessons: [], failures: [], atmosphere: { label: 'disabled', scores: {} } };
    const messages = store.messages.slice(-Math.max(1, Math.min(Number(limit) || 24, MAX_MESSAGES)));
    return { messages, facts: store.facts.slice(-MAX_FACTS), commandLessons: store.commandLessons.slice(-20), failures: store.failures.slice(-10), atmosphere: atmosphere(messages) };
}

function getPlanningContext(database, chatId) {
    const context = getContext(database, chatId, 8);
    return {
        commandLessons: context.commandLessons.filter(item => item.success).slice(-12),
        failures: context.failures.slice(-5),
        facts: context.facts.slice(-8),
    };
}

function transcript(context) {
    return context.messages.map(item => `${item.senderLabel || 'User'}: ${item.text}`).join('\n');
}

function clear(database, chatId) {
    const key = keyFor(chatId);
    if (!database.data.chatMemory) database.data.chatMemory = {};
    database.data.chatMemory[key] = { enabled: true, messages: [], facts: [], commandLessons: [], failures: [], updatedAt: Date.now() };
    save(database);
}

function setEnabled(database, chatId, enabled) {
    const store = ensureStore(database, chatId);
    if (!store) return false;
    store.enabled = enabled === true;
    store.updatedAt = Date.now();
    save(database);
    return store.enabled;
}

module.exports = { ensureStore, isEnabled, remember, rememberCommand, recordFailure, getContext, getPlanningContext, transcript, clear, setEnabled, atmosphere, extractFacts, MAX_MESSAGES, MAX_FACTS, MAX_COMMAND_LESSONS, MAX_FAILURES };
