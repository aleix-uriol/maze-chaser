// ╔══════════════════════════════════════════╗
// ║  CollisionSystem.js                      ║
// ║  Detección de colisión jugador ↔ bot     ║
// ╚══════════════════════════════════════════╝

export class CollisionSystem {

  /**
   * Comprueba si el jugador y el bot se solapan.
   * La colisión se detecta cuando la distancia entre centros
   * es menor que la suma de sus radios.
   * 
   * @param {Player} player
   * @param {Bot} bot
   * @returns {boolean}
   */
  static check(player, bot) {
    const dx = player.x - bot.x;
    const dy = player.y - bot.y;
    const distSq = dx * dx + dy * dy;
    const minDist = player.radius + bot.radius;
    return distSq < minDist * minDist;
  }

  /**
   * Alternativa basada en celdas (más permisiva para no frustrar al jugador).
   * Gana si el jugador y el bot están en la misma celda.
   */
  static checkCells(player, bot) {
    return player.col === bot.col && player.row === bot.row;
  }
}
