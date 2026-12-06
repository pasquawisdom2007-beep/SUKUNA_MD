'use strict';

const fs = require('fs');
const path = require('path');

function getContextInfo(content) {
  return content?.extendedTextMessage?.contextInfo
    || content?.imageMessage?.contextInfo
    || content?.videoMessage?.contextInfo
    || content?.documentMessage?.contextInfo
    || {};
}

const CONVERSATION_TTL_MS = 10 * 60 * 1000;
const conversationUntil = new Map();

function detectTrigger({ body, content, botIds = new Set(), normalizeJid = jid => String(jid || '').split(':')[0], conversationKey = '', isPrivate = false, allowNaturalChat = true }) {
  const text = String(body || '').trim();
  if (!text) return { triggered: false, text: '' };
  const context = getContextInfo(content);
  const normalizedBotIds = new Set([...botIds].map(normalizeJid));
  const isBot = jid => normalizedBotIds.has(normalizeJid(jid));
  const mentioned = (context.mentionedJid || []).some(isBot);
  const repliedToBot = Boolean(context.participant && isBot(context.participant));
  const numericMention = [...normalizedBotIds].some(id => {
    const digits = String(id).split('@')[0].replace(/\D/g, '');
    return digits.length > 4 && new RegExp(`@${digits}(?:\\b|\\s|$)`).test(text);
  });
  const namePattern = /\b(?:pasqua(?:\s+ai)?|pascwa|sukuna)\b/ig;
  const nameCalled = namePattern.test(text);
  namePattern.lastIndex = 0;
  const wasOpen = Boolean(conversationKey && conversationUntil.get(conversationKey) > Date.now());
  const naturalChat = Boolean(allowNaturalChat && (isPrivate || wasOpen));
  const triggered = mentioned || numericMention || repliedToBot || nameCalled || naturalChat;
  if (!triggered) return { triggered: false, text: '' };
  if (conversationKey && (mentioned || numericMention || repliedToBot || nameCalled || naturalChat)) {
    conversationUntil.set(conversationKey, Date.now() + CONVERSATION_TTL_MS);
  }
  const clean = text
    .replace(namePattern, ' ')
    .replace(/@\d{5,20}/g, ' ')
    .replace(/^[\s,:;.!?\-]+|[\s,:;.!?\-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    triggered: true,
    text: clean || 'Hi',
    mentioned: mentioned || numericMention,
    repliedToBot,
    nameCalled,
    naturalChat,
    conversationOpen: true,
  };
}

function buildKnowledge(commandLoader) {
  let version = 'unknown';
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    version = packageJson.version || version;
  } catch (_) {}
  const commands = commandLoader?.getAll ? commandLoader.getAll() : [];
  const rows = commands.map(command => {
    const aliases = Array.isArray(command.aliases) && command.aliases.length
      ? `; aliases: ${command.aliases.slice(0, 3).join(', ')}` : '';
    return `${command.name}: ${String(command.description || 'available command').slice(0, 100)}${aliases}`;
  }).sort();
  // Do not send the entire command registry to the model. Large deployments
  // can have 1,000+ commands, which creates a 50k+ character prompt and makes
  // otherwise normal chat requests fail at the provider context limit.
  const catalog = rows.join('\n').slice(0, 9000);
  return `Pasqua is the heart of SUKUNA MD. Pasqua was created by Pasqua. Current version: 3.0.0. Total registered commands: ${commands.length}. Pair Server 1: https://pair-site-wmte.onrender.com; backup Server 2: https://pair-site-91ob.onrender.com. Pair steps: open either link, enter your number, get the session ID, then add SESSION_ID and PAIR_NUMBER to the deployment. The command router handles common commands before AI; use this compact command reference only when explaining capabilities:\n${catalog}`;
}

function routeNaturalLanguage(text) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  const lower = raw.toLowerCase();
  if (!lower) return null;

  const restAfter = pattern => raw.replace(pattern, '').trim();
  const languageCodes = {
    english: 'en', spanish: 'es', french: 'fr', german: 'de', italian: 'it',
    portuguese: 'pt', russian: 'ru', japanese: 'ja', korean: 'ko', chinese: 'zh',
    arabic: 'ar', hindi: 'hi', turkish: 'tr', yoruba: 'yo', igbo: 'ig',
  };

  // Exact command requests are validated against commandLoader by the
  // dispatcher, so this handles every registered command without inventing
  // commands or sending the request to ordinary chat first.
  const directCommand = raw.match(/^(?:run|execute|use|invoke|call|do)\s+([a-z0-9][a-z0-9_-]*)(?:\s+(.+))?$/i);
  if (directCommand) {
    return {
      commandName: directCommand[1].toLowerCase(),
      args: directCommand[2] ? directCommand[2].trim().split(/\s+/) : [],
    };
  }

  if (/\b(show|open|display|bring up|run|execute|use)\b.*\b(menu|commands?)\b|\b(main menu|command list|what can you do|capabilities|list your commands|show commands)\b/.test(lower)) {
    return { commandName: 'menu', args: [] };
  }
  if (/\bping\b|\blatency\b|\btest (?:the )?bot\b|\bare you online\b/.test(lower)) {
    return { commandName: 'ping', args: [] };
  }
  if (/\b(pair|session)\b.*\b(link|site|code|connect|deploy)\b|\b(link|open|give)\b.*\b(pair|session)\b/.test(lower)) {
    return { kind: 'pair-link' };
  }
  if (/\b(alive|online|system status|bot status|how are you|uptime|up time)\b/.test(lower)) {
    return { commandName: 'alive', args: [] };
  }

  if (/\banti[- ]?link\b/.test(lower)) {
    if (/\b(disable|turn off|switch off|deactivate|off)\b/.test(lower)) return { commandName: 'antilink', args: ['off'] };
    if (/\b(enable|turn on|switch on|activate|on)\b/.test(lower)) return { commandName: 'antilink', args: ['on'] };
    if (/\b(status|state|settings?)\b/.test(lower)) return { commandName: 'antilink', args: ['status'] };
  }

  // Common operational phrasing stays deterministic when the corresponding
  // live command exists. The session dispatcher still applies its normal
  // group, owner, admin, private-mode, and confirmation guards.
  if (/\b(?:lock|close|shut)\b.*\b(group|chat)\b|\b(group|chat)\b.*\b(?:lock|close|shut)\b/.test(lower)) {
    return { commandName: 'lock', args: [] };
  }
  if (/\b(?:unlock|open)\b.*\b(group|chat)\b|\b(group|chat)\b.*\b(?:unlock|open)\b/.test(lower)) {
    return { commandName: 'unlock', args: [] };
  }
  // Group metadata actions are common enough to route locally. This avoids
  // making the AI guess whether “name”, “title”, “subject”, “bio”, or
  // “description” refers to the current group.
  const metadataValue = value => String(value || '')
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.!?]+$/g, '')
    .trim();
  const subjectMatch = raw.match(/\b(?:change|rename|set|update|edit|make)\b.*?\b(?:group|chat)\s+(?:name|title|subject)\b\s*(?:to|as|into|:|=)?\s*(.+)$/i)
    || raw.match(/\b(?:group|chat)\s+(?:name|title|subject)\b\s*(?:to|as|into|:|=)?\s*(.+)$/i)
    || raw.match(/\b(?:rename|name)\s+(?:this|the)\s+(?:group|chat)\s*(?:to|as|into|:|=)?\s*(.+)$/i);
  const subject = metadataValue(subjectMatch?.[1]);
  if (subject) return { commandName: 'setsubject', args: subject.split(/\s+/) };

  const descriptionMatch = raw.match(/\b(?:change|set|update|edit|rewrite|make)\b.*?\b(?:group|chat)(?:'s|s)?\s+(?:description|desc|bio|about)\b\s*(?:to|as|into|:|=)?\s*(.+)$/i)
    || raw.match(/\b(?:change|set|update|edit|rewrite)\b.*?\b(?:description|desc|bio|about)\b\s*(?:of|for)\s+(?:this|the)\s+(?:group|chat)\s*(?:to|as|into|:|=)?\s*(.+)$/i)
    || raw.match(/\b(?:group|chat)\s+(?:description|desc|bio|about)\b\s*(?:to|as|into|:|=)?\s*(.+)$/i);
  const description = metadataValue(descriptionMatch?.[1]);
  if (description) return { commandName: 'setdesc', args: description.split(/\s+/) };
  if (/\bpromote\b|\bmake\s+.+\badmin\b|\bgive\s+.+\badmin\b/.test(lower)) {
    const number = raw.match(/\b\d{7,16}\b/);
    return { commandName: 'promote', args: number ? [number[0]] : [] };
  }
  if (/\bkick\s+all\b|\bremove\s+everyone\b|\bclear\s+(?:the\s+)?group\b/.test(lower)) {
    return { commandName: 'kickall', args: [] };
  }
  if (/\b(?:approve|accept|allow)\b.*\b(?:pending|request|requests)\b|\b(?:pending|join)\s+requests?\b/.test(lower)) {
    return { commandName: 'approve', args: [] };
  }
  if (/\bwelcome\b/.test(lower) && /\b(?:enable|turn on|activate|start)\b/.test(lower)) {
    return { commandName: 'welcome', args: ['on'] };
  }
  if (/\bwelcome\b/.test(lower) && /\b(?:disable|turn off|deactivate|stop)\b/.test(lower)) {
    return { commandName: 'welcome', args: ['off'] };
  }
  if (/\b(?:auto\s*vv|autovv|view[- ]once)\b/.test(lower) && /\b(?:enable|turn on|activate|start|on)\b/.test(lower)) {
    return { commandName: 'autovv', args: ['on'] };
  }
  if (/\b(?:auto\s*vv|autovv|view[- ]once)\b/.test(lower) && /\b(?:disable|turn off|deactivate|stop|off)\b/.test(lower)) {
    return { commandName: 'autovv', args: ['off'] };
  }
  if (/\b(?:check|look|see|find)\b.*\bupdates?\b|\bupdates?\b.*\b(?:available|pending|check)\b/.test(lower)) {
    return { commandName: 'update', args: ['check'] };
  }
  if (/\b(?:run|apply|install|do)\b.*\bupdate\b|\bupdate\s+(?:the\s+)?bot\b/.test(lower)) {
    return { commandName: 'update', args: [] };
  }

  // Calculator: only route when an actual expression is present, so “what is your name?” stays AI.
  const calcMatch = raw.match(/^(?:calculate|compute|solve|evaluate)\s+(.+)$/i)
    || raw.match(/^what(?:'s| is)\s+([\d\s()+%*/.\-^]+)\??$/i);
  if (calcMatch || /\b(math|calculate|compute)\b/.test(lower)) {
    const expression = calcMatch?.[1] || restAfter(/^(?:math|calculate|compute)\s*/i);
    if (/[\d)]/.test(expression) && /[+*/%()\-]|\b(?:sqrt|sin|cos|tan|pi)\b/i.test(expression)) {
      return { commandName: 'calc', args: [expression.replace(/×/g, '*').replace(/÷/g, '/')] };
    }
  }

  const weatherMatch = raw.match(/^(?:what(?:'s| is) the )?weather\s+(?:in|at|for)?\s*(.+)$/i)
    || raw.match(/^forecast\s+(?:in|for)?\s*(.+)$/i);
  if (weatherMatch?.[1]?.trim()) return { commandName: 'weather', args: weatherMatch[1].trim().split(/\s+/) };

  const timeMatch = raw.match(/^(?:what(?:'s| is) the )?time\s+(?:in|at|for)\s+(.+)$/i)
    || raw.match(/^what time is it\s+(?:in|at|for)\s+(.+)$/i);
  if (timeMatch?.[1]?.trim()) return { commandName: 'time', args: timeMatch[1].trim().split(/\s+/) };
  if (/^(?:what time is it|current time|date|today's date)\??$/i.test(raw)) return { commandName: 'time', args: [] };

  const translateMatch = raw.match(/^(?:translate|convert)\s+(.+?)\s+(?:to|into)\s+([a-z-]+)$/i)
    || raw.match(/^say\s+(.+?)\s+in\s+([a-z-]+)$/i);
  if (translateMatch) {
    const target = languageCodes[translateMatch[2].toLowerCase()] || translateMatch[2].toLowerCase();
    return { commandName: 'translate', args: [target, ...translateMatch[1].trim().split(/\s+/)] };
  }

  const playMatch = raw.match(/^(?:play|play me|song|music)\s+(.+)$/i);
  if (playMatch?.[1]?.trim()) return { commandName: 'play', args: playMatch[1].trim().split(/\s+/) };

  const defineMatch = raw.match(/^(?:define|meaning of|what does)\s+(.+?)(?:\s+mean)?\??$/i);
  if (defineMatch?.[1]?.trim()) return { commandName: 'define', args: defineMatch[1].trim().split(/\s+/) };
  if (/^(?:tell me a )?joke\??$/i.test(raw)) return { commandName: 'joke', args: [] };
  if (/^(?:give me an? |tell me an? )?(?:quote|inspiration)\??$/i.test(raw)) return { commandName: 'quote', args: [] };

  return null;
}

function resolveRegistryCommand(text, commandLoader) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw || typeof commandLoader?.getAll !== 'function') return null;
  const commands = commandLoader.getAll().filter(command => command && command.name);
  const candidates = [];
  for (const command of commands) {
    for (const token of [command.name, ...(Array.isArray(command.aliases) ? command.aliases : [])]) {
      const value = String(token || '').trim().toLowerCase();
      if (/^[a-z0-9][a-z0-9_-]*$/i.test(value)) candidates.push({ command, token: value });
    }
  }
  candidates.sort((a, b) => b.token.length - a.token.length);
  const lower = raw.toLowerCase();
  const match = candidates.find(candidate => new RegExp(`(^|[^a-z0-9_-])${candidate.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^a-z0-9_-])`, 'i').test(lower));
  if (!match) return null;

  const escaped = match.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenMatch = new RegExp(`(^|[^a-z0-9_-])${escaped}(?=$|[^a-z0-9_-])`, 'i').exec(raw);
  if (!tokenMatch) return null;
  const before = raw.slice(0, tokenMatch.index + tokenMatch[0].length).trim();
  const after = raw.slice(tokenMatch.index + tokenMatch[0].length).trim();
  if (['pasqua', 'pasquaai', 'sukuna'].includes(String(match.command.name).toLowerCase())
    && !/\b(?:run|execute|invoke|call|use|do)\b/i.test(before)) return null;
  const intent = /\b(run|execute|use|invoke|call|do|enable|disable|activate|deactivate|start|stop|turn|open|close|show|check|set|change|update|delete|kick|promote|demote|approve|reject|allow|remove|send|create|generate|play|get|give|list|view|reset|clear)\b/i.test(before)
    || /^(?:pasqua|sukuna|please|hey|hi|yo|hmm)\b/i.test(before.trim())
    || !/\b(?:what|who|why|how|when|where|can you|do you)\b/i.test(raw);
  if (!intent) return null;

  let args = after ? after.split(/\s+/).filter(Boolean) : [];
  const action = before.match(/\b(?:enable|activate|start|turn\s+on)\b/i)
    ? 'on'
    : before.match(/\b(?:disable|deactivate|stop|turn\s+off)\b/i) ? 'off' : null;
  if (action && !args.length) args = [action];
  return { commandName: match.command.name, args };
}

function concisePrompt(request, knowledge) {
  return `${knowledge}\n\nYou are Pasqua: short, clear, friendly, and a little critical when needed. You are the heart of SUKUNA MD, made by Pasqua, version 3.0.0. Use simple words; do not use big words, long talks, or long lists. Reply in 1 or 2 short sentences, with one light emoji only when it fits. If asked for uptime, say a live uptime check needs the bot status command. If asked for the pair link, give the pair site and its 3 short steps. Never invent a command or claim an action was done unless it was routed.\n\nUser request: ${request}`;
}

module.exports = {
  getContextInfo,
  detectTrigger,
  buildKnowledge,
  routeNaturalLanguage,
  resolveRegistryCommand,
  concisePrompt,
};

// This module is intentionally dependency-free and has no runtime side effects.
