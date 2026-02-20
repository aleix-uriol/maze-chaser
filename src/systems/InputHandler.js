// ╔══════════════════════════════════════════╗
// ║  InputHandler.js                         ║
// ║  Flechas → mover                         ║
// ║  W = bloqueo arriba                      ║
// ║  A = bloqueo izquierda                   ║
// ║  S = bloqueo derecha                     ║
// ║  Z = bloqueo abajo                       ║
// ╚══════════════════════════════════════════╝

export class InputHandler {

  constructor() {
    this._keys = new Set();
    this._justPressed = new Set();
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp   = this._onKeyUp.bind(this);
  }

  enable() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup',   this._onKeyUp);
  }

  disable() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup',   this._onKeyUp);
  }

  _onKeyDown(e) {
    const relevant = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyZ'];
    if (relevant.includes(e.code)) e.preventDefault();
    if (!this._keys.has(e.code)) this._justPressed.add(e.code);
    this._keys.add(e.code);
  }

  _onKeyUp(e) {
    this._keys.delete(e.code);
  }

  isDown(code)         { return this._keys.has(code); }
  wasJustPressed(code) { return this._justPressed.has(code); }
  flush()              { this._justPressed.clear(); }

  /** Flechas → movimiento continuo */
  getDirection() {
    if (this.isDown('ArrowUp'))    return 'top';
    if (this.isDown('ArrowDown'))  return 'bottom';
    if (this.isDown('ArrowLeft'))  return 'left';
    if (this.isDown('ArrowRight')) return 'right';
    return null;
  }

  /**
   * WASD/Z → colocar bloqueo direccional (solo en el frame de pulsación).
   *   W = arriba
   *   A = izquierda
   *   S = derecha
   *   Z = abajo
   */
  getBlockDirection() {
    if (this.wasJustPressed('KeyW')) return 'top';
    if (this.wasJustPressed('KeyA')) return 'left';
    if (this.wasJustPressed('KeyS')) return 'right';
    if (this.wasJustPressed('KeyZ')) return 'bottom';
    return null;
  }
}
