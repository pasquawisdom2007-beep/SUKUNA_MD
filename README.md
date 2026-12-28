<h1 align="center">SUKUNA MD — WhatsApp Multi-Device Automation Bot</h1>

<p align="center">
  <strong>A powerful WhatsApp bot for group management, moderation, utility commands, entertainment, media tools, AI features, and Baileys multi-device automation.</strong>
</p>

<p align="center">
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD">GitHub Repository</a> ·
  <a href="https://pair-site-wmte.onrender.com">Pair Your WhatsApp Device</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#features">Features</a>
</p>

<p align="center">
  <img src="./assets/branding/sukuna-md-user-art.jpg" width="420" alt="SUKUNA MD WhatsApp bot artwork">
</p>

<p align="center">
  <sub>Keywords: SUKUNA MD, Sukuna WhatsApp bot, WhatsApp MD bot, WhatsApp automation, Baileys bot, multi-device WhatsApp bot, Node.js WhatsApp bot, group management bot.</sub>
</p>

<p align="center">
  <img src="https://readme-typing-svg.demolab.com/?font=Fira+Code&weight=700&size=34&duration=3000&pause=800&color=DC2626&center=true&vCenter=true&width=760&lines=SUKUNA+MD+%7C+SUKUNA+LIFE%3B+PASQUA+TECH+%7C+WHATSAPP+MD+BOT%3B+FAST+%C2%B7+STABLE+%C2%B7+SECURE%3B+UNLEASH+THE+TRUE+POWER" alt="Sukuna MD Sukuna Life typing animation" />
</p>

<p align="center">
  <img src="./assets/branding/sukuna-red-glow-line.svg" width="760" alt="Glowing red divider">
</p>

<p align="center">
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD">
    <img src="./assets/branding/sukuna-life.jpg" width="620" alt="Sukuna Life artwork for SUKUNA MD by PASQUA">
  </a>
</p>

<p align="center">
  <img src="./assets/branding/sukuna-red-glow-line.svg" width="760" alt="Glowing red divider">
</p>

<p align="center"><strong>╔══ SUKUNA LIFE // PASQUA TECH ══╗</strong><br><em>◈ CURSED ENERGY ONLINE · NATIVE POWER · NO BLUR ◈</em><br><strong>╚══ THE KING OF CURSES · WHATSAPP MD ══╝</strong></p>

<p align="center">
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD/stargazers"><img src="https://img.shields.io/github/stars/pasquawisdom2007-beep/SUKUNA_MD?style=for-the-badge&color=dc2626&labelColor=111111" alt="GitHub stars"></a>
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD/network/members"><img src="https://img.shields.io/github/forks/pasquawisdom2007-beep/SUKUNA_MD?style=for-the-badge&color=dc2626&labelColor=111111" alt="GitHub forks"></a>
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD/watchers"><img src="https://img.shields.io/github/watchers/pasquawisdom2007-beep/SUKUNA_MD?style=for-the-badge&color=dc2626&labelColor=111111" alt="GitHub watchers"></a>
  <a href="https://github.com/pasquawisdom2007-beep/SUKUNA_MD"><img src="https://img.shields.io/github/repo-size/pasquawisdom2007-beep/SUKUNA_MD?style=for-the-badge&color=dc2626&labelColor=111111" alt="Repository size"></a>
</p>

<p align="center">
  <a href="https://pair-site-wmte.onrender.com" target="_blank">
    <img src="https://img.shields.io/badge/PAIR%20YOUR%20DEVICE-OPEN%20PAIR%20SITE-e11d48?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Open SUKUNA MD Pair Site">
  </a>
</p>

<p align="center"><strong>Pair your WhatsApp device:</strong> Server 1 <a href="https://pair-site-wmte.onrender.com">pair-site-wmte.onrender.com</a> · Server 2 (backup) <a href="https://pair-site-91ob.onrender.com">pair-site-91ob.onrender.com</a></p>

---

## About

**SUKUNA MD** is a multi-user WhatsApp bot built around panel-friendly pairing, modular commands, group administration, utilities, media tools, and independent protection engines. The project is maintained by **PASQUA** and uses the Pasqua Baileys fork configured by the repository.

The visual identity in this README uses a red typing animation, glowing crimson dividers, and Sukuna Life artwork. The presentation is kept lightweight and repository-friendly while matching the black-and-crimson PASQUA TECH style.

## Features

| Area | Included direction |
|---|---|
| Pairing | Panel-friendly WhatsApp number pairing with saved sessions and reconnect support |
| Commands | Modular command loader with configurable prefixes and command categories |
| Groups | Administration, moderation, member tools, media protection, and group utilities |
| Media | Stickers, downloads, image/video tools, previews, and other media commands |
| Protection | Independent AntiBot handling and separate Guard functionality |
| Deployment | Pterodactyl, VPS, and other Node.js-capable hosting environments |

## Installation

SUKUNA MD runs on Node.js 20 or newer and supports Pterodactyl panels, VPS deployments, Render, Heroku-compatible hosts, and other Node.js hosting environments.

```bash
git clone https://github.com/pasquawisdom2007-beep/SUKUNA_MD.git
cd SUKUNA_MD
npm install --omit=dev
npm start
```

For pairing and panel-specific deployment instructions, continue to the [How pairing works](#how-pairing-works) section below.

## How pairing works

1. Deploy the repository on Pterodactyl, a VPS, or another Node.js-capable host.
2. Start the bot with the command shown in the deployment section below.
3. Follow the console prompt:

```text
[PAIR] Enter WhatsApp number with country code:
```

4. Enter the WhatsApp number with its country code, without spaces or symbols. For example:

```text
2349127857212
```

5. The bot generates an eight-character pairing code in the following format:

```text
XXXX-XXXX
```

6. On WhatsApp, open **Linked Devices**, choose **Link with Phone Number**, and enter the displayed code.
7. The session is saved under the configured sessions directory and restored automatically after a restart.

## Pair additional numbers

To pair another account, type `y` when the panel asks whether another number should be paired, or restart the process and provide a new number. Existing sessions remain available and are restored automatically.

## Pterodactyl deployment

This is the deployment flow demonstrated in the walkthrough video. It uses the GitHub ZIP upload method and keeps the extracted project files in the server root.

### 1. Download the repository

Open the main repository:

[https://github.com/pasquawisdom2007-beep/SUKUNA_MD](https://github.com/pasquawisdom2007-beep/SUKUNA_MD)

Choose **Code → Download ZIP** and save the downloaded file as `SUKUNA_MD-main.zip`. The repository may be starred first, but starring is not required for the bot to run.

### 2. Open the Pterodactyl server

Log in to your Pterodactyl panel, open the server where SUKUNA MD will run, and select the **Files** tab.

### 3. Upload and extract the ZIP

Click **Upload**, select `SUKUNA_MD-main.zip`, and wait for the upload to finish. Open the file menu represented by the three dots, choose **Unarchive**, and wait for the `SUKUNA_MD-main` folder to appear.

Open `SUKUNA_MD-main`, select all files and folders inside it, choose **Move**, enter `../` in the **File Name** field, and confirm **Move**. This places `index.js`, `config.js`, `package.json`, `commands/`, `lib/`, `utils/`, and the other project files directly in the server root. Do not leave the application nested inside `SUKUNA_MD-main`.

### 4. Configure the pairing numbers

From the server root, open `config.js`, locate the owner and pairing settings, and replace both values with the same WhatsApp number:

```js
ownerNumber: '2347085635373',
pairNumber:  '2347085635373',
```

Use your own number. Enter it with the country code, without a leading `+`, spaces, brackets, or dashes. SUKUNA MD uses WhatsApp’s normal random `XXXX-XXXX` pairing code; no custom pairing code is required.

Click **Save Content** after editing the file.

### 5. Start the server

Open the **Console** tab and click **Start**. On the first start, wait while the panel installs the dependencies and launches the application. The relevant commands are:

```bash
npm install --omit=dev --no-audit --no-fund
node index.js
```

`npm start` is also supported because the repository defines it as an alias for `node index.js`:

```bash
npm start
```

Keep the console open until the bot displays its startup information and pairing-code prompt. Do not repeatedly click **Start** while installation is still in progress. If the panel changes to **Type a command** immediately after `[SUKUNA] First run: installing dependencies...`, the dependency step has returned to the panel shell; it is not the WhatsApp bot process. Run `npm start` once in that command field. On later restarts, configure the panel startup command as `npm start` so the bot launches automatically after installation.

### First-run troubleshooting

| Panel state | Correct action |
|---|---|
| `First run: installing dependencies...` with active output | Wait for `npm install` to finish; do not restart repeatedly. |
| `Type a command` appears after installation | Enter `npm start` and press Enter. |
| `npm install` reports `ENOSPC` | Remove the failed `node_modules` directory/cache if present, then run `npm install --omit=dev --no-audit --no-fund`; the repository skips Puppeteer’s optional Chromium download to protect small panel disks. |
| Bot starts but pairing does not appear | Set `PAIR_NUMBER` and `OWNER_NUMBER` in the panel environment, or use an interactive console for the pairing prompt. |

The repository now declares the same production-only install command in `render.yaml`, while the root `Procfile` and `npm start` script provide the launch command for panels that support Procfile detection.

### 6. Link WhatsApp

When the console displays the pairing code, open WhatsApp on the phone whose number was entered in `config.js` and follow this path:

**Linked Devices → Link a Device → Link with phone number instead**

Enter the pairing code shown in the Pterodactyl console and wait for the login process to complete.

### 7. Verify the deployment

After the account is linked, SUKUNA MD sends a Getting Started message to the linked account. In the WhatsApp chat, test the deployment with:

```text
.ping
.menu
```

The first command checks that the bot is responding, and the second displays the available command menu. The configured prefix can be changed later; the examples use the repository default `.`.

### Important Pterodactyl checks

| Check | Expected result |
|---|---|
| Project location | `index.js` and `package.json` are in the server root |
| Configuration | `ownerNumber` and `pairNumber` contain the same number without `+` or spaces |
| First start | Dependencies finish installing before the bot is restarted |
| Pairing | The code is entered through WhatsApp’s **Link with phone number instead** flow |
| Persistence | The `sessions/` directory is retained between restarts |

## VPS deployment

```bash
git clone https://github.com/pasquawisdom2007-beep/SUKUNA_MD.git
cd SUKUNA_MD
npm install --omit=dev
node index.js
```

For a headless start:

```bash
PAIR_NUMBER=2349127857212 node index.js
```

A process manager such as `pm2`, `systemd`, or `screen` can be used to keep the bot running after the terminal closes.

## Repository structure

```text
index.js                    Entry point
config.js                   Runtime configuration
lib/
  sessionManager.js         WhatsApp session and connection manager
  gameLobby.js              Game system
commands/                   Modular command collection
utils/                      Shared utilities and protection engines
assets/
  branding/                 README and project branding media
data/                       Runtime data and persisted settings
sessions/                   Saved WhatsApp sessions
```

## Branding assets

The README branding files are kept in [`assets/branding`](./assets/branding):

| File | Purpose |
|---|---|
| [`sukuna-red-glow-line.svg`](./assets/branding/sukuna-red-glow-line.svg) | Glowing crimson divider placed above and below the hero image |
| [`sukuna-life.jpg`](./assets/branding/sukuna-life.jpg) | Sukuna Life artwork used as the README hero image |
| [`sukuna-md-title.svg`](./assets/branding/sukuna-md-title.svg) | Legacy branding asset retained for compatibility |
| [`sukuna-md-visual.png`](./assets/branding/sukuna-md-visual.png) | Legacy red-eye visual retained for compatibility |

## Credits

```yaml
Creator: PASQUA
Bot Name: SUKUNA MD
Repository: pasquawisdom2007-beep/SUKUNA_MD
Library: @pasqua-dev/baileys
```

## License

```text
MIT License
```

<p align="center">
  <strong>SUKUNA MD</strong><br>
  <sub>by PASQUA · The King of Curses</sub>
</p>

## Image upscaling

The `.upscale` command supports three methods in this order: **Upscayl Real-ESRGAN**, the optional Replicate AI provider, and a Sharp-based local fallback. Reply to an image with `.upscale`, `.upscale 2`, or `.upscale 4`. Use `.upscale local` to avoid network providers, or `.upscale ai` to force Replicate.

For the highest-quality local results, install and build the [Upscayl NCNN backend](https://github.com/upscayl/upscayl-ncnn), download the matching Real-ESRGAN model files, and configure these environment variables in the hosting panel:

```env
UPSCAYL_BIN=/opt/upscayl/upscayl-bin
UPSCAYL_MODELS_DIR=/opt/upscayl/models
UPSCAYL_MODEL=realesrgan-x4plus
UPSCAYL_GPU_ID=0
UPSCAYL_TIMEOUT_MS=180000
```

The bot writes each request to a temporary directory, invokes the backend with explicit input and output paths, validates the generated PNG, and removes temporary files even when processing fails. If Upscayl is unavailable, the command continues to the configured AI provider and finally to the Sharp fallback. Keep `REPLICATE_API_TOKEN` only in the hosting panel; never commit provider keys to JavaScript files.

## Deployment targets

SUKUNA MD starts with `npm start`, which runs `node index.js`. The repository includes a root `Procfile` and a lightweight `/health` listener for platforms that require an HTTP process.

### Render

Create a **Web Service** from this repository. Use `npm install --omit=dev --no-audit --no-fund` as the build command and `npm start` as the start command. Add `PAIR_NUMBER`, `OWNER_NUMBER`, and either `SESSION_ID` or the normal pairing settings in Render Environment. Session recovery checks Server 1 (`https://pair-site-wmte.onrender.com`) first and Server 2 (`https://pair-site-91ob.onrender.com`) second. Optional `PAIR_SITE_URL`, `PAIR_SITE_FALLBACK_URL`, or comma-separated `PAIR_SITE_URLS` values can add compatible sites. Render’s environment settings should be used for private values rather than committing them to the repository.

### Heroku

Create an app, connect this repository, and deploy the `main` branch. The root `Procfile` starts the bot with `web: npm start`, while the built-in health listener binds to Heroku’s `$PORT`. Add `PAIR_NUMBER`, `OWNER_NUMBER`, and `SESSION_ID` in the app’s Config Vars when using non-interactive deployment. If no `SESSION_ID` is supplied, the bot can use its normal pairing flow when an interactive console is available.

A Heroku deployment can also be started from the repository’s `app.json`. The repository must be accessible to the Heroku account performing the deployment.

### Spaceify

Open [Spaceify Client](https://client.spaceify.eu), create a Node.js deployment from the repository, set the startup command to `npm start`, and add the same private bot settings as environment variables. Keep the project files in the deployment root so `index.js`, `package.json`, `commands/`, `lib/`, and `utils/` are available at startup.

### Short session IDs

The pair site stores the complete auth bundle in Upstash and sends a short `Pasqua~...` value. This handoff token is consumed once, so never deploy the same token in two bot deployments: WhatsApp will treat the second connection as a replacement and return error 440. `SUKUNA_MD` checks the primary pair site first, then the backup pair site if the primary is unavailable or does not contain the token, restores all auth files, and then starts the WhatsApp session. Keep the bot's `sessions/` directory persistent across restarts; normal restarts reconnect from those saved files and do not need the token again. The Redis URL and token belong only in the pair-site host’s private environment; they must not be copied into downloaded bot scripts or committed to GitHub.


## Pasqua AI voice replies

Pasqua and Hinatu can reply as WhatsApp voice notes using Cartesia Sonic. Configure these variables in the hosting provider’s environment panel (never commit the API key):

```env
CARTESIA_API_KEY=sk_car_...
CARTESIA_VOICE_ID=ef191366-f52f-447a-a398-ed8c0f2943a1
CARTESIA_MODEL=sonic-3.6
CARTESIA_LANGUAGE=en
```

Enable voice replies per chat:

- `.pasqua on g` — owner-only global mode for every group
- `.pasqua off g` — disable global mode
- `.pasqua voice on` / `.pasqua voice off` — Pasqua AI
- `.chatbotdm voice on` / `.chatbotdm voice off` — private Hinatu chatbot
- `.chatbot voice on` / `.chatbot voice off` — group Hinatu chatbot

Cartesia’s `[laughter]` nonverbalism is used when the AI is genuinely amused, producing an actual laugh or chuckle in the voice instead of speaking “lol”. Text-only replies hide the internal marker.

When global mode is active, `.pasqua voice on` in a group enables voice for all globally enabled groups; `.pasqua voice off` switches those global replies back to text. Use `.pasqua voice on g` or `.pasqua voice off g` when you want to change global voice explicitly.

If the host does not provide environment variables, open `config.js` and replace `PASTE_CARTESIA_API_KEY_HERE` in `apiKeys.cartesia` with the key before starting the bot. Keep that edited file private and do not push it to a public fork.


## Sukuna Agent dashboard

The bot now serves the responsive Sukuna Agent dashboard from the existing HTTP server at `/agent/`. It provides a Meta-style assistant surface with task cards, activity signals, navigation, and a local Ask Sukuna composer without changing WhatsApp session behavior.

After deployment, open:

```text
https://your-deployment-host.example/agent/
```

For local testing, use `http://localhost:3000/agent/` (or the configured `PORT`).
