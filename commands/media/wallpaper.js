'use strict';

const {
    imageNode,
    presetNames,
    presetPath,
    setGroupWallpaper,
} = require('../../utils/groupWallpaper');

function unwrap(message) {
    let current = message;
    for (let i = 0; i < 8 && current; i += 1) {
        const next = current.ephemeralMessage?.message
            || current.viewOnceMessage?.message
            || current.viewOnceMessageV2?.message
            || current.viewOnceMessageV2Extension?.message
            || current.documentWithCaptionMessage?.message;
        if (!next) break;
        current = next;
    }
    return current;
}

function quotedImageMessage(msg) {
    const contextInfo = Object.values(unwrap(msg?.message) || {})
        .find((value) => value?.contextInfo)?.contextInfo;
    const quoted = contextInfo?.quotedMessage;
    return quoted ? imageNode(quoted)?.node || null : null;
}

module.exports = {
    name: 'wallpaper',
    aliases: ['setwallpaper', 'wp', 'setwp'],
    description: 'Change this group\'s wallpaper for everyone (no admin required)',
    category: 'media',
    groupOnly: true,
    usage: '.wallpaper <preset|image-url> or reply to an image with .wallpaper',

    async execute({ sock, msg, from, reply, args = [], quoted }) {
        const input = args.join(' ').trim();
        if (['list', 'presets', 'help'].includes(input.toLowerCase())) {
            return reply(
                '🖼️ *Group Wallpaper*\n\n'
                + 'Reply to a photo and send `.wallpaper`, or use a direct image URL.\n'
                + `Bundled presets: ${presetNames().join(', ')}\n\n`
                + 'Examples:\n'
                + '• `.wallpaper neon`\n'
                + '• `.wallpaper https://example.com/image.jpg`\n'
                + '• Reply to a photo with `.wallpaper`',
            );
        }

        let source;
        if (input) {
            const preset = presetPath(input);
            source = preset || input;
        } else {
            const quotedNode = quoted?.message ? imageNode(quoted.message)?.node : quotedImageMessage(msg);
            const currentNode = imageNode(msg?.message)?.node;
            source = quotedNode || currentNode;
        }

        if (!source) {
            return reply('🖼️ Send an image URL, use a preset such as `.wallpaper neon`, or reply to a photo with `.wallpaper`.');
        }

        try {
            await sock.sendMessage(from, { react: { text: '🖼️', key: msg.key } }).catch(() => {});
            await setGroupWallpaper(sock, from, source, { dimLevel: 0 });
            await sock.sendMessage(from, { react: { text: '✅', key: msg.key } }).catch(() => {});
            return reply('✅ *Group wallpaper updated for everyone.*');
        } catch (error) {
            console.error('[wallpaper] failed:', error);
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } }).catch(() => {});
            return reply(`❌ Could not update the group wallpaper: ${error.message || 'unknown error'}`);
        }
    },
};

module.exports._private = { quotedImageMessage, unwrap };
