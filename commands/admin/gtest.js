'use strict';

/**
 * .gtest — Native group question
 *
 * Sends WhatsApp's native question surface into the current group. Members can
 * answer through the response UI and the bot publishes each answer back to the
 * group with the member mentioned.
 *
 * Usage:
 *   .gtest question
 *   .gtest question | https://example.com/image.jpg
 *   Reply to an image/video: .gtest question
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
    generateWAMessageContent,
    generateWAMessageFromContent,
    downloadMediaMessage,
} = require('@pasqua-dev/baileys');

const MAX_MEDIA_BYTES = 64 * 1024 * 1024;
const QUESTION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_PENDING_QUESTIONS = 500;
const pendingQuestions = new Map(); // question message ID -> { chat, createdAt }
const hookedSockets = new WeakSet();

const USAGE = [
    '⚉ *.gtest question*',
    '⚉ *.gtest question | media URL*',
    '⚉ Reply to an image or video with *.gtest question*',
].join('\n');

function unwrapMessage(value) {
    let current = value;
    for (let i = 0; i < 8 && current; i += 1) {
        const next = current?.ephemeralMessage?.message
            || current?.viewOnceMessage?.message
            || current?.viewOnceMessageV2?.message
            || current?.documentWithCaptionMessage?.message;
        if (!next) break;
        current = next;
    }
    return current || null;
}

function normalizeJid(jid) {
    return String(jid || '').replace(/:\d+(?=@)/, '');
}

function senderJid(message, sock) {
    const raw = message?.key?.fromMe
        ? sock?.authState?.creds?.me?.id || sock?.user?.id
        : message?.key?.participant || message?.key?.remoteJid;
    return normalizeJid(raw);
}

function prunePendingQuestions() {
    const now = Date.now();
    for (const [id, entry] of pendingQuestions) {
        if (now - entry.createdAt > QUESTION_TTL_MS) pendingQuestions.delete(id);
    }
    while (pendingQuestions.size > MAX_PENDING_QUESTIONS) {
        pendingQuestions.delete(pendingQuestions.keys().next().value);
    }
}

function listenForAnswers(sock) {
    if (!sock?.ev || hookedSockets.has(sock.ev)) return;
    hookedSockets.add(sock.ev);

    sock.ev.on('messages.upsert', async ({ messages = [] }) => {
        prunePendingQuestions();

        for (const message of messages) {
            const content = unwrapMessage(message?.message);
            const response = content?.questionResponseMessage;
            if (!response) continue;

            const questionId = response.key?.id;
            const question = questionId ? pendingQuestions.get(questionId) : null;
            if (!question) continue;

            const participant = senderJid(message, sock);
            const number = participant.split('@')[0];
            const answer = String(response.text || response.selectedOption || '').trim();
            if (!answer || !participant) continue;

            try {
                await sock.sendMessage(question.chat, {
                    text: `⚉ @${number} answered: ${answer}`,
                    mentions: [participant],
                });
            } catch (error) {
                console.error('[GTEST] answer relay failed:', error.message);
            }
        }
    });
}

async function mediaFromUrl(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`media download failed: HTTP ${response.status}`);

    const mimetype = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
    const type = /^(image|video)\//.test(mimetype) ? mimetype.split('/')[0] : null;
    if (!type) throw new Error('the URL must point directly to an image or video');

    const declaredLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_MEDIA_BYTES) {
        throw new Error('media is over 64 MB');
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_MEDIA_BYTES) throw new Error('media is over 64 MB');
    return { type, buffer, mimetype };
}

async function mediaFromReply(sock, messageContext) {
    const quoted = messageContext?.quoted;
    const quotedMessage = unwrapMessage(quoted?.message);
    const type = ['image', 'video'].find(name => quotedMessage?.[`${name}Message`]);
    if (!type || !quotedMessage?.[`${type}Message`]) return null;

    const media = quotedMessage[`${type}Message`];
    const key = {
        remoteJid: messageContext.chat,
        id: quoted?.key?.id,
        participant: quoted?.sender || quoted?.key?.participant,
        fromMe: Boolean(quoted?.key?.fromMe),
    };

    const buffer = await downloadMediaMessage(
        { key, message: quotedMessage },
        'buffer',
        {},
        {
            logger: sock.logger,
            reuploadRequest: sock.updateMediaMessage,
        },
    );

    return {
        type,
        buffer,
        mimetype: media.mimetype || (type === 'video' ? 'video/mp4' : 'image/jpeg'),
        caption: media.caption || '',
    };
}

function parseQuestion(args) {
    const raw = Array.isArray(args) ? args.join(' ').trim() : String(args || '').trim();
    const split = /^(.*?)\|\s*(https?:\/\/\S+)$/s.exec(raw);
    return {
        text: (split ? split[1] : raw).trim(),
        mediaUrl: split?.[2] || null,
    };
}

module.exports = {
    name: 'gtest',
    aliases: ['group-test', 'groupquestion'],
    description: 'Ask a native WhatsApp question in a group and relay member answers',
    usage: '.gtest question | optional media URL',
    category: 'admin',

    async execute({ sock, msg, m, from, args, reply, isGroup, isAdmin }) {
        if (!isGroup || !String(from || '').endsWith('@g.us')) {
            return reply('👥 *.gtest* can only be used inside a WhatsApp group.');
        }
        if (!isAdmin) {
            return reply('🛡️ *.gtest* is available to the group owner, admins, or bot owner only.');
        }

        const { text, mediaUrl } = parseQuestion(args);
        if (!text && !mediaUrl) return reply(USAGE);

        try {
            let media = mediaUrl ? await mediaFromUrl(mediaUrl) : await mediaFromReply(sock, m);
            const questionText = text || media?.caption || '';
            if (!questionText) return reply(USAGE);

            // WhatsApp renders the channel-style "View responses" surface on
            // media-backed question posts. Give text-only questions the same
            // surface with the bot's default image; explicit URL/reply media
            // always takes precedence.
            if (!media) {
                const defaultImage = path.join(__dirname, '..', '..', 'assets', 'default-menuimage.png');
                if (!fs.existsSync(defaultImage)) throw new Error('default question image is unavailable');
                media = {
                    type: 'image',
                    buffer: fs.readFileSync(defaultImage),
                    mimetype: 'image/png',
                    caption: '',
                };
            }

            let inner;
            let uploadHandle;

            inner = await generateWAMessageContent(
                {
                    [media.type]: media.buffer,
                    caption: questionText,
                    mimetype: media.mimetype,
                },
                {
                    jid: from,
                    logger: sock.logger,
                    upload: async (file, options) => {
                        const result = await sock.waUploadToServer(file, options);
                        uploadHandle = result?.handle
                            ?? result?.media_id
                            ?? result?.mediaId
                            ?? result?.fbid;
                        return result;
                    },
                },
            );

            const mediaMessage = inner[`${media.type}Message`];
            if (mediaMessage) mediaMessage.contextInfo = { isQuestion: true };

            listenForAnswers(sock);
            const messageId = `3EB0${crypto.randomBytes(9).toString('hex').toUpperCase()}`;
            const wrapped = generateWAMessageFromContent(
                from,
                { questionMessage: { message: inner } },
                { userJid: sock.user?.id, messageId },
            );
            await sock.relayMessage(from, wrapped.message, {
                messageId: wrapped.key.id,
                additionalAttributes: uploadHandle ? { media_id: uploadHandle } : {},
            });

            pendingQuestions.set(wrapped.key.id, { chat: from, createdAt: Date.now() });
            prunePendingQuestions();
        } catch (error) {
            console.error('[GTEST] send failed:', error);
            return reply(`⚉ gtest failed: ${error.message}`);
        }
    },
};
