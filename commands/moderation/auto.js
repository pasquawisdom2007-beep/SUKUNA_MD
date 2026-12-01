'use strict';

const database = require('../../utils/database');

module.exports = {
    name: 'auto',
    aliases: ['automod'],
    description: 'Configure automatic recovery features such as view-once forwarding',
    category: 'moderation',
    usage: '.auto vv on | .auto vv off | .auto vv status',
    async execute({ from, isGroup, isAdmin, isOwner, reply, args = [] }) {
        if (!isGroup) return reply('👥 This command can only be used in groups!');
        if (!isAdmin && !isOwner) return reply('🛡️ *Admin Only!* You must be a group admin.');

        const feature = String(args[0] || '').trim().toLowerCase();
        const action = String(args[1] || '').trim().toLowerCase();
        if (!['vv', 'viewonce', 'view-once', 'antiviewonce'].includes(feature)) {
            return reply('Usage: `.auto vv on`, `.auto vv off`, or `.auto vv status`');
        }

        const group = database.getGroup(from);
        if (action === 'status' || !action) {
            return reply(`👁️ *AUTO VV*

Status: ${group.antiviewonce ? '🟢 ON' : '🔴 OFF'}
Destination: the paired bot account's private DM

Usage: \.auto vv on | \.auto vv off`);
        }
        if (!['on', 'off'].includes(action)) {
            return reply('Usage: `.auto vv on`, `.auto vv off`, or `.auto vv status`');
        }

        const enabled = action === 'on';
        database.setGroup(from, 'antiviewonce', enabled);
        return reply(enabled
            ? '👁️ *AUTO VV ON* — New view-once media in this group will be captured in the vault, opened as normal media, and sent privately to the paired bot account.'
            : '👁️ *AUTO VV OFF* — Automatic view-once recovery is disabled for this group.');
    },
};
