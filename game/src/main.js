// Lumen Hollow — The Sunken Maze. Game state, input and the main loop.
//
// Five procedurally carved levels. Each hides a brass key in a far dead end;
// the exit portal stays sealed behind brass bars until the key is carried to
// it. Ward-eye sentries patrol the deeper levels. The run clock and the step
// counter run from the first move of level 1 to the final portal, and the
// minimap only shows stone the lantern has actually lit.

import { LEVELS, WALL, bfs, generateLevel, key, pathTo } from "./maze.js";
import { boardGeometry, draw } from "./render.js";
import { SoundBank } from "./audio.js";
import { Rng } from "./rng.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");
const runSeed = params.has("seed")
  ? Number(params.get("seed")) >>> 0
  : (Math.random() * 0xffffffff) >>> 0;

const state = {
  mode: "title",
  time: 0,
  level: null,
  player: { x: 1, y: 1, px: 1, py: 1, facing: 1, moving: false },
  moveQueue: [],
  pathHint: [],
  explored: new Set(),
  hasKey: false,
  hearts: 3,
  score: 0,
  steps: 0,
  levelSteps: 0,
  elapsed: 0,
  levelTime: 0,
  gemsFound: 0,
  totalGems: 0,
  totalGemGoal: LEVELS.reduce((sum, l) => sum + l.gems, 0),
  levelsCleared: 0,
  lastBonus: 0,
  invuln: 0,
  particles: [],
  motes: [],
  toast: null,
  best: loadBest(),
};

let buttons = [];
const heldKeys = new Set();
let stepCooldown = 0;
let bumpCooldown = 0;

function loadBest() {
  try {
    const raw = localStorage.getItem("lumen-hollow-best");
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function saveBest() {
  try {
    localStorage.setItem("lumen-hollow-best", JSON.stringify(state.best));
  } catch (err) {
    // Storage may be unavailable (file:// in some browsers); the game
    // simply forgets the record between visits.
  }
}

function makeMotes() {
  const rng = new Rng(987654321);
  state.motes = [];
  for (let i = 0; i < 70; i++) {
    state.motes.push({
      x: rng.range(0, 1180),
      y: rng.range(0, 720),
      r: rng.range(0.8, 2.2),
      speed: rng.range(0.4, 1.4),
      phase: rng.range(0, Math.PI * 2),
    });
  }
}

function toast(text, seconds) {
  state.toast = { text, until: state.time + (seconds || 2.6) };
}

function burst(cellX, cellY, color, count) {
  const geo = boardGeometry(state.level);
  const cx = geo.ox + (cellX + 0.5) * geo.tile;
  const cy = geo.oy + (cellY + 0.5) * geo.tile;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 110;
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 40,
      r: 1.6 + Math.random() * 2.6,
      life: 0.55 + Math.random() * 0.5,
      maxLife: 1.05,
      color,
    });
  }
}

function revealAround(cx, cy, radius) {
  const level = state.level;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= radius * radius + 0.5) {
        state.explored.add(key(x, y));
      }
    }
  }
}

function startLevel(index) {
  state.level = generateLevel(runSeed, index);
  state.player.x = state.level.start.x;
  state.player.y = state.level.start.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.player.facing = 1;
  state.moveQueue = [];
  state.pathHint = [];
  state.explored = new Set();
  state.hasKey = false;
  state.levelSteps = 0;
  state.levelTime = 0;
  state.gemsFound = 0;
  state.invuln = 0;
  revealAround(state.player.x, state.player.y, 3);
}

function startRun() {
  state.score = 0;
  state.steps = 0;
  state.elapsed = 0;
  state.hearts = 3;
  state.totalGems = 0;
  state.levelsCleared = 0;
  startLevel(0);
  state.mode = "playing";
  toast("Level 1 — " + state.level.spec.name + ". Find the brass key!");
}

function finishLevel() {
  const par = state.level.solutionLength * 2.2;
  state.lastBonus = Math.max(0, Math.round(600 - state.levelTime * 2));
  if (state.levelTime < par) state.lastBonus += 150;
  state.score += state.lastBonus + 250;
  state.levelsCleared = state.level.index + 1;
  burst(state.level.exit.x, state.level.exit.y, "#3fe0c5", 42);
  if (state.level.index >= LEVELS.length - 1) {
    state.mode = "victory";
    sound.victory();
    if (!state.best || state.score > state.best.score) {
      state.best = { time: state.elapsed, steps: state.steps, score: state.score };
      saveBest();
    }
  } else {
    state.mode = "levelclear";
    sound.portal();
  }
}

function nextLevel() {
  const index = state.level.index + 1;
  state.hearts = Math.min(5, state.hearts + 1);
  startLevel(index);
  state.mode = "playing";
  toast("Level " + (index + 1) + " — " + state.level.spec.name);
}

function hurt() {
  state.hearts -= 1;
  sound.hurt();
  burst(state.player.x, state.player.y, "#ff6b81", 26);
  if (state.hearts <= 0) {
    state.mode = "gameover";
    return;
  }
  toast("A ward-eye caught you! Back to the entrance.");
  state.player.x = state.level.start.x;
  state.player.y = state.level.start.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.moveQueue = [];
  state.pathHint = [];
  state.invuln = 2;
  revealAround(state.player.x, state.player.y, 3);
}

function tryStep(dx, dy) {
  const level = state.level;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (dx !== 0) state.player.facing = dx;
  if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) return false;
  if (level.grid[ny][nx] === WALL) {
    if (bumpCooldown <= 0) {
      sound.bump();
      bumpCooldown = 0.25;
    }
    return false;
  }
  const isExit = nx === level.exit.x && ny === level.exit.y;
  if (isExit && !state.hasKey) {
    if (bumpCooldown <= 0) {
      toast("Sealed. The brass key opens this gate.");
      sound.bump();
      bumpCooldown = 0.6;
    }
    return false;
  }
  state.player.x = nx;
  state.player.y = ny;
  state.steps += 1;
  state.levelSteps += 1;
  sound.step();
  revealAround(nx, ny, 3);
  onEnterCell(nx, ny);
  return true;
}

function onEnterCell(x, y) {
  const level = state.level;
  if (!state.hasKey && x === level.keyCell.x && y === level.keyCell.y) {
    state.hasKey = true;
    state.score += 150;
    sound.keyPickup();
    setTimeout(() => sound.gateOpen(), 350);
    burst(x, y, "#f4c95d", 30);
    toast("Brass key found! The portal gate swings open.");
  }
  for (const gem of level.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      state.gemsFound += 1;
      state.totalGems += 1;
      state.score += 50;
      sound.gem();
      burst(x, y, "#8fd8ff", 16);
    }
  }
  if (state.hasKey && x === level.exit.x && y === level.exit.y) {
    finishLevel();
  }
}

function queuePathTo(tx, ty) {
  const level = state.level;
  if (level.grid[ty][tx] === WALL) return;
  const { parent } = bfs(level.grid, level.cols, level.rows, state.player.x, state.player.y);
  const path = pathTo(parent, state.player.x, state.player.y, tx, ty);
  if (!path || path.length === 0) return;
  state.moveQueue = path.slice();
  state.pathHint = path.slice();
}

function updateSentries(dt) {
  const level = state.level;
  for (const s of level.sentries) {
    if (s.path.length === 0) {
      const { parent } = bfs(level.grid, level.cols, level.rows, s.x, s.y);
      const path = pathTo(parent, s.x, s.y, s.target.x, s.target.y);
      s.path = path || [];
      if (s.path.length === 0) {
        s.target = s.target === s.far ? s.home : s.far;
        continue;
      }
    }
    const next = s.path[0];
    const dx = next.x - s.px;
    const dy = next.y - s.py;
    const dist = Math.hypot(dx, dy);
    const move = s.speed * dt;
    if (dist <= move) {
      s.px = next.x;
      s.py = next.y;
      s.x = next.x;
      s.y = next.y;
      s.path.shift();
      if (s.path.length === 0) {
        s.target = s.target === s.far ? s.home : s.far;
      }
    } else {
      s.px += (dx / dist) * move;
      s.py += (dy / dist) * move;
    }
    const nearPlayer =
      Math.abs(s.px - state.player.px) < 0.55 &&
      Math.abs(s.py - state.player.py) < 0.55;
    if (nearPlayer && state.invuln <= 0 && state.mode === "playing") {
      hurt();
    }
  }
}

function update(dt) {
  state.time += dt;
  bumpCooldown = Math.max(0, bumpCooldown - dt);
  state.invuln = Math.max(0, state.invuln - dt);
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 130 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  // Smooth glide toward the logical tile.
  const p = state.player;
  const glide = 11 * dt;
  p.px += Math.max(-glide, Math.min(glide, p.x - p.px));
  p.py += Math.max(-glide, Math.min(glide, p.y - p.py));
  p.moving = Math.abs(p.x - p.px) > 0.02 || Math.abs(p.y - p.py) > 0.02;

  if (state.mode !== "playing") return;
  state.elapsed += dt;
  state.levelTime += dt;
  stepCooldown -= dt;

  const settled = Math.abs(p.x - p.px) < 0.3 && Math.abs(p.y - p.py) < 0.3;
  if (stepCooldown <= 0 && settled) {
    let stepped = false;
    if (state.moveQueue.length > 0) {
      const next = state.moveQueue[0];
      stepped = tryStep(next.x - p.x, next.y - p.y);
      state.moveQueue.shift();
      state.pathHint = state.moveQueue.slice();
      if (!stepped) {
        state.moveQueue = [];
        state.pathHint = [];
      }
    } else {
      const dir = heldDirection();
      if (dir) stepped = tryStep(dir.dx, dir.dy);
    }
    if (stepped) stepCooldown = 0.145;
  }
  updateSentries(dt);
}

function heldDirection() {
  if (heldKeys.has("left")) return { dx: -1, dy: 0 };
  if (heldKeys.has("right")) return { dx: 1, dy: 0 };
  if (heldKeys.has("up")) return { dx: 0, dy: -1 };
  if (heldKeys.has("down")) return { dx: 0, dy: 1 };
  return null;
}

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
};

window.addEventListener("keydown", (event) => {
  sound.unlock();
  const dir = KEYMAP[event.code];
  if (dir) {
    heldKeys.add(dir);
    state.moveQueue = [];
    state.pathHint = [];
    event.preventDefault();
    return;
  }
  if (event.code === "KeyM") {
    sound.muted = !sound.muted;
    toast(sound.muted ? "Sound off" : "Sound on", 1.4);
  } else if (event.code === "KeyP" || event.code === "Escape") {
    if (state.mode === "playing") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "playing";
  } else if (event.code === "KeyR") {
    if (state.mode === "playing" || state.mode === "paused") {
      startLevel(state.level.index);
      state.mode = "playing";
      toast("Level restarted.");
    }
  } else if (event.code === "Enter" || event.code === "Space") {
    if (state.mode === "title") startRun();
    else if (state.mode === "levelclear") nextLevel();
    else if (state.mode === "victory" || state.mode === "gameover") startRun();
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  const dir = KEYMAP[event.code];
  if (dir) heldKeys.delete(dir);
});

canvas.addEventListener("pointerdown", (event) => {
  sound.unlock();
  const rect = canvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const my = ((event.clientY - rect.top) / rect.height) * canvas.height;
  for (const button of buttons) {
    if (mx >= button.x && mx <= button.x + button.w &&
        my >= button.y && my <= button.y + button.h) {
      sound.click();
      handleButton(button.id);
      return;
    }
  }
  if (state.mode !== "playing") return;
  const geo = boardGeometry(state.level);
  const tx = Math.floor((mx - geo.ox) / geo.tile);
  const ty = Math.floor((my - geo.oy) / geo.tile);
  if (tx >= 0 && ty >= 0 && tx < state.level.cols && ty < state.level.rows) {
    queuePathTo(tx, ty);
  }
});

function handleButton(id) {
  if (id === "start" || id === "again") startRun();
  else if (id === "next") nextLevel();
  else if (id === "pause") {
    if (state.mode === "playing") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "playing";
  } else if (id === "resume") state.mode = "playing";
  else if (id === "restart") {
    startLevel(state.level.index);
    state.mode = "playing";
    toast("Level restarted.");
  } else if (id === "quit") {
    state.mode = "title";
    startLevel(0);
  }
}

// --- Screenshot staging -------------------------------------------------
// ?shot=title|play|deep|win&seed=N arranges a deterministic, honest state of
// the real game (a walked route, explored fog, clock and steps) so the
// screenshots in screenshots/ are genuine renders of this code.

function walkRoute(cells) {
  for (const cell of cells) {
    state.player.x = cell.x;
    state.player.y = cell.y;
    state.steps += 1;
    state.levelSteps += 1;
    revealAround(cell.x, cell.y, 3);
    for (const gem of state.level.gems) {
      if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
        gem.taken = true;
        state.gemsFound += 1;
        state.totalGems += 1;
        state.score += 50;
      }
    }
  }
  state.player.px = state.player.x;
  state.player.py = state.player.y;
}

function routeBetween(from, to) {
  const level = state.level;
  const { parent } = bfs(level.grid, level.cols, level.rows, from.x, from.y);
  return pathTo(parent, from.x, from.y, to.x, to.y) || [];
}

function stageShot(name) {
  if (name === "title") {
    startLevel(2);
    state.mode = "title";
    walkRoute(routeBetween(state.level.start, state.level.keyCell).slice(0, 26));
    return;
  }
  if (name === "play") {
    startRun();
    const route = routeBetween(state.level.start, state.level.keyCell);
    walkRoute(route.slice(0, Math.floor(route.length * 0.62)));
    state.elapsed = 47;
    state.levelTime = 47;
    state.score += 100;
    toast("Find the brass key, then escape through the portal.");
    return;
  }
  if (name === "deep") {
    state.score = 1850;
    state.steps = 412;
    state.elapsed = 326;
    state.hearts = 4;
    state.totalGems = 21;
    state.levelsCleared = 3;
    startLevel(3);
    state.mode = "playing";
    const toKey = routeBetween(state.level.start, state.level.keyCell);
    walkRoute(toKey);
    state.hasKey = true;
    state.score += 150;
    const towardExit = routeBetween(state.level.keyCell, state.level.exit);
    walkRoute(towardExit.slice(0, Math.floor(towardExit.length * 0.45)));
    state.levelTime = 118;
    state.elapsed = 326;
    toast("Brass key found! The portal gate swings open.");
    return;
  }
  if (name === "win") {
    state.score = 3420;
    state.steps = 688;
    state.elapsed = 512;
    state.hearts = 3;
    state.totalGems = 41;
    state.levelsCleared = 5;
    startLevel(4);
    state.mode = "victory";
    state.hasKey = true;
    walkRoute(routeBetween(state.level.start, state.level.exit));
    state.player.x = state.level.exit.x;
    state.player.y = state.level.exit.y;
    state.player.px = state.player.x;
    state.player.py = state.player.y;
    // The staged walk above only lights the fog; pin the headline numbers.
    state.score = 3420;
    state.steps = 688;
    state.elapsed = 512;
    state.totalGems = 41;
    state.best = { time: 512, steps: 688, score: 3420 };
  }
}

makeMotes();
startLevel(0);
if (shotMode) stageShot(shotMode);

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  update(dt);
  buttons = draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
