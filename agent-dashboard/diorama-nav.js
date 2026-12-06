// 2.5D Studio Waypoint Graph Navigation & Smooth Quadratic-Bezier Path Builder
// Guarantees characters step out to open aisles, route around desks/chairs, and curve smoothly at corners.

export const NAV_NODES = {
  W1:     { x: 24.5, y: 69.0 }, // Left window cabinet aisle
  LEFT_A: { x: 26.2, y: 75.8 }, // Aisle between left planter and left collab table
  TOP_L:  { x: 34.0, y: 59.6 }, // Upper aisle behind left collab table
  TOP_M:  { x: 50.2, y: 59.6 }, // Center aisle in front of main wall screen
  TOP_R:  { x: 64.5, y: 60.2 }, // Upper aisle behind right collab table
  MID_T:  { x: 50.4, y: 67.6 }, // Center corridor (upper) between the two collab tables
  MID_B:  { x: 50.6, y: 79.6 }, // Center corridor (lower) between the two collab tables
  BOT_L:  { x: 21.2, y: 85.8 }, // Front-left open wood floor
  BOT_ML: { x: 38.8, y: 89.8 }, // Front lounge open wood floor
  BOT_M:  { x: 52.6, y: 88.2 }, // Front-center main walkway
  BOT_R:  { x: 67.6, y: 86.4 }, // Front-right aisle before glass partition
  BOT_FR: { x: 80.6, y: 86.2 }  // Far-right front walkway in front of reception desk
};

const NAV_EDGES = [
  ['W1', 'TOP_L'],
  ['TOP_L', 'TOP_M'],
  ['TOP_M', 'TOP_R'],
  ['TOP_M', 'MID_T'],
  ['TOP_R', 'MID_T'],
  ['MID_T', 'MID_B'],
  ['MID_B', 'BOT_M'],
  ['MID_B', 'BOT_R'],
  ['W1', 'LEFT_A'],
  ['LEFT_A', 'BOT_L'],
  ['BOT_L', 'BOT_ML'],
  ['BOT_ML', 'BOT_M'],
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

/**
 * Smooth sharp polyline corners with quadratic Bezier arcs and compute cumulative arc lengths.
 */
function smoothPolyline(rawPts, cornerRadius = 3.2, curveSteps = 6) {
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

    const r = Math.min(cornerRadius, l1 * 0.42, l2 * 0.42);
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

/**
 * Plan an obstacle-avoiding smooth path from (fromX, fromY) to (toX, toY).
 * Optional fromEntry / toEntry specify which aisle waypoint each seat exits/enters through.
 */
export function buildNavPath(fromX, fromY, toX, toY, fromEntry = null, toEntry = null) {
  const directDist = Math.hypot(toX - fromX, toY - fromY);
  if (directDist < 0.2) {
    return { points: [{ x: toX, y: toY }], cumLen: [0], totalLen: 0 };
  }

  const startNode = (fromEntry && NAV_NODES[fromEntry]) ? fromEntry : findNearestNode(fromX, fromY);
  const endNode = (toEntry && NAV_NODES[toEntry]) ? toEntry : findNearestNode(toX, toY);

  // If both seats share the same aisle entry and are very close, step smoothly without unnecessary loop
  if (startNode === endNode && directDist < 7.5) {
    return smoothPolyline([
      { x: fromX, y: fromY },
      { x: toX, y: toY }
    ], 2.0, 4);
  }

  const nodeIds = dijkstra(startNode, endNode);
  const raw = [{ x: fromX, y: fromY }];
  for (const id of nodeIds) {
    raw.push(NAV_NODES[id]);
  }
  raw.push({ x: toX, y: toY });
  return smoothPolyline(raw, 3.6, 6);
}

/**
 * Sample position and unit tangent direction at arc distance `dist` along a path.
 */
export function sampleNavPath(path, dist) {
  const { points, cumLen, totalLen } = path;
  if (!points || points.length === 0) {
    return { x: 50, y: 78, dx: 1, dy: 0, progress: 1 };
  }
  if (points.length === 1 || totalLen <= 0.001) {
    return { x: points[0].x, y: points[0].y, dx: 1, dy: 0, progress: 1 };
  }
  const d = Math.max(0, Math.min(totalLen, dist));
  // Binary search segment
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
