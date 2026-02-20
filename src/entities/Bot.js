// ╔══════════════════════════════════════════╗
// ║  Bot.js — IA dual: flee / hold           ║
// ║                                          ║
// ║  FLEE: huye hacia la celda más costosa   ║
// ║        de alcanzar para el jugador       ║
// ║  HOLD: se queda quieta si ya está en     ║
// ║        una posición ventajosa (y lejos)  ║
// ║                                          ║
// ║  Recalcula SIEMPRE que el jugador pone   ║
// ║  un bloqueo o llega a una nueva celda    ║
// ╚══════════════════════════════════════════╝

import { CONFIG } from '../config.js';

export class Bot {

  constructor(cellSize) {
    this.cellSize = cellSize;
    this.radius   = cellSize * 0.32;
    this.x = 0; this.y = 0;
    this.col = 0; this.row = 0;
    this.targetX = 0; this.targetY = 0;
    this.moving = false;
    this.speed  = 3.0;
    this.reactDist = 8;

    this.path = [];
    this._mode = 'flee';
    this._grid = null;
    this._blockSystem = null;
    this._safeZones = [];
    this._lastPlayerCell = null;
    this._dirty = true;
  }

  placeAt(col, row) {
    this.col = col; this.row = row;
    this.x = col * this.cellSize + this.cellSize / 2;
    this.y = row * this.cellSize + this.cellSize / 2;
    this.targetX = this.x; this.targetY = this.y;
    this._dirty = true;
  }

  configure(speed) {
    this.speed = speed;
    // IA siempre al máximo — la dificultad solo cambia velocidad y bloqueos
    this.reactDist = 999;
  }

  /** Pasa las zonas seguras para que la IA las priorice */
  setSafeZones(zones) {
    this._safeZones = zones || [];
  }

  setGrid(grid, blockSystem) {
    this._grid = grid;
    this._blockSystem = blockSystem;
    this._dirty = true;  // bloqueo nuevo → recalcular
  }

  /** Llamar cuando el jugador se mueve a una nueva celda */
  notifyPlayerMoved(playerCell) {
    const lp = this._lastPlayerCell;
    if (!lp || lp.col !== playerCell.col || lp.row !== playerCell.row) {
      this._lastPlayerCell = { ...playerCell };
      this._dirty = true;
    }
  }

  update(playerCell) {
    this.notifyPlayerMoved(playerCell);

    // Recalcular si es necesario y el bot no está en mitad de un paso
    if (this._dirty && !this.moving) {
      this._recalc(playerCell);
      this._dirty = false;
    }

    // Ejecutar siguiente celda del path
    if (!this.moving && this.path.length > 0) {
      const next = this.path.shift();
      this.col = next.col; this.row = next.row;
      this.targetX = next.col * this.cellSize + this.cellSize / 2;
      this.targetY = next.row * this.cellSize + this.cellSize / 2;
      this.moving  = true;
      this._dirty  = true; // cuando llegue, recalcular otra vez
    }

    // Interpolación suave
    if (this.moving) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < this.speed) {
        this.x = this.targetX; this.y = this.targetY;
        this.moving = false;
      } else {
        this.x += (dx / dist) * this.speed;
        this.y += (dy / dist) * this.speed;
      }
    }
  }

  // ── Lógica de IA ─────────────────────────

  _recalc(playerCell) {
    if (!this._grid) return;
    const grid = this._grid;
    const rows = grid.length;
    const cols = grid[0].length;
    const bs   = this._blockSystem;

    // BFS desde la posición del JUGADOR para saber el coste de llegar a cada celda
    const costFromPlayer = this._bfs(playerCell.col, playerCell.row, grid, bs, cols, rows);

    // BFS desde la posición del BOT para saber qué celdas son accesibles
    const costFromBot = this._bfs(this.col, this.row, grid, bs, cols, rows);

    // Distancia Manhattan actual entre bot y jugador
    const manhattanDist = Math.abs(this.col - playerCell.col) + Math.abs(this.row - playerCell.row);

    // ── Modo HOLD ──────────────────────────
    // Si el jugador está lejos Y el bot ya está en una celda muy costosa de alcanzar,
    // quedarse quieto es óptimo (no revelar rutas alternativas)
    if (manhattanDist > CONFIG.bot.holdDistanceThreshold) {
      const myBotCost = costFromPlayer[this.row][this.col];
      // Buscar si hay alguna celda accesible significativamente mejor
      let bestCost = myBotCost;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
          if (costFromBot[r][c] !== -1 && costFromPlayer[r][c] > bestCost)
            bestCost = costFromPlayer[r][c];

      // Si la ganancia de moverse es pequeña, hold
      if (bestCost - myBotCost < 3) {
        this._mode = 'hold';
        this.path = [];
        return;
      }
    }

    // ── Modo FLEE ──────────────────────────
    this._mode = 'flee';

    // Buscar la celda accesible con mayor coste desde el jugador
    let bestCell = null;
    let bestScore = -1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (costFromBot[r][c] === -1) continue; // no accesible por el bot
        const playerCost = costFromPlayer[r][c];
        if (playerCost === -1) continue;
        const isSafe = this._safeZones.some(z => z.col === c && z.row === r);
        const score = playerCost * 10 - costFromBot[r][c] + (isSafe ? 30 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestCell  = { col: c, row: r };
        }
      }
    }

    if (!bestCell || (bestCell.col === this.col && bestCell.row === this.row)) {
      this.path = [];
      return;
    }

    // Reconstruir camino bot → bestCell usando prev del BFS del bot
    this.path = this._pathTo(bestCell, this.col, this.row, grid, bs, cols, rows);
    // Solo dar los primeros 2 pasos para reaccionar rápido a cambios
    this.path = this.path.slice(0, 2);
  }

  /** BFS genérico, devuelve matriz de distancias desde (sc, sr) */
  _bfs(sc, sr, grid, bs, cols, rows) {
    const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const queue = [{ col: sc, row: sr }];
    dist[sr][sc] = 0;
    const dirs = [
      { dc: 0, dr: -1, wall: 'top',    opp: 'bottom' },
      { dc: 1, dr: 0,  wall: 'right',  opp: 'left'   },
      { dc: 0, dr: 1,  wall: 'bottom', opp: 'top'    },
      { dc:-1, dr: 0,  wall: 'left',   opp: 'right'  },
    ];
    let head = 0;
    while (head < queue.length) {
      const { col, row } = queue[head++];
      for (const { dc, dr, wall, opp } of dirs) {
        const nc = col + dc, nr = row + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (dist[nr][nc] !== -1) continue;
        if (grid[row][col][wall]) continue;
        if (bs && bs.hasBlock(col, row, wall)) continue;
        if (bs && bs.hasBlock(nc, nr, opp))    continue;
        dist[nr][nc] = dist[row][col] + 1;
        queue.push({ col: nc, row: nr });
      }
    }
    return dist;
  }

  /** BFS con prev para reconstruir camino hasta (target) */
  _pathTo(target, sc, sr, grid, bs, cols, rows) {
    const prev = Array.from({ length: rows }, () => Array(cols).fill(null));
    const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const queue = [{ col: sc, row: sr }];
    dist[sr][sc] = 0;
    const dirs = [
      { dc: 0, dr: -1, wall: 'top',    opp: 'bottom' },
      { dc: 1, dr: 0,  wall: 'right',  opp: 'left'   },
      { dc: 0, dr: 1,  wall: 'bottom', opp: 'top'    },
      { dc:-1, dr: 0,  wall: 'left',   opp: 'right'  },
    ];
    let head = 0;
    while (head < queue.length) {
      const { col, row } = queue[head++];
      if (col === target.col && row === target.row) break;
      for (const { dc, dr, wall, opp } of dirs) {
        const nc = col + dc, nr = row + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (dist[nr][nc] !== -1) continue;
        if (grid[row][col][wall]) continue;
        if (bs && bs.hasBlock(col, row, wall)) continue;
        if (bs && bs.hasBlock(nc, nr, opp))    continue;
        dist[nr][nc] = dist[row][col] + 1;
        prev[nr][nc] = { col, row };
        queue.push({ col: nc, row: nr });
      }
    }
    // Reconstruir
    const path = [];
    let cur = target;
    while (cur && !(cur.col === sc && cur.row === sr)) {
      path.unshift(cur);
      const p = prev[cur.row][cur.col];
      cur = p;
    }
    return path;
  }

  draw(ctx) {
    const c = CONFIG.colors;

    // Particles
    if (!this._particles) this._particles = [];
    if (this.moving) {
      this._particles.push({ x: this.x, y: this.y, life: 1.0 });
    }
    this._particles = this._particles
      .map(p => ({ ...p, life: p.life - 0.1 }))
      .filter(p => p.life > 0);

    for (const p of this._particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, this.radius * 0.45 * p.life, 0, Math.PI*2);
      ctx.fillStyle = `rgba(56,189,248,${p.life * 0.35})`;
      ctx.fill();
    }

    const { x, y, radius } = this;

    // Outer glow ring — pulsing in hold mode
    const glowR = this._mode === 'hold' ? 6 : 16;
    ctx.shadowColor = c.botGlow;
    ctx.shadowBlur  = glowR;
    ctx.beginPath();
    ctx.arc(x, y, radius + 2, 0, Math.PI*2);
    ctx.strokeStyle = `rgba(56,189,248,${this._mode === 'hold' ? 0.15 : 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fillStyle = c.bot;
    ctx.fill();

    // Inner highlight
    const g = ctx.createRadialGradient(x-radius*0.28, y-radius*0.28, 0, x, y, radius);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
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

