[![make.fun bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/haihaiyuchi-code/word-foundry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/haihaiyuchi-code/word-foundry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Foundry — forge words from falling letters

Letters rain into a 7-slot crucible. Click tiles or type letters to build a
word, then press ENTER to forge it. Words need 3+ letters and must be in the
lexicon. Score is word length squared times 5 — and the twist is the
**Chain Forge**: start a word with the last letter of your last word and the
multiplier climbs ×2, ×3, ×4… After each forge, the next letter dropped is
the one your chain needs, so the chain is always within reach. Golden ember
letters glow gold — a word using one scores DOUBLE. A full tray SPILLS and
costs a life; 3 spills, or 90 seconds, ends the round.

## How to play

Open `game/index.html` in a desktop browser — the game is plain static
files and plays fully offline, no network requests, no build step.

| Action | Controls |
| --- | --- |
| Build a word | Click tiles or type letters |
| Forge the word | ENTER |
| Undo a letter | BACKSPACE |
| Clear the word | ESC |
| Pause | P |
| Mute | M |
| Start / play again | SPACE or ENTER, or click |

## The game

- **A crucible, not a grid** — letters fall from the sky into the tray; every
  third drop is guaranteed a vowel, and the rain falls faster as the round
  goes on.
- **Chain Forge** — chaining words multiplies the score, and the game feeds
  you the exact letter your chain needs next, so a good chain never dies
  for lack of a letter.
- **Ember letters** — about one drop in six glows gold; forge a word with
  one and the whole word scores double.
- **Spills cost lives** — a full tray spills when another letter lands; three
  spills end the round, so forge fast or lose letters.
- **Readable feedback** — every forged word lands in the forged-words list
  with its points, the chain panel shows the multiplier and the letter the
  next word must start with, and the word-points table is always on screen.
- **A real round** — 90 seconds on the clock, a results screen with final
  score, words forged, best word, longest chain and best score, and instant
  replay with ENTER.
- **Sound, synthesized** — pick, forge, invalid-word, spill, countdown and
  results sounds are all WebAudio synthesis; no audio files.

## Files

- `main.ts` — the Node 22 entry point: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/` — the playable game: `index.html` plus ES modules under
  `game/src/` (`config`, `random`, `words`, `state`, `input`, `render`,
  `sound`, `shots`, `main`).
- `screenshots/` — four real renders of the game's own code: the title
  screen with the How to Play panel, a round in progress, the round-over
  results screen, and a Chain Forge ×4 highlight.
- `serve.ts` — a tiny static server for local play-testing (`node serve.ts`,
  then open http://localhost:8080).
- `shots.json` — the deterministic screenshot scenes (`?shot=cover|play|end|combo`).

## License

MIT — see `LICENSE`.
