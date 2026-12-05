/**
 * Database Handler - Per-session JSON storage
 */

const fs = require('fs');
const path = require('path');

class Database {
    constructor() {
        this.dataDir = path.join(__dirname, '..', 'data');
        this.ensureDataDir();

        this.data = {
            groups: this.load('groups') || {},
            users: this.load('users') || {},
            warnings: this.load('warnings') || {},
            banned: this.load('banned') || {},
            lastSeen: this.load('lastSeen') || {},
            ownerInfo: this.load('ownerInfo') || {},
            settings: this.load('settings') || {},
            chatMemory: this.load('chatMemory') || {}
        };
        this._lastSeenSaveAt = 0;
    }

    // ── Owner Info Overrides (used by .owner / .setname / .setbio) ─────
    getOwnerInfo() {
        return this.data.ownerInfo || {};
    }

    setOwnerInfo(key, value) {
        if (!this.data.ownerInfo) this.data.ownerInfo = {};
        this.data.ownerInfo[key] = value;
        this.save('ownerInfo');
    }

    // ── Auto-Approve join requests (bot-wide, not per-group) ───────────────
    // Applies across every group the bot is admin of.
    getAutoAdd() {
        const DEFAULTS = { enabled: false, delaySeconds: 60, countryCode: 'all' };
        if (!this.data.settings.autoAdd) {
            this.data.settings.autoAdd = { ...DEFAULTS };
            this.save('settings');
        } else {
            let changed = false;
            for (const [k, v] of Object.entries(DEFAULTS)) {
                if (!(k in this.data.settings.autoAdd)) {
                    this.data.settings.autoAdd[k] = v;
                    changed = true;
                }
            }
            if (changed) this.save('settings');
        }
        return this.data.settings.autoAdd;
    }
    setAutoAdd(key, value) {
        const current = this.getAutoAdd();
        current[key] = value;
        this.data.settings.autoAdd = current;
        this.save('settings');
    }

    // ── Pasqua Baileys AI badge — bot-wide private-DM setting ───────────────
    getAIBadge() {
        return this.data.settings.aiBadge === true;
    }

    setAIBadge(enabled) {
        this.data.settings.aiBadge = enabled === true;
        this.save('settings');
        return this.data.settings.aiBadge;
    }

    // ── Auto view-once recovery — per paired bot account ───────────────────
    // off: disabled; global: recover view-once media from groups and DMs;
    // dm: recover only view-once media received in private chats.
    getAutoVVMode(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        const mode = this.data.users[key]?.autoVVMode;
        return mode === 'global' || mode === 'dm' ? mode : 'off';
    }

    setAutoVVMode(phoneNumber, mode) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return 'off';
        const next = mode === 'global' || mode === 'dm' ? mode : 'off';
        if (!this.data.users[key]) this.data.users[key] = {};
        this.data.users[key].autoVVMode = next;
        this.save('users');
        return next;
    }

    // ── Sticker reaction toggle — isolated per group or personal chat ───────
    // A chat-keyed setting keeps group configuration separate from DMs and
    // also prevents one paired bot session's setting from leaking into another.
    getStickerReaction(chatId) {
        const key = String(chatId || '');
        return this.data.settings.stickerReactionByChat?.[key] === true;
    }

    setStickerReaction(chatId, enabled) {
        const key = String(chatId || '');
        if (!key) return false;
        if (!this.data.settings.stickerReactionByChat) {
            this.data.settings.stickerReactionByChat = {};
        }
        this.data.settings.stickerReactionByChat[key] = enabled === true;
        this.save('settings');
        return this.data.settings.stickerReactionByChat[key];
    }

    // ── Personal AntiBug — keyed by the paired bot session ────────────────
    // Personal protection is intentionally separate from group settings so
    // `.antibug p on` protects only the selected bot account's DM surface.
    getAntiBugPersonal(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        return this.data.settings.antibugPersonal?.[key] === true;
    }

    setAntiBugPersonal(phoneNumber, enabled) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return false;
        if (!this.data.settings.antibugPersonal) this.data.settings.antibugPersonal = {};
        this.data.settings.antibugPersonal[key] = enabled === true;
        this.save('settings');
        return this.data.settings.antibugPersonal[key];
    }

    // ── Personal Anti-Delete — paired-account DM protection ────────────────
    getAntiDeletePersonal(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        return this.data.settings.antideletePersonal?.[key] === true;
    }

    setAntiDeletePersonal(phoneNumber, enabled) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return false;
        if (!this.data.settings.antideletePersonal) this.data.settings.antideletePersonal = {};
        this.data.settings.antideletePersonal[key] = enabled === true;
        this.save('settings');
        return this.data.settings.antideletePersonal[key];
    }

    getAntiDeleteGlobal(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        return this.data.settings.antideleteGlobal?.[key] === true;
    }

    setAntiDeleteGlobal(phoneNumber, enabled) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return false;
        if (!this.data.settings.antideleteGlobal) this.data.settings.antideleteGlobal = {};
        this.data.settings.antideleteGlobal[key] = enabled === true;
        this.save('settings');
        return this.data.settings.antideleteGlobal[key];
    }

    // ── AntiBot custom message-ID stamps (bot-wide) ───────────────────────
    // These are detection fingerprints only; they do not alter identities,
    // sessions, client metadata, or enforcement-evasion behavior.
    getCustomBotStamps() {
        if (!Array.isArray(this.data.settings.customBotStamps)) {
            this.data.settings.customBotStamps = [];
            this.save('settings');
        }
        return this.data.settings.customBotStamps;
    }

    addCustomBotStamp(stamp) {
        const clean = String(stamp || '').trim().toUpperCase();
        if (!clean || clean.length < 3 || clean.length > 80 || /\s/.test(clean)) return false;
        const list = this.getCustomBotStamps();
        if (list.includes(clean)) return false;
        list.push(clean);
        this.save('settings');
        return true;
    }

    removeCustomBotStamp(stamp) {
        const clean = String(stamp || '').trim().toUpperCase();
        const list = this.getCustomBotStamps();
        const index = list.indexOf(clean);
        if (index === -1) return false;
        list.splice(index, 1);
        this.save('settings');
        return true;
    }




    // ── Activity tracking (for .kick inactive) ─────────────────────────
    markSeen(groupId, userJid) {
        if (!groupId || !userJid) return;
        if (!this.data.lastSeen[groupId]) this.data.lastSeen[groupId] = {};
        const current = this.data.lastSeen[groupId][userJid];
        if (current && typeof current === 'object') {
            // Keep msgCount intact; this method is called before the counter
            // increment in the message handler.
            current.lastSeen = Date.now();
        } else {
            // Migrate the old timestamp-only format without losing the
            // activity record needed by listactive/listinactive.
            this.data.lastSeen[groupId][userJid] = {
                lastSeen: Date.now(),
                msgCount: 0,
            };
        }
        // Throttle disk writes to once every 30s — activity logging is hot.
        const now = Date.now();
        if (now - this._lastSeenSaveAt > 30000) {
            this._lastSeenSaveAt = now;
            try { this.save('lastSeen'); } catch (_) {}
        }
    }

    getLastSeen(groupId, userJid) {
        return this.data.lastSeen?.[groupId]?.[userJid] || 0;
    }

    // ── Message Count Tracking (for listactive/listinactive) ────────────────
    incrementMessageCount(groupId, userJid) {
        if (!groupId || !userJid) return;
        if (!this.data.lastSeen[groupId]) this.data.lastSeen[groupId] = {};
        
        // Store both lastSeen timestamp and message count
        if (!this.data.lastSeen[groupId][userJid]) {
            this.data.lastSeen[groupId][userJid] = { lastSeen: Date.now(), msgCount: 0 };
        } else if (typeof this.data.lastSeen[groupId][userJid] === 'number') {
            // Migrate old format to new format
            const oldTime = this.data.lastSeen[groupId][userJid];
            this.data.lastSeen[groupId][userJid] = { lastSeen: oldTime, msgCount: 0 };
        }
        
        this.data.lastSeen[groupId][userJid].lastSeen = Date.now();
        this.data.lastSeen[groupId][userJid].msgCount = (this.data.lastSeen[groupId][userJid].msgCount || 0) + 1;
        
        // Throttle disk writes
        const now = Date.now();
        if (now - this._lastSeenSaveAt > 30000) {
            this._lastSeenSaveAt = now;
            try { this.save('lastSeen'); } catch (_) {}
        }
    }

    getMessageCount(groupId, userJid) {
        const data = this.data.lastSeen?.[groupId]?.[userJid];
        if (!data) return 0;
        if (typeof data === 'number') return 0; // old format
        return data.msgCount || 0;
    }

    getAllUserActivity(groupId) {
        if (!this.data.lastSeen || !this.data.lastSeen[groupId]) return {};
        return this.data.lastSeen[groupId];
    }

    ensureDataDir() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
    }

    load(filename) {
        const filePath = path.join(this.dataDir, `${filename}.json`);
        if (fs.existsSync(filePath)) {
            try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch (e) { return null; }
        }
        return null;
    }

    save(filename) {
        const filePath = path.join(this.dataDir, `${filename}.json`);
        fs.writeFileSync(filePath, JSON.stringify(this.data[filename], null, 2));
    }

    // ── Pasqua AI chat memory ─────────────────────────────────────────────
    getChatMemory(chatId) {
        const key = String(chatId || '');
        if (!this.data.chatMemory) this.data.chatMemory = {};
        if (!this.data.chatMemory[key]) {
            this.data.chatMemory[key] = { enabled: true, messages: [], facts: [], updatedAt: 0 };
            this.save('chatMemory');
        }
        return this.data.chatMemory[key];
    }

    setChatMemory(chatId, value) {
        const key = String(chatId || '');
        this.data.chatMemory[key] = value;
        this.save('chatMemory');
        return value;
    }

    // Group methods
    getGroup(groupId) {
        // Full default shape — every feature key must be listed here.
        // New keys added here are automatically merged into existing groups
        // so old saved data never silently misses a field.
        const DEFAULTS = {
            antilink: false,
            antilinkAllow: [],
            antichannel: false,
            antiforward: false,
            antilinkAction: 'delete',
            antimention: false,
            antimentionMode: 'normal',
            antimentionAction: 'warn',
            antimentionMax: 5,
            antimentionWarnings: {},
            welcome: false,
            welcomeMessage: '',
            goodbye: false,
            goodbyeMessage: '',
            introcard: false,
            introcardMessage: '',
            introcardTitle: '',
            introcardTheme: 'default',
            introcardVideo: null,
            mute: false,
            pasquaai: false,
            antiedit: false,
            antidelete: false,
            antihijack: false,
            antibot: false,
            // AntiBug is opt-in. Keep the separate marker so groups created
            // before this default changed cannot silently remain protected.
            antibug: false,
            antibugConfigured: false,
            antibotMode: 'kick',
            antibotAction: 'kick',
            antibotMaxWarnings: 3,
            antisticker: false,
            antigroupstatus: false,
            antiviewonce: false,
            antivideo: false,
            antipicture: false,
            guard: false,
            guardQuestion: 'Are you human?',
            guardOptions: ['I am human', 'I am a robot'],
            guardCorrect: 0,
            guardTimeoutMs: 60000,
        };

        if (!this.data.groups[groupId]) {
            this.data.groups[groupId] = { ...DEFAULTS };
            this.save('groups');
        } else {
            // Merge in any keys that are missing from existing saved groups
            // (handles schema migrations without wiping data).
            let changed = false;
            // Older releases shipped antibug=true by default. Treat that
            // legacy value as an unset default, never as user consent.
            if (!('antibugConfigured' in this.data.groups[groupId])) {
                this.data.groups[groupId].antibug = false;
                this.data.groups[groupId].antibugConfigured = false;
                changed = true;
            }
            for (const [k, v] of Object.entries(DEFAULTS)) {
                if (!(k in this.data.groups[groupId])) {
                    this.data.groups[groupId][k] = v;
                    changed = true;
                }
            }
            if (changed) this.save('groups');
        }

        return this.data.groups[groupId];
    }

    setGroup(groupId, key, value) {
        if (!this.data.groups[groupId]) this.data.groups[groupId] = {};
        this.data.groups[groupId][key] = value;
        if (key === 'antibug') this.data.groups[groupId].antibugConfigured = true;
        this.save('groups');
    }

    // Generic helpers used by moderation commands (antiforward, blacklist, etc.)
    getGroupData(groupId, key) {
        return this.getGroup(groupId)[key];
    }

    setGroupData(groupId, key, value) {
        this.setGroup(groupId, key, value);
    }

    // ── Bot-wide special tag sticker (.stag) ───────────────────────────────
    // Stored per paired bot number so one owner setting applies in every
    // group served by that bot, without leaking into another session.
    getStagSticker(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        return this.data.settings.stagStickerBySession?.[key] || null;
    }

    setStagSticker(phoneNumber, stickerHash) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return null;
        if (!this.data.settings.stagStickerBySession) this.data.settings.stagStickerBySession = {};
        if (stickerHash) this.data.settings.stagStickerBySession[key] = stickerHash;
        else delete this.data.settings.stagStickerBySession[key];
        this.save('settings');
        return stickerHash || null;
    }

    // Session mode (private/public per bot number)
    getSelfMode(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].selfMode;
    }

    setSelfMode(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].selfMode = value;
        this.save('users');
    }

    getPrivateChat(phoneNumber, chatId) {
        const key = String(chatId || '').trim();
        return !!key && this.data.users[phoneNumber]?.privateChats?.[key] === true;
    }

    setPrivateChat(phoneNumber, chatId, value) {
        const session = String(phoneNumber || '').trim();
        const key = String(chatId || '').trim();
        if (!session || !key) return false;
        if (!this.data.users[session]) this.data.users[session] = {};
        if (!this.data.users[session].privateChats) this.data.users[session].privateChats = {};
        this.data.users[session].privateChats[key] = value === true;
        this.save('users');
        return this.data.users[session].privateChats[key];
    }

    getConsoleLogs(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].consoleLogs !== false;
    }

    setConsoleLogs(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].consoleLogs = value === true;
        this.save('users');
        return this.data.users[phoneNumber].consoleLogs;
    }

    // ── Menu design (per session) ────────────────────────────────────
    getMenuDesign(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].menuDesign || 'default';
    }

    setMenuDesign(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].menuDesign = String(value || 'default').toLowerCase();
        this.save('users');
    }

    // ── Auto-Typing toggle (per session) ─────────────────────────────
    getAutoTyping(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].autoTyping;
    }

    setAutoTyping(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoTyping = !!value;
        this.save('users');
    }

    // ── Auto-Recording toggle (per session) ──────────────────────────
    getAutoRecording(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].autoRecording;
    }

    setAutoRecording(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoRecording = !!value;
        this.save('users');
    }

    // ── Meta-style command presence (per session) ────────────────────
    // Uses WhatsApp's supported composing/paused presence states. The
    // proprietary Business Agent status strings are not exposed by Baileys.
    getMetaPresence(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].metaPresence === true;
    }

    setMetaPresence(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].metaPresence = !!value;
        this.save('users');
        return this.data.users[phoneNumber].metaPresence;
    }

    // ── Command reactions (per bot session) ───────────────────────────
    getCmdReact(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].cmdReact;
    }

    setCmdReact(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].cmdReact = !!value;
        this.save('users');
    }

    // ── Device compatibility mode (deployment-wide) ───────────────────
    // Android keeps normal rich responses; iPhone uses plain text.
    getDeviceMode() {
        return this.data.settings.deviceMode || 'android';
    }

    setDeviceMode(mode) {
        const value = String(mode || 'android').toLowerCase() === 'iphone' ? 'iphone' : 'android';
        this.data.settings.deviceMode = value;
        this.save('settings');
        return value;
    }

    getOwnerNumber(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].ownerNumber || phoneNumber;
    }

    /**
     * Get the custom prefix for a session.
     * Returns:
     *   null           — no-prefix mode (set via .setprefix null)
     *   string         — a custom prefix
     *   undefined      — not set, caller should fall back to global config.prefix
     */
    getPrefix(phoneNumber) {
        if (!this.data.users[phoneNumber]) return undefined;
        const val = this.data.users[phoneNumber].prefix;
        // We store null explicitly for no-prefix mode
        if (val === null || val === 'null') return null;
        if (typeof val === 'string') return val;
        return undefined;
    }

    /**
     * Set the prefix for a session.
     * Pass null to enable no-prefix mode.
     * Pass a string to set a custom prefix.
     */
    setPrefix(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].prefix = value; // null stored as null
        this.save('users');
    }

    isBanned(userId) {
        return !!this.data.banned[userId];
    }

    setBanned(userId, value) {
        this.data.banned[userId] = value;
        this.save('banned');
    }

    // Warning methods
    addWarning(groupId, userId) {
        if (!this.data.warnings[groupId]) this.data.warnings[groupId] = {};
        if (!this.data.warnings[groupId][userId]) this.data.warnings[groupId][userId] = 0;
        this.data.warnings[groupId][userId]++;
        this.save('warnings');
        return this.data.warnings[groupId][userId];
    }

    getWarnings(groupId, userId) {
        return this.data.warnings[groupId]?.[userId] || 0;
    }

    resetWarnings(groupId, userId) {
        if (this.data.warnings[groupId]) {
            delete this.data.warnings[groupId][userId];
            this.save('warnings');
        }
    }

    // ── Chatbot DM (AI assistant for private DMs) ─────────────────────────
    getChatbotDM(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].chatbotDM;
    }

    setChatbotDM(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].chatbotDM = value;
        this.save('users');
    }

    // ── Chatbot DM voice mode (replies as voice notes) ─────────────────────
    getChatbotDMVoice(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].chatbotDMVoice;
    }

    setChatbotDMVoice(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].chatbotDMVoice = value;
        this.save('users');
    }

    // ── Pasqua AI global group mode ───────────────────────────────────────
    getPasquaGlobal(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].pasquaGlobal === true;
    }

    setPasquaGlobal(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].pasquaGlobal = !!value;
        this.save('users');
    }

    getPasquaGlobalVoice(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].pasquaGlobalVoice === true;
    }

    setPasquaGlobalVoice(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].pasquaGlobalVoice = !!value;
        this.save('users');
    }

    // ── Pasqua access policy — per paired bot account ───────────────────────
    // restricted: only owner/mod/sudo/allowed users may trigger Pasqua;
    // off: no bot-wide Pasqua policy is active (legacy group settings still work).
    getPasquaMode(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        return this.data.users[key]?.pasquaMode === 'restricted' ? 'restricted' : 'off';
    }

    setPasquaMode(phoneNumber, mode) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key) return 'off';
        if (!this.data.users[key]) this.data.users[key] = {};
        this.data.users[key].pasquaMode = mode === 'restricted' ? 'restricted' : 'off';
        this.save('users');
        return this.data.users[key].pasquaMode;
    }

    getPasquaAllowedUsers(phoneNumber) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        const list = this.data.users[key]?.pasquaAllowedUsers;
        return Array.isArray(list) ? list : [];
    }

    isPasquaAllowedUser(phoneNumber, userJid) {
        const number = String(userJid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        return !!number && this.getPasquaAllowedUsers(phoneNumber).some(jid =>
            String(jid).split('@')[0].split(':')[0].replace(/\D/g, '') === number
        );
    }

    addPasquaAllowedUser(phoneNumber, userJid) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        const jid = String(userJid || '').split(':')[0];
        if (!key || !/^\d+@s\.whatsapp\.net$/.test(jid)) return false;
        if (!this.data.users[key]) this.data.users[key] = {};
        if (!Array.isArray(this.data.users[key].pasquaAllowedUsers)) this.data.users[key].pasquaAllowedUsers = [];
        if (!this.data.users[key].pasquaAllowedUsers.includes(jid)) this.data.users[key].pasquaAllowedUsers.push(jid);
        this.save('users');
        return true;
    }

    removePasquaAllowedUser(phoneNumber, userJid) {
        const key = String(phoneNumber || '').replace(/\D/g, '');
        if (!key || !Array.isArray(this.data.users[key]?.pasquaAllowedUsers)) return false;
        const number = String(userJid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        const before = this.data.users[key].pasquaAllowedUsers.length;
        this.data.users[key].pasquaAllowedUsers = this.data.users[key].pasquaAllowedUsers.filter(jid =>
            String(jid).split('@')[0].split(':')[0].replace(/\D/g, '') !== number
        );
        this.save('users');
        return before !== this.data.users[key].pasquaAllowedUsers.length;
    }

    // ── Group Chatbot (AI auto-reply for groups, tag-gated) ───────────────
    _ensureGroup(groupId) {
        if (!this.data.groups) this.data.groups = {};
        if (!this.data.groups[groupId]) this.data.groups[groupId] = {};
        return this.data.groups[groupId];
    }
    getChatbot(groupId)            { return !!this._ensureGroup(groupId).chatbot; }
    setChatbot(groupId, value)     { this._ensureGroup(groupId).chatbot = !!value; this.save('groups'); }
    getChatbotVoice(groupId)       { return !!this._ensureGroup(groupId).chatbotVoice; }
    setChatbotVoice(groupId, value){ this._ensureGroup(groupId).chatbotVoice = !!value; this.save('groups'); }
    getChatbotPersona(groupId)     { return this._ensureGroup(groupId).chatbotPersona || null; }
    setChatbotPersona(groupId, val){
        const g = this._ensureGroup(groupId);
        if (val) g.chatbotPersona = String(val).slice(0, 1000);
        else delete g.chatbotPersona;
        this.save('groups');
    }

    // ── Neuro System (Self-Evolving AI Core) ──────────────────────────────
    getNeuro(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].neuro;
    }

    setNeuro(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].neuro = !!value;
        this.save('users');
    }

    // ── Sudo users (trusted users allowed to use the bot in private mode) ──
    getSudoUsers(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].sudoUsers || [];
    }

    addSudoUser(phoneNumber, userJid) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        if (!this.data.users[phoneNumber].sudoUsers) this.data.users[phoneNumber].sudoUsers = [];
        const list = this.data.users[phoneNumber].sudoUsers;
        if (!list.includes(userJid)) {
            list.push(userJid);
            this.save('users');
        }
    }

    removeSudoUser(phoneNumber, userJid) {
        if (!this.data.users[phoneNumber]) return;
        if (!this.data.users[phoneNumber].sudoUsers) return;
        this.data.users[phoneNumber].sudoUsers =
            this.data.users[phoneNumber].sudoUsers.filter(j => j !== userJid);
        this.save('users');
    }

    isSudoUser(phoneNumber, userJid) {
        const list = this.getSudoUsers(phoneNumber);
        const base = userJid.split(':')[0] + '@s.whatsapp.net';
        return list.some(j => j === userJid || j === base);
    }


    // ── Mod users (sudo + may also run owner-category commands) ────────────
    getModUsers(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].modUsers || [];
    }
    addModUser(phoneNumber, userJid) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        if (!this.data.users[phoneNumber].modUsers) this.data.users[phoneNumber].modUsers = [];
        const list = this.data.users[phoneNumber].modUsers;
        if (!list.includes(userJid)) { list.push(userJid); this.save('users'); }
    }
    removeModUser(phoneNumber, userJid) {
        if (!this.data.users[phoneNumber]?.modUsers) return;
        this.data.users[phoneNumber].modUsers =
            this.data.users[phoneNumber].modUsers.filter(j => j !== userJid);
        this.save('users');
    }
    isModUser(phoneNumber, userJid) {
        const list = this.getModUsers(phoneNumber);
        const base = (userJid || '').split(':')[0] + (userJid?.includes('@') ? '' : '@s.whatsapp.net');
        const normBase = userJid?.split(':')[0];
        return list.some(j => j === userJid || j === base || j.split(':')[0] === normBase);
    }

    // ── Auto-view + auto-like status (per-bot toggle) ──────────────────────
    getAutoViewStatus(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].autoViewStatus;
    }
    setAutoViewStatus(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoViewStatus = !!value;
        this.save('users');
    }

    getAutoStatusReaction(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return {
            enabled: !!this.data.users[phoneNumber].autoViewStatus,
            emoji: this.data.users[phoneNumber].autoStatusEmoji || '❤️',
        };
    }

    setAutoStatusReaction(phoneNumber, { enabled, emoji } = {}) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoViewStatus = !!enabled;
        if (emoji) this.data.users[phoneNumber].autoStatusEmoji = String(emoji);
        this.save('users');
    }

    // ── Auto-save status to bot owner's DM (per-bot toggle) ────────────────
    getAutoSaveStatus(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].autoSaveStatus;
    }
    setAutoSaveStatus(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoSaveStatus = !!value;
        this.save('users');
    }


    // ── Auto-Read: mark every incoming message as read (per-bot toggle) ────
    // Works in both group chats and DMs (private messages).
    getAutoRead(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].autoRead;
    }
    setAutoRead(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].autoRead = !!value;
        this.save('users');
    }

    // ── Always-online presence: keep the bot's Web presence available ─────
    // Separate from auto-read: this does not mark incoming messages as read.
    getAlwaysOnline(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].alwaysOnline;
    }
    setAlwaysOnline(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].alwaysOnline = !!value;
        this.save('users');
        return this.data.users[phoneNumber].alwaysOnline;
    }

    // ── Ghost Mode: suppress ALL outgoing read+delivery receipts (per-bot)
    // When ON, the bot still receives and processes every message, but the
    // sender only sees a single grey tick ✓ (no delivery, no read).
    getGhostMode(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return !!this.data.users[phoneNumber].ghostMode;
    }
    setGhostMode(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].ghostMode = !!value;
        this.save('users');
    }

    // ── Anti-Mention Warnings ──────────────────────────────────────────────
    addAntiMentionWarning(groupId, userId) {
        const group = this.getGroup(groupId);
        if (!group.antimentionWarnings) group.antimentionWarnings = {};
        if (!group.antimentionWarnings[userId]) group.antimentionWarnings[userId] = 0;
        group.antimentionWarnings[userId]++;
        this.setGroup(groupId, 'antimentionWarnings', group.antimentionWarnings);
        return group.antimentionWarnings[userId];
    }

    getAntiMentionWarnings(groupId, userId) {
        const group = this.getGroup(groupId);
        return group.antimentionWarnings?.[userId] || 0;
    }

    resetAntiMentionWarnings(groupId, userId) {
        const group = this.getGroup(groupId);
        if (group.antimentionWarnings) {
            delete group.antimentionWarnings[userId];
            this.setGroup(groupId, 'antimentionWarnings', group.antimentionWarnings);
        }
    }

    // ── Language System ────────────────────────────────────────────────────
    /**
     * Get the bot language for a session.
     * Defaults to 'english' if not set.
     * @param {string} phoneNumber
     * @returns {string}
     */
    getLanguage(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].language || 'english';
    }

    /**
     * Set the bot language for a session.
     * @param {string} phoneNumber
     * @param {string} lang  — lowercase language name, e.g. 'french'
     */
    setLanguage(phoneNumber, lang) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].language = lang.toLowerCase().trim();
        this.save('users');
    }

    // ── Font System ────────────────────────────────────────────────────────
    getFont(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].font || 1; // Default to font 1
    }

    setFont(phoneNumber, fontNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].font = fontNumber;
        this.save('users');
    }

    // ── Aza / Bank Details (used by .aza) ────────────────────────────────
    getAzaDetails(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].azaDetails || null;
    }

    setAzaDetails(phoneNumber, details) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        if (details === null) {
            delete this.data.users[phoneNumber].azaDetails;
        } else {
            this.data.users[phoneNumber].azaDetails = details;
        }
        this.save('users');
    }

    // ── Muted Users ─────────────────────────────────────────────────────────
    setMutedUser(groupId, userId, expiresAt) {
        const group = this.getGroup(groupId);
        if (!group.mutedUsers) group.mutedUsers = {};
        group.mutedUsers[userId] = expiresAt;
        this.setGroup(groupId, 'mutedUsers', group.mutedUsers);
    }

    removeMutedUser(groupId, userId) {
        const group = this.getGroup(groupId);
        if (group.mutedUsers) {
            delete group.mutedUsers[userId];
            this.setGroup(groupId, 'mutedUsers', group.mutedUsers);
        }
    }

    isUserMuted(groupId, userId) {
        const group = this.getGroup(groupId);
        if (!group.mutedUsers || !group.mutedUsers[userId]) return false;
        
        const expiresAt = group.mutedUsers[userId];
        if (Date.now() > expiresAt) {
            // Auto-expire
            delete group.mutedUsers[userId];
            this.setGroup(groupId, 'mutedUsers', group.mutedUsers);
            return false;
        }
        return true;
    }

    getMutedUsers(groupId) {
        const group = this.getGroup(groupId);
        if (!group.mutedUsers) return {};
        
        // Clean up expired mutes
        const now = Date.now();
        const activeMutes = {};
        for (const [userId, expiresAt] of Object.entries(group.mutedUsers)) {
            if (now <= expiresAt) {
                activeMutes[userId] = expiresAt;
            }
        }
        
        // Update if any expired
        if (Object.keys(activeMutes).length !== Object.keys(group.mutedUsers).length) {
            this.setGroup(groupId, 'mutedUsers', activeMutes);
        }
        
        return activeMutes;
    }

    // ── Blocked Stickers ────────────────────────────────────────────────────
    blockSticker(groupId, stickerHash) {
        const group = this.getGroup(groupId);
        if (!group.blockedStickers) group.blockedStickers = [];
        if (!group.blockedStickers.includes(stickerHash)) {
            group.blockedStickers.push(stickerHash);
            this.setGroup(groupId, 'blockedStickers', group.blockedStickers);
        }
    }

    unblockSticker(groupId, stickerHash) {
        const group = this.getGroup(groupId);
        if (group.blockedStickers) {
            group.blockedStickers = group.blockedStickers.filter(h => h !== stickerHash);
            this.setGroup(groupId, 'blockedStickers', group.blockedStickers);
        }
    }

    isStickerBlocked(groupId, stickerHash) {
        const group = this.getGroup(groupId);
        return group.blockedStickers?.includes(stickerHash) || false;
    }

    getBlockedStickers(groupId) {
        const group = this.getGroup(groupId);
        return group.blockedStickers || [];
    }

    // ── Anti-Link Warnings ──────────────────────────────────────────────────
    addAntiLinkWarning(groupId, userId) {
        const group = this.getGroup(groupId);
        if (!group.antilinkWarnings) group.antilinkWarnings = {};
        if (!group.antilinkWarnings[userId]) {
            group.antilinkWarnings[userId] = { count: 0, lastWarning: 0 };
        }
        
        const now = Date.now();
        const cooldown = (group.antilinkCooldown || 24) * 60 * 60 * 1000; // hours to ms
        
        // Reset if cooldown passed
        if (now - group.antilinkWarnings[userId].lastWarning > cooldown) {
            group.antilinkWarnings[userId].count = 0;
        }
        
        group.antilinkWarnings[userId].count++;
        group.antilinkWarnings[userId].lastWarning = now;
        
        this.setGroup(groupId, 'antilinkWarnings', group.antilinkWarnings);
        return group.antilinkWarnings[userId].count;
    }

    getAntiLinkWarnings(groupId, userId) {
        const group = this.getGroup(groupId);
        if (!group.antilinkWarnings || !group.antilinkWarnings[userId]) return 0;
        
        const now = Date.now();
        const cooldown = (group.antilinkCooldown || 24) * 60 * 60 * 1000;
        
        // Return 0 if cooldown passed
        if (now - group.antilinkWarnings[userId].lastWarning > cooldown) {
            return 0;
        }
        
        return group.antilinkWarnings[userId].count;
    }

    resetAntiLinkWarnings(groupId, userId) {
        const group = this.getGroup(groupId);
        if (group.antilinkWarnings && group.antilinkWarnings[userId]) {
            delete group.antilinkWarnings[userId];
            this.setGroup(groupId, 'antilinkWarnings', group.antilinkWarnings);
        }
    }

    // ── Sticker Custom Commands ─────────────────────────────────────────────
    setStickerCmd(groupId, stickerHash, responseText) {
        const group = this.getGroup(groupId);
        if (!group.stickerCmds) group.stickerCmds = {};
        group.stickerCmds[stickerHash] = responseText;
        this.setGroup(groupId, 'stickerCmds', group.stickerCmds);
    }

    deleteStickerCmd(groupId, stickerHash) {
        const group = this.getGroup(groupId);
        if (group.stickerCmds && group.stickerCmds[stickerHash]) {
            delete group.stickerCmds[stickerHash];
            this.setGroup(groupId, 'stickerCmds', group.stickerCmds);
            return true;
        }
        return false;
    }

    getStickerCmd(groupId, stickerHash) {
        const group = this.getGroup(groupId);
        return this.getGlobalStickerCmd(stickerHash) || group.stickerCmds?.[stickerHash] || null;
    }

    getAllStickerCmds(groupId) {
        const group = this.getGroup(groupId);
        return { ...this.getGlobalStickerCmds(), ...(group.stickerCmds || {}) };
    }

    setGlobalStickerCmd(stickerHash, responseText) {
        if (!this.data.settings.globalStickerCmds) this.data.settings.globalStickerCmds = {};
        this.data.settings.globalStickerCmds[stickerHash] = responseText;
        this.save('settings');
    }

    deleteGlobalStickerCmd(stickerHash) {
        const bindings = this.data.settings.globalStickerCmds || {};
        if (!bindings[stickerHash]) return false;
        delete bindings[stickerHash];
        this.data.settings.globalStickerCmds = bindings;
        this.save('settings');
        return true;
    }

    getGlobalStickerCmd(stickerHash) {
        return this.data.settings.globalStickerCmds?.[stickerHash] || null;
    }

    getAllGlobalStickerCmds() {
        return this.data.settings.globalStickerCmds || {};
    }

    // ── Emoji Custom Commands ────────────────────────────────────────────────
    setEmojiCmd(groupId, emoji, responseText) {
        const group = this.getGroup(groupId);
        if (!group.emojiCmds) group.emojiCmds = {};
        group.emojiCmds[emoji] = responseText;
        this.setGroup(groupId, 'emojiCmds', group.emojiCmds);
    }

    deleteEmojiCmd(groupId, emoji) {
        const group = this.getGroup(groupId);
        if (group.emojiCmds && group.emojiCmds[emoji]) {
            delete group.emojiCmds[emoji];
            this.setGroup(groupId, 'emojiCmds', group.emojiCmds);
            return true;
        }
        return false;
    }

    getEmojiCmd(groupId, emoji) {
        const group = this.getGroup(groupId);
        return this.getGlobalEmojiCmd(emoji) || group.emojiCmds?.[emoji] || null;
    }

    getAllEmojiCmds(groupId) {
        const group = this.getGroup(groupId);
        return { ...this.getAllGlobalEmojiCmds(), ...(group.emojiCmds || {}) };
    }

    setGlobalEmojiCmd(emoji, responseText) {
        if (!this.data.settings.globalEmojiCmds) this.data.settings.globalEmojiCmds = {};
        this.data.settings.globalEmojiCmds[emoji] = responseText;
        this.save('settings');
    }

    deleteGlobalEmojiCmd(emoji) {
        const bindings = this.data.settings.globalEmojiCmds || {};
        if (!bindings[emoji]) return false;
        delete bindings[emoji];
        this.data.settings.globalEmojiCmds = bindings;
        this.save('settings');
        return true;
    }

    getGlobalEmojiCmd(emoji) {
        return this.data.settings.globalEmojiCmds?.[emoji] || null;
    }

    getAllGlobalEmojiCmds() {
        return this.data.settings.globalEmojiCmds || {};
    }

    // ── Mention React — keyed by the user's own phone number ──────────────
    // phoneNumber = bot session, userPhone = owner or mod's own number
    getMentionReact(phoneNumber, userPhone) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        const key = `mentionReact_${userPhone || phoneNumber}`;
        return this.data.users[phoneNumber][key] || { enabled: false, emoji: '👀' };
    }

    setMentionReact(phoneNumber, value, userPhone) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        const key = `mentionReact_${userPhone || phoneNumber}`;
        this.data.users[phoneNumber][key] = value;
        this.save('users');
    }

    // Returns array of { userPhone, emoji } for all users with mentionReact enabled
    getAllMentionReacts(phoneNumber) {
        if (!this.data.users[phoneNumber]) return [];
        const results = [];
        for (const [k, v] of Object.entries(this.data.users[phoneNumber])) {
            if (k.startsWith('mentionReact_') && v?.enabled && v?.emoji) {
                const userPhone = k.replace('mentionReact_', '');
                results.push({ userPhone, emoji: v.emoji });
            }
        }
        return results;
    }

    // ── Owner Tag — persistent reaction for owner/mod messages ─────────────
    getOwnerTag(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].ownerTag || { enabled: true, emoji: '🩸' };
    }
    setOwnerTag(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].ownerTag = {
            enabled: value?.enabled !== false,
            emoji: String(value?.emoji || '🩸').trim().slice(0, 12) || '🩸',
        };
        this.save('users');
        return this.data.users[phoneNumber].ownerTag;
    }

    // ── Do Not Disturb (DND) — owner-only away-status auto-reply ───────────
    getDndMode(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].dndMode || { enabled: false, message: '' };
    }

    setDndMode(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].dndMode = value;
        this.save('users');
    }

    // ── Mention Message — keyed by the user's own phone number ─────────────
    getMentionMessage(phoneNumber, userPhone) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        const key = `mentionMsg_${userPhone || phoneNumber}`;
        return this.data.users[phoneNumber][key] || { enabled: false, message: '' };
    }

    setMentionMessage(phoneNumber, value, userPhone) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        const key = `mentionMsg_${userPhone || phoneNumber}`;
        this.data.users[phoneNumber][key] = value;
        this.save('users');
    }

    // Returns array of { userPhone, message } for all users with mentionMessage enabled
    getAllMentionMessages(phoneNumber) {
        if (!this.data.users[phoneNumber]) return [];
        const results = [];
        for (const [k, v] of Object.entries(this.data.users[phoneNumber])) {
            if (k.startsWith('mentionMsg_') && v?.enabled && v?.message) {
                const userPhone = k.replace('mentionMsg_', '');
                results.push({ userPhone, message: v.message });
            }
        }
        return results;
    }

    // ── Mention Sticker — one configured sticker per bot session ───────────
    getMentionSticker(phoneNumber) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        return this.data.users[phoneNumber].mentionSticker || { enabled: false, source: '' };
    }

    setMentionSticker(phoneNumber, value) {
        if (!this.data.users[phoneNumber]) this.data.users[phoneNumber] = {};
        this.data.users[phoneNumber].mentionSticker = {
            enabled: value?.enabled === true,
            source: String(value?.source || '').trim(),
        };
        this.save('users');
        return this.data.users[phoneNumber].mentionSticker;
    }

}

module.exports = new Database();
