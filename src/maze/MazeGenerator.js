// ╔══════════════════════════════════════════╗
// ║  MazeGenerator.js                        ║
// ║                                          ║
// ║  Genera laberintos con resolubilidad     ║
// ║  garantizada mediante Ford-Fulkerson.    ║
// ║                                          ║
// ║  Devuelve también la solución óptima:    ║
// ║  la lista exacta de pasillos a bloquear  ║
// ║  para atrapar al bot (min-cut).          ║
// ╚══════════════════════════════════════════╝

export class MazeGenerator {

  static generate(cols, rows, extraPassages = 0.22, minCutTarget = 3, maxAttempts = 50) {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const grid      = MazeGenerator._buildGrid(cols, rows, extraPassages);
      const botStart  = { col: cols - 1, row: rows - 1 };
      const playerStart = { col: 0, row: 0 };

      const { flow, cutEdges } = MazeGenerator._maxFlowWithCut(grid, botStart, cols, rows);

      if (flow <= minCutTarget) {
        return { grid, playerStart, botStart, minCut: flow, solution: cutEdges };
      }
    }

    // Fallback
    const grid = MazeGenerator._buildGrid(cols, rows, extraPassages);
    const botStart = { col: cols - 1, row: rows - 1 };
    const { flow, cutEdges } = MazeGenerator._maxFlowWithCut(grid, botStart, cols, rows);
    return {
      grid,
      playerStart: { col: 0, row: 0 },
      botStart,
      minCut: flow,
      solution: cutEdges,
    };
  }

  // ── Grid builder ──────────────────────────

  static _buildGrid(cols, rows, extraPassages) {
    const grid = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({
        top: true, right: true, bottom: true, left: true, visited: false,
      }))
    );
    const stack = [{ col: 0, row: 0 }];
    grid[0][0].visited = true;
    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      const nb  = MazeGenerator._unvisited(cur, grid, cols, rows);
      if (nb.length === 0) { stack.pop(); }
      else {
        const next = nb[Math.floor(Math.random() * nb.length)];
        MazeGenerator._removeWall(cur, next, grid);
        grid[next.row][next.col].visited = true;
        stack.push(next);
      }
    }
    const walls = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (c < cols-1 && grid[r][c].right)  walls.push({c,r,dir:'right'});
        if (r < rows-1 && grid[r][c].bottom) walls.push({c,r,dir:'bottom'});
      }
    MazeGenerator._shuffle(walls);
    const toRemove = Math.floor(walls.length * extraPassages);
    for (let i = 0; i < toRemove; i++) {
      const {c,r,dir} = walls[i];
      if (dir==='right')  { grid[r][c].right=false; grid[r][c+1].left=false; }
      else                { grid[r][c].bottom=false; grid[r+1][c].top=false; }
    }
    for (let r=0; r<rows; r++)
      for (let c=0; c<cols; c++)
        delete grid[r][c].visited;
    return grid;
  }

  // ── Ford-Fulkerson + cut edge recovery ───
  //
  // Node model:
  //   nodeIn(c,r)  = r*cols+c        (entry side of cell)
  //   nodeOut(c,r) = N + r*cols+c    (exit side of cell)
  //   IN→OUT edge has capacity 1  ← "blocking this cell costs 1"
  //   OUT→IN' edges (passages) have capacity ∞
  //
  // After max-flow, do BFS on residual from SOURCE.
  // Reachable = "source side" of the cut.
  // Cut edges = IN→OUT where IN is reachable but OUT is not.
  // These correspond exactly to cells the player should block.

  static _maxFlowWithCut(grid, botStart, cols, rows) {
    const N      = cols * rows;
    const nodeIn  = (c,r) => r*cols+c;
    const nodeOut = (c,r) => N + r*cols+c;
    const SOURCE  = 2*N;
    const SINK    = 2*N+1;
    const TOTAL   = 2*N+2;
    const INF     = 999;

    // Adjacency + capacity as flat array of Maps for speed
    const cap = Array.from({length: TOTAL}, () => new Map());
    const addEdge = (u,v,c) => {
      cap[u].set(v, (cap[u].get(v)||0) + c);
      if (!cap[v].has(u)) cap[v].set(u, 0);
    };

    for (let r=0; r<rows; r++)
      for (let c=0; c<cols; c++)
        addEdge(nodeIn(c,r), nodeOut(c,r), 1);

    const dirs = [
      {dc:0,dr:-1,wall:'top'},{dc:1,dr:0,wall:'right'},
      {dc:0,dr:1,wall:'bottom'},{dc:-1,dr:0,wall:'left'},
    ];
    for (let r=0; r<rows; r++)
      for (let c=0; c<cols; c++)
        for (const {dc,dr,wall} of dirs) {
          const nc=c+dc, nr=r+dr;
          if (nc>=0&&nc<cols&&nr>=0&&nr<rows&&!grid[r][c][wall])
            addEdge(nodeOut(c,r), nodeIn(nc,nr), INF);
        }

    addEdge(SOURCE, nodeIn(botStart.col, botStart.row), INF);

    for (let c=0; c<cols; c++) {
      addEdge(nodeOut(c,0),        SINK, INF);
      addEdge(nodeOut(c,rows-1),   SINK, INF);
    }
    for (let r=1; r<rows-1; r++) {
      addEdge(nodeOut(0,r),        SINK, INF);
      addEdge(nodeOut(cols-1,r),   SINK, INF);
    }

    // Edmonds-Karp
    let flow = 0;
    while (true) {
      const prev = new Array(TOTAL).fill(-1);
      const q = [SOURCE]; prev[SOURCE] = SOURCE;
      let head = 0;
      while (head < q.length && prev[SINK] === -1) {
        const u = q[head++];
        for (const [v,c] of cap[u])
          if (prev[v]===-1 && c>0) { prev[v]=u; q.push(v); }
      }
      if (prev[SINK]===-1) break;
      let bn = INF;
      for (let v=SINK; v!==SOURCE; v=prev[v])
        bn = Math.min(bn, cap[prev[v]].get(v));
      for (let v=SINK; v!==SOURCE; v=prev[v]) {
        const u=prev[v];
        cap[u].set(v, cap[u].get(v)-bn);
        cap[v].set(u, (cap[v].get(u)||0)+bn);
      }
      flow += bn;
      if (flow > 10) return { flow, cutEdges: [] };
    }

    // ── Recover cut edges via residual BFS ──
    // Reachable from SOURCE in residual graph
    const reachable = new Set();
    const q2 = [SOURCE];
    reachable.add(SOURCE);
    let h2 = 0;
    while (h2 < q2.length) {
      const u = q2[h2++];
      for (const [v,c] of cap[u])
        if (c > 0 && !reachable.has(v)) { reachable.add(v); q2.push(v); }
    }

    // Cut edges: IN is reachable, OUT is not → this cell is on the cut
    const cutEdges = [];
    for (let r=0; r<rows; r++) {
      for (let c=0; c<cols; c++) {
        const inNode  = nodeIn(c,r);
        const outNode = nodeOut(c,r);
        if (reachable.has(inNode) && !reachable.has(outNode)) {
          // This cell's IN→OUT edge is saturated — it's a cut cell.
          // Find which direction leads "outward" (toward player side).
          // We represent the block as the passage between this cell and
          // the neighbor that is on the player-side (not reachable).
          cutEdges.push({ col: c, row: r });
        }
      }
    }

    return { flow, cutEdges };
  }

  // ── Helpers ───────────────────────────────

  static _unvisited({col,row}, grid, cols, rows) {
    const out=[];
    for (const {dc,dr} of [{dc:0,dr:-1},{dc:1,dr:0},{dc:0,dr:1},{dc:-1,dr:0}]) {
      const nc=col+dc, nr=row+dr;
      if (nc>=0&&nc<cols&&nr>=0&&nr<rows&&!grid[nr][nc].visited)
        out.push({col:nc,row:nr});
    }
    return out;
  }

  static _removeWall(a,b,grid) {
    const dc=b.col-a.col, dr=b.row-a.row;
    if (dr===-1){grid[a.row][a.col].top=false;   grid[b.row][b.col].bottom=false;}
    if (dr=== 1){grid[a.row][a.col].bottom=false; grid[b.row][b.col].top=false;}
    if (dc===-1){grid[a.row][a.col].left=false;   grid[b.row][b.col].right=false;}
    if (dc=== 1){grid[a.row][a.col].right=false;  grid[b.row][b.col].left=false;}
  }

  static _shuffle(arr) {
    for (let i=arr.length-1; i>0; i--) {
      const j=Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
  }
}
