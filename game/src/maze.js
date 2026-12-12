// Maze generation and pathfinding for Lumen Hollow.
//
// A level is carved with an iterative recursive-backtracker over odd-sized
// grids, then "braided": a few dead-end walls are knocked through so the
// corridors loop instead of trapping the player in single-file backtracking.
// The exit portal sits at the farthest reachable cell from the start, the
// brass key hides in a distant dead end, and gems scatter through the rest.

import { Rng, levelSeed } from "./rng.js";

export const WALL = 1;
export const FLOOR = 0;

export const LEVELS = [
  { name: "The Moss Gate", cols: 17, rows: 13, gems: 6, sentries: 0, braid: 0.16 },
  { name: "Flooded Cloister", cols: 21, rows: 15, gems: 8, sentries: 1, braid: 0.2 },
  { name: "The Brass Warren", cols: 25, rows: 17, gems: 10, sentries: 2, braid: 0.22 },
  { name: "Vault of Echoes", cols: 29, rows: 19, gems: 12, sentries: 3, braid: 0.24 },
  { name: "Heart of the Hollow", cols: 33, rows: 21, gems: 14, sentries: 4, braid: 0.26 },
];

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

export function key(x, y) {
  return x + "," + y;
}

function carve(cols, rows, rng) {
  const grid = [];
  for (let y = 0; y < rows; y++) grid.push(new Array(cols).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cell.x + d.dx * 2;
      const ny = cell.y + d.dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push({ nx, ny, wx: cell.x + d.dx, wy: cell.y + d.dy });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = rng.pick(options);
    grid[step.wy][step.wx] = FLOOR;
    grid[step.ny][step.nx] = FLOOR;
    stack.push({ x: step.nx, y: step.ny });
  }
  return grid;
}

function braidLoops(grid, cols, rows, rng, amount) {
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      let open = 0;
      for (const d of DIRS) if (grid[y + d.dy][x + d.dx] === FLOOR) open++;
      if (open === 1) deadEnds.push({ x, y });
    }
  }
  rng.shuffle(deadEnds);
  const toOpen = Math.floor(deadEnds.length * amount);
  for (let i = 0; i < toOpen; i++) {
    const cell = deadEnds[i];
    const walls = DIRS.filter((d) => {
      const wx = cell.x + d.dx;
      const wy = cell.y + d.dy;
      const bx = cell.x + d.dx * 2;
      const by = cell.y + d.dy * 2;
      return (
        wx > 0 && wy > 0 && wx < cols - 1 && wy < rows - 1 &&
        bx > 0 && by > 0 && bx < cols && by < rows &&
        grid[wy][wx] === WALL && grid[by][bx] === FLOOR
      );
    });
    if (walls.length > 0) {
      const d = rng.pick(walls);
      grid[cell.y + d.dy][cell.x + d.dx] = FLOOR;
    }
  }
}

// Breadth-first distances (and parents) over floor cells from a start point.
export function bfs(grid, cols, rows, sx, sy) {
  const dist = new Map();
  const parent = new Map();
  const queue = [{ x: sx, y: sy }];
  dist.set(key(sx, sy), 0);
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head++];
    const d = dist.get(key(cell.x, cell.y));
    for (const dir of DIRS) {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (grid[ny][nx] === WALL) continue;
      const k = key(nx, ny);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      parent.set(k, cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, parent };
}

export function pathTo(parent, sx, sy, tx, ty) {
  const path = [];
  let cur = { x: tx, y: ty };
  while (!(cur.x === sx && cur.y === sy)) {
    path.push(cur);
    cur = parent.get(key(cur.x, cur.y));
    if (!cur) return null;
  }
  path.reverse();
  return path;
}

function farthestCell(dist, exclude) {
  let best = null;
  let bestDist = -1;
  for (const [k, d] of dist) {
    if (exclude.has(k)) continue;
    if (d > bestDist) {
      bestDist = d;
      const parts = k.split(",");
      best = { x: Number(parts[0]), y: Number(parts[1]) };
    }
  }
  return best;
}

export function generateLevel(runSeed, levelIndex) {
  const spec = LEVELS[levelIndex];
  const rng = new Rng(levelSeed(runSeed, levelIndex));
  const { cols, rows } = spec;
  const grid = carve(cols, rows, rng);
  braidLoops(grid, cols, rows, rng, spec.braid);

  const start = { x: 1, y: 1 };
  const fromStart = bfs(grid, cols, rows, start.x, start.y);
  const exit = farthestCell(fromStart.dist, new Set([key(start.x, start.y)]));

  // The key belongs in a far dead end, off the direct start->exit route,
  // so the player must explore (and the minimap fills) before escaping.
  const solution = pathTo(fromStart.parent, start.x, start.y, exit.x, exit.y) || [];
  const onSolution = new Set(solution.map((c) => key(c.x, c.y)));
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      let open = 0;
      for (const d of DIRS) if (grid[y + d.dy][x + d.dx] === FLOOR) open++;
      if (open === 1) deadEnds.push({ x, y });
    }
  }
  const keyCandidates = deadEnds
    .filter((c) => !onSolution.has(key(c.x, c.y)))
    .sort((a, b) => fromStart.dist.get(key(b.x, b.y)) - fromStart.dist.get(key(a.x, a.y)));
  const keyCell = keyCandidates.length > 0
    ? keyCandidates[Math.min(2, keyCandidates.length - 1)]
    : farthestCell(fromStart.dist, new Set([key(start.x, start.y), key(exit.x, exit.y)]));

  const taken = new Set([
    key(start.x, start.y),
    key(exit.x, exit.y),
    key(keyCell.x, keyCell.y),
  ]);
  const floors = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] === FLOOR && !taken.has(key(x, y))) floors.push({ x, y });
    }
  }
  rng.shuffle(floors);
  const gems = [];
  for (const cell of floors) {
    if (gems.length >= spec.gems) break;
    const spread = gems.every(
      (g) => Math.abs(g.x - cell.x) + Math.abs(g.y - cell.y) >= 4
    );
    if (spread && fromStart.dist.get(key(cell.x, cell.y)) >= 5) {
      gems.push({ x: cell.x, y: cell.y, taken: false, hue: rng.int(0, 2) });
      taken.add(key(cell.x, cell.y));
    }
  }

  // Sentries patrol between two distant floor cells; their routes are
  // recomputed with BFS whenever they reach an endpoint.
  const sentries = [];
  const patrolPool = floors.filter(
    (c) => !taken.has(key(c.x, c.y)) && fromStart.dist.get(key(c.x, c.y)) >= 10
  );
  for (let i = 0; i < spec.sentries && patrolPool.length > 4; i++) {
    const a = patrolPool.splice(rng.int(0, patrolPool.length - 1), 1)[0];
    const fromA = bfs(grid, cols, rows, a.x, a.y);
    const b = farthestCell(fromA.dist, new Set([key(a.x, a.y), key(start.x, start.y)]));
    sentries.push({
      x: a.x, y: a.y, px: a.x, py: a.y,
      home: a, far: b, target: b, path: [], speed: 2.1 + levelIndex * 0.22,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  return {
    spec,
    index: levelIndex,
    cols,
    rows,
    grid,
    start,
    exit,
    keyCell,
    gems,
    sentries,
    solutionLength: solution.length,
  };
}
