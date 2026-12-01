// Keyboard and mouse input. The game is played with WASD / arrow keys to
// move, E to gather / use / sleep, Space to strike with a spear, number keys
// to craft, F to eat, Q to use a bandage, and the mouse to click the craft
// bar and HUD buttons. Input is sampled once per fixed step; one-shot
// actions are queued so a fast tap is never lost between frames.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.enabled = true;
    this.onFirstGesture = null;
    this._gestured = false;
    this._bind();
  }

  _gesture() {
    if (this._gestured) return;
    this._gestured = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      this._gesture();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); });
    window.addEventListener('blur', () => { this.down.clear(); });
    this.canvas.addEventListener('mousemove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (this.canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (this.canvas.height / r.height);
    });
    this.canvas.addEventListener('mousedown', (e) => {
      this._gesture();
      const r = this.canvas.getBoundingClientRect();
      this.mouse.clicked = true;
      this.mouse.clickX = (e.clientX - r.left) * (this.canvas.width / r.width);
      this.mouse.clickY = (e.clientY - r.top) * (this.canvas.height / r.height);
    });
  }

  axis() {
    let x = 0; let y = 0;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) y -= 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  wasPressed(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  endStep() {
    this.pressed.clear();
  }
}
