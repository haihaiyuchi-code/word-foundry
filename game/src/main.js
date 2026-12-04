// Boot and the one loop: input is read every frame, the foundry advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title
// (with the how-to-play panel), play, paused and round over.
//
// ?seed=N fixes the falling letters. ?shot=cover|play|combo|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, ROUND_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createFoundry, EVENT_FORGED, EVENT_INVALID, EVENT_OVER, EVENT_SPILL, EVENT_TICK } from './state.js';
import { ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const foundry = createFoundry(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// A handle for automated checks: the live state and screen, read-only.
window.__wordFoundry = {
  get state() {
    return foundry.state;
  },
  get screen() {
    return screen;
  },
};

let screen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, foundry);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(foundry.state, screen, scene.best, true);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each forged word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    foundry.reset();
    foundry.state.attract = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${ROUND_SECONDS} seconds, ${LIVES} lives. Forge words from the falling letters.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.over();
    if (foundry.state.score > best) {
      best = foundry.state.score;
      saveBest(best);
    }
    announce(`Round over. Score ${foundry.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_FORGED) {
      sound.forge(foundry.state.chain);
      announce(foundry.state.feedback.text);
    }
    if (events & EVENT_INVALID) {
      sound.invalid();
      announce(foundry.state.feedback.text);
    }
    if (events & EVENT_SPILL) sound.spill();
    if (events & EVENT_TICK) sound.tick();
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    const letters = input.takeLetters();
    const clicks = input.takeClicks();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    sound.unlock();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen === SCREEN_PLAY) {
        handleEvents(foundry.step(0, { submit: true }));
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        return;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Clicks toggle tray tiles; typed letters pick matching ones.
    let picked = false;
    for (const click of clicks) {
      const index = renderer.tileAt(click.x, click.y);
      if (index !== -1) {
        foundry.step(0, { toggleIndex: index });
        picked = true;
      }
    }
    for (const letter of letters) {
      const before = foundry.state.current.length;
      foundry.step(0, { selectLetter: letter });
      if (foundry.state.current.length > before) picked = true;
    }
    if (picked) sound.pick();
    if (actions & ACTION_BACKSPACE) foundry.step(0, { backspace: true });
    if (actions & ACTION_CLEAR) foundry.step(0, { clear: true });
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      foundry.state.attract = true;
      foundry.step(STEP, null);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    handleEvents(foundry.step(STEP, null));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(foundry.state, screen, best, Math.floor(now / 700) % 2 === 0);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The title screen's demo tray starts with letters already falling.
  foundry.state.attract = true;
  announce('Word Foundry. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
