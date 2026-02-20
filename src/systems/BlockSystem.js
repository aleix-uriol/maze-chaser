// ╔══════════════════════════════════════════╗
// ║  BlockSystem.js                          ║
// ║  Gestiona los bloqueos que coloca el     ║
// ║  jugador en los pasillos                 ║
// ╚══════════════════════════════════════════╝

export class BlockSystem {

  constructor() {
    /** Set de claves "col,row,dir" */
    this._blocks = new Set();
    this.maxBlocks = 3;
    this.usedBlocks = 0;
  }

  reset(maxBlocks) {
    this._blocks.clear();
    this.maxBlocks = maxBlocks;
    this.usedBlocks = 0;
  }

  get remaining() {
    return this.maxBlocks - this.usedBlocks;
  }

  /**
   * Coloca un bloqueo en la dirección explícita indicada por el jugador.
   * @param {number} playerCol
   * @param {number} playerRow
   * @param {string} dir - 'top' | 'right' | 'bottom' | 'left'
   * @param {Array} grid
   * @returns {boolean} true si se colocó
   */
  tryPlaceBlock(playerCol, playerRow, dir, grid) {
    if (this.remaining <= 0) return false;

    const cell = grid[playerRow][playerCol];
    if (cell[dir]) return false;  // hay pared física, no hay pasillo que bloquear

    const key = `${playerCol},${playerRow},${dir}`;
    if (this._blocks.has(key)) return false;  // ya bloqueado

    const deltas   = { top: [0,-1], right: [1,0], bottom: [0,1], left: [-1,0] };
    const opposites = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };
    const [dc, dr] = deltas[dir];

    this._blocks.add(key);
    this._blocks.add(`${playerCol + dc},${playerRow + dr},${opposites[dir]}`);
    this.usedBlocks++;
    return true;
  }

  /**
   * Comprueba si hay un bloqueo activo en un pasillo.
   * @param {number} col
   * @param {number} row
   * @param {string} dir
   */
  hasBlock(col, row, dir) {
    return this._blocks.has(`${col},${row},${dir}`);
  }

  getBlocks() {
    return this._blocks;
  }
}
