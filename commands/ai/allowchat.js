'use strict';

function normalise(jid) {
    if (!jid) return null;
    const base = String(jid).split(':')[0];
    if (base.endsWith('@s.whatsapp.net')) return base;
    const digits = base.replace(/\D/g, '');
    return digits.length >= 7 ? `${digits}@s.whatsapp.net` : null;
}

function resolveTargetJid(msg, args = []) {
    const contexts = [
        msg?.message?.extendedTextMessage?.contextInfo,
        msg?.message?.imageMessage?.contextInfo,
        msg?.message?.videoMessage?.contextInfo,
        msg?.message?.audioMessage?.contextInfo,
        msg?.message?.documentMessage?.contextInfo,
        msg?.message?.stickerMessage?.contextInfo,
    ].filter(Boolean);
    for (const ctx of contexts) {
        if (ctx.participant) return normalise(ctx.participant);
        if (ctx.remoteJid && !String(ctx.remoteJid).endsWith('@g.us')) return normalise(ctx.remoteJid);
        if (ctx.mentionedJid?.length) return normalise(ctx.mentionedJid[0]);
    }
    return normalise(args.find(arg => /\d{7,}/.test(arg)));
}

module.exports = {
    name: 'allowchat',
    aliases: ['allowpasqua', 'pasquaallow'],
    description: 'Allow a specific user to trigger Pasqua AI',
    usage: '.allowchat (reply to user / tag / number)',
    category: 'owner',

    async execute({ msg, args = [], reply, database, phoneNumber, isOwner }) {
        if (!isOwner) return reply('🔒 *Only the bot owner or an authorized moderator can use `.allowchat`.*');
        const requested = String(args[0] || '').toLowerCase();
        const target = resolveTargetJid(msg, args);
        if (!target) return reply('❓ Reply to a user’s message, tag them, or provide their number.\n\nExample: `.allowchat`');
        if (target.split('@')[0] === String(phoneNumber || '').replace(/\D/g, '')) {
            return reply('👑 The owner already has Pasqua access.');
        }
        if (requested === 'off' || requested === 'remove' || requested === 'delete') {
            database.removePasquaAllowedUser(phoneNumber, target);
            return reply(`✅ Pasqua access removed for @${target.split('@')[0]}.`);
        }
        database.addPasquaAllowedUser(phoneNumber, target);
        return reply(`✅ Pasqua access allowed for @${target.split('@')[0]}. They must call, tag, or reply to Pasqua to receive a response.`, { mentions: [target] });
    },

    __test: { normalise, resolveTargetJid },
};
