# Hawks Manager ⚽🦅

A football manager game for Year 5–6. You are the new manager of the **Hillcrest Hawks**, a high school team that plays on the school field (running track, bleachers, scoreboard and all). The players do **exactly** what you tell them, so your instructions have to be clear.

Open `index.html` in a browser (or serve the folder) to play. No install or build step is needed.

## What it teaches

Instructions are built from coloured word cards, one grammar idea at a time. Training is five quick drills of two rounds each, so players reach match day fast:

| Drill | Focus | Example |
|---|---|---|
| 1. Bossy Verbs | imperative verbs | Zara, **shoot**! |
| 2. Call Their Name | who the instruction is for (and who has the ball, who is closest) | **Sam**, tackle! |
| 3. Where To? | adverbials of place and direction | Mia, pass **to Zara**! |
| 4. How? Adverbs | adverbs change how a verb is done | Leo, dribble forward **carefully**! |
| 5. First... Then... | sequencing two steps in the right order | **First**, Mia, pass to Zara. **Then**, Zara, shoot! |

After training comes **match day**: choose a tactic (attack, balanced, defend), then handle eight "big moments" with no second tries. There's a half-time team talk quiz on clear instructions, and the season has four matches against harder opponents.

## How it guides the player

- Coach Riley narrates every step, and the caption is always on screen.
- Dotted arrows on the pitch preview what your instruction will do before you shout it.
- A glowing card and a pointing hand appear if a player is stuck, after a second wrong try, or when they tap 💡 Help.
- Every mistake is played out literally (a player with no ball shrugs, a slow pass gets cut out), and the coach explains why it went wrong.

## The game loop

Stars (1–3 per drill), coins, fans who fill the bleachers, a 🔥 streak for first-try answers, player levels (better shooters beat the keeper more often), and a Club Shop with kits, a golden ball, a mascot, a banner and floodlights. Progress saves in the browser.

## Narration

Lines live in `js/narration.js`. Audio is pre-recorded with **HeyGen Voice 1 Turbo (free)** through OpenRouter (`heygen/heygen-voice-1-turbo:free`, voice `felicity`), so the published game never holds an API key. If a clip is missing, the device's own voice reads the line instead.

```
set OPENROUTER_API_KEY=...        (PowerShell: $env:OPENROUTER_API_KEY="...")
python tools/record_narration.py            # record missing clips
python tools/record_narration.py --force    # re-record everything
```

It needs `ffmpeg` on PATH. It writes `audio/<id>.mp3` and `audio/manifest.js`. Never commit your key.
