'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const {
    downloadContentFromMessage,
    prepareWAMessageMedia,
} = require('@pasqua-dev/baileys');
const { videoToWebp } = require('../general/sticker');
const { FFMPEG } = require('../../utils/mediaCommand');
const { relaySoundSticker } = require('../../utils/soundSticker');

const DOWNLOAD_TIMEOUT_MS = 45_000;
const AUDIO_TIMEOUT_MS = 90_000;
// WhatsApp's animated sound-sticker format is designed for a maximum of
// roughly five seconds of attached audio. Keep the audio limit independent
// from the existing six-second animated WebP conversion helper.
const MAX_STICKER_SECONDS = 5;
const STICKER_FFMPEG = process.env.FFMPEG_PATH
    || (fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : FFMPEG);

function isObject(value) {
    return !!value && typeof value === 'object' && !Buffer.isBuffer(value);
}

function quotedFromMessage(msg) {
    const message = msg?.message || {};
    for (const value of Object.values(message)) {
        if (isObject(value) && value.contextInfo?.quotedMessage) {
            return value.contextInfo.quotedMessage;
        }
    }
    return null;
}

function findVideo(node, depth = 0, seen = new Set()) {
    if (!isObject(node) || depth > 12 || seen.has(node)) return null;
    seen.add(node);
    if (node.videoMessage) return node.videoMessage;

    for (const key of [
        'ephemeralMessage',
        'viewOnceMessage',
        'viewOnceMessageV2',
        'viewOnceMessageV2Extension',
        'documentWithCaptionMessage',
    ]) {
        const nested = node[key]?.message || node[key];
        const found = findVideo(nested, depth + 1, seen);
        if (found) return found;
    }

    for (const value of Object.values(node)) {
        const found = findVideo(value, depth + 1, seen);
        if (found) return found;
    }
    return null;
}

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
}

function withTimeout(promise, label, timeoutMs = DOWNLOAD_TIMEOUT_MS) {
    let timer;
    return Promise.race([
        promise,
        new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
        }),
    ]).finally(() => clearTimeout(timer));
}

async function downloadVideo(videoMessage, quoted) {
    if (typeof quoted?.download === 'function') {
        const buffer = await withTimeout(quoted.download(), 'Video download');
        if (Buffer.isBuffer(buffer) && buffer.length) return buffer;
    }

    const stream = await withTimeout(downloadContentFromMessage(videoMessage, 'video'), 'Video download');
    const buffer = await withTimeout(streamToBuffer(stream), 'Video download');
    if (!buffer.length) throw new Error('Downloaded video is empty');
    return buffer;
}

function extractOriginalAudio(inputBuffer, workDir) {
    return new Promise((resolve, reject) => {
        const inputPath = path.join(workDir, 'source-video');
        const outputPath = path.join(workDir, 'original-audio.ogg');
        fs.writeFileSync(inputPath, inputBuffer);

        const child = spawn(STICKER_FFMPEG, [
            '-hide_banner', '-loglevel', 'error', '-y',
            '-i', inputPath,
            '-map', '0:a:0',
            '-vn', '-sn', '-dn',
            '-map_metadata', '-1',
            '-t', String(MAX_STICKER_SECONDS),
            '-c:a', 'libopus',
            '-b:a', '64k',
            '-vbr', 'on',
            '-compression_level', '10',
            '-ar', '48000',
            '-ac', '1',
            '-avoid_negative_ts', 'make_zero',
            '-f', 'ogg',
            outputPath,
        ]);
        const errors = [];
        let settled = false;
        const finish = (error, result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            error ? reject(error) : resolve(result);
        };
        const timer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch (_) {}
            finish(new Error('Audio extraction timed out'));
        }, AUDIO_TIMEOUT_MS);
        child.stderr.on('data', chunk => errors.push(chunk));
        child.on('error', finish);
        child.on('close', code => {
            if (code !== 0) {
                finish(new Error(Buffer.concat(errors).toString().trim() || 'The video has no usable audio track'));
                return;
            }
            try {
                const audio = fs.readFileSync(outputPath);
                if (!audio.length) throw new Error('The video has no usable audio track');
                finish(null, audio);
            } catch (error) {
                finish(error);
            }
        });
    });
}

async function prepareSoundStickerMedia(sock, stickerBuffer, audioBuffer) {
    if (typeof sock.waUploadToServer !== 'function') {
        throw new Error('This Baileys socket does not expose waUploadToServer()');
    }

    const uploadOptions = {
        upload: sock.waUploadToServer,
        logger: sock.logger,
    };
    const [stickerMedia, audioMedia] = await Promise.all([
        prepareWAMessageMedia({ sticker: stickerBuffer }, uploadOptions),
        prepareWAMessageMedia({
            audio: audioBuffer,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: false,
        }, uploadOptions),
    ]);
    if (!stickerMedia?.stickerMessage || !audioMedia?.audioMessage) {
        throw new Error('Baileys did not prepare the sticker/audio media');
    }
    return { stickerMessage: stickerMedia.stickerMessage, audioMessage: audioMedia.audioMessage };
}

module.exports = {
    name: 'sa',
    aliases: ['stickeraudio', 'soundsticker'],
    description: 'Convert a video into one native WhatsApp sound sticker',
    usage: 'Reply to a video with .sa',
    category: 'media',

    async execute({ sock, msg, from, reply, quoted }) {
        const quotedMessage = quoted || quotedFromMessage(msg);
        const videoMessage = findVideo(quotedMessage) || findVideo(msg);
        if (!videoMessage) {
            return reply(
                '🔊 *Sticker Audio (.sa)*\n\n' +
                'Reply to a video with *.sa* to create one animated sticker with a tappable audio icon.'
            );
        }

        await reply('⏳ _Creating one sound sticker with the video\'s original audio..._');
        const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sukuna-sa-'));
        try {
            const videoBuffer = await downloadVideo(videoMessage, quotedMessage);
            const [stickerBuffer, audioBuffer] = await Promise.all([
                videoToWebp(videoBuffer),
                extractOriginalAudio(videoBuffer, workDir),
            ]);
            const { stickerMessage, audioMessage } = await prepareSoundStickerMedia(
                sock,
                stickerBuffer,
                audioBuffer,
            );

            await relaySoundSticker(sock, from, stickerMessage, audioMessage, {
                quoted: msg,
                userJid: sock.user?.id,
            });
        } catch (error) {
            console.error('[SA] conversion failed:', error);
            return reply(`❌ Could not create the sound sticker: ${error.message || 'conversion failed'}`);
        } finally {
            try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
        }
    },

    __test: {
        findVideo,
        quotedFromMessage,
        extractOriginalAudio,
        prepareSoundStickerMedia,
    },
};
