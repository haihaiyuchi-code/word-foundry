// Drawing only: the foundry's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Flat shapes and
// canvas text, warm forge colours on a dark ground, letters big enough to read
// when a screenshot is shrunk to a thumbnail.
import { FIELD, FONT, FONT_UI, MIN_WORD, PALETTE, ROUND_SECONDS, TRAY_SLOTS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TRAY_Y = 520;
const TILE = 84;
const TILE_GAP = 10;
const TRAY_W = TRAY_SLOTS * TILE + (TRAY_SLOTS - 1) * TILE_GAP;
const TRAY_X = (FIELD.width - TRAY_W) / 2;
const WORD_TILE = 64;
const WORD_GAP = 8;

function slotX(index) {
  return TRAY_X + index * (TILE + TILE_GAP);
}
function slotCenterX(index) {
  return slotX(index) + TILE / 2;
}

/** Wrap `text` to lines that fit `maxWidth` in the current font. */
function wrapLines(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : line + ' ' + word;
    if (context.measureText(next).width <= maxWidth || line === '') line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function font(size, serif) {
    const key = size + (serif ? 's' : 'u');
    if (!fonts.has(key)) fonts.set(key, `${serif ? 'bold ' : ''}${size}px ${serif ? FONT : FONT_UI}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Which tray slot (if any) a canvas point in CSS pixels falls on, or -1. */
  function tileAt(clientX, clientY) {
    const lx = (clientX * (window.devicePixelRatio || 1) - view.x) / view.scale;
    const ly = (clientY * (window.devicePixelRatio || 1) - view.y) / view.scale;
    if (ly < TRAY_Y || ly > TRAY_Y + TILE) return -1;
    for (let i = 0; i < TRAY_SLOTS; i += 1) {
      if (lx >= slotX(i) && lx <= slotX(i) + TILE) return i;
    }
    return -1;
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawBackground(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.bgTop);
    grad.addColorStop(1, PALETTE.bgBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The furnace glow along the bottom, pulsing gently with the round clock.
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.4);
    const glow = context.createRadialGradient(640, 760, 40, 640, 760, 520);
    glow.addColorStop(0, `rgba(255, 122, 26, ${0.28 + 0.1 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTile(x, y, size, letter, ember, selected) {
    context.save();
    if (ember) {
      context.shadowColor = PALETTE.ember;
      context.shadowBlur = 18;
    }
    const grad = context.createLinearGradient(x, y, x, y + size);
    if (ember) {
      grad.addColorStop(0, '#ffe9a8');
      grad.addColorStop(1, '#ffb347');
    } else {
      grad.addColorStop(0, '#f7e8c8');
      grad.addColorStop(1, '#e3c795');
    }
    context.fillStyle = grad;
    roundRect(x, y, size, size, 10);
    context.fill();
    context.shadowBlur = 0;
    context.lineWidth = selected ? 4 : 2;
    context.strokeStyle = selected ? PALETTE.emberDeep : PALETTE.tileEdge;
    context.stroke();
    context.fillStyle = PALETTE.ink;
    context.font = font(Math.round(size * 0.52), true);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(letter.toUpperCase(), x + size / 2, y + size / 2 + 2);
    if (ember) {
      context.fillStyle = '#7a2d00';
      context.font = font(Math.round(size * 0.16), false);
      context.textAlign = 'right';
      context.fillText('x2', x + size - 6, y + size * 0.24);
    }
    context.restore();
  }

  function drawTray(state) {
    // The crucible: a dark trough the tiles sit in.
    context.fillStyle = PALETTE.tray;
    roundRect(TRAY_X - 14, TRAY_Y - 14, TRAY_W + 28, TILE + 28, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 2;
    context.stroke();
    for (let i = 0; i < TRAY_SLOTS; i += 1) {
      const tile = state.tray[i];
      if (tile) {
        const selected = state.current.includes(i);
        drawTile(slotX(i), TRAY_Y + (selected ? -12 : 0), TILE, tile.letter, tile.ember, selected);
      } else {
        context.fillStyle = 'rgba(247, 234, 209, 0.08)';
        roundRect(slotX(i), TRAY_Y, TILE, TILE, 10);
        context.fill();
      }
    }
    // Melting letters rise and fade above their slots.
    for (const melt of state.melts) {
      const alpha = Math.max(0, melt.t / 0.55);
      context.globalAlpha = alpha;
      const x = slotCenterX(Math.min(melt.slot, TRAY_SLOTS - 1));
      const y = TRAY_Y - (0.55 - melt.t) * 160;
      context.fillStyle = melt.ember ? PALETTE.gold : PALETTE.cream;
      context.font = font(40, true);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(melt.letter.toUpperCase(), x, y);
      context.globalAlpha = 1;
    }
    // The falling letter drops from the chute toward the first free slot.
    if (state.falling) {
      const free = state.tray.length;
      const targetX = free < TRAY_SLOTS ? slotCenterX(free) : FIELD.width / 2;
      const p = Math.min(1, state.falling.progress);
      const eased = p * p;
      const x = 640 + (targetX - 640) * eased;
      const y = 96 + (TRAY_Y + TILE / 2 - 96) * eased - TILE / 2;
      drawTile(x - TILE / 2, y, TILE, state.falling.letter, state.falling.ember, false);
    }
  }

  function drawHearts(lives) {
    for (let i = 0; i < 3; i += 1) {
      context.font = font(30, false);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = i < lives ? '#ff6b5e' : 'rgba(247, 234, 209, 0.2)';
      context.fillText('♥', 1064 + i * 34, 40);
    }
  }

  function drawHud(state, best) {
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.fillRect(0, 0, FIELD.width, 72);
    text('WORD FOUNDRY', 24, 46, 26, PALETTE.cream, 'left', true);
    // Time bar, centre.
    const barW = 300;
    const barX = (FIELD.width - barW) / 2;
    context.fillStyle = 'rgba(247, 234, 209, 0.15)';
    roundRect(barX, 22, barW, 18, 9);
    context.fill();
    const frac = Math.max(0, state.timeLeft / ROUND_SECONDS);
    context.fillStyle = frac > 0.25 ? PALETTE.accent : PALETTE.bad;
    if (frac > 0) {
      roundRect(barX, 22, Math.max(18, barW * frac), 18, 9);
      context.fill();
    }
    text(`${Math.ceil(state.timeLeft)}s`, barX + barW / 2, 62, 20, PALETTE.cream, 'center');
    text('SCORE', 884, 30, 15, PALETTE.muted, 'left');
    text(String(state.score), 884, 58, 30, PALETTE.gold, 'left', true);
    text(`BEST ${best}`, 1168, 30, 15, PALETTE.muted, 'right');
    drawHearts(state.lives);
    text('LIVES', 1030, 66, 12, PALETTE.muted, 'left');
  }

  function drawCurrentWord(state) {
    const word = state.current.map((i) => state.tray[i]).filter(Boolean);
    const label = word.length === 0 ? 'Pick letters from the tray…' : 'Your word:';
    text(label, FIELD.width / 2, 236, 20, PALETTE.muted, 'center');
    const total = word.length * WORD_TILE + Math.max(0, word.length - 1) * WORD_GAP;
    let x = (FIELD.width - total) / 2;
    word.forEach((tile) => {
      drawTile(x, 256, WORD_TILE, tile.letter, tile.ember, false);
      x += WORD_TILE + WORD_GAP;
    });
    if (word.length === 0) {
      context.strokeStyle = 'rgba(247, 234, 209, 0.35)';
      context.setLineDash([6, 6]);
      context.lineWidth = 2;
      roundRect((FIELD.width - 420) / 2, 256, 420, WORD_TILE, 10);
      context.stroke();
      context.setLineDash([]);
    }
    // Feedback toast under the word.
    if (state.feedback.text !== '' && state.elapsed < state.feedback.until) {
      const color = state.feedback.kind === 'good' ? PALETTE.good : state.feedback.kind === 'bad' ? PALETTE.bad : PALETTE.cream;
      context.font = font(26, true);
      context.textAlign = 'center';
      context.fillStyle = color;
      context.fillText(state.feedback.text, FIELD.width / 2, 396);
    }
    text('Click tiles or type letters  •  ENTER forge  •  BACKSPACE undo  •  ESC clear', FIELD.width / 2, 700, 17, PALETTE.muted, 'center');
  }

  function drawSidePanels(state) {
    // Left: the words forged so far.
    context.fillStyle = PALETTE.panel;
    roundRect(24, 96, 232, 300, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 2;
    context.stroke();
    text('FORGED WORDS', 40, 128, 17, PALETTE.gold, 'left', true);
    if (state.forged.length === 0) {
      text('None yet —', 40, 168, 18, PALETTE.muted, 'left');
      text('forge your first!', 40, 194, 18, PALETTE.muted, 'left');
    } else {
      state.forged.forEach((entry, i) => {
        const y = 166 + i * 34;
        text(entry.word.toUpperCase(), 40, y, 21, PALETTE.cream, 'left', true);
        text(`+${entry.points}`, 240, y, 19, entry.chained ? PALETTE.chain : PALETTE.good, 'right');
      });
    }
    // Chain meter under the list.
    context.fillStyle = PALETTE.panel;
    roundRect(24, 412, 232, 120, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.stroke();
    text('CHAIN FORGE', 40, 444, 17, PALETTE.chain, 'left', true);
    if (state.chain > 0) {
      text(`x${state.chain + 1}`, 40, 496, 44, PALETTE.chain, 'left', true);
      text(`next word must start`, 128, 478, 15, PALETTE.muted, 'left');
      text(`with “${(state.chainLetter || '').toUpperCase()}”`, 128, 500, 15, PALETTE.cream, 'left', true);
    } else {
      text('—', 40, 496, 44, PALETTE.muted, 'left');
      text('start a word with the', 128, 478, 15, PALETTE.muted, 'left');
      text('last letter of your', 128, 500, 15, PALETTE.muted, 'left');
      text('last word to chain!', 128, 522, 15, PALETTE.muted, 'left');
    }
    // Right: the twist card.
    context.fillStyle = PALETTE.panel;
    roundRect(1024, 96, 232, 328, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.stroke();
    text('THE TWIST', 1040, 128, 17, PALETTE.accent, 'left', true);
    context.font = font(17, false);
    context.fillStyle = PALETTE.cream;
    context.textAlign = 'left';
    const twist = [
      'Chain words: each word',
      'starting with the last',
      'letter of your last word',
      'raises the multiplier:',
      'x2, x3, x4…',
      '',
      'After a forge, the next',
      'letter dropped is the',
      'one your chain needs.',
      '',
      'Ember letters glow gold:',
      'a word using one',
      'scores DOUBLE.',
    ];
    twist.forEach((line, i) => {
      context.fillText(line, 1040, 158 + i * 21);
    });
    // Scoring table.
    context.fillStyle = PALETTE.panel;
    roundRect(1024, 436, 232, 124, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.stroke();
    text('WORD POINTS', 1040, 468, 17, PALETTE.gold, 'left', true);
    const rows = [['3 letters', '45'], ['4 letters', '80'], ['5 letters', '125'], ['6 letters', '180']];
    rows.forEach((row, i) => {
      text(row[0], 1040, 496 + i * 18, 16, PALETTE.muted, 'left');
      text(row[1], 1240, 496 + i * 18, 16, PALETTE.cream, 'right');
    });
  }

  function drawTitle(state, best, blinkOn) {
    text('WORD FOUNDRY', FIELD.width / 2, 100, 72, PALETTE.gold, 'center', true);
    text('Forge words from falling letters — chain them, score big.', FIELD.width / 2, 138, 24, PALETTE.cream, 'center');
    // How-to-play panel.
    const px = 190;
    const pw = 900;
    const py = 158;
    const ph = 348;
    context.fillStyle = 'rgba(42, 29, 22, 0.96)';
    roundRect(px, py, pw, ph, 16);
    context.fill();
    context.strokeStyle = PALETTE.ember;
    context.lineWidth = 2;
    context.stroke();
    text('HOW TO PLAY', FIELD.width / 2, py + 38, 26, PALETTE.gold, 'center', true);
    const rules = [
      { head: '1 · CATCH LETTERS', body: 'Letters rain into the crucible — 7 slots, starting with 3. Click tiles or type letters to build a word, then ENTER to forge it. Words need 3+ letters and must be in the lexicon.' },
      { head: '2 · THE TWIST — CHAIN FORGE', body: 'Start your word with the last letter of your last word and the multiplier climbs: x2, then x3, x4… After each forge the next letter dropped is the one your chain needs, so keep the chain alive!' },
      { head: '3 · EMBER & SPILLS', body: 'Ember letters glow gold — a word using one scores DOUBLE. A full tray SPILLS and costs a life. 3 spills, or 90 seconds, ends the round.' },
    ];
    let y = py + 74;
    for (const rule of rules) {
      text(rule.head, px + 28, y, 21, PALETTE.accent, 'left', true);
      y += 29;
      context.font = font(18, false);
      context.fillStyle = PALETTE.cream;
      context.textAlign = 'left';
      for (const line of wrapLines(context, rule.body, pw - 56)) {
        context.fillText(line, px + 28, y);
        y += 25;
      }
      y += 10;
    }
    // The attract tray: letters already caught, on the title screen. The
    // falling letter is not drawn here: its path would cross the title.
    for (let i = 0; i < TRAY_SLOTS; i += 1) {
      const tile = state.tray[i];
      const x = 420 + i * 64;
      if (tile) drawTile(x, 560, 56, tile.letter, tile.ember, false);
      else {
        context.fillStyle = 'rgba(247, 234, 209, 0.08)';
        roundRect(x, 560, 56, 56, 8);
        context.fill();
      }
    }
    text('Click tiles or type letters  •  ENTER forge  •  BACKSPACE undo  •  ESC clear  •  P pause  •  M mute', FIELD.width / 2, 534, 16, PALETTE.muted, 'center');
    if (blinkOn) text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 656, 26, PALETTE.cream, 'center', true);
    if (best > 0) text(`BEST SCORE  ${best}`, FIELD.width / 2, 690, 18, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    context.fillStyle = 'rgba(13, 10, 9, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const px = 340;
    const pw = 600;
    const py = 110;
    const ph = 470;
    context.fillStyle = PALETTE.panel;
    roundRect(px, py, pw, ph, 18);
    context.fill();
    context.strokeStyle = PALETTE.ember;
    context.lineWidth = 3;
    context.stroke();
    text('ROUND OVER', FIELD.width / 2, py + 62, 44, PALETTE.gold, 'center', true);
    text(state.overReason === 'spill' ? 'The crucible spilled three times.' : 'Time ran out — the foundry cools.', FIELD.width / 2, py + 100, 20, PALETTE.muted, 'center');
    text('FINAL SCORE', FIELD.width / 2, py + 168, 18, PALETTE.muted, 'center');
    text(String(state.score), FIELD.width / 2, py + 226, 72, PALETTE.gold, 'center', true);
    const rows = [
      ['Words forged', String(state.stats.words)],
      ['Best word', state.stats.bestWord === '' ? '—' : `${state.stats.bestWord.toUpperCase()}  (+${state.stats.bestPoints})`],
      ['Longest chain', state.stats.longestChain > 0 ? `x${state.stats.longestChain + 1}` : '—'],
      ['Best score', String(Math.max(best, state.score))],
    ];
    rows.forEach((row, i) => {
      const y = py + 286 + i * 40;
      text(row[0], px + 48, y, 21, PALETTE.muted, 'left');
      text(row[1], px + pw - 48, y, 21, PALETTE.cream, 'right', true);
    });
    if (state.score > best && state.score > 0) {
      text('★ NEW BEST! ★', FIELD.width / 2, py + 452, 24, PALETTE.chain, 'center', true);
    }
    text('Press ENTER to play again', FIELD.width / 2, py + ph - 22, 20, PALETTE.cream, 'center');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(13, 10, 9, 0.7)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 340, 56, PALETTE.cream, 'center', true);
    text('Press P to keep forging', FIELD.width / 2, 392, 22, PALETTE.muted, 'center');
  }

  /** Paint the whole screen. `blinkOn` drives the title's start prompt. */
  function draw(state, screen, best, blinkOn) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.bgBottom;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 14 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    context.save();
    context.translate(shakeX, shakeY);
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best, blinkOn);
    } else if (screen === SCREEN_OVER) {
      drawHud(state, best);
      drawSidePanels(state);
      drawTray(state);
      drawOver(state, best);
    } else {
      drawHud(state, best);
      drawSidePanels(state);
      drawCurrentWord(state);
      drawTray(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    }
    context.restore();
  }

  return { draw, tileAt };
}
