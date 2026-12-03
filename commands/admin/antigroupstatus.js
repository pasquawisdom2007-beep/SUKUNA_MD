/**
 * AntiGroupStatus Command — Block/delete group status posts made by members
 * Usage: .antigcstatus warn on | .antigcstatus on | .antigcstatus kick | off | status
 *
 *   • .antigcstatus warn on — delete + warn any group status posted by non-admins
 *   • .antigcstatus on      — delete any group status posted by non-admins
 *   • .antigcstatus kick    — delete + kick the violator immediately
 *   • .antigcstatus off     — disable
 *   • .antigcstatus status   — show current setting
 *
 * Enforcement is done in sessionManager.js.
 * Only the sender's group-admin status is checked here; the bot itself must
 * have permission to delete messages and remove participants.
 */

const database = require('../../utils/database');

module.exports = {
    name: 'antigroupstatus',
    aliases: ['nogcstatus', 'blockgcstatus', 'antigcstatus'],
    description: 'Prevent non-admin members from posting to group status feed',
    category: 'admin',

    async execute({ reply, args, from, isGroup, isAdmin }) {
        if (!isGroup) return reply('👥 This command can only be used in groups!');
        if (!isAdmin) return reply('🛡️ *Admin Only!*\n\n❌ You must be a group admin to use this command.');

        const action = String(args[0] || '').toLowerCase();
        const subAction = String(args[1] || '').toLowerCase();
        const group = database.getGroup(from);

        if (!action || action === 'status') {
            const mode = group.antigroupstatus;
            return reply(
                `📊 *Anti-Group-Status Settings*\n\n` +
                `Status : ${mode === 'kick' ? '🔴 ON (KICK)' : mode === 'warn' ? '🟠 ON (WARN)' : mode === 'on' ? '✅ ON (DELETE)' : '❌ OFF'}\n` +
                `Action : ${mode === 'kick' ? 'DELETE + KICK' : mode === 'warn' ? 'DELETE + WARN' : mode === 'on' ? 'DELETE only' : 'None'}\n\n` +
                `*Usage:*\n` +
                `• .antigcstatus warn on — delete + warn the poster\n` +
                `• .antigcstatus on — delete group-status posts by members\n` +
                `• .antigcstatus kick — delete + kick the poster\n` +
                `• .antigcstatus off — disable\n` +
                `• .antigcstatus status — show this panel\n\n` +
                `_Admins are always exempt from this rule._`
            );
        }

        if (action === 'warn' && ['on', 'enable', '1'].includes(subAction)) {
            database.setGroup(from, 'antigroupstatus', 'warn');
            return reply(
                `🟠 *Anti-Group-Status — Warn Mode*\n\n` +
                `• Non-admin group-status posts are *deleted immediately*\n` +
                `• The poster is *warned in the group*\n` +
                `• Admins are exempt\n\n` +
                `Use .antigcstatus kick to delete and remove the poster.`
            );
        }

        if (action === 'warn') {
            database.setGroup(from, 'antigroupstatus', 'warn');
            return reply('🟠 *Anti-Group-Status warn mode enabled.* Use `.antigcstatus off` to disable.');
        }

        if (action === 'on') {
            database.setGroup(from, 'antigroupstatus', 'on');
            return reply(
                `✅ *Anti-Group-Status Enabled*\n\n` +
                `• Non-admin group-status posts will be *deleted automatically*\n` +
                `• Admins are exempt\n\n` +
                `Use .antigcstatus kick to also kick violators.`
            );
        }

        if (action === 'kick') {
            database.setGroup(from, 'antigroupstatus', 'kick');
            return reply(
                `🔴 *Anti-Group-Status — Kick Mode*\n\n` +
                `• Non-admin group-status posts are *deleted immediately*\n` +
                `• The poster is *kicked* from the group\n` +
                `• Admins are exempt\n\n` +
                `Use .antigcstatus on for delete-only mode.`
            );
        }

        if (action === 'off') {
            database.setGroup(from, 'antigroupstatus', false);
            return reply('❌ *Anti-Group-Status Disabled*\n\nMembers can now post to group status freely.');
        }

        return reply(
            `❓ Unknown option *"${action}"*\n\n` +
            'Valid options: `warn on` · `on` · `kick` · `off` · `status`'
        );
    }
};
