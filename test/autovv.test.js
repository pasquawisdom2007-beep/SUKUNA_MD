'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('../utils/database');
const autovv = require('../commands/fun/autovv');

const phoneNumber = '999999999999';

async function run(args, isOwner = true) {
    const replies = [];
    await autovv.execute({
        phoneNumber,
        args,
        isOwner,
        reply: async (text) => { replies.push(text); },
    });
    return replies;
}

test('autovv persists global, dm-only, and off modes', async () => {
    const previous = database.getAutoVVMode(phoneNumber);
    try {
        await run(['on']);
        assert.equal(database.getAutoVVMode(phoneNumber), 'global');
        assert.match((await run(['dm']))[0], /DM ONLY/);
        assert.equal(database.getAutoVVMode(phoneNumber), 'dm');
        await run(['off']);
        assert.equal(database.getAutoVVMode(phoneNumber), 'off');
    } finally {
        database.setAutoVVMode(phoneNumber, previous);
    }
});

test('autovv rejects non-owner control', async () => {
    const previous = database.getAutoVVMode(phoneNumber);
    try {
        const replies = await run(['on'], false);
        assert.equal(database.getAutoVVMode(phoneNumber), previous);
        assert.match(replies[0], /restricted/i);
    } finally {
        database.setAutoVVMode(phoneNumber, previous);
    }
});
