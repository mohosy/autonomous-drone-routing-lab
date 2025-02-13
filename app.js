const canvas = document.getElementById("map");
const ctx = canvas.getContext("2d");

const algoSelect = document.getElementById("algoSelect");
const windInput = document.getElementById("windInput");
const blockInput = document.getElementById("blockInput");
const windValue = document.getElementById("windValue");
const blockValue = document.getElementById("blockValue");

const generateBtn = document.getElementById("generateBtn");
const runBtn = document.getElementById("runBtn");

const exploredText = document.getElementById("exploredText");
const lengthText = document.getElementById("lengthText");
const costText = document.getElementById("costText");
const statusText = document.getElementById("statusText");

const rows = 24;
const cols = 36;
const cw = canvas.width / cols;
const ch = canvas.height / rows;

let grid = [];
let start = { r: 2, c: 2 };
let goal = { r: rows - 3, c: cols - 3 };
let path = [];
let explored = new Set();

function key(r, c) {
  return `${r},${c}`;
}

function parse(k) {
  const [r, c] = k.split(",").map(Number);
  return { r, c };
}

function neighbors(r, c) {
  const list = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
    if (grid[nr][nc].blocked) continue;
    list.push({ r: nr, c: nc });
  }
  return list;
}

function heuristic(r, c) {
  return Math.abs(goal.r - r) + Math.abs(goal.c - c);
}

function generateGrid() {
  const wind = Number(windInput.value);
  const blockDensity = Number(blockInput.value);

  grid = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const x = c / cols;
      const y = r / rows;
      const gust =
        Math.sin(x * 8 + y * 3.2) * 0.5 +
        Math.cos(y * 7.4 - x * 2.6) * 0.35 +
        Math.sin((x + y) * 5.1) * 0.2;
      const windCost = Math.max(0, 1 + gust * wind);
      const blocked = Math.random() < blockDensity;
      return { windCost, blocked };
    })
  );

  grid[start.r][start.c].blocked = false;
  grid[goal.r][goal.c].blocked = false;

  path = [];
  explored = new Set();
  draw();
  updateMetrics(0, 0, 0, "Airspace ready");
}

function reconstruct(prev) {
  const out = [];
  let cur = key(goal.r, goal.c);
  const begin = key(start.r, start.c);

  if (!prev.has(cur) && cur !== begin) return out;

  while (cur !== begin) {
    out.push(parse(cur));
    cur = prev.get(cur);
    if (!cur) return [];
  }
  out.push(start);
  out.reverse();
  return out;
}

function runSearch() {
  const algo = algoSelect.value;
  const g = new Map([[key(start.r, start.c), 0]]);
  const prev = new Map();
  const visited = new Set();
  const open = [{ r: start.r, c: start.c, p: 0 }];

  while (open.length) {
    open.sort((a, b) => a.p - b.p);
    const cur = open.shift();
    const curK = key(cur.r, cur.c);

    if (visited.has(curK)) continue;
    visited.add(curK);

    if (cur.r === goal.r && cur.c === goal.c) break;

    for (const n of neighbors(cur.r, cur.c)) {
      const nK = key(n.r, n.c);
      const stepCost = 1 + grid[n.r][n.c].windCost;
      const tentative = (g.get(curK) ?? Infinity) + stepCost;

      if (tentative < (g.get(nK) ?? Infinity)) {
        g.set(nK, tentative);
        prev.set(nK, curK);

        const h = algo === "astar" ? heuristic(n.r, n.c) : 0;
        open.push({ r: n.r, c: n.c, p: tentative + h });
      }
    }
  }

  explored = visited;
  path = reconstruct(prev);

  if (!path.length) {
    updateMetrics(visited.size, 0, 0, "No feasible route");
  } else {
    const totalCost = g.get(key(goal.r, goal.c)) ?? 0;
    updateMetrics(visited.size, path.length, totalCost, "Route found");
  }

  draw();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cell = grid[r][c];
      if (cell.blocked) {
        ctx.fillStyle = "#2a1f2d";
      } else {
        const t = Math.min(1, cell.windCost / 3.8);
        const rr = Math.round(35 + t * 160);
        const gg = Math.round(180 - t * 90);
        const bb = Math.round(230 - t * 120);
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      }
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);

      if (explored.has(key(r, c)) && !cell.blocked) {
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  }

  if (path.length) {
    ctx.strokeStyle = "#ffe083";
    ctx.lineWidth = 3;
    ctx.beginPath();
    path.forEach((p, i) => {
      const x = p.c * cw + cw / 2;
      const y = p.r * ch + ch / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  drawPoint(start, "#80ffbf", "S");
  drawPoint(goal, "#ff8192", "G");
}

function drawPoint(node, color, label) {
  const x = node.c * cw + cw / 2;
  const y = node.r * ch + ch / 2;
  ctx.beginPath();
  ctx.arc(x, y, Math.min(cw, ch) * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.fillStyle = "#08101a";
  ctx.font = "bold 11px monospace";
  ctx.fillText(label, x - 4, y + 4);
}

function updateMetrics(exploredCount, len, cost, status) {
  exploredText.textContent = String(exploredCount);
  lengthText.textContent = String(len);
  costText.textContent = Number(cost).toFixed(1);
  statusText.textContent = status;
}

function syncLabels() {
  windValue.textContent = Number(windInput.value).toFixed(1);
  blockValue.textContent = Number(blockInput.value).toFixed(2);
}

[windInput, blockInput].forEach((el) => {
  el.addEventListener("input", () => {
    syncLabels();
  });
});

generateBtn.addEventListener("click", generateGrid);
runBtn.addEventListener("click", runSearch);

syncLabels();
generateGrid();
