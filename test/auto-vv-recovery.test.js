'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('../utils/database');
const messageVault = require('../utils/messageVault');

test('automatic view-once recovery sends vault bytes as normal media and retries failures', async (t) => {
    let sessionManager;
    try {
        sessionManager = require('../lib/sessionManager');
    } catch (error) {
        if (error.code === 'MODULE_NOT_FOUND') {
            t.skip(`runtime dependency unavailable in this checkout: ${error.message}`);
            return;
        }
        throw error;
    }
    const group = `auto-vv-recovery-${Date.now()}@g.us`;
    const originalLookup = messageVault.lookup;
    const originalCacheMedia = messageVault.cacheMedia;
    const sent = [];
    let failNext = false;
    const image = Buffer.from('vault-image-bytes');

    database.setGroup(group, 'antiviewonce', true);
    messageVault.lookup = () => ({
        mediaBuffer: image,
        type: 'image',
        mimetype: 'image/jpeg',
    });
    messageVault.cacheMedia = async () => true;
    sessionManager._viewOnceSeen.clear();

    const sock = {
        user: { id: '15551234567:1@s.whatsapp.net' },
        async sendMessage(target, payload) {
            if (failNext) {
                failNext = false;
                throw new Error('simulated send failure');
            }
            sent.push({ target, payload });
        },
    };
    const makeMessage = (id) => ({
        key: { remoteJid: group, id, participant: '15557654321@s.whatsapp.net' },
        message: {
            viewOnceMessageV2: {
                message: { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } },
            },
        },
    });

    try {
        assert.equal(await sessionManager._autoRevealViewOnceToOwner(
            sock, '15551234567', makeMessage('ok-1'), group, true, false
        ), true);
        assert.equal(sent.length, 1);
        assert.deepEqual(sent[0].payload.image, image);
        assert.equal(sent[0].payload.viewOnce, undefined);

        // The same event is suppressed after successful delivery.
        assert.equal(await sessionManager._autoRevealViewOnceToOwner(
            sock, '15551234567', makeMessage('ok-1'), group, true, false
        ), true);
        assert.equal(sent.length, 1);

        // A failed send clears the marker, allowing the same message to retry.
        failNext = true;
        assert.equal(await sessionManager._autoRevealViewOnceToOwner(
            sock, '15551234567', makeMessage('retry-1'), group, true, false
        ), false);
        assert.equal(await sessionManager._autoRevealViewOnceToOwner(
            sock, '15551234567', makeMessage('retry-1'), group, true, false
        ), true);
        assert.equal(sent.length, 2);
    } finally {
        messageVault.lookup = originalLookup;
        messageVault.cacheMedia = originalCacheMedia;
        database.setGroup(group, 'antiviewonce', false);
        sessionManager._viewOnceSeen.clear();
    }
});
