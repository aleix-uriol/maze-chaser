import { CONFIG }           from './config.js';
import { MazeGenerator }    from './maze/MazeGenerator.js';
import { MazeRenderer }     from './maze/MazeRenderer.js';
import { Player }           from './entities/Player.js';
import { Bot }              from './entities/Bot.js';
import { InputHandler }     from './systems/InputHandler.js';
import { BlockSystem }      from './systems/BlockSystem.js';
import { CollisionSystem }  from './systems/CollisionSystem.js';
import { SafeZoneSystem }   from './systems/SafeZoneSystem.js';
import { TrailSystem }      from './systems/TrailSystem.js';

// ── State ─────────────────────────────────────────────────────
let selectedDifficulty = 'easy';
let gameState  = 'start';
let animFrameId = null;

// ── Systems ───────────────────────────────────────────────────
const input     = new InputHandler();
const blocks    = new BlockSystem();
const safeZones = new SafeZoneSystem();
const trail     = new TrailSystem();
let player, bot, mazeRenderer;
let grid         = null;
let cellSize     = CONFIG.maze.cellSize;
let lastBotCell  = null;
let gameSolution = [];   // min-cut cells from generator
let gameGrid     = null; // saved for solution screen

// ── Canvas ────────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

// ── Timer ─────────────────────────────────────────────────────
let timeLeft      = CONFIG.game.roundDuration;
let timerInterval = null;

// ═════════════════════════════════════════════════════════════
//  SCREEN HELPERS
// ═════════════════════════════════════════════════════════════

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ═════════════════════════════════════════════════════════════
//  DIFFICULTY PICKER
// ═════════════════════════════════════════════════════════════

const diffButtons = document.querySelectorAll('.diff-btn');
const diffInfo    = document.getElementById('diff-info');

function updateDiffInfo() {
  diffInfo.textContent = CONFIG.difficulty[selectedDifficulty].description;
}
updateDiffInfo();

diffButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    diffButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedDifficulty = btn.dataset.diff;
    updateDiffInfo();
  });
});

// ═════════════════════════════════════════════════════════════
//  BUTTON WIRING
// ═════════════════════════════════════════════════════════════

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-win-again').addEventListener('click', startGame);
document.getElementById('btn-lose-again').addEventListener('click', startGame);
document.getElementById('btn-solution-play').addEventListener('click', startGame);
document.getElementById('btn-end-game').addEventListener('click', () => {
  if (gameState === 'playing') endGame('lose', 'Partida abandonada.');
});

// ═════════════════════════════════════════════════════════════
//  START GAME
// ═════════════════════════════════════════════════════════════

function startGame() {
  const diff    = CONFIG.difficulty[selectedDifficulty];
  const mazeCfg = CONFIG.maze;

  const hudH    = 52;
  const padding = 32;
  const maxW    = window.innerWidth  - padding * 2;
  const maxH    = window.innerHeight - hudH - padding * 2;
  cellSize = Math.floor(Math.min(maxW / mazeCfg.cols, maxH / mazeCfg.rows));
  cellSize = Math.max(cellSize, 24);
  canvas.width  = mazeCfg.cols * cellSize;
  canvas.height = mazeCfg.rows * cellSize;

  const { grid: newGrid, playerStart, botStart, minCut, solution } =
    MazeGenerator.generate(
      mazeCfg.cols, mazeCfg.rows,
      mazeCfg.extraPassages,
      diff.minCutTarget,
      mazeCfg.maxGenerationAttempts
    );
  grid         = newGrid;
  gameGrid     = newGrid;          // save for solution screen
  gameSolution = solution || [];

  mazeRenderer = new MazeRenderer(ctx, cellSize);

  player = new Player(cellSize);
  player.placeAt(playerStart.col, playerStart.row);
  player.setSpeed(diff.playerSpeed);

  bot = new Bot(cellSize);
  bot.placeAt(botStart.col, botStart.row);
  bot.configure(diff.botSpeed);

  safeZones.count          = diff.safeZones;
  safeZones.shieldDuration = diff.shieldDuration;
  safeZones.generate(mazeCfg.cols, mazeCfg.rows, playerStart, botStart);

  trail.reset(diff.trailLength, diff.trailPenalty);
  lastBotCell = { ...botStart };

  bot.setSafeZones(safeZones.zones);
  blocks.reset(diff.maxBlocks);
  bot.setGrid(grid, blocks);

  timeLeft = CONFIG.game.roundDuration;
  clearInterval(timerInterval);
  timerInterval = setInterval(tickTimer, 1000);
  updateHUD();

  document.getElementById('hud-diff').textContent = diff.label;
  document.getElementById('block-hint').classList.remove('hidden');
  input.enable();
  gameState = 'playing';
  showScreen('screen-game');

  if (animFrameId) cancelAnimationFrame(animFrameId);
  gameLoop();
}

// ═════════════════════════════════════════════════════════════
//  GAME LOOP
// ═════════════════════════════════════════════════════════════

function gameLoop() {
  if (gameState !== 'playing') return;

  const now = performance.now();

  const dir = input.getDirection();
  if (dir) { player.tryMove(dir, grid, blocks); }
  else     { player.clearBuffer(); }

  const blockDir = input.getBlockDirection();
  if (blockDir) {
    if (blocks.tryPlaceBlock(player.col, player.row, blockDir, grid)) {
      bot.setGrid(grid, blocks);
      updateHUD();
    }
  }

  input.flush();

  player.update(grid, blocks);
  if (player.consumeMovedCell()) bot.notifyPlayerMoved(player.getCell());
  bot.update(player.getCell());

  const botCell = bot.getCell();
  if (!lastBotCell || botCell.col !== lastBotCell.col || botCell.row !== lastBotCell.row) {
    trail.addCell(botCell);
    lastBotCell = { ...botCell };
  }
  trail.update();

  if (!bot.moving) {
    const penalty = trail.checkPlayer(player.getCell());
    if (penalty > 0) { timeLeft = Math.max(0, timeLeft - penalty); updateHUD(); flashTimer(); }
  }

  safeZones.update(botCell, now);

  if (!safeZones.isShielded()) {
    if (CollisionSystem.checkCells(player, bot) || CollisionSystem.check(player, bot)) {
      endGame('win'); return;
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  mazeRenderer.draw(grid, blocks.getBlocks());
  trail.draw(ctx, cellSize);
  safeZones.draw(ctx, cellSize, botCell, { x: bot.x, y: bot.y, radius: bot.radius });
  bot.draw(ctx);
  player.draw(ctx);
  updateShieldHUD(safeZones, now);

  animFrameId = requestAnimationFrame(gameLoop);
}

// ═════════════════════════════════════════════════════════════
//  TIMER
// ═════════════════════════════════════════════════════════════

function tickTimer() {
  timeLeft--;
  updateHUD();
  if (timeLeft <= 0) endGame('lose', 'El tiempo se acabó.');
}

let _flashTimeout = null;
function flashTimer() {
  const el = document.getElementById('hud-timer');
  el.classList.add('timer-flash');
  clearTimeout(_flashTimeout);
  _flashTimeout = setTimeout(() => el.classList.remove('timer-flash'), 600);
}

function updateHUD() {
  const mins  = Math.floor(timeLeft / 60).toString();
  const secs  = (timeLeft % 60).toString().padStart(2,'0');
  const el    = document.getElementById('hud-timer');
  el.textContent = `${mins}:${secs}`;
  el.classList.toggle('timer-warning', timeLeft <= CONFIG.game.warningTime);
  document.getElementById('hud-blocks').textContent =
    `${blocks.remaining} / ${blocks.maxBlocks}`;
}

function updateShieldHUD(sz, now) {
  const el = document.getElementById('hud-shield');
  if (!el) return;
  if (sz.isShielded()) { el.textContent = `🛡 ${sz.shieldSecondsLeft(now)}s`; el.style.opacity='1'; }
  else                 { el.style.opacity='0'; }
}

// ═════════════════════════════════════════════════════════════
//  END GAME
// ═════════════════════════════════════════════════════════════

function endGame(result, reason = '') {
  gameState = result;
  clearInterval(timerInterval);
  input.disable();
  cancelAnimationFrame(animFrameId);

  if (result === 'win') {
    // Add "show solution" button to win screen dynamically
    const winCard = document.querySelector('.win-card');
    let solBtn = document.getElementById('btn-show-solution-win');
    if (!solBtn) {
      solBtn = document.createElement('button');
      solBtn.id = 'btn-show-solution-win';
      solBtn.className = 'btn-secondary';
      solBtn.textContent = 'VER SOLUCIÓN';
      solBtn.addEventListener('click', showSolutionScreen);
      winCard.insertBefore(solBtn, document.getElementById('btn-win-again'));
    }
    showScreen('screen-win');
  } else {
    document.getElementById('lose-reason').textContent = reason;
    const loseCard = document.querySelector('.lose-card');
    let solBtn = document.getElementById('btn-show-solution-lose');
    if (!solBtn) {
      solBtn = document.createElement('button');
      solBtn.id = 'btn-show-solution-lose';
      solBtn.className = 'btn-secondary';
      solBtn.textContent = 'VER SOLUCIÓN';
      solBtn.addEventListener('click', showSolutionScreen);
      loseCard.insertBefore(solBtn, document.getElementById('btn-lose-again'));
    }
    showScreen('screen-lose');
  }
}

// ═════════════════════════════════════════════════════════════
//  SOLUTION SCREEN
// ═════════════════════════════════════════════════════════════

function showSolutionScreen() {
  const mazeCfg  = CONFIG.maze;
  const diff     = CONFIG.difficulty[selectedDifficulty];
  const solCanvas = document.getElementById('solutionCanvas');
  const solCtx    = solCanvas.getContext('2d');

  // Fit solution canvas to available space
  const maxW = Math.min(window.innerWidth - 96, 840);
  const maxH = Math.min(window.innerHeight - 280, 480);
  const cs   = Math.floor(Math.min(maxW / mazeCfg.cols, maxH / mazeCfg.rows));
  const solCellSize = Math.max(cs, 20);

  solCanvas.width  = mazeCfg.cols * solCellSize;
  solCanvas.height = mazeCfg.rows * solCellSize;

  // Draw maze
  const renderer = new MazeRenderer(solCtx, solCellSize);
  renderer.draw(gameGrid, new Set());

  // Draw solution blocks as glowing green cells
  for (const cell of gameSolution) {
    const x  = cell.col * solCellSize;
    const y  = cell.row * solCellSize;
    const cx = x + solCellSize / 2;
    const cy = y + solCellSize / 2;

    // Cell highlight
    solCtx.fillStyle = 'rgba(52,211,153,0.18)';
    solCtx.fillRect(x + 1, y + 1, solCellSize - 2, solCellSize - 2);

    // Border
    solCtx.strokeStyle = 'rgba(52,211,153,0.7)';
    solCtx.lineWidth = 2;
    solCtx.strokeRect(x + 2, y + 2, solCellSize - 4, solCellSize - 4);

    // Center cross/mark
    solCtx.shadowColor = '#34d399';
    solCtx.shadowBlur  = 12;
    solCtx.fillStyle   = '#34d399';
    solCtx.beginPath();
    solCtx.arc(cx, cy, solCellSize * 0.18, 0, Math.PI * 2);
    solCtx.fill();
    solCtx.shadowBlur = 0;
  }

  // Draw player start (orange dot)
  {
    const cx = 0 * solCellSize + solCellSize / 2;
    const cy = 0 * solCellSize + solCellSize / 2;
    solCtx.shadowColor = 'rgba(249,115,22,0.6)';
    solCtx.shadowBlur  = 14;
    solCtx.fillStyle   = '#f97316';
    solCtx.beginPath();
    solCtx.arc(cx, cy, solCellSize * 0.28, 0, Math.PI * 2);
    solCtx.fill();
    solCtx.shadowBlur = 0;
  }

  // Draw bot start (blue dot)
  {
    const cx = (mazeCfg.cols - 1) * solCellSize + solCellSize / 2;
    const cy = (mazeCfg.rows - 1) * solCellSize + solCellSize / 2;
    solCtx.shadowColor = 'rgba(56,189,248,0.6)';
    solCtx.shadowBlur  = 14;
    solCtx.fillStyle   = '#38bdf8';
    solCtx.beginPath();
    solCtx.arc(cx, cy, solCellSize * 0.28, 0, Math.PI * 2);
    solCtx.fill();
    solCtx.shadowBlur = 0;
  }

  // Description
  const n = gameSolution.length;
  document.getElementById('solution-desc').textContent =
    `Esta combinación de ${n} bloqueo${n !== 1 ? 's' : ''} garantiza atrapar al bot — es el mínimo posible para este laberinto.`;

  showScreen('screen-solution');
}

showScreen('screen-start');
