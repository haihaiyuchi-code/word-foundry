// The screenshot scenes behind ?shot=cover|play|combo|end. Each one plays the
// real rules forward from a fresh foundry for a fixed time, steered by a simple
// autopilot (forge the best word the tray can spell, preferring one that keeps
// the chain alive), so every frame is what a real game looks like and the same
// seed always gives the same frame. The end scene forges for a while, then
// stops playing and lets the tray spill until the lives run out.
import { STEP } from './config.js';
import { EVENT_OVER } from './state.js';
import { findBestWord } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Pick the best word the tray can spell and select its tiles; submit it next step. */
let lastTrayKey = '';
let lastPick = null;
function autopilot(foundry) {
  const { state } = foundry;
  if (state.current.length > 0) return { submit: true };
  const letters = state.tray.map((tile) => tile.letter);
  const key = letters.join('') + '|' + (state.chainLetter ?? '');
  if (key !== lastTrayKey) {
    lastTrayKey = key;
    lastPick = findBestWord(letters, state.chainLetter);
  }
  if (!lastPick) return null;
  return { selectIndexes: lastPick.indexes };
}

/** Let melt animations finish and the tray settle, without forging. */
function settle(foundry, seconds) {
  for (let i = 0; i < seconds / SAMPLE; i += 1) {
    if (foundry.state.over) break;
    foundry.step(SAMPLE, null);
  }
}

/**
 * Let letters rain in until the tray can spell a word, then select that
 * word's tiles (without forging it), so the shot shows the player mid-word.
 */
function selectNextWord(foundry) {
  for (let waited = 0; waited < 12; waited += 1) {
    const pick = autopilot(foundry);
    if (pick && pick.selectIndexes) {
      foundry.step(SAMPLE, pick);
      return true;
    }
    settle(foundry, 1);
  }
  return false;
}

/** Keep the last forged word's toast on screen for the photo. */
function holdFeedback(foundry) {
  const { state } = foundry;
  const last = state.forged[0];
  if (last) {
    const bits = [];
    if (last.chained) bits.push(`CHAIN x${state.chain + 1}`);
    if (last.ember) bits.push('EMBER x2');
    state.feedback = {
      text: `+${last.points}  ${last.word.toUpperCase()}${bits.length > 0 ? '  —  ' + bits.join('  ') : ''}`,
      kind: 'good',
      until: state.elapsed + 30,
    };
  }
}

/**
 * Set `foundry` to the named scene (cover, play, combo or end; any other name
 * is cover) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, foundry) {
  foundry.reset();
  const { state } = foundry;
  if (name !== 'play' && name !== 'combo' && name !== 'end') {
    // Cover: the title screen with its how-to-play panel, letters already
    // raining into the demo tray.
    state.attract = true;
    for (let i = 0; i < 12 / SAMPLE; i += 1) foundry.step(SAMPLE, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A real round first: forge words for a while, then stop playing and let
    // the tray spill until the lives run out — a settlement with a score.
    for (let i = 0; i < 30 / SAMPLE; i += 1) {
      if (state.over) break;
      foundry.step(SAMPLE, autopilot(foundry));
    }
    for (let i = 0; i < 400 / SAMPLE; i += 1) {
      if (foundry.step(SAMPLE, null) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: state.score };
  }
  if (name === 'combo') {
    // Play until the chain is hot (x4) or two minutes pass, whichever first.
    for (let i = 0; i < 120 / SAMPLE; i += 1) {
      if (state.over) break;
      if (state.chain >= 3 && state.score > 200) break;
      foundry.step(SAMPLE, autopilot(foundry));
    }
    // Let fresh letters rain in, then leave the next chain word half-built.
    selectNextWord(foundry);
    settle(foundry, 0.8);
    holdFeedback(foundry);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  for (let i = 0; i < 38 / SAMPLE; i += 1) {
    if (state.over) break;
    foundry.step(SAMPLE, autopilot(foundry));
  }
  // Let fresh letters rain in, then leave a word half-built on screen: select
  // the next best word's tiles (without forging it) so the shot shows the
  // player mid-word, not an empty tray. Then hold the last forge's toast.
  selectNextWord(foundry);
  settle(foundry, 0.8);
  holdFeedback(foundry);
  return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
