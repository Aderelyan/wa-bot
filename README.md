# WhatsApp Chat Companion (Two Targets, LLM)

This project runs a WhatsApp bot that chats with exactly two target people using a free, unofficial WhatsApp Web library (Baileys) and an AI model (Gemini free tier).

## Setup (Linux)

1. Install Node.js LTS (18+ recommended).
2. Create env file:
   - Copy `.env.example` to `.env` and fill numbers in international format without `+` or spaces.
3. Install dependencies:
   - `npm install`
4. Run the bot:
   - `npm start`
5. Scan the QR code in the terminal with WhatsApp on the device that will host the bot.

## Behavior Summary

- Exactly two targets; they are fully isolated from each other.
- Only the owner and the two target numbers are processed; all other messages ignored.
- Bot is global ON/OFF; if OFF, no replies to any target.
- Owner can send `on` / `off` at any time.
- Owner messages pause bot replies for 60 seconds (global).
- All replies are delayed 5–30 seconds.
- Bot may initiate per target at most once every 2–3 hours, with different initiation timing and no identical initiation text across targets.
- No disk logging. Short-term memory only in memory (last 10 messages per target).

## LLM Prompt & Transparency

The bot uses a system prompt that enforces:
- Disclosure: “Aku adalah bot obrolan, bukan manusia, dan tugasku menemani ngobrol.” at the start of each target’s first conversation.
- Casual Indonesian, relaxed tone, no pretending to be human.
- Avoid emotional dependency and avoid medical/legal/life-changing advice.
- Creator questions: say it doesn’t really know, maybe busy, no personal details.

## Per-Target Isolation

Each target has independent:
- Memory (last 10 messages only for that target)
- Initiation schedule
- Last-initiated tracking

## Notes

- This uses an unofficial WhatsApp Web connection. There is always some ban risk, which this bot minimizes by low frequency and human-like timing.
- The AI only generates text; all timing, state, and safety controls are handled by the controller logic.
