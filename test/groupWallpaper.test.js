'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const wallpaper = require('../commands/media/wallpaper');
const {
    PRESETS,
    imageNode,
    presetPath,
    setGroupWallpaper,
} = require('../utils/groupWallpaper');
const { proto } = require('@pasqua-dev/baileys');

test('wallpaper command is group-only but does not require admin metadata', () => {
    assert.equal(wallpaper.groupOnly, true);
    assert.deepEqual(wallpaper.aliases, ['setwallpaper', 'wp', 'setwp']);
    assert.equal(wallpaper.description.includes('no admin required'), true);
});

test('bundled wallpaper presets resolve to existing bot assets', () => {
    assert.ok(Object.keys(PRESETS).length >= 4);
    assert.equal(presetPath('NEON'), PRESETS.neon);
    assert.equal(presetPath('not-a-preset'), null);
});

test('imageNode unwraps a quoted image payload', () => {
    const node = { viewOnceMessage: { message: { imageMessage: { jpegThumbnail: Buffer.from('x') } } } };
    assert.equal(imageNode(node).type, 'image');
});

test('setGroupWallpaper encrypts, uploads, and relays CHAT_THEME_SETTING', async () => {
    const uploads = [];
    const relays = [];
    const sock = {
        user: { id: '12345:7@s.whatsapp.net' },
        logger: { debug() {} },
        waUploadToServer: async (filePath, options) => {
            uploads.push({ filePath, options });
            return { directPath: '/mms/chat-wallpaper-image/test' };
        },
        relayMessage: async (...args) => relays.push(args),
    };

    const result = await setGroupWallpaper(sock, '120363000000000000@g.us', Buffer.from('test wallpaper'), {
        messageId: 'WALLPAPER_TEST_ID',
        dimLevel: 0,
    });

    assert.equal(uploads.length, 1);
    assert.equal(uploads[0].options.mediaType, 'chat-wallpaper-image');
    assert.equal(relays.length, 1);
    assert.equal(relays[0][0], '120363000000000000@g.us');
    assert.equal(relays[0][2].messageId, 'WALLPAPER_TEST_ID');
    assert.equal(relays[0][1].protocolMessage.type, proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING);
    assert.equal(relays[0][1].protocolMessage.chatThemeSetting.customImage.directPath, '/mms/chat-wallpaper-image/test');
    assert.equal(result.key.id, 'WALLPAPER_TEST_ID');
});
