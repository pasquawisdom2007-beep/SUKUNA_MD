'use strict';

const crypto = require('crypto');

// Each subject contains 15 questions. WhatsApp's native quiz renderer uses the
// correct_indices metadata to calculate and display the completion score.
const SUBJECTS = {
    Math: [
        ['2 + 2 = ?', ['3', '4', '5'], 1, '2 + 2 equals 4.'],
        ['What is 7 x 8?', ['48', '56', '64'], 1, '7 multiplied by 8 equals 56.'],
        ['What is the square root of 81?', ['7', '8', '9'], 2, '9 x 9 equals 81.'],
        ['What is 15% of 200?', ['20', '30', '40'], 1, '15% of 200 is 30.'],
        ['Which number is prime?', ['21', '29', '35'], 1, '29 has no factors other than 1 and itself.'],
        ['What is 144 divided by 12?', ['10', '12', '14'], 1, '144 / 12 equals 12.'],
        ['How many degrees are in a right angle?', ['45', '90', '180'], 1, 'A right angle measures 90 degrees.'],
        ['What is the perimeter of a square with side 5?', ['10', '20', '25'], 1, 'Perimeter is 4 x 5 = 20.'],
        ['What is 3/4 as a decimal?', ['0.5', '0.75', '0.85'], 1, 'Three quarters equals 0.75.'],
        ['What is the next number: 2, 4, 8, 16, ?', ['24', '32', '36'], 1, 'Each number is doubled, so the next is 32.'],
        ['What is 11 squared?', ['111', '121', '131'], 1, '11 x 11 equals 121.'],
        ['A triangle has how many sides?', ['2', '3', '4'], 1, 'A triangle has 3 sides.'],
        ['What is the median of 2, 5, 9?', ['2', '5', '9'], 1, 'The middle value is 5.'],
        ['What is 1000 minus 275?', ['725', '735', '775'], 0, '1000 - 275 equals 725.'],
        ['What is the area of a 4 by 6 rectangle?', ['10', '20', '24'], 2, 'Area is length x width = 24.'],
    ],
    Science: [
        ['Which planet is known as the Red Planet?', ['Earth', 'Mars', 'Jupiter'], 1, 'Mars looks red because of iron minerals on its surface.'],
        ['What gas do plants absorb?', ['Oxygen', 'Nitrogen', 'Carbon dioxide'], 2, 'Plants use carbon dioxide during photosynthesis.'],
        ['What is H2O commonly called?', ['Salt', 'Water', 'Hydrogen'], 1, 'H2O is water.'],
        ['What force pulls objects toward Earth?', ['Gravity', 'Friction', 'Magnetism'], 0, 'Gravity attracts objects toward Earth.'],
        ['Which organ pumps blood?', ['Lung', 'Heart', 'Liver'], 1, 'The heart pumps blood around the body.'],
        ['What is the center of an atom called?', ['Nucleus', 'Cell', 'Orbit'], 0, 'The nucleus is at the center of an atom.'],
        ['How many bones are in most adult human bodies?', ['106', '206', '306'], 1, 'Most adults have 206 bones.'],
        ['What is the closest star to Earth?', ['Sirius', 'The Sun', 'Polaris'], 1, 'The Sun is our closest star.'],
        ['Which state of matter has a fixed volume but no fixed shape?', ['Solid', 'Liquid', 'Gas'], 1, 'A liquid keeps its volume but takes its container shape.'],
        ['What do bees collect from flowers?', ['Nectar', 'Pebbles', 'Bark'], 0, 'Bees collect nectar from flowers.'],
        ['Which vitamin is made when skin receives sunlight?', ['Vitamin A', 'Vitamin C', 'Vitamin D'], 2, 'Sunlight helps the body make vitamin D.'],
        ['What is the process plants use to make food?', ['Photosynthesis', 'Digestion', 'Respiration'], 0, 'Plants make food through photosynthesis.'],
        ['Which animal is a mammal?', ['Dolphin', 'Frog', 'Lizard'], 0, 'Dolphins are mammals.'],
        ['What instrument measures temperature?', ['Barometer', 'Thermometer', 'Compass'], 1, 'A thermometer measures temperature.'],
        ['What is Earth’s natural satellite?', ['Mars', 'The Moon', 'Venus'], 1, 'The Moon orbits Earth.'],
    ],
    History: [
        ['Who was the first person to walk on the Moon?', ['Neil Armstrong', 'Buzz Aldrin', 'Yuri Gagarin'], 0, 'Neil Armstrong stepped onto the Moon in 1969.'],
        ['The pyramids of Giza are in which country?', ['Mexico', 'Egypt', 'Greece'], 1, 'The pyramids of Giza are in Egypt.'],
        ['Who wrote the Declaration of Independence?', ['Thomas Jefferson', 'George Washington', 'Abraham Lincoln'], 0, 'Thomas Jefferson drafted the Declaration.'],
        ['The Roman Empire was centered around which sea?', ['Black Sea', 'Mediterranean Sea', 'Red Sea'], 1, 'Rome grew around the Mediterranean region.'],
        ['Which ancient people built Machu Picchu?', ['Inca', 'Viking', 'Mongol'], 0, 'Machu Picchu was built by the Inca.'],
        ['Who was known as the Maid of Orléans?', ['Cleopatra', 'Joan of Arc', 'Marie Curie'], 1, 'Joan of Arc was called the Maid of Orléans.'],
        ['The Renaissance began mainly in which country?', ['Italy', 'Canada', 'India'], 0, 'The Renaissance began in Italian city-states.'],
        ['Which civilization used hieroglyphics?', ['Ancient Egypt', 'Ancient Japan', 'The Aztecs'], 0, 'Ancient Egyptians used hieroglyphics.'],
        ['Who was the first president of the United States?', ['John Adams', 'George Washington', 'James Madison'], 1, 'George Washington was the first US president.'],
        ['The Great Wall is located in which country?', ['China', 'Peru', 'Turkey'], 0, 'The Great Wall is in China.'],
        ['Which ship sank in 1912 after hitting an iceberg?', ['Titanic', 'Mayflower', 'Endeavour'], 0, 'The Titanic sank in April 1912.'],
        ['Who discovered penicillin?', ['Alexander Fleming', 'Isaac Newton', 'Louis Pasteur'], 0, 'Alexander Fleming discovered penicillin.'],
        ['Which empire was ruled by Mansa Musa?', ['Mali Empire', 'Ottoman Empire', 'British Empire'], 0, 'Mansa Musa ruled the Mali Empire.'],
        ['World War II ended in which year?', ['1943', '1945', '1947'], 1, 'World War II ended in 1945.'],
        ['Who was famous for the theory of relativity?', ['Albert Einstein', 'Galileo Galilei', 'Charles Darwin'], 0, 'Albert Einstein developed relativity.'],
    ],
    Geography: [
        ['What is the largest continent?', ['Africa', 'Asia', 'Europe'], 1, 'Asia is the largest continent by area.'],
        ['What is the longest river in Africa?', ['Nile', 'Congo', 'Niger'], 0, 'The Nile is Africa’s longest river.'],
        ['What is the capital of Japan?', ['Seoul', 'Tokyo', 'Kyoto'], 1, 'Tokyo is Japan’s capital.'],
        ['Which is the largest ocean?', ['Atlantic', 'Indian', 'Pacific'], 2, 'The Pacific Ocean is the largest.'],
        ['Mount Everest is in which mountain range?', ['Andes', 'Himalayas', 'Alps'], 1, 'Everest is part of the Himalayas.'],
        ['Which country is shaped like a boot?', ['Italy', 'Norway', 'Chile'], 0, 'Italy is commonly described as boot-shaped.'],
        ['What is the capital of Nigeria?', ['Lagos', 'Abuja', 'Kano'], 1, 'Abuja is Nigeria’s capital.'],
        ['The Sahara is what type of feature?', ['Desert', 'Rainforest', 'Glacier'], 0, 'The Sahara is a vast desert.'],
        ['Which country has the city of Barcelona?', ['Spain', 'Portugal', 'France'], 0, 'Barcelona is in Spain.'],
        ['What line divides Earth into north and south?', ['Prime Meridian', 'Equator', 'Tropic of Cancer'], 1, 'The Equator divides the Northern and Southern Hemispheres.'],
        ['Which is the smallest continent?', ['Australia', 'Antarctica', 'South America'], 0, 'Australia is the smallest continent.'],
        ['What is the capital of France?', ['Paris', 'Rome', 'Berlin'], 0, 'Paris is France’s capital.'],
        ['Which country is home to the Amazon rainforest?', ['Brazil', 'Egypt', 'Spain'], 0, 'Most of the Amazon rainforest lies in Brazil.'],
        ['What is the largest hot desert?', ['Gobi', 'Sahara', 'Kalahari'], 1, 'The Sahara is the largest hot desert.'],
        ['Which sea lies between Europe and Africa?', ['Mediterranean Sea', 'Caribbean Sea', 'Bering Sea'], 0, 'The Mediterranean lies between Europe and Africa.'],
    ],
    Technology: [
        ['What does CPU stand for?', ['Central Processing Unit', 'Computer Power Utility', 'Core Program User'], 0, 'CPU means Central Processing Unit.'],
        ['Which language styles web pages?', ['CSS', 'SQL', 'Bash'], 0, 'CSS controls web page styling.'],
        ['What does URL stand for?', ['Uniform Resource Locator', 'Universal Radio Link', 'User Routing Language'], 0, 'URL means Uniform Resource Locator.'],
        ['Which device stores files permanently?', ['RAM', 'Hard drive', 'CPU fan'], 1, 'A hard drive stores files when power is off.'],
        ['What does AI stand for?', ['Artificial Intelligence', 'Automatic Internet', 'Applied Input'], 0, 'AI means Artificial Intelligence.'],
        ['Which is an operating system?', ['Linux', 'HTML', 'Ethernet'], 0, 'Linux is an operating system.'],
        ['What is phishing?', ['A cyber scam', 'A file format', 'A video codec'], 0, 'Phishing tricks people into revealing information.'],
        ['Which symbol starts a JavaScript comment on one line?', ['//', '##', '<!--'], 0, 'JavaScript uses // for a single-line comment.'],
        ['What does Wi-Fi provide?', ['Wireless network access', 'Extra battery power', 'Screen brightness'], 0, 'Wi-Fi connects devices wirelessly to a network.'],
        ['Which is a database query language?', ['SQL', 'PNG', 'MP3'], 0, 'SQL is used to query relational databases.'],
        ['What is two-factor authentication for?', ['Extra account security', 'Faster charging', 'Better sound'], 0, '2FA adds another identity check.'],
        ['Which company created Android?', ['Google', 'Adobe', 'Nintendo'], 0, 'Google leads Android development.'],
        ['What does USB commonly connect?', ['Electronic devices', 'Rain gauges', 'Paper books'], 0, 'USB connects and transfers data between devices.'],
        ['What is cloud storage?', ['Remote online storage', 'A weather sensor', 'A phone camera mode'], 0, 'Cloud storage keeps data on remote servers.'],
        ['Which file extension is commonly an image?', ['.jpg', '.exe', '.sql'], 0, '.jpg is a common image format.'],
    ],
    Sports: [
        ['How many players does a soccer team have on the field?', ['9', '11', '13'], 1, 'A soccer team fields 11 players.'],
        ['In basketball, how many points is a free throw worth?', ['1', '2', '3'], 0, 'A free throw is worth one point.'],
        ['Which sport uses a shuttlecock?', ['Tennis', 'Badminton', 'Cricket'], 1, 'Badminton is played with a shuttlecock.'],
        ['How many rings are on the Olympic flag?', ['4', '5', '6'], 1, 'The Olympic flag has five rings.'],
        ['In tennis, what is a score of zero called?', ['Love', 'Nilby', 'Blank'], 0, 'Zero is called love in tennis.'],
        ['Which sport is played at Wimbledon?', ['Golf', 'Tennis', 'Rugby'], 1, 'Wimbledon is a tennis tournament.'],
        ['How long is a marathon?', ['26.2 miles', '20 miles', '30 miles'], 0, 'A marathon is 26.2 miles, or 42.195 km.'],
        ['Which sport uses wickets?', ['Cricket', 'Volleyball', 'Swimming'], 0, 'Cricket is played with wickets.'],
        ['What color card sends a soccer player off?', ['Yellow', 'Red', 'Blue'], 1, 'A red card means the player is sent off.'],
        ['How many bases are on a baseball diamond?', ['3', '4', '5'], 1, 'A baseball diamond has four bases.'],
        ['Which sport has a scrum?', ['Rugby', 'Boxing', 'Skiing'], 0, 'A scrum is a rugby restart formation.'],
        ['What is a birdie in golf?', ['One under par', 'One over par', 'Even par'], 0, 'A birdie is one stroke under par.'],
        ['Which country hosted the first modern Olympics in 1896?', ['Greece', 'Brazil', 'Canada'], 0, 'The first modern Olympics were held in Athens, Greece.'],
        ['How many periods are in a standard ice hockey game?', ['2', '3', '4'], 1, 'Ice hockey usually has three periods.'],
        ['What is the national sport of Japan traditionally?', ['Sumo', 'Curling', 'Polo'], 0, 'Sumo is Japan’s traditional national sport.'],
    ],
    English: [
        ['What is a synonym for happy?', ['Joyful', 'Angry', 'Distant'], 0, 'Joyful means happy.'],
        ['Which word is a noun?', ['Quickly', 'Happiness', 'Run'], 1, 'Happiness names a feeling, so it is a noun.'],
        ['What is the plural of child?', ['Childs', 'Children', 'Childes'], 1, 'The plural of child is children.'],
        ['Which punctuation ends a question?', ['Period', 'Question mark', 'Comma'], 1, 'Questions end with a question mark.'],
        ['What is the opposite of ancient?', ['Modern', 'Broken', 'Tiny'], 0, 'Modern is the opposite of ancient.'],
        ['Which word is an adjective?', ['Beautiful', 'Swim', 'Carefully'], 0, 'Beautiful describes a noun.'],
        ['What is the past tense of go?', ['Goed', 'Went', 'Gone'], 1, 'The past tense of go is went.'],
        ['Which word means to begin?', ['Start', 'Finish', 'Forget'], 0, 'Start means to begin.'],
        ['What is a group of words with a subject and verb called?', ['Sentence', 'Syllable', 'Prefix'], 0, 'A sentence has a subject and a verb.'],
        ['Which is spelled correctly?', ['Necessary', 'Necesary', 'Neccessary'], 0, 'Necessary is the correct spelling.'],
        ['What is the comparative form of good?', ['Gooder', 'Better', 'Best'], 1, 'The comparative form of good is better.'],
        ['Which word is an adverb?', ['Slowly', 'Blue', 'Chair'], 0, 'Slowly describes how an action happens.'],
        ['What is the prefix in unhappy?', ['un-', 'happy', '-py'], 0, 'Un- is the prefix meaning not.'],
        ['Which is a proper noun?', ['city', 'London', 'river'], 1, 'London is a specific place name.'],
        ['What does the idiom break the ice mean?', ['Start a friendly conversation', 'Freeze water', 'End a meeting'], 0, 'Break the ice means make people feel more comfortable.'],
    ],
    Entertainment: [
        ['Which instrument has black and white keys?', ['Piano', 'Trumpet', 'Drum'], 0, 'A piano has black and white keys.'],
        ['Who is known as the King of Pop?', ['Michael Jackson', 'Elvis Presley', 'Bob Marley'], 0, 'Michael Jackson was widely called the King of Pop.'],
        ['What is the name of a movie’s written dialogue?', ['Screenplay', 'Canvas', 'Scoreboard'], 0, 'A screenplay contains the film’s dialogue and action.'],
        ['Which genre often features magical worlds?', ['Fantasy', 'Documentary', 'News'], 0, 'Fantasy stories commonly include magical worlds.'],
        ['How many strings does a standard guitar have?', ['4', '6', '8'], 1, 'A standard guitar has six strings.'],
        ['What award celebrates achievement in film?', ['Oscar', 'Grammy', 'Emmy'], 0, 'An Oscar recognizes film achievements.'],
        ['Which instrument is played with a bow?', ['Violin', 'Drum', 'Flute'], 0, 'A violin is commonly played with a bow.'],
        ['What is animation?', ['Creating moving images from still frames', 'Recording only live news', 'Printing novels'], 0, 'Animation creates the illusion of movement from images.'],
        ['Which is a music tempo marking for slow?', ['Largo', 'Allegro', 'Presto'], 0, 'Largo indicates a slow tempo.'],
        ['What do actors perform in?', ['A role', 'A spreadsheet', 'A compass'], 0, 'Actors perform roles.'],
        ['Which genre is usually designed to make people laugh?', ['Comedy', 'Horror', 'Thriller'], 0, 'Comedy aims to entertain through humor.'],
        ['What is a sequel?', ['A follow-up story', 'A movie poster', 'A rehearsal room'], 0, 'A sequel continues an earlier story.'],
        ['Which device is used to record sound?', ['Microphone', 'Telescope', 'Thermometer'], 0, 'A microphone records sound.'],
        ['What is choreography?', ['Planned movement or dance', 'Film lighting', 'Sound mixing'], 0, 'Choreography plans movement and dance.'],
        ['Which instrument commonly has pedals and pipes?', ['Organ', 'Harp', 'Saxophone'], 0, 'A pipe organ has pipes and pedals.'],
    ],
};

const SUBJECT_ALIASES = {
    math: 'Math', mathematics: 'Math', maths: 'Math',
    science: 'Science',
    history: 'History',
    geography: 'Geography', geo: 'Geography',
    technology: 'Technology', tech: 'Technology', computer: 'Technology', computers: 'Technology',
    sports: 'Sports', sport: 'Sports',
    english: 'English', language: 'English',
    entertainment: 'Entertainment', movies: 'Entertainment', music: 'Entertainment',
};

function text(value) {
    return { __typename: 'GenAIStudyMarkdownText', text: String(value) };
}

function normalizeQuestion([question, options, correctIndex, explanation], subject) {
    return { subject, question, options, correctIndex, explanation };
}

const QUESTION_BANKS = Object.fromEntries(Object.entries(SUBJECTS).map(([subject, questions]) => [
    subject,
    questions.map(question => normalizeQuestion(question, subject)),
]));

// Kept for compatibility with callers that imported the previous sample list.
const QUESTIONS = Object.values(QUESTION_BANKS).flat();

function resolveSubject(value) {
    const key = String(value || '').trim().toLowerCase().replace(/[^a-z]+/g, '');
    return SUBJECT_ALIASES[key] || Object.keys(QUESTION_BANKS).find(subject => subject.toLowerCase() === key) || null;
}

function subjectList() {
    return Object.keys(QUESTION_BANKS).map((subject, index) => `${index + 1}. ${subject}`).join('\n');
}

function buildQuizPayload(questions, subject) {
    const unifiedResponse = {
        __typename: 'GenAIUnifiedResponse',
        response_id: crypto.randomUUID(),
        sections: [{
            __typename: 'GenAIUnifiedResponseSection',
            view_model: {
                __typename: 'GenAISingleLayoutViewModel',
                primitive: {
                    __typename: 'GenAIQuizPrimitive',
                    title: `${subject} Challenge`,
                    subject,
                    questions: questions.map(quiz => ({
                        __typename: 'GenAIQuizQuestion',
                        question: text(quiz.question),
                        options: quiz.options.map(text),
                        correct_indices: [quiz.correctIndex],
                        explanation: text(quiz.explanation),
                    })),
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
    description: 'Send a 15-question native WhatsApp GenAI quiz',
    usage: '.quiz <subject>',
    category: 'group',

    async execute({ sock, from, reply, isGroup, args = [] }) {
        if (!isGroup) return reply('👥 This command can only be used in groups!');

        const requested = args.join(' ').trim();
        const subject = resolveSubject(requested) || (requested && /^\d+$/.test(requested)
            ? Object.keys(QUESTION_BANKS)[Number(requested) - 1]
            : null);
        if (!subject) {
            return reply(`🎯 Choose a subject with .quiz <subject>\n\n${subjectList()}\n\nExample: .quiz science`);
        }

        try {
            await sock.relayMessage(from, buildQuizPayload(QUESTION_BANKS[subject], subject), {});
        } catch (error) {
            console.error('[quiz rich response]', error?.message || error);
            await reply('⚠️ This WhatsApp client could not open the native quiz. Try updating WhatsApp and run .quiz again.');
        }
    },

    buildQuizPayload,
    resolveSubject,
    QUESTION_BANKS,
    QUESTIONS,
};
