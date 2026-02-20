import { CONFIG } from '../config.js';

export class Player {

  constructor(cellSize) {
    this.cellSize  = cellSize;
    this.radius    = cellSize * 0.33;
    this.x = 0; this.y = 0;
    this.col = 0; this.row = 0;
    this.targetX = 0; this.targetY = 0;
    this.moving    = false;
    this.speed     = 3.5;
    this._buffered = null;
    this._movedCell = false;
    this._particles = []; // trail particles
  }

  placeAt(col, row) {
    this.col = col; this.row = row;
    this.x = col * this.cellSize + this.cellSize / 2;
    this.y = row * this.cellSize + this.cellSize / 2;
    this.targetX = this.x; this.targetY = this.y;
    this.moving = false; this._buffered = null;
    this._particles = [];
  }

  setSpeed(s) { this.speed = s; }

  tryMove(direction, grid, blockSystem) {
    if (this.moving) { this._buffered = direction; return; }
    this._executeMove(direction, grid, blockSystem);
  }

  _executeMove(direction, grid, blockSystem) {
    const cell = grid[this.row][this.col];
    if (cell[direction]) return;
    if (blockSystem.hasBlock(this.col, this.row, direction)) return;
    const moves = { top:[0,-1], right:[1,0], bottom:[0,1], left:[-1,0] };
    const [dc, dr] = moves[direction];
    this.col += dc; this.row += dr;
    this.targetX = this.col * this.cellSize + this.cellSize / 2;
    this.targetY = this.row * this.cellSize + this.cellSize / 2;
    this.moving = true; this._movedCell = true;
  }

  clearBuffer() { this._buffered = null; }

  update(grid, blockSystem) {
    // Emit particle while moving
    if (this.moving) {
      this._particles.push({ x: this.x, y: this.y, life: 1.0, r: this.radius * 0.5 });
    }

    if (!this.moving) {
      if (this._buffered) {
        const dir = this._buffered; this._buffered = null;
        this._executeMove(dir, grid, blockSystem);
      }
    } else {
      const dx = this.targetX - this.x, dy = this.targetY - this.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist < this.speed) {
        this.x = this.targetX; this.y = this.targetY; this.moving = false;
        if (this._buffered) {
          const dir = this._buffered; this._buffered = null;
          this._executeMove(dir, grid, blockSystem);
        }
      } else {
        this.x += (dx/dist)*this.speed; this.y += (dy/dist)*this.speed;
      }
    }

    // Age particles
    this._particles = this._particles
      .map(p => ({ ...p, life: p.life - 0.12 }))
      .filter(p => p.life > 0);
  }

  consumeMovedCell() {
    if (this._movedCell) { this._movedCell = false; return true; }
    return false;
  }

  draw(ctx) {
    const c = CONFIG.colors;

    // Particles
    for (const p of this._particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI*2);
      ctx.fillStyle = `rgba(249,115,22,${p.life * 0.4})`;
      ctx.fill();
    }

    const { x, y, radius } = this;

    // Outer glow ring
    ctx.shadowColor = c.playerGlow;
    ctx.shadowBlur  = 16;
    ctx.beginPath();
    ctx.arc(x, y, radius + 2, 0, Math.PI*2);
    ctx.strokeStyle = `rgba(249,115,22,0.3)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fillStyle = c.player;
    ctx.fill();

    // Inner highlight
    const g = ctx.createRadialGradient(x-radius*0.28, y-radius*0.28, 0, x, y, radius);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.1)');
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.shadowBlur = 0;
  }

  getCell() { return { col: this.col, row: this.row }; }
}
