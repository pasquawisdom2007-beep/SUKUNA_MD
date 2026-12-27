'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const guard = require('../utils/groupStatusGuard');

test('detects wrapped group status payloads and resolves the nested author', () => {
    const msg = {
        key: {
            remoteJid: 'status@broadcast',
            id: 'STATUS-1',
            participant: undefined,
        },
        message: {
            ephemeralMessage: {
                message: {
                    groupStatusMessageV2: {
                        message: {
                            extendedTextMessage: {
                                text: 'blocked status',
                                contextInfo: { isGroupStatus: true },
                            },
                        },
                        author: '2348000000000@s.whatsapp.net',
                        groupJid: '120363000000000000@g.us',
                    },
                },
            },
        },
    };

    assert.equal(guard.isGroupStatusPayload(msg), true);
    assert.equal(guard.getGroupStatusParticipant(msg), '2348000000000@s.whatsapp.net');
    assert.equal(guard.findGroupJid(msg), '120363000000000000@g.us');
});

test('builds a revoke key for the target group and actual status poster', () => {
    const msg = { key: { remoteJid: 'status@broadcast', id: 'STATUS-2', fromMe: false } };
    assert.deepEqual(guard.buildDeleteKey(msg, '120363000000000000@g.us', '2348000000000@s.whatsapp.net'), {
        remoteJid: '120363000000000000@g.us',
        id: 'STATUS-2',
        fromMe: false,
        participant: '2348000000000@s.whatsapp.net',
    });
});

test('resolves an author from Baileys status attribution metadata', () => {
    const msg = {
        message: {
            groupStatusMessageV2: {
                message: {
                    extendedTextMessage: {
                        contextInfo: {
                            statusAttributions: [{
                                type: 6,
                                groupStatus: { authorJid: '2348111111111@s.whatsapp.net' },
                            }],
                        },
                    },
                },
            },
        },
    };
    assert.equal(guard.getGroupStatusParticipant(msg), '2348111111111@s.whatsapp.net');
});

console.log('group-status guard regression passed');
