'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { proto } = require('@pasqua-dev/baileys');
const {
    buildSoundStickerContent,
    relaySoundSticker,
} = require('../utils/soundSticker');

function readVarint(buffer, state) {
    let value = 0;
    let shift = 0;
    while (state.offset < buffer.length) {
        const byte = buffer[state.offset++];
        value += (byte & 0x7f) * 2 ** shift;
        if (!(byte & 0x80)) return value;
        shift += 7;
    }
    throw new Error('truncated varint');
}

function fields(buffer) {
    const result = [];
    const state = { offset: 0 };
    while (state.offset < buffer.length) {
        const tag = readVarint(buffer, state);
        const field = Math.floor(tag / 8);
        const wireType = tag & 7;
        if (wireType === 0) {
            result.push({ field, wireType, value: readVarint(buffer, state) });
        } else if (wireType === 2) {
            const length = readVarint(buffer, state);
            const start = state.offset;
            state.offset += length;
            result.push({ field, wireType, value: buffer.subarray(start, state.offset) });
        } else {
            throw new Error(`test parser does not support wire type ${wireType}`);
        }
    }
    return result;
}

test('sound sticker wire payload embeds audio in one top-level message', async () => {
    const relayed = [];
    const sock = {
        user: { id: '999:1@s.whatsapp.net' },
        async relayMessage(...args) {
            relayed.push(args);
        },
        async sendMessage() {
            throw new Error('sound stickers must not use sendMessage');
        },
    };

    const generated = await relaySoundSticker(
        sock,
        '123@g.us',
        { sticker: { url: 'sticker-url', mimetype: 'image/webp', fileLength: 12 } },
        {
            url: 'audio-url',
            mimetype: 'audio/ogg; codecs=opus',
            fileLength: 24,
            seconds: 1,
        },
        { messageId: 'sound-sticker-test' },
    );

    assert.equal(relayed.length, 1);
    assert.equal(relayed[0][0], '123@g.us');
    assert.equal(relayed[0][2].messageId, generated.key.id);

    const top = fields(proto.Message.encode(relayed[0][1]).finish());
    const wrapper = top.find(item => item.field === 134);
    assert.ok(wrapper, 'missing WhatsApp sound-sticker field 134');

    const wrappedMessage = fields(fields(wrapper.value).find(item => item.field === 1).value);
    const sticker = fields(wrappedMessage.find(item => item.field === 26).value);
    assert.equal(sticker.find(item => item.field === 24)?.value, 0);

    const embeddedAudio = sticker.find(item => item.field === 26);
    assert.ok(embeddedAudio, 'missing embedded AudioMessage field 26');
    assert.match(embeddedAudio.value.toString(), /audio\/ogg; codecs=opus/);

    // The normal top-level sticker field is intentionally absent. It exists
    // only inside field 134, so WhatsApp renders one sound-sticker bubble.
    assert.equal(top.some(item => item.field === 26), false);
});

test('sound sticker content keeps the audio attached to the sticker object', () => {
    const content = buildSoundStickerContent(
        { sticker: { url: 'sticker-url' } },
        { url: 'audio-url', mimetype: 'audio/ogg; codecs=opus' },
    );
    assert.ok(content.stickerMessage.audioMessage);
    assert.equal(content.__sukunaSoundSticker, true);
});
