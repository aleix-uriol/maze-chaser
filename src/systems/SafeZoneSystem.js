// ╔══════════════════════════════════════════╗
// ║  SafeZoneSystem.js                       ║
// ║  Zonas seguras: el bot llega a ellas y   ║
// ║  gana un escudo temporal. El jugador     ║
// ║  debe cortarlas antes de perseguir.      ║
// ╚══════════════════════════════════════════╝

export class SafeZoneSystem {

  constructor() {
    this.zones = [];          // [{ col, row }]
    this.shieldActive = false;
    this.shieldEnd = 0;       // timestamp ms
    this.shieldDuration = 5000; // ms
    this.count = 3;           // cuántas zonas por partida
    this._pulse = 0;          // animación de pulso
  }

  /**
   * Genera zonas alejadas del inicio del jugador y del bot.
   * @param {number} cols
   * @param {number} rows
   * @param {{ col, row }} playerStart
   * @param {{ col, row }} botStart
   */
  generate(cols, rows, playerStart, botStart) {
    this.zones = [];
    this.shieldActive = false;
    const minDist = 4; // distancia mínima de Manhattan a cualquier inicio
    const candidates = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dp = Math.abs(c - playerStart.col) + Math.abs(r - playerStart.row);
        const db = Math.abs(c - botStart.col)    + Math.abs(r - botStart.row);
        if (dp >= minDist && db >= minDist) candidates.push({ col: c, row: r });
      }
    }

    // Mezclar y tomar las primeras `count`, separadas entre sí
    SafeZoneSystem._shuffle(candidates);
    for (const cand of candidates) {
      if (this.zones.length >= this.count) break;
      // Asegurarse de que no están muy juntas
      const tooClose = this.zones.some(z =>
        Math.abs(z.col - cand.col) + Math.abs(z.row - cand.row) < 3
      );
      if (!tooClose) this.zones.push(cand);
    }
  }

  /**
   * Llamar cada frame — activa escudo si el bot está en una zona.
   * @param {{ col, row }} botCell
   * @param {number} now - performance.now()
   */
  update(botCell, now) {
    // Comprobar si el escudo activo ha expirado
    if (this.shieldActive && now > this.shieldEnd) {
      this.shieldActive = false;
    }

    // Activar escudo si el bot pisó una zona segura
    if (!this.shieldActive) {
      const onZone = this.zones.some(z => z.col === botCell.col && z.row === botCell.row);
      if (onZone) {
        this.shieldActive = true;
        this.shieldEnd = now + this.shieldDuration;
      }
    }

    this._pulse = (this._pulse + 0.05) % (Math.PI * 2);
  }

  /** True si el jugador NO puede capturar al bot ahora mismo */
  isShielded() {
    return this.shieldActive;
  }

  /** Segundos restantes de escudo (para HUD) */
  shieldSecondsLeft(now) {
    if (!this.shieldActive) return 0;
    return Math.ceil((this.shieldEnd - now) / 1000);
  }

  /**
   * Dibuja las zonas seguras y el escudo si está activo.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} cellSize
   * @param {{ col, row }} botCell
   * @param {{ x, y, radius }} botPos
   */
  draw(ctx, cellSize, botCell, botPos) {
    const glow = 0.5 + 0.5 * Math.sin(this._pulse);

    for (const z of this.zones) {
      const x = z.col * cellSize;
      const y = z.row * cellSize;
      const cx = x + cellSize / 2;
      const cy = y + cellSize / 2;

      // Fondo de la zona
      ctx.fillStyle = `rgba(52,211,153,${0.07 + 0.05 * glow})`;
      ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);

      // Icono central (rombo)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4 + this._pulse * 0.3);
      const s = cellSize * 0.18;
      ctx.fillStyle = `rgba(52,211,153,${0.45 + 0.35 * glow})`;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }

    // Escudo activo sobre el bot
    if (this.shieldActive) {
      const r = botPos.radius * 1.8;
      const alpha = 0.3 + 0.3 * glow;
      ctx.beginPath();
      ctx.arc(botPos.x, botPos.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52,211,153,${alpha})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Anillo exterior pulsante
      ctx.beginPath();
      ctx.arc(botPos.x, botPos.y, r + 4 * glow, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52,211,153,${alpha * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  static _shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
}
