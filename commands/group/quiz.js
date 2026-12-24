'use strict';

const crypto = require('crypto');

const QUESTIONS = [
    {
        subject: 'Math',
        question: '2 + 2 = ?',
        options: ['3', '4', '5'],
        correctIndex: 1,
        explanation: '2 + 2 = 4',
    },
    {
        subject: 'Science',
        question: 'Which planet is known as the Red Planet?',
        options: ['Earth', 'Mars', 'Jupiter'],
        correctIndex: 1,
        explanation: 'Mars is commonly called the Red Planet because of its reddish appearance.',
    },
    {
        subject: 'General knowledge',
        question: 'How many sides does a triangle have?',
        options: ['2', '3', '4'],
        correctIndex: 1,
        explanation: 'A triangle has three sides.',
    },
];

function text(value) {
    return { __typename: 'GenAIStudyMarkdownText', text: String(value) };
}

function buildQuizPayload(quiz) {
    const unifiedResponse = {
        __typename: 'GenAIUnifiedResponse',
        response_id: crypto.randomUUID(),
        sections: [{
            __typename: 'GenAIUnifiedResponseSection',
            view_model: {
                __typename: 'GenAISingleLayoutViewModel',
                primitive: {
                    __typename: 'GenAIQuizPrimitive',
                    title: 'Quick quiz',
                    subject: quiz.subject,
                    questions: [{
                        __typename: 'GenAIQuizQuestion',
                        question: text(quiz.question),
                        options: quiz.options.map(text),
                        correct_indices: [quiz.correctIndex],
                        explanation: text(quiz.explanation),
                    }],
                },
            },
        }],
    };

    return {
        botForwardedMessage: {
            message: {
                richResponseMessage: {
                    messageType: 1,
                    unifiedResponse: {
                        data: Buffer.from(JSON.stringify(unifiedResponse)).toString('base64'),
                    },
                    contextInfo: {
                        isForwarded: true,
                        forwardOrigin: 4,
                    },
                },
            },
        },
    };
}

module.exports = {
    name: 'quiz',
    aliases: ['groupquiz', 'startquiz'],
    description: 'Send a native WhatsApp interactive GenAI quiz',
    usage: '.quiz',
    category: 'group',

    async execute({ sock, from, reply, isGroup, args = [] }) {
        if (!isGroup) return reply('👥 This command can only be used in groups!');

        const requestedIndex = Number.parseInt(args[0], 10);
        const index = Number.isInteger(requestedIndex) && requestedIndex >= 1 && requestedIndex <= QUESTIONS.length
            ? requestedIndex - 1
            : Math.floor(Math.random() * QUESTIONS.length);
        const quiz = QUESTIONS[index];

        try {
            await sock.relayMessage(from, buildQuizPayload(quiz), {});
        } catch (error) {
            console.error('[quiz rich response]', error?.message || error);
            await reply('⚠️ This WhatsApp client could not open the native quiz. Try updating WhatsApp and run .quiz again.');
        }
    },

    buildQuizPayload,
    QUESTIONS,
};
