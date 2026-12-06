// 2.5D Studio Waypoint Graph Navigation & Smooth Quadratic-Bezier Path Builder
// Strictly routes through verified open oak-floor corridors BELOW/BESIDE the central wall KPI screen
// (x=35.15..55.40%, y=28.9..51.5% is 100% guaranteed unobstructed at all times!).

export const NAV_NODES = {
  L_DESK_W:    { x: 10.6, y: 74.2 }, // Clean aisle just left/behind left window chair
  L_DESK_NW:   { x: 15.2, y: 65.4 }, // Open floor behind left window desk (left of screen)
  W_CAB:       { x: 25.0, y: 68.0 }, // Sunlit open floor in front of white window cabinet (x <= 25%, left of screen)
  L_F1_IN:     { x: 29.6, y: 74.2 }, // Entry beside Left Collab Front-1 (x < 30%, left of screen)
  L_FRONT_OUT: { x: 34.4, y: 83.4 }, // Open oak transition in front of Left Collab chairs (way below screen)
  BOT_L:       { x: 18.4, y: 87.6 }, // Front-left open oak floor in front of left desk (left of planter)
  BOT_ML:      { x: 38.6, y: 87.6 }, // Front-left open oak boulevard (right of dog cushion)
  BOT_M:       { x: 51.6, y: 87.6 }, // Front-center main oak boulevard
  MID_B:       { x: 50.2, y: 80.5 }, // Center vertical aisle (lower) between left & right collab tables
  MID_T:       { x: 50.2, y: 71.2 }, // Center vertical aisle (upper, head top = 53.6% > 51.5% screen bottom!)
  TOP_R:       { x: 64.6, y: 66.5 }, // Right-back entry (x > 64%, strictly right of screen)
  BOT_R:       { x: 67.0, y: 86.8 }, // Front-right oak boulevard (strictly left of glass post at x=71.5)
  BOT_FR:      { x: 81.2, y: 86.4 }  // Far-right oak boulevard in front of right desk
};

// Every edge is strictly obstacle-free AND never crosses the central wall KPI screen!
const NAV_EDGES = [
  ['BOT_L', 'L_DESK_W'],
  ['L_DESK_W', 'L_DESK_NW'],
  ['L_DESK_NW', 'W_CAB'],
  ['W_CAB', 'L_F1_IN'],
  ['L_F1_IN', 'L_FRONT_OUT'],
  ['L_FRONT_OUT', 'BOT_ML'],
  ['BOT_ML', 'BOT_M'],
  ['BOT_M', 'MID_B'],
  ['BOT_ML', 'MID_B'],
  ['MID_B', 'MID_T'],
  ['MID_T', 'TOP_R'],
  ['BOT_M', 'BOT_R'],
  ['BOT_R', 'BOT_FR']
];

const ADJ = (() => {
  const map = new Map();
  for (const id of Object.keys(NAV_NODES)) map.set(id, []);
  for (const [a, b] of NAV_EDGES) {
    const na = NAV_NODES[a];
    const nb = NAV_NODES[b];
    const w = Math.hypot(na.x - nb.x, na.y - nb.y);
    map.get(a).push({ to: b, w });
    map.get(b).push({ to: a, w });
  }
  return map;
})();

export function findNearestNode(x, y) {
  let bestId = 'BOT_M';
  let bestD = Infinity;
  for (const [id, pt] of Object.entries(NAV_NODES)) {
    const d = Math.hypot(pt.x - x, pt.y - y);
    if (d < bestD) {
      bestD = d;
      bestId = id;
    }
  }
  return bestId;
}

function dijkstra(startId, goalId) {
  if (startId === goalId) return [startId];
  const dist = new Map();
  const prev = new Map();
  const unvisited = new Set(Object.keys(NAV_NODES));
  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let cur = null;
    let curD = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id);
      if (d < curD) {
        curD = d;
        cur = id;
      }
    }
    if (!cur || cur === goalId || curD === Infinity) break;
    unvisited.delete(cur);

    for (const edge of ADJ.get(cur) || []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = curD + edge.w;
      if (alt < dist.get(edge.to)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, cur);
      }
    }
  }

  const chain = [];
  let u = goalId;
  while (u) {
    chain.push(u);
    if (u === startId) break;
    u = prev.get(u);
  }
  if (chain[chain.length - 1] !== startId) return [startId, goalId];
  return chain.reverse();
}

function dedupePoints(pts, minGap = 0.7) {
  const out = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= minGap) {
      out.push({ x: p.x, y: p.y });
    }
  }
  return out;
}

function smoothPolyline(rawPts, cornerRadius = 2.4, curveSteps = 6) {
  const pts = dedupePoints(rawPts, 0.8);
  if (pts.length <= 1) {
    return { points: pts, cumLen: [0], totalLen: 0 };
  }
  if (pts.length === 2) {
    const len = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    return { points: pts, cumLen: [0, len], totalLen: len };
  }

  const smooth = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const v1x = p0.x - p1.x;
    const v1y = p0.y - p1.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 0.4 || l2 < 0.4) continue;

    const r = Math.min(cornerRadius, l1 * 0.36, l2 * 0.36);
    const a = { x: p1.x + (v1x / l1) * r, y: p1.y + (v1y / l1) * r };
    const b = { x: p1.x + (v2x / l2) * r, y: p1.y + (v2y / l2) * r };

    for (let s = 0; s <= curveSteps; s++) {
      const t = s / curveSteps;
      const mt = 1 - t;
      smooth.push({
        x: mt * mt * a.x + 2 * mt * t * p1.x + t * t * b.x,
        y: mt * mt * a.y + 2 * mt * t * p1.y + t * t * b.y
      });
    }
  }
  smooth.push(pts[pts.length - 1]);

  const cleaned = dedupePoints(smooth, 0.25);
  const cumLen = [0];
  let total = 0;
  for (let i = 1; i < cleaned.length; i++) {
    total += Math.hypot(cleaned[i].x - cleaned[i - 1].x, cleaned[i].y - cleaned[i - 1].y);
    cumLen.push(total);
  }
  return { points: cleaned, cumLen, totalLen: total };
}

export function buildNavPath(fromX, fromY, toX, toY, fromEntry = null, toEntry = null, laneOffset = 0) {
  const directDist = Math.hypot(toX - fromX, toY - fromY);
  if (directDist < 0.2) {
    return { points: [{ x: toX, y: toY }], cumLen: [0], totalLen: 0 };
  }

  const startNode = (fromEntry && NAV_NODES[fromEntry]) ? fromEntry : findNearestNode(fromX, fromY);
  const endNode = (toEntry && NAV_NODES[toEntry]) ? toEntry : findNearestNode(toX, toY);

  if (startNode === endNode && directDist < 7.0) {
    return smoothPolyline([
      { x: fromX, y: fromY },
      { x: toX, y: toY }
    ], 1.8, 4);
  }

  const nodeIds = dijkstra(startNode, endNode);
  const raw = [{ x: fromX, y: fromY }];
  for (let i = 0; i < nodeIds.length; i++) {
    const id = nodeIds[i];
    const pt = NAV_NODES[id];
    const tight = id === 'L_DESK_W' || id === 'L_DESK_NW' || id === 'L_F1_IN' || id === 'BOT_R';
    const jitter = (!tight && i > 0 && i < nodeIds.length - 1) ? laneOffset : 0;
    raw.push({
      x: pt.x + jitter * 0.65,
      y: pt.y + jitter * 0.45
    });
  }
  raw.push({ x: toX, y: toY });
  return smoothPolyline(raw, 2.4, 6);
}

export function sampleNavPath(path, dist) {
  const { points, cumLen, totalLen } = path;
  if (!points || points.length === 0) {
    return { x: 50, y: 78, dx: 1, dy: 0, progress: 1 };
  }
  if (points.length === 1 || totalLen <= 0.001) {
    return { x: points[0].x, y: points[0].y, dx: 1, dy: 0, progress: 1 };
  }
  const d = Math.max(0, Math.min(totalLen, dist));
  let lo = 0;
  let hi = cumLen.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLen[mid] <= d) lo = mid;
    else hi = mid;
  }
  const segLen = Math.max(1e-5, cumLen[lo + 1] - cumLen[lo]);
  const t = (d - cumLen[lo]) / segLen;
  const p0 = points[lo];
  const p1 = points[lo + 1];
  const vx = p1.x - p0.x;
  const vy = p1.y - p0.y;
  const vl = Math.max(1e-5, Math.hypot(vx, vy));
  return {
    x: p0.x + vx * t,
    y: p0.y + vy * t,
    dx: vx / vl,
    dy: vy / vl,
    progress: d / totalLen
  };
}
