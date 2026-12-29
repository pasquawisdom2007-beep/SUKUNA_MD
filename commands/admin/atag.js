'use strict';

/**
 * atag — send one group message with an individualized mention for each member.
 *
 * Usage: .atag [optional message]
 * Each participant receives their own @mention in the same standalone message.
 * This uses the socket's supported device-node helpers so the mention text is
 * personalized per recipient instead of exposing every member in one list.
 */

const { generateMessageIDV2, encodeSignedDeviceIdentity } = require('@pasqua-dev/baileys');

function userNumber(jid) {
    return String(jid || '').split('@')[0].split(':')[0];
}

module.exports = {
    name: 'atag',
    aliases: ['individualtag'],
    description: 'Tag each group member individually in one message',
    category: 'admin',
    groupOnly: true,

    async execute({ sock, reply, args, from, isAdmin, isOwner }) {
        if (!isAdmin && !isOwner) return reply('🛡️ *Admin only.* You must be a group admin to use atag.');

        const metadata = await sock.groupMetadata(from);
        const text = args.join(' ').trim();
        const me = sock.authState?.creds?.me || sock.user || {};
        const myId = me.id;
        const myLid = me.lid;
        const nodes = [];
        let includeIdentity = false;
        let missed = 0;

        for (const participant of metadata.participants || []) {
            try {
                const devices = (await sock.getUSyncDevices([participant.id], true, false))
                    .map((device) => device.jid)
                    .filter((jid) => jid && jid !== myId && jid !== myLid);

                if (!devices.length) continue;

                await sock.assertSessions(devices);

                const message = {
                    extendedTextMessage: {
                        text: `${text ? `${text} ` : ''}@${userNumber(participant.id)}`,
                        contextInfo: { mentionedJid: [participant.id] },
                    },
                };
                const copy = {
                    deviceSentMessage: {
                        destinationJid: from,
                        message,
                    },
                };
                const result = await sock.createParticipantNodes(devices, message, {}, copy);
                nodes.push(...(result.nodes || []));
                includeIdentity ||= Boolean(result.shouldIncludeDeviceIdentity);
                if ((result.nodes || []).length < devices.length) missed++;
            } catch (error) {
                console.error('[atag] failed for participant', participant.id, error.message);
                missed++;
            }
        }

        if (!nodes.length) {
            return reply('❌ atag could not create individualized mentions for this group.');
        }

        const content = [
            { tag: 'participants', attrs: {}, content: nodes },
            { tag: 'enc', attrs: { v: '2', type: 'skmsg' } },
        ];

        if (includeIdentity && typeof encodeSignedDeviceIdentity === 'function') {
            content.push({
                tag: 'device-identity',
                attrs: {},
                content: encodeSignedDeviceIdentity(sock.authState.creds.account, true),
            });
        }

        await sock.sendNode({
            tag: 'message',
            attrs: {
                id: generateMessageIDV2(myId || myLid || from),
                to: from,
                type: 'text',
                addressing_mode: metadata.addressingMode || 'lid',
            },
            content,
        });

        if (missed) {
            await reply(`✅ atag sent. Some participant devices could not be reached: ${missed}.`);
        }
    },
};
