'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { detectTrigger, routeNaturalLanguage, resolveRegistryCommand } = require('../utils/pasquaAssistant');
const memory = require('../utils/pasquaMemory');
const router = require('../utils/pasquaCommandRouter');

function database() {
    return { data: {}, saves: [], save(name) { this.saves.push(name); } };
}

test('natural-language operational phrases map to real command names', () => {
    assert.deepEqual(routeNaturalLanguage('Pasqua run menu'), { commandName: 'menu', args: [] });
    assert.deepEqual(routeNaturalLanguage('execute setsubject DEVS'), { commandName: 'setsubject', args: ['DEVS'] });
    assert.deepEqual(routeNaturalLanguage('change this group name to DEVS'), { commandName: 'setsubject', args: ['DEVS'] });
    assert.deepEqual(routeNaturalLanguage('Hmm pasqua change this group name DEVS'), { commandName: 'setsubject', args: ['DEVS'] });
    assert.deepEqual(routeNaturalLanguage('rename the chat title as Code Base'), { commandName: 'setsubject', args: ['Code', 'Base'] });
    assert.deepEqual(routeNaturalLanguage('change this group description to Welcome to Codebase'), { commandName: 'setdesc', args: ['Welcome', 'to', 'Codebase'] });
    assert.deepEqual(routeNaturalLanguage("set the group's bio: Builders only"), { commandName: 'setdesc', args: ['Builders', 'only'] });
    assert.deepEqual(routeNaturalLanguage('update the description of this chat to No spam'), { commandName: 'setdesc', args: ['No', 'spam'] });
    assert.deepEqual(routeNaturalLanguage('Pasqua, close the group'), { commandName: 'lock', args: [] });
    assert.deepEqual(routeNaturalLanguage('please open this chat again'), { commandName: 'unlock', args: [] });
    assert.deepEqual(routeNaturalLanguage('promote 2348012345678'), { commandName: 'promote', args: ['2348012345678'] });
    assert.deepEqual(routeNaturalLanguage('turn on welcome messages'), { commandName: 'welcome', args: ['on'] });
    assert.deepEqual(routeNaturalLanguage('check if there are updates'), { commandName: 'update', args: ['check'] });
    assert.deepEqual(routeNaturalLanguage('enable autovv'), { commandName: 'autovv', args: ['on'] });
});

test('memory stores successful mappings and failures but rejects secret-like text', () => {
    const db = database();
    memory.rememberCommand(db, 'chat', { request: 'what is the bot latency', commandName: 'ping', args: [], success: true });
    memory.recordFailure(db, 'chat', { request: 'restart it', commandName: 'restart', error: 'temporary socket failure' });
    memory.rememberCommand(db, 'chat', { request: 'my api key is secret', commandName: 'ping', success: true });
    const context = memory.getPlanningContext(db, 'chat');
    assert.equal(context.commandLessons.length, 1);
    assert.equal(context.commandLessons[0].commandName, 'ping');
    assert.equal(context.failures.length, 1);
    assert.equal(JSON.stringify(db.data), JSON.stringify(db.data).replace(/api key is secret/g, ''));
});

test('learned mappings are supplied as planner hints, not trusted commands', async () => {
    let prompt = '';
    const commands = [{ name: 'ping', category: 'admin', execute() {} }];
    const result = await router.planCommandIntent({
        text: 'check the bot',
        commandLoader: { getAll: () => commands, getCommand: name => name === 'ping' ? commands[0] : null },
        learnedContext: { commandLessons: [{ request: 'check the bot', commandName: 'ping', args: [] }] },
        ask: async ({ system }) => { prompt = system; return JSON.stringify({ kind: 'command', commandName: 'ping', confidence: 0.9 }); },
    });
    assert.equal(result.commandName, 'ping');
    assert.match(prompt, /Successful local mappings/);
});

test('large registries expose all command names and rank relevant details', () => {
    const rows = [
        { name: 'aaa', aliases: [], category: 'utility', description: 'first', execute() {} },
        { name: 'setsubject', aliases: ['setname'], category: 'moderation', description: 'Set the group name/subject', execute() {} },
    ];
    const catalog = router.commandCatalog({ getAll: () => rows }, 1000, 'change group name');
    assert.match(catalog.namesText, /setsubject/);
    assert.equal(catalog.ranked, 1);
    assert.match(catalog.text, /setsubject/);
});

test('registry-wide resolver executes any named command or alias from natural language', () => {
    const commands = [
        { name: 'antidelete', aliases: ['antidel', 'ad'], execute() {} },
        { name: 'welcome', aliases: ['welcomemsg'], execute() {} },
        { name: 'customtool', aliases: ['ctool'], execute() {} },
    ];
    const loader = { getAll: () => commands };
    assert.deepEqual(resolveRegistryCommand('Enable antidelete', loader), { commandName: 'antidelete', args: ['on'] });
    assert.deepEqual(resolveRegistryCommand('Pasqua turn off antidel', loader), { commandName: 'antidelete', args: ['off'] });
    assert.deepEqual(resolveRegistryCommand('Pasqua run ctool alpha beta', loader), { commandName: 'customtool', args: ['alpha', 'beta'] });
    assert.deepEqual(resolveRegistryCommand('Pasqua customtool alpha beta', loader), { commandName: 'customtool', args: ['alpha', 'beta'] });
    assert.equal(resolveRegistryCommand('Pasqua sup', { getAll: () => [{ name: 'pasqua', execute() {} }] }), null);
});

test('screenshot wording is executable when Pasqua is replied to', () => {
    const trigger = detectTrigger({
        body: 'Enable antidelete',
        content: { extendedTextMessage: { contextInfo: { participant: 'bot@s.whatsapp.net' } } },
        botIds: new Set(['bot@s.whatsapp.net']),
        normalizeJid: value => value,
        conversationKey: 'pasqua:test:group',
        isPrivate: false,
        allowNaturalChat: false,
    });
    assert.equal(trigger.triggered, true);
    assert.equal(trigger.repliedToBot, true);
    assert.deepEqual(resolveRegistryCommand(trigger.text, {
        getAll: () => [{ name: 'antidelete', aliases: ['antidel'], execute() {} }],
    }), { commandName: 'antidelete', args: ['on'] });
});
