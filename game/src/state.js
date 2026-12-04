// The foundry itself: the rules, the state and nothing else. The renderer draws
// this state and the main loop feeds it input; no DOM or canvas lives here, so
// the screenshot autopilot can drive the same rules headlessly.
// Events are a bitmask the main loop turns into sound and announcements.
import {
  EMBER_CHANCE, FALL_SECONDS, LIVES, MIN_WORD, ROUND_SECONDS, SCORE_PER_LETTER_SQUARED,
  TRAY_SLOTS, DROP_END, DROP_START,
} from './config.js';
import { isWord } from './words.js';

export const EVENT_FORGED = 1;
export const EVENT_INVALID = 2;
export const EVENT_SPILL = 4;
export const EVENT_OVER = 8;
export const EVENT_TICK = 16;

let nextTileId = 1;

function dropInterval(elapsed) {
  const p = Math.min(1, elapsed / ROUND_SECONDS);
  return DROP_START + (DROP_END - DROP_START) * p;
}

export function createFoundry(random) {
  const state = {
    score: 0,
    lives: LIVES,
    timeLeft: ROUND_SECONDS,
    elapsed: 0,
    chain: 0,
    chainLetter: null,
    nextForced: null,
    tray: [],
    falling: null,
    current: [],
    forged: [],
    feedback: { text: '', kind: 'info', until: 0 },
    dropTimer: 1.2,
    shake: 0,
    melts: [],
    stats: { words: 0, bestWord: '', bestPoints: 0, longestChain: 0 },
    over: false,
    overReason: '',
    attract: false,
  };

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.timeLeft = ROUND_SECONDS;
    state.elapsed = 0;
    state.chain = 0;
    state.chainLetter = null;
    state.nextForced = null;
    // The crucible starts with three letters, so the player can forge at once
    // instead of waiting for the first drops.
    state.tray = [];
    for (let i = 0; i < 3; i += 1) {
      state.tray.push({ letter: random.letter(), ember: random.chance(EMBER_CHANCE), id: nextTileId });
      nextTileId += 1;
    }
    state.falling = null;
    state.current = [];
    state.forged = [];
    state.feedback = { text: '', kind: 'info', until: 0 };
    state.dropTimer = 1.2;
    state.shake = 0;
    state.melts = [];
    state.stats = { words: 0, bestWord: '', bestPoints: 0, longestChain: 0 };
    state.over = false;
    state.overReason = '';
    state.attract = false;
  }

  function say(text, kind) {
    state.feedback = { text, kind, until: state.elapsed + 2.4 };
  }

  /** The word the player is building, as a string. */
  function currentWord() {
    return state.current.map((i) => state.tray[i].letter).join('');
  }

  function endGame(reason) {
    state.over = true;
    state.overReason = reason;
    state.current = [];
    state.falling = null;
  }

  function spill() {
    if (state.attract) {
      state.tray = [];
      state.current = [];
      return EVENT_SPILL;
    }
    state.lives -= 1;
    state.tray = [];
    state.current = [];
    state.chain = 0;
    state.chainLetter = null;
    state.shake = 0.45;
    say('SPILL! The crucible overflowed — a life lost.', 'bad');
    if (state.lives <= 0) {
      endGame('spill');
      return EVENT_SPILL | EVENT_OVER;
    }
    return EVENT_SPILL;
  }

  function landFalling() {
    const tile = state.falling;
    state.falling = null;
    if (state.tray.length >= TRAY_SLOTS) return spill();
    state.tray.push(tile);
    return 0;
  }

  function submitWord() {
    const word = currentWord();
    if (word.length < MIN_WORD) {
      say(`Too short — forge ${MIN_WORD} letters or more.`, 'bad');
      return EVENT_INVALID;
    }
    if (!isWord(word)) {
      state.chain = 0;
      state.current = [];
      say(`"${word.toUpperCase()}" is not in the lexicon — chain broken.`, 'bad');
      return EVENT_INVALID;
    }
    const used = [...state.current];
    const chained = state.chainLetter !== null && word[0] === state.chainLetter;
    state.chain = chained ? state.chain + 1 : 0;
    const mult = state.chain > 0 ? state.chain + 1 : 1;
    const emberUsed = used.some((i) => state.tray[i].ember);
    const base = word.length * word.length * SCORE_PER_LETTER_SQUARED;
    const points = base * mult * (emberUsed ? 2 : 1);
    state.score += points;
    state.chainLetter = word[word.length - 1];
    // The foundry feeds the chain: the next letter to drop is the very letter
    // the chain needs, so a chain is always within reach.
    state.nextForced = state.chainLetter;
    state.stats.words += 1;
    if (points > state.stats.bestPoints) {
      state.stats.bestPoints = points;
      state.stats.bestWord = word;
    }
    if (state.chain > state.stats.longestChain) state.stats.longestChain = state.chain;
    state.forged.unshift({ word, points, chained, ember: emberUsed });
    if (state.forged.length > 6) state.forged.length = 6;
    for (const i of used) {
      state.melts.push({ letter: state.tray[i].letter, slot: i, t: 0.55, ember: state.tray[i].ember });
    }
    for (let i = used.length - 1; i >= 0; i -= 1) state.tray.splice(used[i], 1);
    state.current = [];
    const bits = [];
    if (chained) bits.push(`CHAIN x${mult}`);
    if (emberUsed) bits.push('EMBER x2');
    say(`+${points}  ${word.toUpperCase()}${bits.length > 0 ? '  —  ' + bits.join('  ') : ''}`, 'good');
    return EVENT_FORGED;
  }

  /**
   * Advance the foundry by `dt` seconds. `action` is the player's input this
   * step: { selectIndexes, selectLetter, backspace, clear, submit }.
   * Returns an event bitmask.
   */
  function step(dt, action) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    if (!state.attract) {
      const before = Math.ceil(state.timeLeft);
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endGame('time');
        return EVENT_OVER;
      }
      if (state.timeLeft <= 5.5 && Math.ceil(state.timeLeft) < before) events |= EVENT_TICK;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    for (const melt of state.melts) melt.t -= dt;
    state.melts = state.melts.filter((melt) => melt.t > 0);

    if (action) {
      if (action.selectIndexes) {
        for (const i of action.selectIndexes) {
          if (i >= 0 && i < state.tray.length && !state.current.includes(i)) state.current.push(i);
        }
      }
      if (action.selectLetter) {
        const letter = action.selectLetter;
        for (let i = 0; i < state.tray.length; i += 1) {
          if (!state.current.includes(i) && state.tray[i].letter === letter) {
            state.current.push(i);
            break;
          }
        }
      }
      if (action.toggleIndex !== undefined) {
        const i = action.toggleIndex;
        if (i >= 0 && i < state.tray.length) {
          const at = state.current.indexOf(i);
          if (at === -1) state.current.push(i);
          else state.current.splice(at, 1);
        }
      }
      if (action.backspace && state.current.length > 0) state.current.pop();
      if (action.clear) state.current = [];
      if (action.submit) events |= submitWord();
    }

    // Falling letters: one in flight at a time, landing in the first free slot.
    if (state.falling) {
      state.falling.progress += dt / FALL_SECONDS;
      if (state.falling.progress >= 1) events |= landFalling();
    } else {
      state.dropTimer -= dt;
      if (state.dropTimer <= 0) {
        state.falling = {
          letter: state.nextForced ?? random.letter(),
          ember: random.chance(EMBER_CHANCE),
          id: nextTileId,
          progress: 0,
        };
        state.nextForced = null;
        nextTileId += 1;
        state.dropTimer = dropInterval(state.elapsed);
      }
    }
    return events;
  }

  return { state, reset, step, currentWord, submitWord };
}
