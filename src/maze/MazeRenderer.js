// ╔══════════════════════════════════════════╗
// ║  MazeRenderer.js                         ║
// ╚══════════════════════════════════════════╝

import { CONFIG } from '../config.js';

export class MazeRenderer {

  constructor(ctx, cellSize) {
    this.ctx = ctx;
    this.cellSize = cellSize;
    this._dotPattern = null;
  }

  _getDotPattern() {
    if (this._dotPattern) return this._dotPattern;
    const size = this.cellSize;
    const off = document.createElement('canvas');
    off.width = size; off.height = size;
    const c = off.getContext('2d');
    c.fillStyle = CONFIG.colors.floorDot;
    c.beginPath();
    c.arc(size / 2, size / 2, 1, 0, Math.PI * 2);
    c.fill();
    this._dotPattern = this.ctx.createPattern(off, 'repeat');
    return this._dotPattern;
  }

  draw(grid, blocks = new Set()) {
    const { ctx, cellSize } = this;
    const rows = grid.length;
    const cols = grid[0].length;
    const c = CONFIG.colors;

    // Suelo sólido
    ctx.fillStyle = c.floor;
    ctx.fillRect(0, 0, cols * cellSize, rows * cellSize);

    // Patrón de puntos — da profundidad sin distraer
    const pat = this._getDotPattern();
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, cols * cellSize, rows * cellSize);
    }

    // Bloqueos (antes de las paredes para que queden debajo)
    for (const key of blocks) {
      const parts = key.split(',');
      this._drawBlock(parseInt(parts[0]), parseInt(parts[1]), parts[2]);
    }

    // Paredes
    ctx.lineCap  = 'square';
    ctx.lineJoin = 'miter';

    // Sombra muy sutil en las paredes para dar volumen
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur  = 4;

    // Pared: relleno (masa)
    ctx.strokeStyle = c.wall;
    ctx.lineWidth   = cellSize * 0.18;
    this._drawWalls(grid, rows, cols, cellSize);

    // Pared: borde luminoso (línea fina encima)
    ctx.shadowBlur  = 0;
    ctx.strokeStyle = c.wallBorder;
    ctx.lineWidth   = 1;
    this._drawWalls(grid, rows, cols, cellSize);

    // Borde exterior
    ctx.strokeStyle = c.wallBorder;
    ctx.lineWidth   = 2;
    ctx.strokeRect(0.5, 0.5, cols * cellSize - 1, rows * cellSize - 1);

    ctx.shadowBlur = 0;
  }

  _drawWalls(grid, rows, cols, cellSize) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        const x = c * cellSize, y = r * cellSize;
        if (cell.top)    { ctx.moveTo(x,            y);            ctx.lineTo(x + cellSize, y); }
        if (cell.right)  { ctx.moveTo(x + cellSize,  y);            ctx.lineTo(x + cellSize, y + cellSize); }
        if (cell.bottom) { ctx.moveTo(x,            y + cellSize); ctx.lineTo(x + cellSize, y + cellSize); }
        if (cell.left)   { ctx.moveTo(x,            y);            ctx.lineTo(x,            y + cellSize); }
      }
    }
    ctx.stroke();
  }

  _drawBlock(col, row, dir) {
    const { ctx, cellSize } = this;
    const c = CONFIG.colors;
    const x = col * cellSize;
    const y = row * cellSize;
    const t = Math.max(3, cellSize * 0.1);
    const pad = cellSize * 0.15;

    ctx.shadowColor = c.blockBorder;
    ctx.shadowBlur  = 10;

    // Relleno del bloqueo
    ctx.fillStyle = c.blockFill;
    if (dir === 'top'   || dir === 'bottom') ctx.fillRect(x + pad, y, cellSize - pad*2, cellSize);
    if (dir === 'left'  || dir === 'right')  ctx.fillRect(x, y + pad, cellSize, cellSize - pad*2);

    // Barra sólida del bloqueo
    ctx.fillStyle = c.block;
    if (dir === 'top')    ctx.fillRect(x + pad, y - t + 1,             cellSize - pad*2, t * 2);
    if (dir === 'bottom') ctx.fillRect(x + pad, y + cellSize - t - 1,  cellSize - pad*2, t * 2);
    if (dir === 'left')   ctx.fillRect(x - t + 1,            y + pad, t * 2, cellSize - pad*2);
    if (dir === 'right')  ctx.fillRect(x + cellSize - t - 1, y + pad, t * 2, cellSize - pad*2);

    ctx.shadowBlur = 0;
  }
}
