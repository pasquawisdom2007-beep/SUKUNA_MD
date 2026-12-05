'use strict';

/**
 * AutoVV — global view-once recovery for the paired bot account.
 *
 * `.autovv on`  recovers view-once media received in every group and DM.
 * `.autovv dm`  recovers only view-once media received in private chats.
 * `.autovv off` disables the global mode.
 *
 * The actual early message interception lives in sessionManager so it runs
 * before command filters and can reliably handle every incoming chat.
 */

const database = require('../../utils/database');

function modeLabel(mode) {
    return mode === 'global' ? 'GLOBAL — groups and DMs' : mode === 'dm' ? 'DM ONLY' : 'OFF';
}

module.exports = {
    name: 'autovv',
    aliases: ['autovvme'],
    desc: 'Recover view-once media globally or only from DMs',
    description: 'Recover view-once media globally or only from DMs',
    category: 'Utility',
    usage: '.autovv [on|off|dm]',

    async execute({ phoneNumber, args = [], isOwner, reply }) {
        if (!isOwner) {
            return reply('🔒 *AutoVV is restricted to the bot owner or an authorized moderator.*');
        }

        const requested = String(args[0] || '').trim().toLowerCase();
        const current = database.getAutoVVMode(phoneNumber);
        const next = requested === 'on' || requested === 'global'
            ? 'global'
            : requested === 'dm' || requested === 'private'
                ? 'dm'
                : requested === 'off' || requested === '0'
                    ? 'off'
                    : current === 'off' ? 'global' : 'off';

        database.setAutoVVMode(phoneNumber, next);
        if (next === 'global') {
            return reply('👁️ *AUTO VV: ON*\n\nView-once photos, videos, audio, and documents from every group and DM will be recovered and sent normally to the owner DM.');
        }
        if (next === 'dm') {
            return reply('👁️ *AUTO VV: DM ONLY*\n\nOnly view-once media received in private chats will be recovered and sent normally to the owner DM. Group view-once messages will be ignored by AutoVV.');
        }
        return reply(`👁️ *AUTO VV: OFF*\n\nGlobal AutoVV is disabled. Current mode: ${modeLabel(next)}.`);
    },
};
