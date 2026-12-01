# Pasqua AI Upgrade Report

## Scope

Pasqua AI was upgraded in the complete `pasquawisdom2007-beep/SUKUNA_MD` checkout without replacing its existing personality, provider chain, media analysis, memory module, voice behavior, or normal command parser. The implementation is in the repository checkout at `/home/ubuntu/SUKUNA_MD_repo`.

No Baileys dependency was changed.

## What changed

### Structured natural-language command planner

A new `utils/pasquaCommandRouter.js` module adds a structured intent layer. It asks the existing `smartAI` provider abstraction to classify a message as one of:

- an executable command;
- ordinary conversation;
- troubleshooting; or
- an ambiguous request requiring clarification.

The planner receives command metadata generated from `commandLoader.getAll()`, including the command name, aliases, category, description, usage, and declared owner/admin/group requirements. It accepts semantic output across languages, slang, abbreviations, and mixed-language messages through the existing AI provider rather than using a translation table or keyword-only matcher.

The planner validates every model-selected command against `commandLoader.getCommand()`. An unknown or invented command is rejected and becomes a clarification response. Model confidence below the safety threshold also becomes a clarification response.

The planner’s internal classification call does not write a duplicate turn into Pasqua’s visible conversation memory. The existing Pasqua reply path remains responsible for user-facing conversational memory.

### Safe execution through existing handlers

The Pasqua branch in `lib/sessionManager.js` now sends approved plans through the real command object’s `execute()` method. It does not recreate command functionality or execute arbitrary code.

Before execution, it re-applies the relevant dispatch guards:

- self/private mode and authorized user checks;
- group-only checks;
- owner/developer checks;
- explicit admin-only checks; and
- the existing owner, moderator, sudo, and group-admin identity context.

The command receives the same core context fields as normal prefixed dispatch, including `sock`, `msg`, `from`, `sender`, `args`, `database`, `reply`, `isOwner`, `isMod`, `isAdmin`, language, and translator helpers.

### Confirmation handling

Sensitive or destructive commands are classified using explicit command metadata plus a conservative name/category safety list. Examples include updates, restarts, mass actions, bans, kicks, destructive file/chat actions, broadcasts, developer tools, and similar operations.

Pasqua now asks for a short explicit confirmation before executing those actions. Confirmation is bound to the bot session, chat, and sender, expires after 90 seconds, and supports affirmative and negative responses in several common languages. A negative response cancels without invoking the handler.

### Personality and general AI preservation

The existing `commands/ai/pasqua.js` personality prompt and response formatting remain intact. If the planner classifies a message as conversation or troubleshooting rather than a command, the existing Pasqua AI flow answers it normally. Media analysis continues to use the existing multimodal path.

## Files changed

- `utils/pasquaCommandRouter.js` — new registry-backed planner, catalog generation, validation, safety classification, and confirmation state.
- `lib/sessionManager.js` — replaces the former direct natural-language route execution with planner validation and guarded existing-handler execution.
- `test/pasquaCommandRouter.test.js` — focused tests for catalog synchronization, multilingual semantic planning, unknown-command rejection, ambiguity handling, and confirmations.
- `PASQUA_AI_UPGRADE_REPORT.md` — this report.

## Tests performed

Passed:

- JavaScript syntax check for `utils/pasquaCommandRouter.js`.
- JavaScript syntax check for `lib/sessionManager.js`.
- JavaScript syntax check for `commands/ai/pasqua.js`.
- `git diff --check`.
- Six focused planner tests:
  - live command catalog generation;
  - French semantic update request;
  - rejection of an invented command;
  - low-confidence clarification;
  - confirmation creation/consumption and key isolation;
  - negative confirmation cancellation.

The source audit also enumerated 905 command modules across 27 command categories. The planner uses the runtime loader rather than a hard-coded list, so installed plugins and future registry changes are reflected when planning occurs.

The existing `test/pasqua.test.js` was attempted but could not load in the fresh clone because dependencies have not been installed; Node reported `Cannot find module 'axios'` from `utils/smartAI.js`. No dependency installation was performed, and no package or Baileys version was changed merely to make the test environment pass.

## Remaining limitations

The planner depends on the configured `smartAI` provider chain for semantic intent recognition. If every provider is unavailable, the request falls back to the existing conversational failure behavior rather than guessing or executing a command.

Some commands have sparse or inconsistent metadata in the existing source tree. The live catalog preserves the available metadata and the handler remains the final authority for command-specific validation and permissions.

A full end-to-end WhatsApp acceptance test still requires a running bot session, installed dependencies, a test group, and representative owner/admin/member accounts. This sandbox did not have a live WhatsApp session available, so no real group mutation, update, restart, kick, or media command was executed.

No commit or push was created. The working checkout is ready for review and for a later explicitly authorized commit/push.
