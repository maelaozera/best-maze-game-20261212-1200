// Canvas rendering for Lumen Hollow.
//
// The board is drawn as a lantern-lit stone maze: raised wall blocks with a
// lit top face, patterned flagstone floors, a glowing exit portal sealed by
// a brass gate until the key is found, and fog that lifts cell by cell as
// the player explores. The right-hand panel carries the run clock, the step
// counter, score, hearts and the fog-of-war minimap that fills in as you go.

import { WALL, key } from "./maze.js";

export const VIEW_W = 1180;
export const VIEW_H = 720;
const BOARD = { x: 26, y: 26, w: 856, h: 668 };
const PANEL = { x: 902, y: 26, w: 252, h: 668 };

const INK = "#e8f1fd";
const DIM = "#8fb0d4";
const GOLD = "#f4c95d";
const TEAL = "#3fe0c5";

export function fmtTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ":" + String(s).padStart(2, "0");
}

export function boardGeometry(level) {
  const tile = Math.min(BOARD.w / level.cols, BOARD.h / level.rows);
  const w = tile * level.cols;
  const h = tile * level.rows;
  return {
    tile,
    ox: BOARD.x + (BOARD.w - w) / 2,
    oy: BOARD.y + (BOARD.h - h) / 2,
    w,
    h,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cellShade(x, y) {
  // Stable per-cell variation so stonework does not look stamped out.
  let n = (x * 374761393 + y * 668265263) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  return (n % 100) / 100;
}

function drawBackdrop(ctx, state) {
  const grad = ctx.createRadialGradient(454, 330, 120, 454, 360, 760);
  grad.addColorStop(0, "#16263f");
  grad.addColorStop(0.55, "#0d1828");
  grad.addColorStop(1, "#070d18");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting motes of dust in the lantern light.
  ctx.save();
  for (const mote of state.motes) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * mote.speed + mote.phase));
    ctx.globalAlpha = 0.16 * tw;
    ctx.fillStyle = "#bcd8ff";
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloor(ctx, level, geo, state) {
  const { tile, ox, oy } = geo;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (level.grid[y][x] === WALL) continue;
      const px = ox + x * tile;
      const py = oy + y * tile;
      const v = cellShade(x, y);
      const base = 26 + v * 10;
      ctx.fillStyle = "rgb(" + (base + 6) + "," + (base + 16) + "," + (base + 30) + ")";
      ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.028)";
        ctx.fillRect(px, py, tile, tile);
      }
      if (v > 0.78) {
        ctx.strokeStyle = "rgba(140,180,225,0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + tile * 0.2, py + tile * 0.75);
        ctx.lineTo(px + tile * 0.48, py + tile * 0.45);
        ctx.lineTo(px + tile * 0.8, py + tile * 0.6);
        ctx.stroke();
      }
    }
  }
  // Start rune.
  const sx = ox + (level.start.x + 0.5) * tile;
  const sy = oy + (level.start.y + 0.5) * tile;
  ctx.save();
  ctx.strokeStyle = "rgba(63,224,197,0.5)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, tile * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx, sy, tile * 0.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawWalls(ctx, level, geo) {
  const { tile, ox, oy } = geo;
  const lift = Math.max(3, tile * 0.22);
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (level.grid[y][x] !== WALL) continue;
      const px = ox + x * tile;
      const py = oy + y * tile;
      const v = cellShade(x * 3 + 1, y * 5 + 2);
      const belowOpen = y + 1 < level.rows && level.grid[y + 1][x] !== WALL;
      // South face of the block, visible where a corridor runs beneath it.
      if (belowOpen) {
        const face = ctx.createLinearGradient(px, py + tile - lift, px, py + tile);
        face.addColorStop(0, "#1b2c47");
        face.addColorStop(1, "#0e1a2c");
        ctx.fillStyle = face;
        ctx.fillRect(px, py + tile - lift, tile + 0.5, lift);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(px, py + tile - 1.5, tile, 1.5);
      }
      // Lit top face.
      const top = ctx.createLinearGradient(px, py, px + tile, py + tile);
      const l = 44 + v * 16;
      top.addColorStop(0, "rgb(" + (l + 14) + "," + (l + 30) + "," + (l + 56) + ")");
      top.addColorStop(1, "rgb(" + (l - 4) + "," + (l + 10) + "," + (l + 34) + ")");
      ctx.fillStyle = top;
      ctx.fillRect(px, py, tile + 0.5, tile - lift + 0.5);
      ctx.fillStyle = "rgba(190,220,255,0.16)";
      ctx.fillRect(px, py, tile, 1.4);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(px, py + tile - lift - 1.4, tile, 1.4);
      if (v > 0.72) {
        // A tuft of moss in the mortar.
        ctx.fillStyle = "rgba(74,160,110,0.5)";
        ctx.beginPath();
        ctx.arc(px + tile * (0.25 + v * 0.4), py + tile * 0.3, tile * 0.09, 0, Math.PI * 2);
        ctx.arc(px + tile * (0.4 + v * 0.3), py + tile * 0.42, tile * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPortal(ctx, level, geo, state) {
  const { tile, ox, oy } = geo;
  const cx = ox + (level.exit.x + 0.5) * tile;
  const cy = oy + (level.exit.y + 0.5) * tile;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.6);
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 1.5);
  const glowColor = state.hasKey ? "63,224,197" : "244,201,93";
  halo.addColorStop(0, "rgba(" + glowColor + "," + (0.4 + pulse * 0.2) + ")");
  halo.addColorStop(1, "rgba(" + glowColor + ",0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - tile * 1.5, cy - tile * 1.5, tile * 3, tile * 3);
  // Arch stones.
  ctx.strokeStyle = state.hasKey ? TEAL : GOLD;
  ctx.lineWidth = Math.max(2, tile * 0.1);
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.34, tile * 0.36, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - tile * 0.36, cy + tile * 0.34);
  ctx.lineTo(cx - tile * 0.36, cy + tile * 0.42);
  ctx.moveTo(cx + tile * 0.36, cy + tile * 0.34);
  ctx.lineTo(cx + tile * 0.36, cy + tile * 0.42);
  ctx.stroke();
  // Swirling doorway.
  const door = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.34);
  door.addColorStop(0, state.hasKey ? "#d8fff4" : "#ffeec2");
  door.addColorStop(0.6, state.hasKey ? "rgba(63,224,197,0.75)" : "rgba(244,201,93,0.7)");
  door.addColorStop(1, "rgba(20,40,60,0.1)");
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.05, tile * 0.27, tile * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!state.hasKey) {
    // Brass bars of the sealed gate.
    ctx.strokeStyle = "#8a6420";
    ctx.lineWidth = Math.max(1.6, tile * 0.07);
    for (const off of [-0.18, 0, 0.18]) {
      ctx.beginPath();
      ctx.moveTo(cx + tile * off, cy - tile * 0.3);
      ctx.lineTo(cx + tile * off, cy + tile * 0.4);
      ctx.stroke();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.04, tile * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5c430f";
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.02, tile * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - tile * 0.02, cy + tile * 0.04, tile * 0.04, tile * 0.09);
  }
  ctx.restore();
}

function drawKeyItem(ctx, level, geo, state) {
  if (state.hasKey) return;
  const { tile, ox, oy } = geo;
  const bob = Math.sin(state.time * 3.1) * tile * 0.06;
  const cx = ox + (level.keyCell.x + 0.5) * tile;
  const cy = oy + (level.keyCell.y + 0.5) * tile + bob;
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.85);
  halo.addColorStop(0, "rgba(244,201,93,0.5)");
  halo.addColorStop(1, "rgba(244,201,93,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(cx - tile * 0.85, cy - tile * 0.85, tile * 1.7, tile * 1.7);
  ctx.translate(cx, cy);
  ctx.rotate(-0.6);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2, tile * 0.11);
  ctx.beginPath();
  ctx.arc(-tile * 0.16, 0, tile * 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-tile * 0.02, 0);
  ctx.lineTo(tile * 0.3, 0);
  ctx.moveTo(tile * 0.2, 0);
  ctx.lineTo(tile * 0.2, tile * 0.14);
  ctx.moveTo(tile * 0.3, 0);
  ctx.lineTo(tile * 0.3, tile * 0.18);
  ctx.stroke();
  ctx.restore();
}

const GEM_COLORS = ["#5fd2ff", "#ff7ad9", "#8dff9a"];

function drawGems(ctx, level, geo, state) {
  const { tile, ox, oy } = geo;
  for (const gem of level.gems) {
    if (gem.taken) continue;
    const bob = Math.sin(state.time * 2.4 + gem.x * 1.7 + gem.y) * tile * 0.05;
    const cx = ox + (gem.x + 0.5) * tile;
    const cy = oy + (gem.y + 0.5) * tile + bob;
    const r = tile * 0.2;
    ctx.save();
    ctx.shadowColor = GEM_COLORS[gem.hue];
    ctx.shadowBlur = 12;
    ctx.fillStyle = GEM_COLORS[gem.hue];
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawSentries(ctx, level, geo, state) {
  const { tile, ox, oy } = geo;
  for (const s of level.sentries) {
    const cx = ox + (s.px + 0.5) * tile;
    const cy = oy + (s.py + 0.5) * tile + Math.sin(state.time * 3 + s.phase) * tile * 0.05;
    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.95);
    halo.addColorStop(0, "rgba(255,84,84,0.42)");
    halo.addColorStop(1, "rgba(255,84,84,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(cx - tile, cy - tile, tile * 2, tile * 2);
    const body = ctx.createRadialGradient(
      cx - tile * 0.1, cy - tile * 0.14, tile * 0.05, cx, cy, tile * 0.36
    );
    body.addColorStop(0, "#ffd9d9");
    body.addColorStop(0.45, "#ff6b6b");
    body.addColorStop(1, "#8f1d2c");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Watching eye, always turned toward the player.
    const ang = Math.atan2(state.player.py - s.py, state.player.px - s.px);
    const ex = cx + Math.cos(ang) * tile * 0.1;
    const ey = cy + Math.sin(ang) * tile * 0.1;
    ctx.fillStyle = "#fff5f5";
    ctx.beginPath();
    ctx.arc(ex, ey, tile * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b0a10";
    ctx.beginPath();
    ctx.arc(ex + Math.cos(ang) * tile * 0.05, ey + Math.sin(ang) * tile * 0.05, tile * 0.065, 0, Math.PI * 2);
    ctx.fill();
    // Orbiting ward shards.
    ctx.fillStyle = "rgba(255,150,150,0.9)";
    for (let i = 0; i < 3; i++) {
      const a = state.time * 2.2 + s.phase + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(a) * tile * 0.44;
      const sy = cy + Math.sin(a) * tile * 0.44;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.fillRect(-tile * 0.05, -tile * 0.05, tile * 0.1, tile * 0.1);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, geo, state) {
  const { tile, ox, oy } = geo;
  const p = state.player;
  const cx = ox + (p.px + 0.5) * tile;
  const cy = oy + (p.py + 0.5) * tile;
  const blink = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  // Lantern light pool.
  const light = ctx.createRadialGradient(cx, cy, tile * 0.2, cx, cy, tile * 3.4);
  light.addColorStop(0, "rgba(255,214,140,0.30)");
  light.addColorStop(0.55, "rgba(255,190,110,0.12)");
  light.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = light;
  ctx.fillRect(cx - tile * 3.4, cy - tile * 3.4, tile * 6.8, tile * 6.8);
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.34, tile * 0.26, tile * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.abs(Math.sin(state.time * 14)) * tile * 0.05 : 0;
  const by = cy - bob;
  // Cloak.
  const cloak = ctx.createLinearGradient(cx, by - tile * 0.42, cx, by + tile * 0.36);
  cloak.addColorStop(0, "#2e7f86");
  cloak.addColorStop(1, "#123f4a");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, by - tile * 0.44);
  ctx.quadraticCurveTo(cx + tile * 0.3, by - tile * 0.1, cx + tile * 0.26, by + tile * 0.36);
  ctx.quadraticCurveTo(cx, by + tile * 0.46, cx - tile * 0.26, by + tile * 0.36);
  ctx.quadraticCurveTo(cx - tile * 0.3, by - tile * 0.1, cx, by - tile * 0.44);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = "#f2c894";
  ctx.beginPath();
  ctx.arc(cx, by - tile * 0.24, tile * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1b5a63";
  ctx.lineWidth = Math.max(2, tile * 0.09);
  ctx.beginPath();
  ctx.arc(cx, by - tile * 0.26, tile * 0.2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = "#26303c";
  const lookX = p.facing * tile * 0.05;
  ctx.beginPath();
  ctx.arc(cx - tile * 0.06 + lookX, by - tile * 0.24, tile * 0.028, 0, Math.PI * 2);
  ctx.arc(cx + tile * 0.06 + lookX, by - tile * 0.24, tile * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging as she walks.
  const swing = p.moving ? Math.sin(state.time * 14) * tile * 0.06 : 0;
  const lx = cx + p.facing * tile * 0.34;
  const ly = by + tile * 0.12 + swing;
  ctx.strokeStyle = "#0f2c33";
  ctx.lineWidth = Math.max(1.6, tile * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + p.facing * tile * 0.18, by);
  ctx.lineTo(lx, ly - tile * 0.14);
  ctx.stroke();
  ctx.fillStyle = "#3a2c14";
  ctx.fillRect(lx - tile * 0.09, ly - tile * 0.13, tile * 0.18, tile * 0.26);
  ctx.fillStyle = "#ffd98a";
  ctx.shadowColor = "#ffbe6e";
  ctx.shadowBlur = 16;
  ctx.fillRect(lx - tile * 0.055, ly - tile * 0.08, tile * 0.11, tile * 0.16);
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawFog(ctx, level, geo, state) {
  const { tile, ox, oy } = geo;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (state.explored.has(key(x, y))) continue;
      ctx.fillStyle = "rgba(4,8,16,0.62)";
      ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.5, tile + 0.5);
    }
  }
  // Soft darkness beyond the lantern's reach, even on explored stone.
  const cx = ox + (state.player.px + 0.5) * tile;
  const cy = oy + (state.player.py + 0.5) * tile;
  const shade = ctx.createRadialGradient(cx, cy, tile * 2.2, cx, cy, tile * 7.5);
  shade.addColorStop(0, "rgba(3,6,12,0)");
  shade.addColorStop(1, "rgba(3,6,12,0.42)");
  ctx.fillStyle = shade;
  ctx.fillRect(geo.ox, geo.oy, geo.w, geo.h);
}

function drawParticles(ctx, state) {
  ctx.save();
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, level, state, x, y, w) {
  const cell = Math.min(w / level.cols, 176 / level.rows);
  const mw = cell * level.cols;
  const mh = cell * level.rows;
  const mx = x + (w - mw) / 2;
  ctx.save();
  ctx.fillStyle = "rgba(6,12,22,0.85)";
  roundRect(ctx, mx - 6, y - 6, mw + 12, mh + 12, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,170,230,0.25)";
  ctx.stroke();
  for (let cy = 0; cy < level.rows; cy++) {
    for (let cx = 0; cx < level.cols; cx++) {
      if (!state.explored.has(key(cx, cy))) continue;
      ctx.fillStyle = level.grid[cy][cx] === WALL ? "#33507a" : "#16283f";
      ctx.fillRect(mx + cx * cell, y + cy * cell, cell + 0.4, cell + 0.4);
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + (cx + 0.5) * cell, y + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (state.explored.has(key(level.exit.x, level.exit.y))) {
    dot(level.exit.x, level.exit.y, state.hasKey ? TEAL : GOLD, Math.max(2.6, cell * 0.42));
  }
  if (!state.hasKey && state.explored.has(key(level.keyCell.x, level.keyCell.y))) {
    dot(level.keyCell.x, level.keyCell.y, GOLD, Math.max(2.2, cell * 0.34));
  }
  for (const gem of level.gems) {
    if (!gem.taken && state.explored.has(key(gem.x, gem.y))) {
      dot(gem.x, gem.y, GEM_COLORS[gem.hue], Math.max(1.4, cell * 0.2));
    }
  }
  const pulse = 2.6 + Math.sin(state.time * 5) * 0.7;
  dot(state.player.px, state.player.py, "#ffffff", pulse);
  dot(state.player.px, state.player.py, "#ffb65c", pulse * 0.62);
  ctx.restore();
  return mh + 12;
}

function statRow(ctx, x, y, w, label, value, color) {
  ctx.save();
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = DIM;
  ctx.textAlign = "left";
  ctx.fillText(label.toUpperCase(), x, y);
  ctx.font = "700 21px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = color || INK;
  ctx.textAlign = "right";
  ctx.fillText(value, x + w, y + 1);
  ctx.restore();
}

function drawPanel(ctx, level, state, buttons) {
  const { x, y, w, h } = PANEL;
  ctx.save();
  const panelGrad = ctx.createLinearGradient(x, y, x, y + h);
  panelGrad.addColorStop(0, "rgba(20,36,58,0.92)");
  panelGrad.addColorStop(1, "rgba(10,19,33,0.94)");
  ctx.fillStyle = panelGrad;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,170,230,0.3)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const innerX = x + 20;
  const innerW = w - 40;
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("LEVEL " + (level.index + 1) + " OF 5", innerX, y + 36);
  ctx.fillStyle = INK;
  ctx.font = "700 22px Georgia, 'Times New Roman', serif";
  ctx.fillText(level.spec.name, innerX, y + 64);

  ctx.strokeStyle = "rgba(120,170,230,0.22)";
  ctx.beginPath();
  ctx.moveTo(innerX, y + 80);
  ctx.lineTo(innerX + innerW, y + 80);
  ctx.stroke();

  statRow(ctx, innerX, y + 112, innerW, "Time", fmtTime(state.elapsed));
  statRow(ctx, innerX, y + 148, innerW, "Steps", String(state.steps));
  statRow(ctx, innerX, y + 184, innerW, "Score", String(state.score), GOLD);
  const gemsLeft = level.gems.filter((g) => !g.taken).length;
  statRow(ctx, innerX, y + 220, innerW, "Gems", state.gemsFound + " / " + level.gems.length, "#5fd2ff");
  void gemsLeft;

  // Hearts.
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = DIM;
  ctx.fillText("HEARTS", innerX, y + 256);
  for (let i = 0; i < 5; i++) {
    const hx = innerX + innerW - 14 - i * 26;
    const hy = y + 248;
    ctx.fillStyle = i < state.hearts ? "#ff6b81" : "rgba(120,140,170,0.28)";
    ctx.beginPath();
    ctx.moveTo(hx, hy + 8);
    ctx.bezierCurveTo(hx - 11, hy - 3, hx - 5, hy - 12, hx, hy - 5);
    ctx.bezierCurveTo(hx + 5, hy - 12, hx + 11, hy - 3, hx, hy + 8);
    ctx.fill();
  }

  // Objective line.
  const objective = state.hasKey
    ? "Gate open — reach the portal!"
    : "Find the brass key, then escape.";
  ctx.fillStyle = state.hasKey ? TEAL : "#f0d9a0";
  ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(objective, innerX, y + 292);
  ctx.fillStyle = DIM;
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    state.hasKey ? "Key: carried" : "Key: hidden in the maze",
    innerX, y + 314
  );

  ctx.fillStyle = DIM;
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("MAP — FILLS AS YOU EXPLORE", innerX, y + 348);
  drawMinimap(ctx, level, state, innerX, y + 360, innerW);

  // Explored percentage.
  const total = level.cols * level.rows;
  const pct = Math.round((state.explored.size / total) * 100);
  ctx.fillStyle = DIM;
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Explored " + pct + "% of this level", innerX, y + 566);

  drawButton(ctx, buttons, "pause", innerX, y + 586, 100, 38, state.mode === "paused" ? "Resume" : "Pause");
  drawButton(ctx, buttons, "restart", innerX + 112, y + 586, 100, 38, "Restart");
  ctx.fillStyle = "rgba(143,176,212,0.75)";
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("WASD / arrows · click to pathfind", innerX, y + 650);
  ctx.restore();
}

function drawButton(ctx, buttons, id, x, y, w, h, label, primary) {
  buttons.push({ id, x, y, w, h });
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) {
    grad.addColorStop(0, "#2fae97");
    grad.addColorStop(1, "#177a68");
  } else {
    grad.addColorStop(0, "rgba(46,78,120,0.95)");
    grad.addColorStop(1, "rgba(26,48,78,0.95)");
  }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = primary ? "rgba(140,255,230,0.55)" : "rgba(140,190,240,0.4)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#f2f8ff";
  ctx.font = "700 " + (primary ? 19 : 15) + "px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function overlayCard(ctx, w, h) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.save();
  ctx.fillStyle = "rgba(4,8,16,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "rgba(22,40,66,0.97)");
  grad.addColorStop(1, "rgba(10,20,36,0.97)");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(244,201,93,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  return { x, y };
}

function drawTitle(ctx, state, buttons) {
  const level = state.level;
  const geo = boardGeometry(level);
  drawFloor(ctx, level, geo, state);
  drawWalls(ctx, level, geo);
  drawPortal(ctx, level, geo, state);
  drawKeyItem(ctx, level, geo, state);
  drawGems(ctx, level, geo, state);
  ctx.save();
  ctx.fillStyle = "rgba(4,8,16,0.38)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("A  L A N T E R N   I N   T H E   D E E P", cx, 168);
  ctx.fillStyle = INK;
  ctx.font = "700 84px Georgia, 'Times New Roman', serif";
  ctx.shadowColor = "rgba(63,224,197,0.45)";
  ctx.shadowBlur = 34;
  ctx.fillText("Lumen Hollow", cx, 252);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#c7dcf5";
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillText("The Sunken Maze — five levels, one brass key, one way out.", cx, 296);
  ctx.fillStyle = DIM;
  ctx.font = "16.5px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Explore with your lantern: the map fills in as you walk.", cx, 344);
  ctx.fillText("Grab the brass key to unseal the portal. Dodge the ward-eyes.", cx, 372);
  ctx.fillText("Every run is timed and every step is counted.", cx, 400);
  drawButton(ctx, buttons, "start", cx - 130, 440, 260, 58, "Enter the Maze", true);
  ctx.fillStyle = "rgba(180,205,235,0.85)";
  ctx.font = "14.5px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("WASD / Arrow keys to walk · Click any tile to pathfind", cx, 544);
  ctx.fillText("P pause · R restart level · M mute", cx, 570);
  if (state.best) {
    ctx.fillStyle = GOLD;
    ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      "Best escape: " + fmtTime(state.best.time) + " · " + state.best.steps +
        " steps · score " + state.best.score,
      cx, 612
    );
  }
  ctx.restore();
}

function drawEndCard(ctx, state, buttons) {
  const won = state.mode === "victory";
  const card = overlayCard(ctx, 560, won ? 470 : 430);
  const cx = VIEW_W / 2;
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = won ? TEAL : "#ff8fa0";
  ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(won ? "T H E   H O L L O W   R E L E A S E S   Y O U" : "T H E   L A N T E R N   G O E S   O U T", cx, card.y + 58);
  ctx.fillStyle = INK;
  ctx.font = "700 52px Georgia, serif";
  ctx.fillText(won ? "You Escaped!" : "Lost in the Dark", cx, card.y + 118);
  const rows = [
    ["Total time", fmtTime(state.elapsed)],
    ["Steps taken", String(state.steps)],
    ["Gems gathered", state.totalGems + " / " + state.totalGemGoal],
    ["Levels cleared", state.levelsCleared + " / 5"],
    ["Final score", String(state.score)],
  ];
  ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
  rows.forEach((row, i) => {
    const ry = card.y + 172 + i * 38;
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.fillText(row[0], cx - 170, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = i === rows.length - 1 ? GOLD : INK;
    ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(row[1], cx + 170, ry);
    ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
  });
  if (won && state.best) {
    ctx.textAlign = "center";
    ctx.fillStyle = GOLD;
    ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Best escape: " + fmtTime(state.best.time) + " · score " + state.best.score, cx, card.y + 382);
  }
  drawButton(ctx, buttons, "again", cx - 120, card.y + (won ? 402 : 362), 240, 50, "Play Again", true);
  ctx.restore();
}

function drawLevelCard(ctx, state, buttons) {
  const card = overlayCard(ctx, 500, 380);
  const cx = VIEW_W / 2;
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = TEAL;
  ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("P O R T A L   R E A C H E D", cx, card.y + 56);
  ctx.fillStyle = INK;
  ctx.font = "700 44px Georgia, serif";
  ctx.fillText(state.level.spec.name + " cleared", cx, card.y + 112);
  ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
  const rows = [
    ["Level time", fmtTime(state.levelTime)],
    ["Level steps", String(state.levelSteps)],
    ["Gems found", state.gemsFound + " / " + state.level.gems.length],
    ["Time bonus", "+" + state.lastBonus],
    ["Score so far", String(state.score)],
  ];
  rows.forEach((row, i) => {
    const ry = card.y + 162 + i * 34;
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.fillText(row[0], cx - 150, ry);
    ctx.textAlign = "right";
    ctx.fillStyle = i === rows.length - 1 ? GOLD : INK;
    ctx.font = "700 18px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(row[1], cx + 150, ry);
    ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
  });
  drawButton(ctx, buttons, "next", cx - 120, card.y + 310, 240, 50, "Descend Deeper", true);
  ctx.restore();
}

export function draw(ctx, state) {
  const buttons = [];
  drawBackdrop(ctx, state);
  if (state.mode === "title") {
    drawTitle(ctx, state, buttons);
    return buttons;
  }
  const level = state.level;
  const geo = boardGeometry(level);
  // Board frame.
  ctx.save();
  ctx.fillStyle = "rgba(8,15,26,0.9)";
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,170,230,0.28)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  drawFloor(ctx, level, geo, state);
  drawPortal(ctx, level, geo, state);
  drawKeyItem(ctx, level, geo, state);
  drawGems(ctx, level, geo, state);
  if (state.pathHint && state.pathHint.length > 0) {
    ctx.save();
    ctx.fillStyle = "rgba(255,214,140,0.55)";
    for (const cell of state.pathHint) {
      ctx.beginPath();
      ctx.arc(
        geo.ox + (cell.x + 0.5) * geo.tile,
        geo.oy + (cell.y + 0.5) * geo.tile,
        Math.max(2, geo.tile * 0.09), 0, Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  }
  drawWalls(ctx, level, geo);
  drawSentries(ctx, level, geo, state);
  drawPlayer(ctx, geo, state);
  drawFog(ctx, level, geo, state);
  drawParticles(ctx, state);
  drawPanel(ctx, level, state, buttons);

  if (state.toast && state.toast.until > state.time) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
    const tw = ctx.measureText(state.toast.text).width + 44;
    const tx = BOARD.x + BOARD.w / 2 - tw / 2;
    ctx.fillStyle = "rgba(8,16,28,0.88)";
    roundRect(ctx, tx, 44, tw, 42, 21);
    ctx.fill();
    ctx.strokeStyle = "rgba(244,201,93,0.5)";
    ctx.stroke();
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText(state.toast.text, BOARD.x + BOARD.w / 2, 72);
    ctx.restore();
  }

  if (state.mode === "paused") {
    const card = overlayCard(ctx, 420, 300);
    const cx = VIEW_W / 2;
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    ctx.font = "700 44px Georgia, serif";
    ctx.fillText("Paused", cx, card.y + 92);
    ctx.fillStyle = DIM;
    ctx.font = "16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("The lantern waits. So does the maze.", cx, card.y + 132);
    drawButton(ctx, buttons, "resume", cx - 110, card.y + 168, 220, 48, "Resume", true);
    drawButton(ctx, buttons, "quit", cx - 110, card.y + 228, 220, 44, "Back to Title");
    ctx.restore();
  } else if (state.mode === "levelclear") {
    drawLevelCard(ctx, state, buttons);
  } else if (state.mode === "victory" || state.mode === "gameover") {
    drawEndCard(ctx, state, buttons);
  }
  return buttons;
}
