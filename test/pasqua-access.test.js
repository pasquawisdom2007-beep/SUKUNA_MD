'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('../utils/database');
const pasqua = require('../commands/ai/pasqua');
const allowchat = require('../commands/ai/allowchat');

const phone = '999999999998';
const group = '120363000000000000@g.us';

async function runPasqua(args, isOwner = true) {
    const replies = [];
    await pasqua.execute({
        sock: { sendMessage: async () => {} },
        msg: { key: { remoteJid: group } },
        from: group,
        sender: phone + '@s.whatsapp.net',
        phoneNumber: phone,
        args,
        isGroup: true,
        isOwner,
        reply: async text => replies.push(text),
        database,
    });
    return replies;
}

test('pasqua on uses restricted per-bot mode and on g enables global groups', async () => {
    const previousMode = database.getPasquaMode(phone);
    const previousGlobal = database.getPasquaGlobal(phone);
    try {
        await runPasqua(['on']);
        assert.equal(database.getPasquaMode(phone), 'restricted');
        await runPasqua(['on', 'g']);
        assert.equal(database.getPasquaGlobal(phone), true);
        await runPasqua(['off']);
        assert.equal(database.getPasquaMode(phone), 'off');
        assert.equal(database.getPasquaGlobal(phone), false);
    } finally {
        database.setPasquaMode(phone, previousMode);
        database.setPasquaGlobal(phone, previousGlobal);
    }
});

test('allowchat resolves a replied-to user and persists access', async () => {
    const target = '2348012345678@s.whatsapp.net';
    const previous = database.isPasquaAllowedUser(phone, target);
    try {
        await allowchat.execute({
            msg: { message: { extendedTextMessage: { contextInfo: { participant: target } } } },
            args: [],
            isOwner: true,
            phoneNumber: phone,
            database,
            reply: async () => {},
        });
        assert.equal(database.isPasquaAllowedUser(phone, target), true);
    } finally {
        if (!previous) database.removePasquaAllowedUser(phone, target);
    }
});
