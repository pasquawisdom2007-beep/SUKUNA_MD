'use strict';

/**
 * Helpers for the native group-status envelope used by @pasqua-dev/baileys.
 * WhatsApp has emitted this payload both directly and through status@broadcast,
 * with the author in different fields depending on the client/version.
 */

function walkObjects(value, visit, seen = new Set()) {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    visit(value);
    for (const child of Object.values(value)) walkObjects(child, visit, seen);
}

function getRoot(message) {
    return message?.message || message || {};
}

function isGroupStatusPayload(message, normalizeMessageContent) {
    const roots = [getRoot(message)];
    if (typeof normalizeMessageContent === 'function') {
        try {
            const normalized = normalizeMessageContent(getRoot(message));
            if (normalized && normalized !== roots[0]) roots.push(normalized);
        } catch (_) {}
    }

    for (const root of roots) {
        let found = false;
        walkObjects(root, value => {
            if (
                value.groupStatusMessageV2 ||
                value.groupStatusMessage ||
                value.isGroupStatus === true ||
                value.contextInfo?.isGroupStatus === true ||
                value.statusAudienceMetadata?.audienceType === 2 ||
                value.statusAttributions?.some?.(item => item?.groupStatus === true)
            ) found = true;
        });
        if (found) return true;
    }
    return false;
}

function getGroupStatusParticipant(message) {
    const direct = [
        message?.key?.participant,
        message?.participant,
        message?.key?.sender,
    ];
    for (const candidate of direct) {
        if (typeof candidate === 'string' && candidate) return candidate;
    }

    let participant = '';
    walkObjects(getRoot(message), value => {
        if (participant) return;
        const attributedAuthor = value.groupStatus?.authorJid;
        if (typeof attributedAuthor === 'string' && attributedAuthor.includes('@')) {
            participant = attributedAuthor;
            return;
        }
        for (const key of ['participant', 'author', 'senderJid', 'sender']) {
            const candidate = value[key];
            if (typeof candidate === 'string' && candidate.includes('@')) {
                participant = candidate;
                return;
            }
        }
    });
    return participant;
}

function findGroupJid(message) {
    let groupJid = '';
    walkObjects(message, value => {
        if (groupJid) return;
        for (const key of ['groupJid', 'groupId', 'remoteJid']) {
            const candidate = value[key];
            if (typeof candidate === 'string' && candidate.endsWith('@g.us')) {
                groupJid = candidate;
                return;
            }
        }
        for (const mention of value.groupMentions || []) {
            if (typeof mention?.groupJid === 'string' && mention.groupJid.endsWith('@g.us')) {
                groupJid = mention.groupJid;
                return;
            }
        }
    });
    return groupJid;
}

function buildDeleteKey(message, groupJid, participant) {
    return {
        ...(message?.key || {}),
        remoteJid: groupJid,
        fromMe: false,
        id: message?.key?.id,
        participant,
    };
}

module.exports = {
    isGroupStatusPayload,
    getGroupStatusParticipant,
    findGroupJid,
    buildDeleteKey,
};
