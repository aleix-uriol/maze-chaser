// ╔══════════════════════════════════════════╗
// ║  TrailSystem.js                          ║
// ║  El bot deja un rastro en las celdas     ║
// ║  que ha pisado recientemente.            ║
// ║  Si el jugador lo pisa, pierde tiempo.   ║
// ╚══════════════════════════════════════════╝

export class TrailSystem {

  /**
   * @param {number} maxLength  - celdas máximas del rastro
   * @param {number} timePenalty - segundos que pierde el jugador al pisar
   */
  constructor(maxLength = 8, timePenalty = 8) {
    this.maxLength   = maxLength;
    this.timePenalty = timePenalty;
    /** Map de clave "col,row" → { col, row, age: 0..1 } */
    this._cells = new Map();
    this._order = []; // orden FIFO para controlar longitud
    this._pulse = 0;
  }

  reset(maxLength, timePenalty) {
    this.maxLength   = maxLength;
    this.timePenalty = timePenalty;
    this._cells.clear();
    this._order = [];
  }

  /**
   * Registra la celda actual del bot.
   * @param {{ col, row }} botCell
   */
  addCell(botCell) {
    const key = `${botCell.col},${botCell.row}`;
    if (this._cells.has(key)) return; // ya está en el rastro

    this._cells.set(key, { col: botCell.col, row: botCell.row, age: 0 });
    this._order.push(key);

    // Eliminar las más antiguas si supera el máximo
    while (this._order.length > this.maxLength) {
      const old = this._order.shift();
      this._cells.delete(old);
    }
  }

  /**
   * Actualiza el age de cada celda (0=nuevo, 1=viejo).
   * Las más viejas se van haciendo más transparentes.
   */
  update() {
    this._pulse = (this._pulse + 0.04) % (Math.PI * 2);
    const step = 1 / this.maxLength;
    let i = 0;
    for (const key of this._order) {
      const cell = this._cells.get(key);
      cell.age = i / this._order.length;
      i++;
    }
  }

  /**
   * Comprueba si el jugador pisó el rastro y devuelve la penalización.
   * @param {{ col, row }} playerCell
   * @returns {number} segundos de penalización (0 si no hay colisión)
   */
  checkPlayer(playerCell) {
    const key = `${playerCell.col},${playerCell.row}`;
    if (this._cells.has(key)) {
      // Eliminar esa celda del rastro (consumida)
      this._cells.delete(key);
      this._order = this._order.filter(k => k !== key);
      return this.timePenalty;
    }
    return 0;
  }

  /**
   * Dibuja el rastro en el canvas.
   */
  draw(ctx, cellSize) {
    const glow = 0.5 + 0.5 * Math.sin(this._pulse);

    for (const [, cell] of this._cells) {
      const freshness = 1 - cell.age; // 1=reciente, 0=viejo
      const alpha = freshness * (0.25 + 0.15 * glow);

      const x = cell.col * cellSize + 2;
      const y = cell.row * cellSize + 2;
      const s = cellSize - 4;

      // Fondo del rastro — rojo-naranja
      ctx.fillStyle = `rgba(56,189,248,${alpha * 0.7})`;
      ctx.fillRect(x, y, s, s);

      // Borde interior pulsante en celdas frescas
      if (freshness > 0.5) {
        ctx.strokeStyle = `rgba(56,189,248,${freshness * 0.4 * glow})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
      }
    }
  }
}
