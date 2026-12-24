/**
 * SUKUNA MD - Configuration File
 * Multi-User WhatsApp Bot
 */

module.exports = {
    botName: process.env.BOT_NAME || 'SUKUNA MD',
    version: '3.0.0',
    prefix: process.env.PREFIX || '.',

    // ============================================
    // ASSETS
    // ============================================
    assets: {
        menuVideo: './assets/menuvideo.mp4',
        menuThumb: './assets/menuthumb.jpg'
    },

    // ============================================
    // BOT OWNER INFO
    // ============================================
    ownerNumber: process.env.OWNER_NUMBER || '',
    pairNumber:  process.env.PAIR_NUMBER  || '',
    // Leave pairing-code generation to WhatsApp/Baileys. This produces the
    // normal random XXXX-XXXX code and avoids slow custom-code linking.
    pairingCode: '',

    // ============================================
    // SESSION ID (skip pair code, auto-connect)
    // --------------------------------------------
    // Paste the complete SESSION_ID auth bundle from the pair site.
    // The bundle contains creds.json plus Signal/app-state key files.
    // • If set    → bot restores the complete multi-file auth state under
    //               sessions/<pairNumber> and connects directly WITHOUT pairing.
    // • If empty  → bot falls back to the normal random XXXX-XXXX pairing flow.
    // Use ONE flow at a time — don't try to set both.
    // ============================================
    sessionId: process.env.SESSION_ID || '',

    owner: {
        name:     process.env.OWNER_NAME || 'PASQUA',
        number:   process.env.OWNER_NUMBER || '2349127857212',
        github:   'https://github.com/pasquawisdom2007-beep/Sukuna-MD-V3',
        channel:  'https://whatsapp.com/channel/0029VbCJho147XeEEuR1LA3s',
        telegram: 't.me/Pasquaking',
    },

    sessions: {
        folder: './sessions/',
        autoReconnect: true
    },

    groupDefaults: {
        antilink: false,
        antilinkAction: 'delete',
        antimention: false,
        antimentionMode: 'normal',
        antimentionAction: 'warn',
        antimentionMax: 5,
        welcome: false,
        welcomeMessage: '👋 Welcome @user to @group!',
        goodbye: false,
        goodbyeMessage: '👋 Goodbye @user!',
        mute: false
    },

    apiKeys: {
        openai: process.env.OPENAI_API_KEY || '',
        weather: process.env.WEATHER_API_KEY || '',
        // Paste a Cartesia key here for a private deployment, or preferably
        // set CARTESIA_API_KEY in the hosting panel. Never publish a real key
        // in a public repository.
        cartesia: process.env.CARTESIA_API_KEY || 'sk_car_bkREZnTEkniYMUxf4YVJ2i',
        imgbb: process.env.IMGBB_API_KEY || 'dada6d77f27b31a3f28c30f61728cedf',
        klipy: process.env.KLIPY_API_KEY || 'x98VATj2HVtGsRNU3ca07NZFreZL22DUD5NMbXillsC4yTGuWR40E1H9SUJc5uS9',
        // BILLIE_MD uses remove.bg for this command. Override with
        // REMOVEBG_API_KEY in production if the key is rotated.
        removebg: process.env.REMOVEBG_API_KEY || 'EjbUZznRavViVPC9MMMX1Phr'
    },

    reaction: {
        apiBase: process.env.RCH_API_BASE || 'https://api.omegatech.app/api/Fun/Rch',
        fallbackApiBase: process.env.RCH_FALLBACK_API_BASE || process.env.RCH_DAVID_API_BASE || '',
        timeoutMs: Number(process.env.RCH_TIMEOUT_MS || 120000),
        channelUrl: process.env.RCH_CHANNEL_URL || '',
    },

    messages: {
        wait: '⏳ Processing...',
        success: '✅ Success!',
        error: '❌ Error occurred!',
        adminOnly: '🛡️ This command is only for admins!',
        groupOnly: '👥 This command can only be used in groups!',
        botAdminNeeded: '🤖 Bot needs to be admin to execute this command!'
    },

    // ============================================
    // OUTBOUND SAFETY THROTTLE
    // ============================================
    antiBan: {
        enabled: true,
        maxMessagesPerSecond: 1,
        messageRateLimit: 1000,
        apiThrottleMs: 1000,
        // CODY-style command flood control; owner/mod commands stay exempt.
        commandCooldownMs: 3000,
        autoPauseThreshold: 5,
        autoPauseDuration: 180000
    }
};
