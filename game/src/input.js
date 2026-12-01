// input.js — keyboard state. The game polls held keys each fixed step and
// consumes edge-triggered presses (Space, E, F, Q, C, V, T, G, 1-8, P, R).
// Held state is a set of physical key codes: holding a key fires repeated
// keydown events but exactly one keyup, so a counter can never balance.
export function createInput() {
  // Physical keys currently down, by event.code. An action is held when any
  // key mapped to it is in this set, so W and ArrowUp share 'up' without
  // one release cancelling the other while it is still down.
  const heldCodes = new Set();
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
    KeyQ: 'cook',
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

  // Reverse index: action -> the codes mapped to it, so isHeld is a
  // membership test instead of a scan of the whole key map.
  const actionCodes = new Map();
  for (const [code, action] of Object.entries(KEYMAP)) {
    if (!actionCodes.has(action)) actionCodes.set(action, new Set());
    actionCodes.get(action).add(code);
  }

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    // Browser/system chords (Ctrl+R, Cmd+C, Alt+...) must reach the
    // browser untouched: no preventDefault, no held state.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    // Repeat keydowns re-add a code that is already there: a no-op in a
    // Set, so holding a key can never inflate the held state.
    heldCodes.add(event.code);
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    // No modifier filter here: a keyup must always land, even when its
    // keydown was skipped as a chord — deleting a code that was never
    // added is a harmless no-op.
    heldCodes.delete(event.code);
  }

  // Losing focus must never leave a movement key stuck down.
  function clearAll() {
    heldCodes.clear();
    pressed.clear();
  }

  function onBlur() {
    clearAll();
  }

  function onVisibilityChange() {
    // Only hiding can strand a key; becoming visible again must not clear
    // a key the player is legitimately holding. (visibilityState is
    // undefined in the Node sim stub, where any change means hidden.)
    if (document.visibilityState === undefined || document.visibilityState === 'hidden') clearAll();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    isHeld(action) {
      const codes = actionCodes.get(action);
      if (!codes) return false;
      for (const code of codes) if (heldCodes.has(code)) return true;
      return false;
    },
    // True once per physical key press; callers consume it each step.
    wasPressed(action) {
      return pressed.has(action);
    },
    endStep() {
      pressed.clear();
    },
    clearAll,
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
