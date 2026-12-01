// input.js — keyboard state. The game polls held keys each fixed step and
// consumes edge-triggered presses (Space, E, F, C, V, T, G, 1-8, P, R).
export function createInput() {
  const held = new Set();
  const pressed = new Set();

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'axe',
    KeyE: 'use',
    KeyF: 'eat',
    KeyC: 'buildFire',
    KeyV: 'buildShelter',
    KeyT: 'buildTrap',
    KeyG: 'torch',
    KeyP: 'pause',
    KeyR: 'restart',
    Digit1: 'slot1',
    Digit2: 'slot2',
    Digit3: 'slot3',
    Digit4: 'slot4',
    Digit5: 'slot5',
    Digit6: 'slot6',
    Digit7: 'slot7',
    Digit8: 'slot8',
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    held.delete(action);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    isHeld(action) {
      return held.has(action);
    },
    // True once per physical key press; callers consume it each step.
    wasPressed(action) {
      return pressed.has(action);
    },
    endStep() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
