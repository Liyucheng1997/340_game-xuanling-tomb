// Keyboard + mouse state with pointer lock (and a drag-to-look fallback).
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.buttons = new Set(); this.clicked = new Set();
    this.locked = false; this.dragLook = false; this.enabled = false;
    this.onUnlock = null;
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab', 'ControlLeft'].includes(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.buttons.clear(); });
    addEventListener('mousemove', (e) => {
      if (this.locked || (this.dragLook && this.buttons.size)) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    canvas.addEventListener('mousedown', (e) => { this.buttons.add(e.button); this.clicked.add(e.button); this.downAt = [e.clientX, e.clientY]; });
    addEventListener('mouseup', (e) => this.buttons.delete(e.button));
    addEventListener('wheel', (e) => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) { this.keys.clear(); this.buttons.clear(); this.onUnlock?.(); }
    });
  }
  // Returns true when locked. Browsers refuse a re-lock right after Esc, so a
  // failure just means "click the canvas again"; drag-look is only for browsers
  // without the Pointer Lock API at all.
  async lock() {
    if (this.locked) return true;
    if (!this.canvas.requestPointerLock) { this.dragLook = true; return false; }
    try {
      await this.canvas.requestPointerLock();
      return true;
    } catch {
      return false;
    }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  consumeMouse() { const d = [this.mouseDX, this.mouseDY]; this.mouseDX = this.mouseDY = 0; return d; }
  endFrame() { this.pressed.clear(); this.clicked.clear(); this.wheel = 0; }
}
