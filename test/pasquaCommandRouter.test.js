'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const router = require('../utils/pasquaCommandRouter');

function loader() {
    const commands = [
        { name: 'update', aliases: ['refresh'], category: 'owner', description: 'Pull and apply the latest bot version', execute() {} },
        { name: 'antilink', aliases: ['nolink'], category: 'admin', description: 'Enable or disable link protection', execute() {} },
        { name: 'ping', category: 'admin', description: 'Check bot response speed', execute() {} },
    ];
    return {
        getAll: () => commands,
        getCommand: name => commands.find(command => command.name === String(name).toLowerCase() || command.aliases?.includes(String(name).toLowerCase())) || null,
    };
}

test('catalog is generated from the live command registry', () => {
    const result = router.commandCatalog(loader());
    assert.equal(result.total, 3);
    assert.match(result.text, /"name":"antilink"/);
    assert.match(result.text, /"ownerOnly":true/);
});

test('semantic multilingual request resolves to an existing command', async () => {
    const result = await router.planCommandIntent({
        text: 'Pasqua, mets le bot à jour',
        commandLoader: loader(),
        ask: async () => JSON.stringify({
            kind: 'command', commandName: 'update', args: [], confidence: 0.96, summary: 'apply the latest bot version',
        }),
    });
    assert.equal(result.kind, 'command');
    assert.equal(result.commandName, 'update');
});

test('unknown model-selected command is rejected instead of invented', async () => {
    const result = await router.planCommandIntent({
        text: 'destroy the whole server', commandLoader: loader(),
        ask: async () => JSON.stringify({ kind: 'command', commandName: 'destroyserver', confidence: 0.99 }),
    });
    assert.equal(result.kind, 'clarify');
});

test('low-confidence intent asks for clarification', async () => {
    const result = await router.planCommandIntent({
        text: 'turn it on', commandLoader: loader(),
        ask: async () => JSON.stringify({ kind: 'command', commandName: 'antilink', args: ['on'], confidence: 0.25 }),
    });
    assert.equal(result.kind, 'clarify');
});

test('sensitive actions use confirmation state and expire by key', () => {
    const context = { phoneNumber: '2341', chatKey: '123@g.us', sender: 'u@s.whatsapp.net', text: 'yes' };
    const command = loader().getCommand('update');
    assert.equal(router.isSensitiveCommand(command), true);
    router.requestConfirmation(context, 'update', [], 'apply the latest bot version');
    assert.equal(router.getPending(context).commandName, 'update');
    assert.equal(router.consumeConfirmation(context).confirmed, true);
    assert.equal(router.getPending(context), null);
});

test('negative confirmation cancels without executing', () => {
    const context = { phoneNumber: '2342', chatKey: '123@g.us', sender: 'u@s.whatsapp.net', text: 'no' };
    router.requestConfirmation(context, 'update', [], 'apply update');
    assert.equal(router.consumeConfirmation(context).cancelled, true);
});
