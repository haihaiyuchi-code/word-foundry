// Keyboard and mouse, turned into game actions. The main loop drains these
// once a frame, so a held key never repeats an action and a click never fires
// twice. Letters typed on the keyboard pick matching tray tiles.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BACKSPACE = 4;
export const ACTION_CLEAR = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  let actions = 0;
  const letters = [];
  const clicks = [];

  function onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'p' || key === 'P') actions |= ACTION_PAUSE;
    else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === 'Escape') actions |= ACTION_CLEAR;
    else if (key === 'm' || key === 'M') actions |= ACTION_MUTE;
    else if (/^[a-zA-Z]$/.test(key)) letters.push(key.toLowerCase());
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  }

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Letters typed since the last drain, in order. */
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    /** Click positions (CSS pixels, relative to the canvas) since last drain. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
