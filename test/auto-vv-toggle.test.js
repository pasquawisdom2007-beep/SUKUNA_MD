'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('../utils/database');
const autoCommand = require('../commands/moderation/auto');

function harness(groupId) {
    const replies = [];
    return {
        context: {
            from: groupId,
            isGroup: true,
            isAdmin: true,
            isOwner: false,
            args: ['vv', 'on'],
            reply: async (text) => replies.push(text),
        },
        replies,
    };
}

test('auto vv on and off persist the group anti-view-once state', async () => {
    const group = `auto-vv-test-${Date.now()}@g.us`;
    try {
        const on = harness(group);
        await autoCommand.execute(on.context);
        assert.equal(database.getGroup(group).antiviewonce, true);
        assert.match(on.replies[0], /AUTO VV ON/);

        const off = harness(group);
        off.context.args = ['vv', 'off'];
        await autoCommand.execute(off.context);
        assert.equal(database.getGroup(group).antiviewonce, false);
        assert.match(off.replies[0], /AUTO VV OFF/);
    } finally {
        database.setGroup(group, 'antiviewonce', false);
    }
});

test('auto vv rejects non-admin users and non-group chats', async () => {
    const replies = [];
    await autoCommand.execute({
        from: 'not-a-group', isGroup: false, isAdmin: false, isOwner: false,
        args: ['vv', 'on'], reply: async (text) => replies.push(text),
    });
    assert.match(replies[0], /only be used in groups/i);

    replies.length = 0;
    await autoCommand.execute({
        from: '123@g.us', isGroup: true, isAdmin: false, isOwner: false,
        args: ['vv', 'on'], reply: async (text) => replies.push(text),
    });
    assert.match(replies[0], /Admin Only/i);
});
