'use strict';

const fsp = require('fs/promises');
const path = require('path');
const net = require('net');
const axios = require('axios');
const {
    encryptedStream,
    generateMessageIDV2,
    proto,
} = require('@pasqua-dev/baileys');

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const WALLPAPER_MEDIA_TYPE = 'chat-wallpaper-image';

// These are existing SUKUNA image assets exposed as stable, named presets.
// The mapping is intentionally local so a preset never depends on a third-party URL.
const PRESETS = Object.freeze({
    sukuna: path.join(__dirname, '..', 'assets', 'branding', 'sukuna-life.jpg'),
    life: path.join(__dirname, '..', 'assets', 'branding', 'sukuna-life.jpg'),
    neon: path.join(__dirname, '..', 'assets', 'branding', 'sukuna-md-visual.png'),
    visual: path.join(__dirname, '..', 'assets', 'branding', 'sukuna-md-visual.png'),
    default: path.join(__dirname, '..', 'assets', 'default-menuimage.png'),
    welcome: path.join(__dirname, '..', 'assets', 'welcome.png'),
    repo: path.join(__dirname, '..', 'assets', 'repo', 'pasqua-repo.jpg'),
});

function isPrivateHost(hostname) {
    const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
    const version = net.isIP(host);
    if (version === 4) {
        const parts = host.split('.').map(Number);
        return parts[0] === 10
            || parts[0] === 127
            || (parts[0] === 169 && parts[1] === 254)
            || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
            || (parts[0] === 192 && parts[1] === 168);
    }
    return version === 6 && (host === '::' || host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:'));
}

function normalizeHttpUrl(value) {
    try {
        const url = new URL(String(value || '').trim());
        if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || isPrivateHost(url.hostname)) return null;
        return url;
    } catch (_) {
        return null;
    }
}

function presetNames() {
    return Object.keys(PRESETS);
}

function presetPath(name) {
    const key = String(name || '').trim().toLowerCase();
    return PRESETS[key] || null;
}

function imageNode(message) {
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
    if (current?.imageMessage) return { node: current.imageMessage, type: 'image' };
    return null;
}

async function bufferFromImageUrl(url) {
    const response = await axios.get(url.toString(), {
        responseType: 'arraybuffer',
        timeout: 45000,
        maxContentLength: MAX_IMAGE_BYTES,
        maxBodyLength: MAX_IMAGE_BYTES,
        validateStatus: (status) => status >= 200 && status < 300,
        headers: { 'User-Agent': 'SUKUNA-MD/3.0 wallpaper command' },
    });
    const buffer = Buffer.from(response.data);
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error('image is empty or larger than 15 MB');
    const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
    if (contentType && !contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
        throw new Error('URL did not return an image');
    }
    return buffer;
}

async function readImage(image) {
    if (Buffer.isBuffer(image)) return image;
    if (image && typeof image === 'object' && image.url) {
        const url = normalizeHttpUrl(image.url);
        if (!url) throw new Error('invalid image URL');
        return bufferFromImageUrl(url);
    }
    if (typeof image === 'string') {
        const url = normalizeHttpUrl(image);
        if (url) return bufferFromImageUrl(url);
        const filePath = path.resolve(image);
        const stat = await fsp.stat(filePath);
        if (!stat.isFile()) throw new Error('wallpaper path is not a file');
        if (stat.size > MAX_IMAGE_BYTES) throw new Error('wallpaper is larger than 15 MB');
        return fsp.readFile(filePath);
    }
    throw new Error('no image supplied');
}

function buildWallpaperMessage({ directPath, mediaKey, fileEncSha256, fileSha256, settingTimestampMs, dimLevel = 0 }) {
    if (!directPath) throw new Error('wallpaper upload returned no direct path');
    if (!mediaKey || !fileEncSha256 || !fileSha256) throw new Error('wallpaper upload returned incomplete encryption metadata');

    // Convert through the fork's generated protobuf class before relay. This
    // guarantees that the oneof field is emitted as field 13 (customImage),
    // rather than relying on relayMessage to infer a plain JavaScript object.
    return proto.Message.fromObject({
        protocolMessage: {
            type: proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING,
            chatThemeSetting: {
                settingTimestampMs: Number.isFinite(Number(settingTimestampMs))
                    ? Number(settingTimestampMs)
                    : Date.now(),
                customImage: {
                    directPath,
                    mediaKey,
                    fileEncSha256,
                    fileSha256,
                    dimLevel: Number.isFinite(Number(dimLevel)) ? Number(dimLevel) : 0,
                },
            },
        },
    });
}

async function setGroupWallpaper(sock, jid, image, options = {}) {
    if (!sock || typeof sock.waUploadToServer !== 'function' || typeof sock.relayMessage !== 'function') {
        throw new Error('WhatsApp socket does not support wallpaper upload');
    }
    const buffer = await readImage(image);
    if (!buffer.length) throw new Error('wallpaper image is empty');

    const { mediaKey, encFilePath, fileSha256, fileEncSha256 } = await encryptedStream(
        buffer,
        WALLPAPER_MEDIA_TYPE,
        { logger: sock.logger },
    );

    let directPath;
    try {
        const uploaded = await sock.waUploadToServer(encFilePath, {
            mediaType: WALLPAPER_MEDIA_TYPE,
            fileEncSha256B64: fileEncSha256.toString('base64'),
            timeoutMs: options.mediaUploadTimeoutMs,
        });
        directPath = uploaded?.directPath;
    } finally {
        await fsp.unlink(encFilePath).catch(() => {});
    }
    const message = buildWallpaperMessage({
        directPath,
        mediaKey,
        fileEncSha256,
        fileSha256,
        settingTimestampMs: options.settingTimestampMs,
        dimLevel: options.dimLevel,
    });
    const messageId = options.messageId || generateMessageIDV2(sock.user?.id);
    // Do not force `type=media` here. The payload is a protocol/chat message;
    // the uploaded image is referenced by customImage and is not the stanza's
    // top-level media body. Baileys will select the correct group fan-out and
    // addressing attributes itself.
    await sock.relayMessage(jid, message, { messageId });
    return { key: { remoteJid: jid, fromMe: true, id: messageId }, message };
}

module.exports = {
    MAX_IMAGE_BYTES,
    PRESETS,
    imageNode,
    normalizeHttpUrl,
    presetNames,
    presetPath,
    readImage,
    buildWallpaperMessage,
    setGroupWallpaper,
};
