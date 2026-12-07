// Stadium Strikers — keyboard and mouse.
// Tracks what the player is holding, so main.js can turn it into orders
// for the controlled footballer. Nothing here touches the canvas.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, inside: false, clicked: false, clickX: 0, clickY: 0 };
  let chargeHeld = false;
  let chargeReleased = false;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (k === ' ' && !keys.has(' ')) chargeHeld = true;
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = keyName(e);
    keys.delete(k);
    if (k === ' ') chargeReleased = true;
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.clicked = true;
  });

  return {
    keys,
    mouse,
    /** Movement vector from WASD or the arrow keys, -1..1 on each axis. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { mx: x, my: y };
    },
    sprinting() {
      return keys.has('shift');
    },
    passPressed() {
      if (keys.has('x')) {
        keys.delete('x');
        return true;
      }
      return false;
    },
    pausePressed() {
      if (keys.has('p')) {
        keys.delete('p');
        return true;
      }
      return false;
    },
    mutePressed() {
      if (keys.has('m')) {
        keys.delete('m');
        return true;
      }
      return false;
    },
    rematchPressed() {
      if (keys.has('r') || keys.has('enter')) {
        keys.delete('r');
        keys.delete('enter');
        return true;
      }
      return false;
    },
    anyKey() {
      return keys.size > 0;
    },
    /** True while Space is held (charge), and consume the release event. */
    chargeState() {
      const held = chargeHeld;
      const released = chargeReleased;
      chargeReleased = false;
      if (!keys.has(' ')) chargeHeld = false;
      return { held, released };
    },
    /** Consume a mouse click, if one happened since the last check. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    clearCharge() {
      chargeHeld = false;
      chargeReleased = false;
    },
  };
}
