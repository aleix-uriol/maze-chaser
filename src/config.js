// ╔══════════════════════════════════════════╗
// ║  config.js — Panel de control del juego  ║
// ╚══════════════════════════════════════════╝

export const CONFIG = {

  // ── Laberinto ──────────────────────────────
  maze: {
    cols: 13,
    rows: 11,
    cellSize: 40,
    extraPassages: 0.22,
    maxGenerationAttempts: 50, // intentos máx para garantizar resolubilidad
  },

  // ── Partida ────────────────────────────────
  game: {
    roundDuration: 120,
    warningTime: 20,
  },

  // ── Dificultades ───────────────────────────
  // La IA es siempre la misma (máxima). Solo cambia:
  //   maxBlocks       → cuántos bloqueos tiene el jugador
  //   minCutTarget    → el generador garantiza que el bot sea atrapable con ≤ N bloqueos
  //   botSpeed        → velocidad del bot
  //   safeZones       → zonas seguras
  //   shieldDuration  → duración del escudo
  //   trailLength     → longitud del rastro
  //   trailPenalty    → penalización en segundos
  difficulty: {
    easy: {
      label: 'FÁCIL',
      playerSpeed: 3.5,
      botSpeed: 2.8,
      maxBlocks: 5,
      minCutTarget: 3,       // laberinto siempre resoluble con ≤3 bloqueos
      safeZones: 2,
      shieldDuration: 4000,
      trailLength: 5,
      trailPenalty: 6,
      description: '5 bloqueos · solución garantizada con ≤3 cortes',
    },
    medium: {
      label: 'MEDIO',
      playerSpeed: 3.5,
      botSpeed: 3.2,
      maxBlocks: 3,
      minCutTarget: 2,       // resoluble con ≤2 bloqueos — más ajustado
      safeZones: 3,
      shieldDuration: 5000,
      trailLength: 8,
      trailPenalty: 10,
      description: '3 bloqueos · solución garantizada con ≤2 cortes',
    },
    hard: {
      label: 'DIFÍCIL',
      playerSpeed: 3.5,
      botSpeed: 3.8,
      maxBlocks: 3,
      minCutTarget: 3,       // 3 bloqueos disponibles, pero el laberinto es más cerrado
      safeZones: 3,
      shieldDuration: 6000,
      trailLength: 12,
      trailPenalty: 15,
      description: '3 bloqueos · laberinto más cerrado · solución existe pero es menos obvia',
    },
  },

  // ── IA del bot (siempre máxima) ────────────
  bot: {
    holdDistanceThreshold: 5,
  },

  // ── Visual ─────────────────────────────────
  colors: {
    wall:        '#1c1c24',
    wallBorder:  '#2e2e3e',
    floor:       '#111116',
    floorDot:    'rgba(255,255,255,0.018)',
    player:      '#f97316',
    playerGlow:  'rgba(249,115,22,0.55)',
    playerTrail: 'rgba(249,115,22,0.25)',
    bot:         '#38bdf8',
    botGlow:     'rgba(56,189,248,0.55)',
    botTrail:    'rgba(56,189,248,0.2)',
    block:       '#f97316',
    blockBorder: '#fb923c',
    blockFill:   'rgba(249,115,22,0.12)',
    safe:        '#34d399',
    safeDim:     'rgba(52,211,153,0.08)',
  },
};
