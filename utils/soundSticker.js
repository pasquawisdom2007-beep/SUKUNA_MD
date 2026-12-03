'use strict';

/**
 * WhatsApp sound stickers are newer than the WAProto bundled with
 * @pasqua-dev/baileys 2.1.0. Their wire shape is:
 *
 *   Message.134 { 1: Message { 26: StickerMessage {
 *     24: 0,
 *     25: optional emoji bytes,
 *     26: AudioMessage
 *   } } }
 *
 * This compatibility layer adds only those missing encoders at runtime.
 * Ordinary sticker and audio messages are unchanged.
 */

const { proto } = require('@pasqua-dev/baileys');

const SOUND_STICKER_MARKER = '__sukunaSoundSticker';
const SOUND_STICKER_EMOJI = '__sukunaSoundStickerEmoji';
let installed = false;

function installSoundStickerProto() {
    if (installed) return;

    const originalMessageEncode = proto.Message.encode;
    const originalStickerEncode = proto.Message.StickerMessage.encode;

    proto.Message.StickerMessage.encode = function encodeStickerMessage(message, writer) {
        writer = originalStickerEncode.call(this, message, writer);
        if (message?.audioMessage != null) {
            // WhatsApp currently emits field 24 as integer zero for sound
            // stickers. Field 26 is a normal embedded AudioMessage.
            writer.uint32(192).int32(0);
            if (message[SOUND_STICKER_EMOJI]) {
                writer.uint32(202).bytes(Buffer.from(String(message[SOUND_STICKER_EMOJI])));
            }
            proto.Message.AudioMessage.encode(
                message.audioMessage,
                writer.uint32(210).fork(),
            ).ldelim();
        }
        return writer;
    };

    proto.Message.encode = function encodeMessage(message, writer) {
        if (!message?.[SOUND_STICKER_MARKER]) {
            return originalMessageEncode.call(this, message, writer);
        }

        // Put the ordinary Message (including its sticker) into field 1 of
        // field 134, and do not also emit the ordinary top-level sticker.
        const inner = { ...message };
        delete inner[SOUND_STICKER_MARKER];

        writer = writer || require('protobufjs/minimal').Writer.create();
        writer.uint32(1074).fork(); // field 134, wire type 2
        writer.uint32(10).fork();   // wrapper field 1: Message
        originalMessageEncode.call(this, inner, writer).ldelim();
        return writer.ldelim();
    };

    installed = true;
}

function buildSoundStickerContent(stickerMessage, audioMessage, emoji) {
    if (!stickerMessage || !audioMessage) {
        throw new TypeError('A stickerMessage and audioMessage are required');
    }

    installSoundStickerProto();
    const embeddedSticker = {
        ...stickerMessage,
        audioMessage,
    };
    if (emoji) embeddedSticker[SOUND_STICKER_EMOJI] = emoji;

    return {
        stickerMessage: embeddedSticker,
        [SOUND_STICKER_MARKER]: true,
    };
}

async function relaySoundSticker(sock, jid, stickerMessage, audioMessage, options = {}) {
    if (!sock || typeof sock.relayMessage !== 'function') {
        throw new TypeError('A socket with relayMessage() is required');
    }

    installSoundStickerProto();
    const { generateWAMessageFromContent } = require('@pasqua-dev/baileys');
    const generated = generateWAMessageFromContent(
        jid,
        buildSoundStickerContent(stickerMessage, audioMessage, options.emoji),
        {
            quoted: options.quoted,
            userJid: options.userJid || sock.user?.id,
            messageId: options.messageId,
        },
    );
    await sock.relayMessage(jid, generated.message, {
        messageId: generated.key.id,
    });
    return generated;
}

module.exports = {
    SOUND_STICKER_MARKER,
    SOUND_STICKER_EMOJI,
    installSoundStickerProto,
    buildSoundStickerContent,
    relaySoundSticker,
};
